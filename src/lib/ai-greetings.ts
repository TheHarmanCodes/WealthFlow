export const AI_ASSISTANT_NAME = "Leo";

export interface AiQuickPrompt {
  id: string;
  label: string;
  prompt: string;
  iconName:
    | "Receipt"
    | "FileSpreadsheet"
    | "TrendingUp"
    | "PieChart"
    | "ListFilter";
  requiresAttachment?: "image" | "document";
}

export const INITIAL_AI_GREETINGS: readonly string[] = [
  "Hi, I'm Leo — what would you like to log or analyze today?",
  "Snap a receipt, upload a bank statement, or ask Leo about your spending.",
  "Leo is ready. Let's review your cards, bills, or monthly trends.",
  "Want a spending breakdown, a chart, or help importing a statement?",
  "Share a shopping bill or CSV/PDF statement and Leo will organize it.",
  "Ask Leo about your cashflow, top merchants, or recent transactions.",
  "Need to log an itemized bill or spot recurring charges? Ask Leo.",
] as const;

export function pickInitialAiGreeting(seed?: string): string {
  if (!seed) {
    return INITIAL_AI_GREETINGS[0];
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return INITIAL_AI_GREETINGS[hash % INITIAL_AI_GREETINGS.length];
}

export const AI_QUICK_PROMPTS: readonly AiQuickPrompt[] = [
  {
    id: "scan-shopping-bill",
    label: "Scan Shopping Bill",
    prompt:
      "I'd like to scan a shopping bill or receipt and log the itemized expense.",
    iconName: "Receipt",
    requiresAttachment: "image",
  },
  {
    id: "import-bank-statement",
    label: "Import Bank Statement",
    prompt:
      "I'd like to upload a PDF or CSV bank statement to extract and review transactions.",
    iconName: "FileSpreadsheet",
    requiresAttachment: "document",
  },
  {
    id: "last-6-months-analysis",
    label: "Last 6 Months Analysis",
    prompt:
      "Analyze my income and spending over the last 6 months and show a chart.",
    iconName: "TrendingUp",
  },
  {
    id: "top-spending-categories",
    label: "Top Spending Categories",
    prompt:
      "Show my top spending categories this month with a donut chart breakdown.",
    iconName: "PieChart",
  },
  {
    id: "review-recent-transactions",
    label: "Review Recent Transactions",
    prompt:
      "Review my most recent transactions and highlight anything unusual.",
    iconName: "ListFilter",
  },
] as const;
