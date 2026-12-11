import {
  FinishReason,
  Type,
  type Content,
  type FunctionDeclaration,
  type Part,
} from "@google/genai/web";
import {
  findDuplicateTransactionMatch,
  getCustomCategories,
  getLocalDateKey,
  getOrInitUserCurrencySettings,
  getSpendingAnalyticsSummary,
  getTransactions,
  getWalletAssets,
  queryTransactionsFiltered,
  type TransactionRecord,
} from "@/db/database";
import { formatCurrency, getCurrencySymbol } from "@/lib/currency";
import {
  readAiAttachmentPayload,
  type AiActionCard,
  type AiChartType,
  type AiChartWidget,
  type ChatAttachment,
  type ChatMessage,
  type DeleteTransactionCandidate,
  type StatementQueueItem,
  type TransactionLineItem,
} from "@/lib/ai-chat-schema";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getCategoriesByType,
  getOtherCategoryId,
  type PaymentMethodId,
  type TransactionType,
} from "@/lib/categories";
import { AI_ASSISTANT_NAME } from "@/lib/ai-greetings";
import {
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_MODEL,
  GEMINI_TEMPERATURE,
  generateGeminiContentViaBackend,
} from "@/lib/gemini-client";
import type { TransactionAttachment } from "@/lib/transaction-schema";

const MAX_TOOL_ROUNDS = 6;
const MAX_HISTORY_TURNS = 10;
const CSV_BATCH_CHAR_LIMIT = 120_000;
const CSV_MAX_TOTAL_CHARS = 600_000;
const EXPANDED_RETRY_MAX_OUTPUT_TOKENS = 8192;

function splitCsvIntoRowBatches(
  csvText: string,
  maxCharsPerBatch: number,
): string[] {
  const normalized = csvText.replace(/\r\n/g, "\n");
  if (normalized.length <= maxCharsPerBatch) {
    return [normalized];
  }

  const lines = normalized.split("\n");
  const headerLine = lines[0] ?? "";
  const hasHeader = headerLine.includes(",") && lines.length > 1;
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const batches: string[] = [];
  let currentLines: string[] = hasHeader ? [headerLine] : [];
  let currentLen = hasHeader ? headerLine.length + 1 : 0;

  for (const line of dataLines) {
    const lineLen = line.length + 1;
    if (lineLen > maxCharsPerBatch) {
      throw new Error(
        "CSV contains a single row that exceeds the processing size limit.",
      );
    }

    if (
      currentLines.length > (hasHeader ? 1 : 0) &&
      currentLen + lineLen > maxCharsPerBatch
    ) {
      batches.push(currentLines.join("\n"));
      currentLines = hasHeader ? [headerLine, line] : [line];
      currentLen = (hasHeader ? headerLine.length + 1 : 0) + lineLen;
    } else {
      currentLines.push(line);
      currentLen += lineLen;
    }
  }

  if (currentLines.length > (hasHeader ? 1 : 0) || batches.length === 0) {
    batches.push(currentLines.join("\n"));
  }

  return batches;
}

const VALID_PAYMENT_METHODS = new Set<PaymentMethodId>([
  "upi",
  "card",
  "cash",
  "netbanking",
  "autodebit",
]);

function normalizePaymentMethod(val: unknown): PaymentMethodId | null {
  if (typeof val !== "string") return null;
  const clean = val.trim().toLowerCase() as PaymentMethodId;
  return VALID_PAYMENT_METHODS.has(clean) ? clean : null;
}

