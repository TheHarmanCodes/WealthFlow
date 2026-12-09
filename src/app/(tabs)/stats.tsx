import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import React, { useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Briefcase,
  Calendar,
  Car,
  Download,
  Film,
  HeartPulse,
  Home,
  ShoppingBag,
  Utensils,
  Zap,
} from "lucide-react-native";
import {
  DateRangeDropdown,
  formatDateRangeLabel,
  startOfDay,
  type DateRange,
} from "@/components/navigation/date-range-dropdown";
import {
  HEADER_TOP_MARGIN,
  type HeaderMenuItem,
} from "@/components/navigation/dynamic-screen-header";
import { TabScreenWrapper } from "@/components/navigation/tab-screen-wrapper";
import { renderHtmlToScopedPdf } from "@/lib/backup-codes-pdf";
import { getCategoryById } from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import { formatMoney } from "@/lib/wallet-constants";

const categories = [
  { name: "Housing & Rent", amount: "$1,850.00", percentage: "38%", icon: Home, color: "#007AFF" },
  { name: "Food & Dining", amount: "$640.20", percentage: "13%", icon: Utensils, color: "#FF9500" },
  { name: "Groceries", amount: "$520.10", percentage: "11%", icon: ShoppingBag, color: "#30D158" },
  { name: "Transportation", amount: "$380.00", percentage: "8%", icon: Car, color: "#5856D6" },
  { name: "Entertainment", amount: "$240.50", percentage: "5%", icon: Film, color: "#AF52DE" },
  { name: "Healthcare & Gym", amount: "$195.00", percentage: "4%", icon: HeartPulse, color: "#FF2D55" },
  { name: "Business & Work", amount: "$160.00", percentage: "3%", icon: Briefcase, color: "#00C7BE" },
  { name: "Utilities & Bills", amount: "$210.00", percentage: "4%", icon: Zap, color: "#FFCC00" },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function StatsScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;
  const blurTargetRef = useRef<View | null>(null);

  const { transactions, customCategories, displayCurrency } = useFinanceStore();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const today = startOfDay(new Date());
    return {
      start: new Date(today.getFullYear(), today.getMonth(), 1),
      end: today,
      isAllTime: false,
    };
  });

  const handleExportStatement = async () => {
    const startMs = startOfDay(dateRange.start).getTime();
    const endMs = startOfDay(dateRange.end).getTime() + 86_399_999;
    const scoped = dateRange.isAllTime
      ? transactions
      : transactions.filter((tx) => {
          const ms = new Date(tx.occurredAt).getTime();
          return ms >= startMs && ms <= endMs;
        });

    const periodLabel = formatDateRangeLabel(dateRange);
    const totalSpent = scoped
      .filter((t) => t.type === "expense")
      .reduce((s, t) => s + t.amount, 0);
    const totalIncome = scoped
      .filter((t) => t.type === "income")
      .reduce((s, t) => s + t.amount, 0);

    const rowsHtml = scoped
      .map((tx) => {
        const cat = getCategoryById(tx.categoryId, tx.type, customCategories);
        const dateStr = new Date(tx.occurredAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        const sign = tx.type === "income" ? "+" : "-";
        return `<tr>
          <td>${escapeHtml(dateStr)}</td>
          <td>${escapeHtml(tx.title)}</td>
          <td>${escapeHtml(cat.label)}</td>
          <td style="text-align:right;font-weight:600;color:${tx.type === "income" ? "#16A34A" : "#DC2626"};">${sign}${escapeHtml(formatMoney(tx.amount, displayCurrency))}</td>
        </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 32px; color: #111827; }
    h1 { font-size: 22px; margin-bottom: 4px; }
    .sub { color: #6E6E73; font-size: 13px; margin-bottom: 20px; }
    .summary { display: flex; gap: 24px; margin-bottom: 24px; }
    .card { background: #F2F2F7; padding: 12px 16px; border-radius: 12px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #E5E7EB; text-align: left; font-size: 13px; }
    th { color: #6E6E73; font-size: 11px; text-transform: uppercase; }
  </style>
</head>
<body>
  <h1>WealthFlow Statement</h1>
  <div class="sub">Period: ${escapeHtml(periodLabel)} · ${scoped.length} transactions</div>
  <div class="summary">
    <div class="card"><strong>Total Spent:</strong> ${escapeHtml(formatMoney(totalSpent, displayCurrency))}</div>
    <div class="card"><strong>Total Income:</strong> ${escapeHtml(formatMoney(totalIncome, displayCurrency))}</div>
  </div>
  ${
    rowsHtml
      ? `<table><thead><tr><th>Date</th><th>Title</th><th>Category</th><th style="text-align:right;">Amount</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
      : `<p>No transactions recorded in this period.</p>`
  }
</body>
</html>`;

    try {
      if (Platform.OS === "web") {
        await Print.printAsync({ html });
        return;
      }
      const pdfUri = await renderHtmlToScopedPdf(
        html,
        `wealthflow-statement-${Date.now()}.pdf`,
      );
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(pdfUri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
          dialogTitle: "Export WealthFlow Statement",
        });
      } else {
        await Print.printAsync({ html });
      }
    } catch {
      // Ignore user cancel
    }
  };

  const iconColor = isDark ? "#FFFFFF" : "#000000";
  const statsMenuItems: HeaderMenuItem[] = useMemo(
    () => [
      {
        id: "date-range",
        label: "Date Range Filter",
        icon: <Calendar size={15} color={iconColor} strokeWidth={2} />,
        onPress: () => setCalendarOpen(true),
      },
      {
        id: "export",
        label: "Export Statement",
        icon: <Download size={15} color={iconColor} strokeWidth={2} />,
        onPress: () => void handleExportStatement(),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [iconColor, dateRange, transactions, customCategories, displayCurrency],
  );

  return (
    <TabScreenWrapper
      title="Stats"
      blurTargetRefOverride={blurTargetRef}
      menuItems={statsMenuItems}
      overlay={
        <DateRangeDropdown
          visible={calendarOpen}
          value={dateRange}
          blurTarget={blurTargetRef}
          topOffset={headerTop + 62}
          onApply={setDateRange}
          onClose={() => setCalendarOpen(false)}
        />
      }
    >
      {/* Monthly Summary Card */}
      <View
        style={[
          styles.summaryCard,
          {
            backgroundColor: isDark ? "#16181F" : "#FFFFFF",
            borderColor: isDark ? "rgba(255,255,255,0.08)" : "#E5E7EB",
          },
        ]}
      >
        <Text style={[styles.subLabel, { color: isDark ? "#9CA3AF" : "#6B7280" }]}>
          Total Expenses this Month
        </Text>
        <Text style={[styles.mainFigure, { color: isDark ? "#FFFFFF" : "#000000" }]}>
          $4,195.80
        </Text>
        <Text style={styles.savingsNote}>↓ 4.2% less than last month</Text>
      </View>

      {/* Categories Breakdown */}
      <Text style={[styles.sectionTitle, { color: isDark ? "#FFFFFF" : "#000000" }]}>
        Spending by Category
      </Text>

      {categories.map((cat, idx) => {
        const Icon = cat.icon;
        return (
          <View
            key={idx}
            style={[
              styles.categoryRow,
              {
                backgroundColor: isDark ? "#16181F" : "#FFFFFF",
                borderColor: isDark ? "rgba(255,255,255,0.08)" : "#F1F5F9",
              },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: `${cat.color}1A` }]}>
              <Icon size={18} color={cat.color} />
            </View>

            <View style={styles.categoryInfo}>
              <Text
                style={[
                  styles.categoryName,
                  { color: isDark ? "#FFFFFF" : "#000000" },
                ]}
              >
                {cat.name}
              </Text>
              <Text
                style={[
                  styles.categoryPercent,
                  { color: isDark ? "#9CA3AF" : "#6B7280" },
                ]}
              >
                {cat.percentage} of monthly spend
              </Text>
            </View>

            <Text
              style={[
                styles.categoryAmount,
                { color: isDark ? "#FFFFFF" : "#000000" },
              ]}
            >
              {cat.amount}
            </Text>
          </View>
        );
      })}
    </TabScreenWrapper>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    marginBottom: 24,
    elevation: 2,
  },
  subLabel: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-Medium",
  },
  mainFigure: {
    fontSize: 32,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.5,
    marginVertical: 4,
  },
  savingsNote: {
    color: "#30D158",
    fontSize: 13,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans-Bold",
    marginBottom: 12,
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    elevation: 1,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  categoryInfo: {
    flex: 1,
  },
  categoryName: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  categoryPercent: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    marginTop: 2,
  },
  categoryAmount: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-Bold",
  },
});
