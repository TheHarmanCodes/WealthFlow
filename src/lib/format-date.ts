import type { TransactionRecord } from "@/db/database";

const MS_PER_DAY = 86_400_000;

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getLocalDayDiff(isoOrDate: string | Date): number | null {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  const startTx = startOfLocalDay(d);
  const startToday = startOfLocalDay(now);
  return Math.round((startToday.getTime() - startTx.getTime()) / MS_PER_DAY);
}

/**
 * Formats transaction timestamps smartly:
 * - Today
 * - Yesterday
 * - 2 days ago .. 6 days ago
 * - Last week (7..13 days ago)
 * - Dec 9, 2026 (older or future)
 * Optionally appends `, h:mm AM/PM` when `includeTime` is true.
 */
export function formatSmartTransactionDate(
  isoDate: string,
  includeTime = false,
): string {
  const txDate = new Date(isoDate);
  if (Number.isNaN(txDate.getTime())) return isoDate;

  const dayDiff = getLocalDayDiff(txDate);
  let datePart: string;

  if (dayDiff === 0) {
    datePart = "Today";
  } else if (dayDiff === 1) {
    datePart = "Yesterday";
  } else if (dayDiff !== null && dayDiff >= 2 && dayDiff <= 6) {
    datePart = `${dayDiff} days ago`;
  } else if (dayDiff !== null && dayDiff >= 7 && dayDiff <= 13) {
    datePart = "Last week";
  } else {
    datePart = txDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  if (!includeTime) {
    return datePart;
  }

  const timeStr = txDate.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart}, ${timeStr}`;
}

export interface TransactionDateSection {
  key: string;
  label: string;
  data: TransactionRecord[];
  spentTotal: number;
  incomeTotal: number;
  netTotal: number;
}

export function getTransactionDateBucket(isoDate: string): {
  key: string;
  label: string;
} {
  const dayDiff = getLocalDayDiff(isoDate);
  if (dayDiff === 0) return { key: "today", label: "Today" };
  if (dayDiff === 1) return { key: "yesterday", label: "Yesterday" };
  if (dayDiff !== null && dayDiff >= 2 && dayDiff <= 6) {
    return { key: `days_${dayDiff}`, label: `${dayDiff} days ago` };
  }
  if (dayDiff !== null && dayDiff >= 7 && dayDiff <= 13) {
    return { key: "last_week", label: "Last week" };
  }
  return { key: "earlier", label: "Earlier" };
}

export function groupTransactionsByDate(
  transactions: readonly TransactionRecord[],
): TransactionDateSection[] {
  const sections: TransactionDateSection[] = [];
  const sectionMap = new Map<string, TransactionDateSection>();

  for (const tx of transactions) {
    const bucket = getTransactionDateBucket(tx.occurredAt);
    let section = sectionMap.get(bucket.key);
    if (!section) {
      section = {
        key: bucket.key,
        label: bucket.label,
        data: [],
        spentTotal: 0,
        incomeTotal: 0,
        netTotal: 0,
      };
      sectionMap.set(bucket.key, section);
      sections.push(section);
    }

    section.data.push(tx);
    if (tx.type === "expense") {
      section.spentTotal = Math.round((section.spentTotal + tx.amount) * 100) / 100;
      section.netTotal = Math.round((section.netTotal - tx.amount) * 100) / 100;
    } else {
      section.incomeTotal = Math.round((section.incomeTotal + tx.amount) * 100) / 100;
      section.netTotal = Math.round((section.netTotal + tx.amount) * 100) / 100;
    }
  }

  return sections;
}