function normalizeIsoDate(raw: unknown): string {
  if (typeof raw === "string" && raw.trim()) {
    const trimmed = raw.trim();
    // Handle YYYY-MM-DD directly at local noon to avoid UTC day shift
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split("-").map(Number);
      return new Date(y, m - 1, d, 12, 0, 0).toISOString();
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return new Date().toISOString();
}

function normalizeCategoryId(
  rawCategory: unknown,
  txType: TransactionType,
  userId: string,
): string {
  const custom = getCustomCategories(userId);
  const available = getCategoriesByType(txType, custom);
  if (typeof rawCategory === "string" && rawCategory.trim()) {
    const clean = rawCategory.trim().toLowerCase();
    const byId = available.find((c) => c.id.toLowerCase() === clean);
    if (byId) return byId.id;
    const byLabel = available.find((c) => c.label.toLowerCase() === clean);
    if (byLabel) return byLabel.id;
    const partial = available.find(
      (c) =>
        c.label.toLowerCase().includes(clean) ||
        clean.includes(c.label.toLowerCase()),
    );
    if (partial) return partial.id;
  }
  return getOtherCategoryId(txType);
}

function matchAssetByHint(
  userId: string,
  hint?: string | null,
  explicitAssetId?: string | null,
): string | undefined {
  const assets = getWalletAssets(userId);
  if (assets.length === 0) return undefined;

  if (explicitAssetId) {
    const exact = assets.find((a) => a.id === explicitAssetId);
    if (exact) return exact.id;
  }

  if (hint && hint.trim()) {
    const lower = hint.trim().toLowerCase();
    const matched = assets.find(
      (a) =>
        a.name.toLowerCase().includes(lower) ||
        lower.includes(a.name.toLowerCase()) ||
        a.brandId.toLowerCase().includes(lower),
    );
    if (matched) return matched.id;
  }

  return (assets.find((a) => a.isPrimary) ?? assets[0]).id;
}

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "get_wallet_assets",
    description:
      "Returns all wallet accounts and cards (id, name, type, balance, creditLimit, isPrimary, currency) for the signed-in user.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "query_transactions",
    description:
      "Queries the user's SQLite transactions including merchant_name, itemized line items, reference_id, categoryId, assetId, and notes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        startDate: {
          type: Type.STRING,
          description: "Optional ISO or YYYY-MM-DD lower date bound.",
        },
        endDate: {
          type: Type.STRING,
          description: "Optional ISO or YYYY-MM-DD upper date bound.",
        },
        type: {
          type: Type.STRING,
          description: "Optional filter: 'expense' or 'income'.",
        },
        categoryId: {
          type: Type.STRING,
          description: "Optional category ID filter.",
        },
        assetId: {
          type: Type.STRING,
          description: "Optional wallet asset ID filter.",
        },
        searchQuery: {
          type: Type.STRING,
          description:
            "Optional text search across title, merchant, notes, referenceId, tags, and line items.",
        },
        limit: {
          type: Type.INTEGER,
          description: "Max rows to return (default 40, max 100).",
        },
      },
    },
  },
  {
    name: "get_spending_analytics",
    description:
      "Computes exact SQLite aggregations: totalSpent, totalIncome, netSavings, category breakdown with percentages, topMerchants, paymentMethods breakdown, and monthlySeries.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        monthsBack: {
          type: Type.INTEGER,
          description:
            "Number of trailing calendar months to analyze (e.g. 1, 3, 6, 12).",
        },
        startDate: {
          type: Type.STRING,
          description: "Optional explicit YYYY-MM-DD start date.",
        },
        endDate: {
          type: Type.STRING,
          description: "Optional explicit YYYY-MM-DD end date.",
        },
      },
    },
  },
  {
    name: "propose_transaction",
    description:
      "Proposes a single editable Expense or Income draft card in the chat UI (for receipts, bills, or conversational logging). Never mutates the database until the user taps Approve & Save.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          description: "'expense' or 'income'",
        },
        amount: {
          type: Type.NUMBER,
          description: "Final paid/received amount (> 0).",
        },
        title: {
          type: Type.STRING,
          description: "Clean short transaction title or merchant name.",
        },
        merchantName: {
          type: Type.STRING,
          description: "Merchant or store name extracted from the receipt.",
        },
        categoryId: {
          type: Type.STRING,
          description: "Valid WealthFlow category ID matching the transaction.",
        },
        assetId: {
          type: Type.STRING,
          description: "Optional target wallet asset ID.",
        },
        paymentMethod: {
          type: Type.STRING,
          description: "Optional: 'upi', 'card', 'cash', 'netbanking', 'autodebit'.",
        },
        occurredAt: {
          type: Type.STRING,
          description: "ISO 8601 timestamp or YYYY-MM-DD date.",
        },
        notes: {
          type: Type.STRING,
          description: "Optional concise context note.",
        },
        subTotal: {
          type: Type.NUMBER,
          description: "Optional receipt subtotal before tax/discount.",
        },
        taxAmount: {
          type: Type.NUMBER,
          description: "Optional receipt GST/tax amount.",
        },
        discountAmount: {
          type: Type.NUMBER,
          description: "Optional receipt discount amount.",
        },
        referenceId: {
          type: Type.STRING,
          description: "Optional receipt order ID or UPI UTR reference.",
        },
        sourceType: {
          type: Type.STRING,
          description: "'ai_receipt', 'ai_statement', or 'manual'.",
        },
        lineItems: {
          type: Type.ARRAY,
          description: "Optional itemized receipt line items.",
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              qty: { type: Type.NUMBER },
              unitPrice: { type: Type.NUMBER },
              totalPrice: { type: Type.NUMBER },
            },
            required: ["name", "qty", "unitPrice", "totalPrice"],
          },
        },
      },
      required: ["type", "amount", "title", "categoryId", "occurredAt"],
    },
  },
  {
    name: "propose_statement_review_queue",
    description:
      "Proposes an interactive step-by-step bank or credit card statement verification queue card when a user uploads a PDF or CSV statement. Never inserts into SQLite automatically.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        matchedBankHint: {
          type: Type.STRING,
          description:
            "Bank or card name detected in the statement header (e.g. 'SBI', 'HDFC', 'ICICI', 'Axis').",
        },
        targetAssetId: {
          type: Type.STRING,
          description: "Optional matching wallet asset ID.",
        },
        statementSummary: {
          type: Type.OBJECT,
          description: "Reconciliation totals from the statement if present.",
          properties: {
            debitCount: { type: Type.INTEGER },
            creditCount: { type: Type.INTEGER },
            totalDebits: { type: Type.NUMBER },
            totalCredits: { type: Type.NUMBER },
            periodLabel: { type: Type.STRING },
          },
          required: ["debitCount", "creditCount", "totalDebits", "totalCredits"],
        },
        items: {
          type: Type.ARRAY,
          description: "All parsed ledger transactions from the statement.",
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: "'expense' or 'income'" },
              amount: { type: Type.NUMBER },
              title: {
                type: Type.STRING,
                description: "Clean merchant/payee/sender name.",
              },
              merchantName: { type: Type.STRING },
              categoryId: { type: Type.STRING },
              paymentMethod: { type: Type.STRING },
              occurredAt: { type: Type.STRING },
              notes: { type: Type.STRING },
              referenceId: {
                type: Type.STRING,
                description: "12-digit UPI UTR / Cheque / Ref No if available.",
              },
              rawNarration: {
                type: Type.STRING,
                description: "Full reconstructed raw narration line from statement.",
              },
              needsReview: {
                type: Type.BOOLEAN,
                description:
                  "True when payee/sender is missing, cash deposit self, or unclear personal UPI transfer.",
              },
              reviewReason: {
                type: Type.STRING,
                description: "Concise reason explaining why user review is needed.",
              },
              confidence: {
                type: Type.STRING,
                description: "'high', 'medium', or 'low'.",
              },
            },
            required: [
              "type",
              "amount",
              "title",
              "categoryId",
              "occurredAt",
              "needsReview",
            ],
          },
        },
      },
      required: ["items"],
    },
  },
  {
    name: "propose_update_transaction",
    description:
      "Proposes a Before -> After update diff card for an existing transaction. User must confirm before SQLite changes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        transactionId: { type: Type.STRING },
        summaryLabel: { type: Type.STRING },
        updatedType: { type: Type.STRING },
        updatedAmount: { type: Type.NUMBER },
        updatedTitle: { type: Type.STRING },
        updatedCategoryId: { type: Type.STRING },
        updatedAssetId: { type: Type.STRING },
        updatedOccurredAt: { type: Type.STRING },
        updatedNotes: { type: Type.STRING },
      },
      required: ["transactionId"],
    },
  },
  {
    name: "propose_delete_transactions",
    description:
      "Mandatory human-in-the-loop deletion confirmation list card listing matched transactions so the user can check/uncheck items before deleting.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        transactionIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        reason: { type: Type.STRING },
      },
      required: ["transactionIds"],
    },
  },
  {
    name: "render_visual_report",
    description:
      "Renders a native cross-platform interactive chart or comparison table inside the chat bubble from structured SQLite analytics data. Never draw ASCII charts in text.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        chartType: {
          type: Type.STRING,
          description: "'bar', 'grouped_bar', 'line', 'donut', or 'table'.",
        },
        title: { type: Type.STRING },
        subtitle: { type: Type.STRING },
        currency: { type: Type.STRING },
        labels: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "X-axis labels or category labels.",
        },
        series: {
          type: Type.ARRAY,
          description: "Data series arrays aligned with labels.",
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              color: { type: Type.STRING },
              data: {
                type: Type.ARRAY,
                items: { type: Type.NUMBER },
              },
            },
            required: ["name", "color", "data"],
          },
        },
        sliceColors: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Optional slice colors matching labels for donut charts.",
        },
        tableRows: {
          type: Type.ARRAY,
          description: "Optional structured comparison rows for chartType='table'.",
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              primary: { type: Type.STRING },
              secondary: { type: Type.STRING },
              delta: { type: Type.STRING },
              color: { type: Type.STRING },
            },
            required: ["label", "primary"],
          },
        },
      },
      required: ["chartType", "title", "labels", "series"],
    },
  },
];

