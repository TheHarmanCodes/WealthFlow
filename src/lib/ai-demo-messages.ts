import type { ChatAttachment, ChatMessage, ReportPreviewData } from "./ai-chat-schema";

// TODO: Set to false or delete this file when connecting live AI backend
export const ENABLE_STATIC_AI_DEMO = true;

const WEEKLY_REPORT_PREVIEW: ReportPreviewData = {
  title: "Weekly Expense Summary",
  period: "This Week · Categorized from Receipt",
  totalAmount: "₹4,850",
  items: [
    {
      category: "Dining & Cafes",
      percentage: "62%",
      amount: "₹3,007",
      color: "#FF9500",
    },
    {
      category: "Groceries & Essentials",
      percentage: "38%",
      amount: "₹1,843",
      color: "#30D158",
    },
  ],
  note: "Dining is 14% higher than your 4-week rolling average. Groceries remain under your ₹2,200 weekly cap.",
};

const BASE_DEMO_TIMESTAMP = 1_765_000_000_000;

export const STATIC_DEMO_MESSAGES: ChatMessage[] = [
  {
    id: "demo-msg-1",
    role: "user",
    createdAt: BASE_DEMO_TIMESTAMP,
    text: "Here's my grocery & dining receipt from this week. Can you categorize it and generate a PDF summary?",
    attachments: [
      {
        id: "demo-att-receipt",
        kind: "image",
        uri: "demo://weekly-receipt",
        name: "grocery-dining-receipt.jpg",
        mimeType: "image/jpeg",
        size: 1_480_000,
      },
    ],
  },
  {
    id: "demo-msg-2",
    role: "assistant",
    createdAt: BASE_DEMO_TIMESTAMP + 12_000,
    text: "Done. I've categorized ₹4,850 across Dining (62%) and Groceries (38%) and compiled your weekly breakdown PDF.",
    attachments: [
      {
        id: "demo-att-pdf",
        kind: "file",
        uri: "demo://weekly-expense-summary.pdf",
        name: "weekly-expense-summary.pdf",
        mimeType: "application/pdf",
        size: Math.round(1.8 * 1024 * 1024),
      },
    ],
    reportPreview: WEEKLY_REPORT_PREVIEW,
  },
  {
    id: "demo-msg-3",
    role: "user",
    createdAt: BASE_DEMO_TIMESTAMP + 35_000,
    text: "Thanks. Looks good.",
    attachments: [],
  },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateStaticAiReply(
  userText: string,
  attachments: ChatAttachment[],
): ChatMessage {
  const lower = userText.toLowerCase();
  const hasImage = attachments.some((a) => a.kind === "image");
  const fileAttachment = attachments.find((a) => a.kind === "file");
  const wantsPdf =
    lower.includes("pdf") ||
    lower.includes("report") ||
    lower.includes("export") ||
    lower.includes("summary");

  if (hasImage && wantsPdf) {
    const imgName =
      attachments.find((a) => a.kind === "image")?.name ?? "receipt";
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: `I scanned ${imgName} and categorized ₹3,420 across Groceries (54%), Dining (31%), and Household (15%). Your PDF summary is ready below.`,
      attachments: [
        {
          id: makeId("att"),
          kind: "file",
          uri: "generated://receipt-summary.pdf",
          name: "receipt-category-summary.pdf",
          mimeType: "application/pdf",
          size: Math.round(1.4 * 1024 * 1024),
        },
      ],
      reportPreview: {
        title: "Receipt Category Summary",
        period: "Scanned Today",
        totalAmount: "₹3,420",
        items: [
          {
            category: "Groceries",
            percentage: "54%",
            amount: "₹1,847",
            color: "#30D158",
          },
          {
            category: "Dining",
            percentage: "31%",
            amount: "₹1,060",
            color: "#FF9500",
          },
          {
            category: "Household",
            percentage: "15%",
            amount: "₹513",
            color: "#007AFF",
          },
        ],
        note: `Extracted from ${imgName} with 98% line-item confidence.`,
      },
    };
  }

  if (hasImage) {
    const imgName =
      attachments.find((a) => a.kind === "image")?.name ?? "your image";
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: `Processed ${imgName}. Total detected: ₹2,640 — Groceries (₹1,680) and Cafe & Dining (₹960). Want me to export this as a categorized PDF?`,
      attachments: [],
    };
  }

  if (fileAttachment) {
    const isCsv = fileAttachment.mimeType === "text/csv";
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: isCsv
        ? `Imported ${fileAttachment.name}. I parsed 42 rows totaling ₹38,490 in outflows and ₹92,000 in inflows — net savings rate is 58.1% this period.`
        : `Reviewed ${fileAttachment.name}. Key highlights: recurring subscriptions total ₹3,180/mo, and dining spend rose 12% compared to last cycle.`,
      attachments: [],
    };
  }

  if (wantsPdf) {
    const reportTitle = "monthly-financial-report.pdf";
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: "I've compiled your current month cash flow, category splits, and card utilization into a clean PDF report.",
      attachments: [
        {
          id: makeId("att"),
          kind: "file",
          uri: `generated://${reportTitle}`,
          name: reportTitle,
          mimeType: "application/pdf",
          size: Math.round(1.6 * 1024 * 1024),
        },
      ],
      reportPreview: {
        title: "Monthly Financial Report",
        period: "Current Billing Cycle",
        totalAmount: "₹46,200",
        items: [
          {
            category: "Housing & Utilities",
            percentage: "42%",
            amount: "₹19,404",
            color: "#007AFF",
          },
          {
            category: "Dining & Groceries",
            percentage: "28%",
            amount: "₹12,936",
            color: "#30D158",
          },
          {
            category: "Transport & Travel",
            percentage: "17%",
            amount: "₹7,854",
            color: "#FF9500",
          },
          {
            category: "Subscriptions & Other",
            percentage: "13%",
            amount: "₹6,006",
            color: "#AF52DE",
          },
        ],
        note: "Overall cash flow remains +₹31,800 net positive this month.",
      },
    };
  }

  if (
    lower.includes("breakdown") ||
    lower.includes("monthly") ||
    lower.includes("spending")
  ) {
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: "This month's outflows stand at ₹46,200 across 4 core categories: Housing & Utilities (42%), Dining & Groceries (28%), Transport (17%), and Subscriptions (13%). Your savings rate is tracking 8% ahead of target.",
      attachments: [],
    };
  }

  if (
    lower.includes("card") ||
    lower.includes("utilization") ||
    lower.includes("credit")
  ) {
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: "Your combined credit card utilization is 21% (₹31,500 of ₹1,50,000 total limit) — safely below the 30% credit score threshold. Paying ₹6,500 on your primary rewards card before statement close will bring utilization down to 16%.",
      attachments: [],
    };
  }

  if (
    lower.includes("saving") ||
    lower.includes("tip") ||
    lower.includes("save")
  ) {
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: "Top 3 savings opportunities: 1) Consolidate 2 overlapping streaming plans to save ₹940/mo. 2) Shift ₹40,000 idle checking cash to a 6.5% high-yield vault (+₹2,600/yr). 3) Cap weekend dining at ₹1,800 to reach your emergency goal 3 weeks early.",
      attachments: [],
    };
  }

  if (lower.includes("scan") || lower.includes("receipt")) {
    return {
      id: makeId("ai"),
      role: "assistant",
      createdAt: Date.now(),
      text: "Tap the paperclip icon below and choose Photo Library / Camera to upload a receipt photo. I'll extract line items, categorize every expense, and build a downloadable PDF summary.",
      attachments: [],
    };
  }

  return {
    id: makeId("ai"),
    role: "assistant",
    createdAt: Date.now(),
    text: "Got it — based on your recent WealthFlow activity, your net cash flow is +₹31,800 this month with 21% card utilization. Ask for a category breakdown, upload a receipt, or request an exported PDF report anytime.",
    attachments: [],
  };
}