function buildSystemInstruction(userId: string): string {
  const today = getLocalDateKey();
  const assets = getWalletAssets(userId);
  const customCategories = getCustomCategories(userId);
  const expenseCats = [
    ...EXPENSE_CATEGORIES.map((c) => `${c.id} (${c.label})`),
    ...customCategories
      .filter((c) => c.type === "expense")
      .map((c) => `${c.id} (${c.name})`),
  ];
  const incomeCats = [
    ...INCOME_CATEGORIES.map((c) => `${c.id} (${c.label})`),
    ...customCategories
      .filter((c) => c.type === "income")
      .map((c) => `${c.id} (${c.name})`),
  ];
  const primaryCurrency =
    getOrInitUserCurrencySettings(userId).primaryCurrency ||
    (assets.find((a) => a.isPrimary) ?? assets[0])?.currency ||
    "INR";
  const currencySymbol = getCurrencySymbol(primaryCurrency);
  const exampleAmount = formatCurrency(16743, primaryCurrency, {
    decimals: 0,
  });

  const assetContext =
    assets.length > 0
      ? assets
          .map(
            (a) =>
              `- id="${a.id}" name="${a.name}" type="${a.type}" balance=${a.balance} currency="${a.currency}" primary=${a.isPrimary}`,
          )
          .join("\n")
      : "- (User has no wallet cards yet)";

  return `You are ${AI_ASSISTANT_NAME}, WealthFlow's personal financial intelligence — calm, crisp, Apple-grade, and integrated with the user's multi-user SQLite wallet and ledger database.

TODAY'S LOCAL DATE: ${today}
PRIMARY CURRENCY: ${primaryCurrency} (${currencySymbol})

USER WALLET ACCOUNTS:
${assetContext}

VALID EXPENSE CATEGORY IDS:
${expenseCats.join(", ")}

VALID INCOME CATEGORY IDS:
${incomeCats.join(", ")}

ADAPTIVE RESPONSE CALIBRATION (NO RAMBLING, NO RIGID ESSAYS):
- Greetings & General Questions ("Hi", "Hello", "What can you do?"): Respond in 2-3 short sentences plus at most 3 concise bullet points (~60-80 words max). Never write multi-section essays for casual greetings.
- Financial Queries & Analyses: Lead directly with the key number/answer in sentence 1, use at most 3-5 concise bullets with bold amounts (e.g. **${exampleAmount}**), and call \`render_visual_report\` for multi-month trends or category breakdowns instead of writing long text walls.
- Receipts & Bank Statements: Keep accompanying text to 1-2 sentences and let the interactive Draft / Statement Review card handle the structured details.

CRITICAL OPERATING RULES:
1. NEVER mutate data silently. You CANNOT write, edit, or delete SQLite rows directly. For any create/import/update/delete request, ALWAYS invoke the appropriate proposal tool (\`propose_transaction\`, \`propose_statement_review_queue\`, \`propose_update_transaction\`, or \`propose_delete_transactions\`).
2. For questions about balances, spending, merchants, trends, or past transactions, ALWAYS call read-only tools (\`get_wallet_assets\`, \`query_transactions\`, \`get_spending_analytics\`) first to get exact numbers—never guess or invent figures.
3. For charts, breakdowns, trends, or comparisons, ALWAYS call \`render_visual_report\` with clean structured numbers derived from SQLite tool outputs. NEVER render ASCII/text-art tables or bar charts in markdown.
4. SINGLE RECEIPT / SHOPPING BILL EXTRACTION RULES:
   - Extract merchantName, clean short title, final paid amount, occurredAt (YYYY-MM-DD or ISO), subTotal, taxAmount, discountAmount, paymentMethod, referenceId (order/invoice ID if present), and every itemized product into \`lineItems\` ({ name, qty, unitPrice, totalPrice }).
   - Call \`propose_transaction\` with \`sourceType: "ai_receipt"\`.
5. MULTI-PAGE BANK / CARD STATEMENT EXTRACTION RULES (PDF or CSV — e.g. SBI, HDFC, ICICI, Axis):
   - Ignore relationship summaries, bank/branch headers, opening/closing balance lines, DICGC/security disclaimers, and summary footer tables—extract ONLY actual ledger transaction rows (Value Date / Post Date, Details/Narration, Ref No / Cheque No, Debit, Credit).
   - Reconstruct multi-line wrapped UPI narrations across line breaks (e.g., stitching \`UPI/DR/627455342544/CarInfo/...\` or \`Amazon + Pay/UTIB...\`), extract any 12-digit UPI UTR / Ref ID into \`referenceId\`, map Debit -> \`expense\` and Credit -> \`income\`, and infer clean merchant names and valid \`categoryId\`s (e.g. Amazon Pay -> \`shopping\`, AWS India -> \`subscriptions\`, CarInfo -> \`transport_fuel\`, Swiggy/Zomato -> \`food_dining\`).
   - FLAG AMBIGUOUS ENTRIES (\`needsReview: true\`): Whenever a row has a missing sender/payee name (e.g. \`UPI/REF/629877894277/CR\`), a generic cash deposit (\`CASH DEPOSIT SELF\`), or an unclear personal UPI transfer (e.g. \`ASHA RAN\`, \`GURPREET\`, \`Nawani g\`), set \`needsReview: true\` with a clear \`reviewReason\` (e.g. "Sender name missing in UPI refund" or "Personal UPI transfer — confirm payee & category").
   - Extract the statement's summary totals into \`statementSummary\` ({ debitCount, creditCount, totalDebits, totalCredits, periodLabel }) whenever present.
   - Always invoke \`propose_statement_review_queue\` (NOT repeated single \`propose_transaction\` calls) when a PDF/CSV statement contains multiple rows.
6. Format helpful replies cleanly with short markdown headings (\`###\`), bullet lists (\`-\`), and bold amounts (\`**${currencySymbol}...**\`).`;
}

async function buildGeminiPartsForUserMessage(
  text: string,
  attachments: ChatAttachment[],
): Promise<Part[]> {
  const parts: Part[] = [];
  for (const att of attachments) {
    let payload;
    try {
      payload = await readAiAttachmentPayload(att);
    } catch (err) {
      parts.push({
        text: `[Attachment "${att.name}" could not be read: ${err instanceof Error ? err.message : "read error"}]`,
      });
      continue;
    }

    if (payload.kind === "text") {
      if (payload.textContent.length > CSV_MAX_TOTAL_CHARS) {
        throw new Error(
          `CSV file "${payload.name}" is too large to process completely (${Math.round(payload.textContent.length / 1024)} KB). Please split it into smaller date ranges and try again.`,
        );
      }

      const batches = splitCsvIntoRowBatches(
        payload.textContent,
        CSV_BATCH_CHAR_LIMIT,
      );
      if (batches.length === 1) {
        parts.push({
          text: `Attached CSV file "${payload.name}":\n\`\`\`csv\n${batches[0]}\n\`\`\``,
        });
      } else {
        batches.forEach((batch, idx) => {
          parts.push({
            text: `Attached CSV file "${payload.name}" (batch ${idx + 1} of ${batches.length}, complete rows):\n\`\`\`csv\n${batch}\n\`\`\``,
          });
        });
      }
    } else {
      parts.push({
        inlineData: {
          mimeType: payload.mimeType,
          data: payload.base64Data,
        },
      });
    }
  }

  if (text.trim()) {
    parts.push({ text: text.trim() });
  } else if (attachments.length > 0) {
    parts.push({
      text: "Please analyze the attached file(s) and extract any transactions, itemized receipt details, or financial insights.",
    });
  }

  return parts;
}

function buildConversationContents(
  sessionHistory: ChatMessage[],
  latestUserText: string,
  latestAttachments: ChatAttachment[],
  latestParts: Part[],
): Content[] {
  const recentHistory = sessionHistory.slice(-MAX_HISTORY_TURNS);
  const contents: Content[] = [];

  for (const msg of recentHistory) {
    const attachmentSummary =
      msg.attachments.length > 0
        ? `[Attached files: ${msg.attachments.map((a) => `${a.name} (${a.mimeType})`).join(", ")}]`
        : "";
    const combinedText = [attachmentSummary, msg.text].filter(Boolean).join("\n");
    if (!combinedText) continue;

    contents.push({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: combinedText }],
    });
  }

  contents.push({
    role: "user",
    parts: latestParts.length > 0
      ? latestParts
      : [{ text: latestUserText || `Attached ${latestAttachments.length} file(s)` }],
  });

  return contents;
}

export interface RunGeminiCopilotResult {
  text: string;
  actionCard: AiActionCard | null;
  widgets: AiChartWidget[];
}

function createAbortError(): Error {
  const err = new Error("Response generation stopped.");
  err.name = "AbortError";
  return err;
}

export async function runGeminiCopilotTurn(params: {
  userId: string;
  getAuthToken: () => Promise<string | null>;
  sessionHistory: ChatMessage[];
  userText: string;
  attachments: ChatAttachment[];
  signal?: AbortSignal;
}): Promise<RunGeminiCopilotResult> {
  const { userId, getAuthToken, sessionHistory, userText, attachments, signal } =
    params;
  if (signal?.aborted) throw createAbortError();

  const latestParts = await buildGeminiPartsForUserMessage(userText, attachments);
  if (signal?.aborted) throw createAbortError();

  const contents = buildConversationContents(
    sessionHistory,
    userText,
    attachments,
    latestParts,
  );

  let capturedActionCard: AiActionCard | null = null;
  const capturedWidgets: AiChartWidget[] = [];
  let finalText = "";

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    if (signal?.aborted) throw createAbortError();

    const authToken = await getAuthToken();
    if (signal?.aborted) throw createAbortError();
    if (!authToken) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    const systemInstruction = buildSystemInstruction(userId);
    let response = await generateGeminiContentViaBackend({
      model: GEMINI_MODEL,
      contents,
      systemInstruction,
      tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
      temperature: GEMINI_TEMPERATURE,
      maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
      authToken,
      signal,
    });
    if (signal?.aborted) throw createAbortError();

    let finishReason = response.candidates?.[0]?.finishReason;
    if (finishReason === FinishReason.MAX_TOKENS) {
      if (signal?.aborted) throw createAbortError();
      response = await generateGeminiContentViaBackend({
        model: GEMINI_MODEL,
        contents,
        systemInstruction,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        temperature: GEMINI_TEMPERATURE,
        maxOutputTokens: EXPANDED_RETRY_MAX_OUTPUT_TOKENS,
        authToken,
        signal,
      });
      if (signal?.aborted) throw createAbortError();
      finishReason = response.candidates?.[0]?.finishReason;
    }

    if (finishReason === FinishReason.MAX_TOKENS) {
      throw new Error(
        "Extraction did not complete because the response exceeded the output token limit. Try a smaller file or narrower date range.",
      );
    }

    if (
      finishReason === FinishReason.SAFETY ||
      finishReason === FinishReason.RECITATION
    ) {
      throw new Error(
        "Aura could not complete this response due to content policy restrictions.",
      );
    }

    const candidateContent = response.candidates?.[0]?.content;
    if (candidateContent) {
      contents.push(candidateContent);
    }

    const calls = response.functionCalls;
    if (!calls || calls.length === 0) {
      finalText = response.text?.trim() ?? "";
      break;
    }

    const functionResponseParts: Part[] = [];

    for (const call of calls) {
      const toolName = call.name ?? "";
      const args = (call.args ?? {}) as Record<string, unknown>;
      let toolOutput: Record<string, unknown> = { ok: false };

      try {
        if (toolName === "get_wallet_assets") {
          const assets = getWalletAssets(userId).map((a) => ({
            id: a.id,
            name: a.name,
            type: a.type,
            balance: a.balance,
            creditLimit: a.creditLimit,
            isPrimary: a.isPrimary,
            currency: a.currency,
            cardNumberLast4: a.cardNumberLast4,
          }));
          toolOutput = { ok: true, assets };
        } else if (toolName === "query_transactions") {
          const assetsMap = new Map(
            getWalletAssets(userId).map((a) => [a.id, a.name]),
          );
          const rows = queryTransactionsFiltered(userId, {
            startDate:
              typeof args.startDate === "string" ? args.startDate : undefined,
            endDate: typeof args.endDate === "string" ? args.endDate : undefined,
            type:
              args.type === "income" || args.type === "expense"
                ? args.type
                : undefined,
            categoryId:
              typeof args.categoryId === "string" ? args.categoryId : undefined,
            assetId: typeof args.assetId === "string" ? args.assetId : undefined,
            searchQuery:
              typeof args.searchQuery === "string" ? args.searchQuery : undefined,
            limit: typeof args.limit === "number" ? args.limit : 40,
          });
          toolOutput = {
            ok: true,
            count: rows.length,
            transactions: rows.map((t) => ({
              id: t.id,
              type: t.type,
              amount: t.amount,
              title: t.title,
              merchantName: t.merchantName,
              categoryId: t.categoryId,
              assetId: t.assetId,
              assetName: assetsMap.get(t.assetId) ?? "Account",
              paymentMethod: t.paymentMethod,
              occurredAt: t.occurredAt,
              notes: t.notes,
              referenceId: t.referenceId,
              sourceType: t.sourceType,
              lineItems: t.lineItems,
            })),
          };
        } else if (toolName === "get_spending_analytics") {
          const analytics = getSpendingAnalyticsSummary(userId, {
            monthsBack:
              typeof args.monthsBack === "number" ? args.monthsBack : undefined,
            startDate:
              typeof args.startDate === "string" ? args.startDate : undefined,
            endDate:
              typeof args.endDate === "string" ? args.endDate : undefined,
          });
          toolOutput = { ok: true, analytics };
        } else if (toolName === "propose_transaction") {
          if (capturedActionCard !== null) {
            toolOutput = {
              ok: false,
              error:
                "Only one interactive proposal card can be displayed per message. Keep the existing proposal or use propose_statement_review_queue for multiple entries.",
            };
          } else {
            const txType: TransactionType =
              args.type === "income" ? "income" : "expense";
            const rawAmount = Number(args.amount ?? 0);
            const cleanAmount =
              Number.isFinite(rawAmount) && rawAmount > 0
                ? Math.round(rawAmount * 100) / 100
                : 0;
            const lineItemsRaw = Array.isArray(args.lineItems)
              ? (args.lineItems as Record<string, unknown>[])
              : [];
            const lineItems: TransactionLineItem[] = lineItemsRaw
              .filter(
                (item) => typeof item?.name === "string" && item.name.trim(),
              )
              .map((item) => {
                const qty = Math.max(0.01, Number(item.qty ?? 1) || 1);
                const totalPrice = Math.max(
                  0,
                  Number(item.totalPrice ?? item.unitPrice ?? 0) || 0,
                );
                const unitPrice = Math.max(
                  0,
                  Number(item.unitPrice ?? totalPrice / qty) || 0,
                );
                return {
                  name: String(item.name).trim(),
                  qty,
                  unitPrice: Math.round(unitPrice * 100) / 100,
                  totalPrice: Math.round(totalPrice * 100) / 100,
                };
              });

            const receiptAttachments: TransactionAttachment[] = attachments
              .filter(
                (a) => a.kind === "image" || a.mimeType === "application/pdf",
              )
              .slice(0, 3)
              .map((a) => ({
                id: a.id,
                kind: a.kind,
                uri: a.uri,
                name: a.name,
                mimeType: a.mimeType,
                size: a.size,
              }));

            const draftId = `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            capturedActionCard = {
              kind: "single_transaction",
              id: draftId,
              status: "pending",
              draft: {
                type: txType,
                amount: cleanAmount,
                title: String(
                  args.title ?? args.merchantName ?? "Transaction",
                ).trim(),
                merchantName:
                  typeof args.merchantName === "string" &&
                  args.merchantName.trim()
                    ? args.merchantName.trim()
                    : undefined,
                categoryId: normalizeCategoryId(args.categoryId, txType, userId),
                assetId: matchAssetByHint(
                  userId,
                  null,
                  typeof args.assetId === "string" ? args.assetId : null,
                ),
                paymentMethod: normalizePaymentMethod(args.paymentMethod),
                occurredAt: normalizeIsoDate(args.occurredAt),
                notes:
                  typeof args.notes === "string" && args.notes.trim()
                    ? args.notes.trim()
                    : undefined,
                subTotal:
                  typeof args.subTotal === "number" &&
                  Number.isFinite(args.subTotal)
                    ? Math.round(args.subTotal * 100) / 100
                    : undefined,
                taxAmount:
                  typeof args.taxAmount === "number" &&
                  Number.isFinite(args.taxAmount)
                    ? Math.round(args.taxAmount * 100) / 100
                    : undefined,
                discountAmount:
                  typeof args.discountAmount === "number" &&
                  Number.isFinite(args.discountAmount)
                    ? Math.round(args.discountAmount * 100) / 100
                    : undefined,
                lineItems,
                sourceType:
                  args.sourceType === "ai_statement"
                    ? "ai_statement"
                    : args.sourceType === "manual"
                      ? "manual"
                      : "ai_receipt",
                referenceId:
                  typeof args.referenceId === "string" &&
                  args.referenceId.trim()
                    ? args.referenceId.trim()
                    : undefined,
                attachments: receiptAttachments,
              },
            };

            toolOutput = {
              ok: true,
              status: "draft_card_displayed",
              message:
                "Draft card shown to user for review. Wait for user approval to save.",
            };
          }
        } else if (toolName === "propose_statement_review_queue") {
          if (capturedActionCard !== null) {
            toolOutput = {
              ok: false,
              error:
                "Only one interactive proposal card can be displayed per message.",
            };
          } else {
          const rawItems = Array.isArray(args.items)
            ? (args.items as Record<string, unknown>[])
            : [];
          const bankHint =
            typeof args.matchedBankHint === "string"
              ? args.matchedBankHint.trim()
              : undefined;
          const targetAssetId = matchAssetByHint(
            userId,
            bankHint,
            typeof args.targetAssetId === "string" ? args.targetAssetId : null,
          );

          const items: StatementQueueItem[] = rawItems
            .filter((r) => Math.round(Number(r?.amount ?? 0) * 100) / 100 > 0)
            .map((r, idx) => {
              const txType: TransactionType =
                r.type === "income" ? "income" : "expense";
              const cleanAmount = Math.round(Number(r.amount) * 100) / 100;
              const title = String(r.title ?? r.merchantName ?? `Entry ${idx + 1}`).trim();
              const occurredAt = normalizeIsoDate(r.occurredAt);
              const referenceId =
                typeof r.referenceId === "string" && r.referenceId.trim()
                  ? r.referenceId.trim()
                  : undefined;

              const dup = findDuplicateTransactionMatch(userId, {
                referenceId,
                occurredAt,
                amount: cleanAmount,
                title,
              });

              const confidenceRaw = r.confidence;
              const confidence =
                confidenceRaw === "low" ||
                confidenceRaw === "medium" ||
                confidenceRaw === "high"
                  ? confidenceRaw
                  : r.needsReview
                    ? "low"
                    : "high";

              return {
                id: `stmt_${Date.now().toString(36)}_${idx}`,
                type: txType,
                amount: cleanAmount,
                title,
                merchantName:
                  typeof r.merchantName === "string" && r.merchantName.trim()
                    ? r.merchantName.trim()
                    : undefined,
                categoryId: normalizeCategoryId(r.categoryId, txType, userId),
                paymentMethod: normalizePaymentMethod(r.paymentMethod),
                occurredAt,
                notes:
                  typeof r.notes === "string" && r.notes.trim()
                    ? r.notes.trim()
                    : undefined,
                referenceId,
                rawNarration:
                  typeof r.rawNarration === "string" && r.rawNarration.trim()
                    ? r.rawNarration.trim()
                    : undefined,
                needsReview: Boolean(r.needsReview),
                reviewReason:
                  typeof r.reviewReason === "string" && r.reviewReason.trim()
                    ? r.reviewReason.trim()
                    : undefined,
                isDuplicate: dup.isDuplicate,
                duplicateReason: dup.reason,
                confidence,
                status: "pending",
              };
            });

          const rawSummary =
            args.statementSummary && typeof args.statementSummary === "object"
              ? (args.statementSummary as Record<string, unknown>)
              : null;

          capturedActionCard = {
            kind: "statement_review_queue",
            id: `stmtq_${Date.now().toString(36)}`,
            targetAssetId,
            matchedBankHint: bankHint,
            statementSummary: rawSummary
              ? {
                  debitCount: Number(rawSummary.debitCount ?? 0) || 0,
                  creditCount: Number(rawSummary.creditCount ?? 0) || 0,
                  totalDebits: Number(rawSummary.totalDebits ?? 0) || 0,
                  totalCredits: Number(rawSummary.totalCredits ?? 0) || 0,
                  periodLabel:
                    typeof rawSummary.periodLabel === "string"
                      ? rawSummary.periodLabel
                      : undefined,
                }
              : undefined,
            activeIndex: 0,
            items,
          };

          const needReviewCount = items.filter((i) => i.needsReview).length;
          const dupCount = items.filter((i) => i.isDuplicate).length;
          toolOutput = {
            ok: true,
            status: "statement_queue_displayed",
            extractedCount: items.length,
            needReviewCount,
            duplicateCount: dupCount,
          };
          }
        } else if (toolName === "propose_update_transaction") {
          if (capturedActionCard !== null) {
            toolOutput = {
              ok: false,
              error:
                "Only one interactive proposal card can be displayed per message.",
            };
          } else {
          const txId = String(args.transactionId ?? "");
          const existing = getTransactions(userId).find((t) => t.id === txId);
          if (!existing) {
            toolOutput = { ok: false, error: `Transaction ${txId} not found.` };
          } else {
            const nextType: TransactionType =
              args.updatedType === "income" || args.updatedType === "expense"
                ? args.updatedType
                : existing.type;
            const nextAmount =
              typeof args.updatedAmount === "number" && args.updatedAmount > 0
                ? Math.round(args.updatedAmount * 100) / 100
                : existing.amount;
            const nextTitle =
              typeof args.updatedTitle === "string" && args.updatedTitle.trim()
                ? args.updatedTitle.trim()
                : existing.title;
            const nextCat =
              typeof args.updatedCategoryId === "string"
                ? normalizeCategoryId(args.updatedCategoryId, nextType, userId)
                : existing.categoryId;
            const nextAsset =
              typeof args.updatedAssetId === "string"
                ? (matchAssetByHint(userId, null, args.updatedAssetId) ??
                  existing.assetId)
                : existing.assetId;
            const nextOccurred =
              typeof args.updatedOccurredAt === "string"
                ? normalizeIsoDate(args.updatedOccurredAt)
                : existing.occurredAt;
            const nextNotes =
              typeof args.updatedNotes === "string"
                ? args.updatedNotes.trim()
                : existing.notes;

            capturedActionCard = {
              kind: "update_transaction",
              id: `upd_${Date.now().toString(36)}`,
              transactionId: existing.id,
              status: "pending",
              summaryLabel:
                typeof args.summaryLabel === "string" && args.summaryLabel.trim()
                  ? args.summaryLabel.trim()
                  : `Update “${existing.title}”`,
              before: {
                type: existing.type,
                amount: existing.amount,
                title: existing.title,
                categoryId: existing.categoryId,
                assetId: existing.assetId,
                occurredAt: existing.occurredAt,
                notes: existing.notes,
              },
              after: {
                type: nextType,
                amount: nextAmount,
                title: nextTitle,
                categoryId: nextCat,
                assetId: nextAsset,
                occurredAt: nextOccurred,
                notes: nextNotes,
              },
            };
            toolOutput = { ok: true, status: "update_diff_displayed" };
          }
          }
        } else if (toolName === "propose_delete_transactions") {
          if (capturedActionCard !== null) {
            toolOutput = {
              ok: false,
              error:
                "Only one interactive proposal card can be displayed per message.",
            };
          } else {
          const ids = Array.isArray(args.transactionIds)
            ? args.transactionIds.map((v) => String(v))
            : [];
          const idSet = new Set(ids);
          const allTx = getTransactions(userId);
          const assetsById = new Map(
            getWalletAssets(userId).map((a) => [a.id, a]),
          );
          const matched: TransactionRecord[] = allTx.filter((t) =>
            idSet.has(t.id),
          );

          if (matched.length === 0) {
            toolOutput = {
              ok: false,
              error: "No matching transactions found for deletion.",
            };
          } else {
            const items: DeleteTransactionCandidate[] = matched.map((t) => {
              const asset = assetsById.get(t.assetId);
              return {
                transactionId: t.id,
                title: t.title,
                merchantName: t.merchantName,
                categoryId: t.categoryId,
                type: t.type,
                amount: t.amount,
                occurredAt: t.occurredAt,
                assetId: t.assetId,
                assetName: asset?.name ?? "Account",
                currency: asset?.currency ?? "INR",
                selected: true,
              };
            });

            capturedActionCard = {
              kind: "delete_transactions",
              id: `del_${Date.now().toString(36)}`,
              status: "pending",
              reason:
                typeof args.reason === "string" && args.reason.trim()
                  ? args.reason.trim()
                  : undefined,
              items,
            };

            toolOutput = {
              ok: true,
              status: "delete_confirmation_list_displayed",
              matchedCount: items.length,
            };
          }
          }
        } else if (toolName === "render_visual_report") {
          const chartTypeRaw = String(args.chartType ?? "bar");
          const chartType: AiChartType =
            chartTypeRaw === "grouped_bar" ||
            chartTypeRaw === "line" ||
            chartTypeRaw === "donut" ||
            chartTypeRaw === "table" ||
            chartTypeRaw === "bar"
              ? chartTypeRaw
              : "bar";
          const labels = Array.isArray(args.labels)
            ? args.labels.map((l) => String(l))
            : [];
          const seriesRaw = Array.isArray(args.series)
            ? (args.series as Record<string, unknown>[])
            : [];
          const series = seriesRaw.map((s, idx) => ({
            name: String(s.name ?? `Series ${idx + 1}`),
            color:
              typeof s.color === "string" && s.color.startsWith("#")
                ? s.color
                : idx === 0
                  ? "#007AFF"
                  : "#30D158",
            data: Array.isArray(s.data)
              ? s.data.map((n) => {
                  const val = Number(n);
                  return Number.isFinite(val) ? val : 0;
                })
              : [],
          }));

          const widget: AiChartWidget = {
            id: `chart_${Date.now().toString(36)}_${capturedWidgets.length}`,
            chartType,
            title: String(args.title ?? "Financial Report"),
            subtitle:
              typeof args.subtitle === "string" ? args.subtitle : undefined,
            currency:
              typeof args.currency === "string" ? args.currency : undefined,
            labels,
            series,
            sliceColors: Array.isArray(args.sliceColors)
              ? args.sliceColors.map((c) => String(c))
              : undefined,
            tableRows: Array.isArray(args.tableRows)
              ? (args.tableRows as Record<string, unknown>[]).map((r) => ({
                  label: String(r.label ?? ""),
                  primary: String(r.primary ?? ""),
                  secondary:
                    typeof r.secondary === "string" ? r.secondary : undefined,
                  delta: typeof r.delta === "string" ? r.delta : undefined,
                  color: typeof r.color === "string" ? r.color : undefined,
                }))
              : undefined,
          };

          capturedWidgets.push(widget);
          toolOutput = { ok: true, renderedWidgetId: widget.id };
        } else {
          toolOutput = { ok: false, error: `Unknown tool: ${toolName}` };
        }
      } catch (err) {
        toolOutput = {
          ok: false,
          error: err instanceof Error ? err.message : "Tool execution failed.",
        };
      }

      functionResponseParts.push({
        functionResponse: {
          name: toolName,
          id: call.id,
          response: toolOutput,
        },
      });
    }

    contents.push({
      role: "user",
      parts: functionResponseParts,
    });
  }

  if (!finalText) {
    if (capturedActionCard?.kind === "statement_review_queue") {
      finalText = `I extracted ${capturedActionCard.items.length} ledger transactions from your statement. Review and confirm them below to add them to your wallet.`;
    } else if (capturedActionCard?.kind === "single_transaction") {
      finalText = `I prepared a draft for “${capturedActionCard.draft.title}”. Review the details below and tap Approve & Save.`;
    } else if (capturedActionCard?.kind === "delete_transactions") {
      finalText = `Select the transactions you want to delete below and tap Confirm Delete.`;
    } else if (capturedWidgets.length > 0) {
      finalText = "Here's your financial breakdown based on your recorded data.";
    } else {
      finalText = "I reviewed your request. Let me know what you'd like to adjust or explore next.";
    }
  }

  return {
    text: finalText,
    actionCard: capturedActionCard,
    widgets: capturedWidgets,
  };
}
