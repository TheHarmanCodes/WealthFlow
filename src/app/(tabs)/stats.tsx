import { useUser } from "@clerk/expo";
import * as FileSystem from "expo-file-system/legacy";
import { HapticsController as Haptics } from "@/utils/haptics";
import * as Sharing from "expo-sharing";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  CreditCard,
  Download,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  Tag,
  TrendingUp,
  X,
} from "lucide-react-native";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarOverride } from "@/components/navigation/system-bars-controller";
import Svg, {
  Circle,
  Defs,
  G,
  Mask,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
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
import { StatsAssetBreakdown } from "@/components/stats/StatsAssetBreakdown";
import { StatsCategoryCard } from "@/components/stats/StatsCategoryCard";
import { StatsTrendChart } from "@/components/stats/StatsTrendChart";
import { CategoryBadge } from "@/components/transactions/CategoryBadge";
import { TransactionDetailSheet } from "@/components/transactions/TransactionDetailSheet";
import { TransactionFormSheet } from "@/components/transactions/TransactionFormSheet";
import { TransactionListRow } from "@/components/transactions/TransactionListRow";
import {
  getLocalDateKey,
  getStatsDashboardData,
  type StatsDashboardData,
  type StatsSortBy,
  type StatsTransactionItem,
  type StatsTypeFilter,
  type TransactionRecord,
} from "@/db/database";
import {
  getCategoriesByType,
  getCategoryById,
  getPaymentMethodLabel,
  type TransactionType,
} from "@/lib/categories";
import { formatMoney } from "@/utils/currency";
import { useFinanceStore } from "@/lib/finance-store";
import {
  groupTransactionsByDate,
  type TransactionDateSection,
} from "@/lib/format-date";
import { usePreferences } from "@/lib/preferences";
import { WALLET_THEMES } from "@/lib/wallet-constants";

// Pre-computed deterministic stipple grain matrix concentrated in the top-right/right flank
const HERO_SAND_DOTS: { cx: number; cy: number; r: number; o: number }[] = (() => {
  const dots: { cx: number; cy: number; r: number; o: number }[] = [];
  let seed = 42197;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let gx = 128; gx <= 396; gx += 9) {
    for (let gy = 4; gy <= 216; gy += 9) {
      const rx = (nextRand() - 0.5) * 6.5;
      const ry = (nextRand() - 0.5) * 6.5;
      const keepProb = ((gx - 115) / 285) * 0.85 + 0.15;
      if (nextRand() > keepProb) continue;
      const r = 0.65 + nextRand() * 0.75;
      const o = 0.28 + nextRand() * 0.55;
      dots.push({
        cx: Math.round((gx + rx) * 10) / 10,
        cy: Math.round((gy + ry) * 10) / 10,
        r: Math.round(r * 100) / 100,
        o: Math.round(o * 100) / 100,
      });
    }
  }
  return dots;
})();

const SORT_OPTIONS: { key: StatsSortBy; label: string; shortLabel: string }[] = [
  { key: "newest", label: "Newest First", shortLabel: "Newest" },
  { key: "oldest", label: "Oldest First", shortLabel: "Oldest" },
  { key: "highest", label: "Highest (High → Low)", shortLabel: "Highest" },
  { key: "lowest", label: "Lowest (Low → High)", shortLabel: "Lowest" },
];

function csvEscape(value: string): string {
  const neutralized = /^[=+\-@]/.test(value) ? `'${value}` : value;
  const safe = neutralized.replace(/"/g, '""');
  return `"${safe}"`;
}

export default function StatsScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;
  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const { user, isLoaded } = useUser();
  const { prefs } = usePreferences();
  const {
    userId,
    assets,
    transactions,
    customCategories,
    hydrated,
    loadError,
    balancesHidden,
    currency,
    retryHydration,
  } = useFinanceStore();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const today = startOfDay(new Date());
    return {
      start: new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - 29,
      ),
      end: today,
      isAllTime: false,
    };
  });

  // Filters & sorting state
  const [typeFilter, setTypeFilter] = useState<StatsTypeFilter>("all");
  const [assetId, setAssetId] = useState<string | "all">("all");
  const [categoryId, setCategoryId] = useState<string | "all">("all");
  const [sortBy, setSortBy] = useState<StatsSortBy>("newest");
  const [searchQuery, setSearchQuery] = useState("");

  // Pickers & detail/edit sheets
  const [cardPickerOpen, setCardPickerOpen] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  useSystemBarOverride({
    id: "stats-filter-modal",
    active: cardPickerOpen || categoryPickerOpen || sortMenuOpen,
    statusBarStyle: "light",
  });
  const [detailTx, setDetailTx] = useState<TransactionRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [analyticsRetryNonce, setAnalyticsRetryNonce] = useState(0);
  const [kpiRowWidth, setKpiRowWidth] = useState(0);
  const kpiTileInnerWidth = kpiRowWidth > 0 ? Math.max(40, (kpiRowWidth - 20) / 3 - 26) : undefined;

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";

  const pickerCategories = useMemo(() => {
    const exp = getCategoriesByType("expense", customCategories);
    const inc = getCategoriesByType("income", customCategories);
    if (typeFilter === "expense") return exp;
    if (typeFilter === "income") return inc;
    // Combine distinct categories when viewing All
    const seen = new Set<string>();
    return [...exp, ...inc].filter((cat) => {
      if (seen.has(cat.id)) return false;
      seen.add(cat.id);
      return true;
    });
  }, [customCategories, typeFilter]);

  // Reset assetId / categoryId if deleted from SQLite underneath
  const safeAssetId = useMemo(() => {
    if (assetId === "all") return "all";
    return assets.some((a) => a.id === assetId) ? assetId : "all";
  }, [assetId, assets]);

  const safeCategoryId = useMemo(() => {
    if (categoryId === "all") return "all";
    return pickerCategories.some((c) => c.id === categoryId)
      ? categoryId
      : "all";
  }, [categoryId, pickerCategories]);

  const { statsData, statsError } = useMemo<{
    statsData: StatsDashboardData | null;
    statsError: string | null;
  }>(() => {
    if (!userId || !hydrated) {
      return { statsData: null, statsError: null };
    }
    try {
      const data = getStatsDashboardData(userId, {
        startDate: dateRange.start,
        endDate: dateRange.end,
        isAllTime: dateRange.isAllTime,
        typeFilter,
        assetId: safeAssetId,
        categoryId: safeCategoryId,
        sortBy,
        searchQuery,
      });
      return { statsData: data, statsError: null };
    } catch (err) {
      return {
        statsData: null,
        statsError:
          err instanceof Error && err.message.trim()
            ? err.message
            : "Unable to load analytics from local storage.",
      };
    }
    // Include `transactions` and `customCategories` so store mutations recompute immediately
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    userId,
    hydrated,
    dateRange,
    typeFilter,
    safeAssetId,
    safeCategoryId,
    sortBy,
    searchQuery,
    transactions,
    customCategories,
    analyticsRetryNonce,
  ]);

  const hasNonDefaultFilters =
    typeFilter !== "all" ||
    safeAssetId !== "all" ||
    safeCategoryId !== "all" ||
    searchQuery.trim().length > 0;

  const resetFilters = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setTypeFilter("all");
    setAssetId("all");
    setCategoryId("all");
    setSearchQuery("");
  }, []);

  const handleToggleCategoryFilter = useCallback(
    (catId: string) => {
      setCategoryId(safeCategoryId === catId ? "all" : catId);
    },
    [safeCategoryId],
  );

  const handleToggleAssetFilter = useCallback((nextAssetId: string) => {
    setAssetId((prev) => (prev === nextAssetId ? "all" : nextAssetId));
  }, []);

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets],
  );

  const handleExportCsv = useCallback(async () => {
    if (!statsData) return;
    const rows = statsData.transactions;
    if (rows.length === 0) {
      Alert.alert(
        "Nothing to Export",
        "There are no matching transactions in the selected date range and filters.",
      );
      return;
    }

    const header = [
      "Date",
      "Time",
      "Title",
      "Merchant",
      "Type",
      "Category",
      "Amount",
      "Currency",
      "Account",
      "Payment Method",
      "Reference ID",
      "Notes",
      "Tags",
    ].join(",");

    const csvLines = rows.map((tx) => {
      const dt = new Date(tx.occurredAt);
      const dateStr = Number.isNaN(dt.getTime())
        ? tx.occurredAt
        : getLocalDateKey(dt);
      const timeStr =
        tx.hasExplicitTime && !Number.isNaN(dt.getTime())
          ? dt.toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "";
      const signedAmount =
        tx.type === "income" ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2);
      const rowCurrency = assetMap.get(tx.assetId)?.currency ?? currency;
      return [
        csvEscape(dateStr),
        csvEscape(timeStr),
        csvEscape(tx.title),
        csvEscape(tx.merchantName ?? ""),
        csvEscape(tx.type),
        csvEscape(tx.categoryMeta.label),
        signedAmount,
        csvEscape(rowCurrency),
        csvEscape(tx.assetName),
        csvEscape(getPaymentMethodLabel(tx.paymentMethod)),
        csvEscape(tx.referenceId ?? ""),
        csvEscape(tx.notes ?? ""),
        csvEscape(tx.tags.join("; ")),
      ].join(",");
    });

    const csvContent = `\uFEFF${[header, ...csvLines].join("\n")}`;
    const startKey = dateRange.isAllTime
      ? "all-time"
      : getLocalDateKey(dateRange.start);
    const endKey = getLocalDateKey(dateRange.end);
    const filename = `wealthflow-stats-${startKey}-to-${endKey}.csv`;

    try {
      if (Platform.OS === "web") {
        if (typeof window !== "undefined" && typeof Blob !== "undefined") {
          const blob = new Blob([csvContent], {
            type: "text/csv;charset=utf-8;",
          });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.setAttribute("download", filename);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
        return;
      }

      const baseDir =
        FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
      if (!baseDir) {
        Alert.alert("Export Unavailable", "Local storage directory is missing.");
        return;
      }

      const fileUri = `${baseDir}${filename}`;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert(
          "CSV Saved",
          `Exported ${rows.length} transactions to ${filename}.`,
        );
        return;
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: "text/csv",
        UTI: "public.comma-separated-values-text",
        dialogTitle: "Export CSV Report",
      });
    } catch (err) {
      Alert.alert(
        "Export Failed",
        err instanceof Error && err.message.trim()
          ? err.message
          : "Could not export CSV report.",
      );
    }
  }, [assetMap, currency, dateRange, statsData]);

  const statsMenuItems: HeaderMenuItem[] = useMemo(
    () => [
      {
        id: "date-range",
        label: "Date Range Filter",
        icon: <Calendar size={15} color={textPrimary} strokeWidth={2} />,
        onPress: () => setCalendarOpen(true),
      },
      {
        id: "export-csv",
        label: "Export CSV Report",
        icon: <Download size={15} color={textPrimary} strokeWidth={2} />,
        onPress: () => void handleExportCsv(),
      },
    ],
    [handleExportCsv, textPrimary],
  );

  const selectedAssetMeta = useMemo(
    () =>
      safeAssetId === "all"
        ? null
        : assets.find((a) => a.id === safeAssetId) ?? null,
    [assets, safeAssetId],
  );

  const selectedCategoryMeta = useMemo(() => {
    if (safeCategoryId === "all") return null;
    const txTypeForMeta: TransactionType =
      typeFilter === "income" ? "income" : "expense";
    return getCategoryById(safeCategoryId, txTypeForMeta, customCategories);
  }, [safeCategoryId, customCategories, typeFilter]);

  const activeSortOption =
    SORT_OPTIONS.find((s) => s.key === sortBy) ?? SORT_OPTIONS[0];

  const groupedDateSections = useMemo<TransactionDateSection[]>(() => {
    if (!statsData) return [];
    return groupTransactionsByDate(statsData.transactions);
  }, [statsData]);

  const useDateGrouping =
    prefs.transactionGrouping === "grouped" &&
    (sortBy === "newest" || sortBy === "oldest");

  const activeError = loadError ?? statsError;

  // Error State
  if (isLoaded && user?.id && activeError) {
    return (
      <TabScreenWrapper
        title="Stats"
        lightBackgroundColor="#F2F2F7"
        menuItems={statsMenuItems}
      >
        <View
          style={{ backgroundColor: cardBg, borderColor, borderWidth: 1, borderCurve: "continuous" }}
          className="rounded-3xl p-7 items-center gap-4 mt-4"
        >
          <View className="w-16 h-16 rounded-full bg-[#FF3B30]/12 items-center justify-center">
            <AlertCircle size={28} color="#FF3B30" strokeWidth={1.9} />
          </View>
          <View className="items-center gap-1.5">
            <Text
              style={{ color: textPrimary }}
              className="text-[19px] font-jakarta-bold text-center"
            >
              Unable to Load Stats
            </Text>
            <Text
              style={{ color: textSecondary }}
              className="text-[14px] font-jakarta text-center leading-[20px] max-w-[280px]"
            >
              {activeError}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              if (loadError) {
                retryHydration();
              }
              setAnalyticsRetryNonce((n) => n + 1);
            }}
            className="flex-row items-center gap-2 px-5 h-11 rounded-full bg-[#007AFF] active:opacity-85"
          >
            <RotateCcw size={15} color="#FFFFFF" strokeWidth={2.4} />
            <Text className="text-[14px] font-jakarta-bold text-white">
              Retry
            </Text>
          </Pressable>
        </View>
      </TabScreenWrapper>
    );
  }

  // Loading State
  if (!isLoaded || !user?.id || !hydrated || !statsData) {
    return (
      <TabScreenWrapper
        title="Stats"
        lightBackgroundColor="#F2F2F7"
        menuItems={statsMenuItems}
      >
        <View className="py-24 items-center justify-center">
          <ActivityIndicator size="large" color="#007AFF" />
          <Text
            style={{ color: textSecondary }}
            className="text-[14px] font-jakarta-medium mt-3"
          >
            Crunching your analytics...
          </Text>
        </View>
      </TabScreenWrapper>
    );
  }

  const periodLabel = formatDateRangeLabel(dateRange);
  const { summary, highlights } = statsData;

  // Hero Metric Logic
  const heroLabel =
    typeFilter === "expense"
      ? "Total Spent"
      : typeFilter === "income"
        ? "Total Income"
        : "Net Cashflow";
  const heroValue =
    typeFilter === "expense"
      ? summary.totalSpent
      : typeFilter === "income"
        ? summary.totalIncome
        : summary.netSavings;
  const heroColor =
    typeFilter === "income"
      ? "#34C759"
      : typeFilter === "all" && summary.netSavings < 0
        ? isDark
          ? "#FF453A"
          : "#FF3B30"
        : textPrimary;

  // Period Delta Badge
  const deltaPct = summary.previousPeriodDeltaPct;
  const isDeltaGood =
    deltaPct === null
      ? true
      : typeFilter === "income"
        ? deltaPct >= 0
        : deltaPct <= 0;
  const deltaColor = isDeltaGood
    ? "#34C759"
    : deltaPct !== null && Math.abs(deltaPct) >= 15
      ? "#FF3B30"
      : "#FF9500";

  return (
    <TabScreenWrapper
      title="Stats"
      hideTitle
      lightBackgroundColor="#F2F2F7"
      blurTargetRefOverride={blurTargetRef}
      menuItems={statsMenuItems}
      overlay={
        <>
          <DateRangeDropdown
            visible={calendarOpen}
            value={dateRange}
            blurTarget={blurTargetRef}
            topOffset={headerTop + 62}
            onApply={setDateRange}
            onClose={() => setCalendarOpen(false)}
          />

          <TransactionDetailSheet
            visible={Boolean(detailTx)}
            transaction={detailTx}
            onClose={() => setDetailTx(null)}
            onEdit={(tx) => {
              setDetailTx(null);
              setEditingTx(tx);
              setFormOpen(true);
            }}
          />

          <TransactionFormSheet
            visible={formOpen}
            initialType={editingTx?.type ?? "expense"}
            editingTransaction={editingTx}
            onClose={() => {
              setFormOpen(false);
              setEditingTx(null);
            }}
          />

          {/* Card / Asset Picker Modal */}
          <Modal
            visible={cardPickerOpen}
            statusBarTranslucent
            navigationBarTranslucent
            transparent
            animationType="fade"
            onRequestClose={() => setCardPickerOpen(false)}
          >
            <Pressable
              onPress={() => setCardPickerOpen(false)}
              className="flex-1 bg-black/45 justify-end px-4 pb-8"
            >
              <Pressable
                onPress={(e) => e.stopPropagation()}
                style={{
                  backgroundColor: cardBg,
                  borderColor,
                  borderWidth: 1,
                  borderCurve: "continuous",
                }}
                className="rounded-[24px] overflow-hidden max-h-[65%]"
              >
                <View className="flex-row items-center justify-between px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[16px] font-jakarta-bold"
                  >
                    Filter by Account / Card
                  </Text>
                  <Pressable
                    onPress={() => setCardPickerOpen(false)}
                    hitSlop={10}
                    className="w-7 h-7 rounded-full bg-black/[0.05] dark:bg-white/[0.08] items-center justify-center"
                  >
                    <X size={15} color={textSecondary} />
                  </Pressable>
                </View>

                <ScrollView className="p-2">
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setAssetId("all");
                      setCardPickerOpen(false);
                    }}
                    className={`flex-row items-center justify-between px-3.5 py-3 rounded-2xl ${
                      safeAssetId === "all" ? "bg-[#007AFF]/12" : ""
                    }`}
                  >
                    <View className="flex-row items-center gap-2.5">
                      <View className="w-3 h-3 rounded-full bg-[#007AFF]" />
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[14px] font-jakarta-semibold"
                      >
                        All Cards & Accounts
                      </Text>
                    </View>
                    {safeAssetId === "all" && (
                      <Text className="text-[12px] font-jakarta-bold text-[#007AFF]">
                        Active
                      </Text>
                    )}
                  </Pressable>

                  {assets.map((asset) => {
                    const accent =
                      WALLET_THEMES[asset.themeId]?.swatchColor ?? "#007AFF";
                    const active = safeAssetId === asset.id;
                    return (
                      <Pressable
                        key={asset.id}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setAssetId(asset.id);
                          setCardPickerOpen(false);
                        }}
                        className={`flex-row items-center justify-between px-3.5 py-3 rounded-2xl ${
                          active ? "bg-[#007AFF]/12" : ""
                        }`}
                      >
                        <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                          <View
                            style={{ backgroundColor: accent }}
                            className="w-3 h-3 rounded-full"
                          />
                          <Text
                            numberOfLines={1}
                            style={{ color: textPrimary }}
                            className="text-[14px] font-jakarta-semibold flex-1"
                          >
                            {asset.name}
                            {asset.cardNumberLast4
                              ? ` ••${asset.cardNumberLast4}`
                              : ""}
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: textSecondary,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[12px] font-jakarta-medium"
                        >
                          {balancesHidden
                            ? "••••"
                            : formatMoney(asset.balance, asset.currency)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>

          {/* Category Picker Modal */}
          <Modal
            visible={categoryPickerOpen}
            statusBarTranslucent
            navigationBarTranslucent
            transparent
            animationType="fade"
            onRequestClose={() => setCategoryPickerOpen(false)}
          >
            <Pressable
              onPress={() => setCategoryPickerOpen(false)}
              className="flex-1 bg-black/45 justify-end px-4 pb-8"
            >
              <Pressable
                onPress={(e) => e.stopPropagation()}
                style={{
                  backgroundColor: cardBg,
                  borderColor,
                  borderWidth: 1,
                  borderCurve: "continuous",
                }}
                className="rounded-[24px] overflow-hidden max-h-[70%]"
              >
                <View className="flex-row items-center justify-between px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[16px] font-jakarta-bold"
                  >
                    Filter by Category
                  </Text>
                  <Pressable
                    onPress={() => setCategoryPickerOpen(false)}
                    hitSlop={10}
                    className="w-7 h-7 rounded-full bg-black/[0.05] dark:bg-white/[0.08] items-center justify-center"
                  >
                    <X size={15} color={textSecondary} />
                  </Pressable>
                </View>

                <ScrollView className="p-2">
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setCategoryId("all");
                      setCategoryPickerOpen(false);
                    }}
                    className={`flex-row items-center justify-between px-3.5 py-3 rounded-2xl ${
                      safeCategoryId === "all" ? "bg-[#007AFF]/12" : ""
                    }`}
                  >
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold"
                    >
                      All Categories
                    </Text>
                    {safeCategoryId === "all" && (
                      <Text className="text-[12px] font-jakarta-bold text-[#007AFF]">
                        Active
                      </Text>
                    )}
                  </Pressable>

                  {pickerCategories.map((cat) => {
                    const active = safeCategoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setCategoryId(cat.id);
                          setCategoryPickerOpen(false);
                        }}
                        className={`flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl ${
                          active ? "bg-[#007AFF]/12" : ""
                        }`}
                      >
                        <View className="flex-row items-center gap-3 flex-1">
                          <CategoryBadge
                            category={cat}
                            size={32}
                            selected={active}
                            borderRadius={10}
                          />
                          <Text
                            numberOfLines={1}
                            style={{ color: textPrimary }}
                            className="text-[14px] font-jakarta-semibold flex-1"
                          >
                            {cat.label}
                          </Text>
                        </View>
                        {active && (
                          <Text className="text-[12px] font-jakarta-bold text-[#007AFF]">
                            Active
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>

          {/* Sort Order Modal */}
          <Modal
            visible={sortMenuOpen}
            statusBarTranslucent
            navigationBarTranslucent
            transparent
            animationType="fade"
            onRequestClose={() => setSortMenuOpen(false)}
          >
            <Pressable
              onPress={() => setSortMenuOpen(false)}
              className="flex-1 bg-black/45 justify-end px-4 pb-8"
            >
              <Pressable
                onPress={(e) => e.stopPropagation()}
                style={{
                  backgroundColor: cardBg,
                  borderColor,
                  borderWidth: 1,
                  borderCurve: "continuous",
                }}
                className="rounded-[24px] overflow-hidden"
              >
                <View className="flex-row items-center justify-between px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[16px] font-jakarta-bold"
                  >
                    Sort Transactions
                  </Text>
                  <Pressable
                    onPress={() => setSortMenuOpen(false)}
                    hitSlop={10}
                    className="w-7 h-7 rounded-full bg-black/[0.05] dark:bg-white/[0.08] items-center justify-center"
                  >
                    <X size={15} color={textSecondary} />
                  </Pressable>
                </View>
                <View className="p-2">
                  {SORT_OPTIONS.map((opt) => {
                    const active = sortBy === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSortBy(opt.key);
                          setSortMenuOpen(false);
                        }}
                        className={`flex-row items-center justify-between px-4 py-3.5 rounded-2xl ${
                          active ? "bg-[#007AFF]/12" : ""
                        }`}
                      >
                        <Text
                          style={{ color: active ? "#007AFF" : textPrimary }}
                          className="text-[14px] font-jakarta-semibold"
                        >
                          {opt.label}
                        </Text>
                        {active && (
                          <Text className="text-[12px] font-jakarta-bold text-[#007AFF]">
                            Selected
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </Pressable>
            </Pressable>
          </Modal>
        </>
      }
    >
      {/* ── 1. Header Row: Stats Title + Active Date Range Pill ─────────── */}
      <View className="flex-row items-center justify-between min-h-[40px] pr-[50px] mb-3.5">
        <Text
          numberOfLines={1}
          style={{ color: textPrimary }}
          className="text-[28px] tracking-[-0.5px] font-jakarta-bold"
        >
          Stats
        </Text>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setCalendarOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Selected date range: ${periodLabel}. Tap to change.`}
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
        >
          <Calendar size={13} color="#007AFF" strokeWidth={2.2} />
          <Text
            numberOfLines={1}
            style={{ color: textPrimary }}
            className="text-[12px] font-jakarta-semibold max-w-[130px]"
          >
            {periodLabel}
          </Text>
          <ChevronDown size={13} color={textSecondary} strokeWidth={2.3} />
        </Pressable>
      </View>

      {/* ── 2. Active Filter Chips Row ──────────────────────────────────── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingRight: 8 }}
        className="mb-4"
      >
        {/* Type Segmented Filter Pills */}
        <View
          style={{
            backgroundColor: isDark ? "#1C1C1E" : "#E5E5EA",
            borderCurve: "continuous",
          }}
          className="flex-row items-center p-[3px] rounded-full"
        >
          {(
            [
              { key: "all", label: "All" },
              { key: "expense", label: "Expense" },
              { key: "income", label: "Income" },
            ] as const
          ).map((tab) => {
            const active = typeFilter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setTypeFilter(tab.key);
                  setCategoryId("all");
                }}
                style={
                  active
                    ? {
                        backgroundColor: isDark ? "#2C2C2E" : "#FFFFFF",
                        borderCurve: "continuous",
                      }
                    : undefined
                }
                className="px-3 py-1.5 rounded-full"
              >
                <Text
                  style={{ color: active ? textPrimary : textSecondary }}
                  className="text-[12px] font-jakarta-semibold"
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* By Card / Asset Pill */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setCardPickerOpen(true);
          }}
          style={{
            backgroundColor:
              safeAssetId !== "all" ? "rgba(0,122,255,0.12)" : cardBg,
            borderColor: safeAssetId !== "all" ? "#007AFF" : borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
        >
          {selectedAssetMeta ? (
            <View
              style={{
                backgroundColor:
                  WALLET_THEMES[selectedAssetMeta.themeId]?.swatchColor ?? "#007AFF",
              }}
              className="w-2 h-2 rounded-full"
            />
          ) : (
            <CreditCard size={13} color={textSecondary} strokeWidth={2.1} />
          )}
          <Text
            numberOfLines={1}
            style={{
              color: safeAssetId !== "all" ? "#007AFF" : textPrimary,
            }}
            className="text-[12px] font-jakarta-semibold max-w-[120px]"
          >
            {selectedAssetMeta ? selectedAssetMeta.name : "All Cards"}
          </Text>
          <ChevronDown
            size={13}
            color={safeAssetId !== "all" ? "#007AFF" : textSecondary}
          />
        </Pressable>

        {/* By Category Pill */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setCategoryPickerOpen(true);
          }}
          style={{
            backgroundColor:
              safeCategoryId !== "all" ? "rgba(0,122,255,0.12)" : cardBg,
            borderColor: safeCategoryId !== "all" ? "#007AFF" : borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
        >
          {selectedCategoryMeta ? (
            <View
              style={{ backgroundColor: selectedCategoryMeta.color }}
              className="w-2 h-2 rounded-full"
            />
          ) : (
            <Tag size={13} color={textSecondary} strokeWidth={2.1} />
          )}
          <Text
            numberOfLines={1}
            style={{
              color: safeCategoryId !== "all" ? "#007AFF" : textPrimary,
            }}
            className="text-[12px] font-jakarta-semibold max-w-[130px]"
          >
            {selectedCategoryMeta ? selectedCategoryMeta.label : "All Categories"}
          </Text>
          <ChevronDown
            size={13}
            color={safeCategoryId !== "all" ? "#007AFF" : textSecondary}
          />
        </Pressable>

        {/* Reset Pill */}
        {hasNonDefaultFilters && (
          <Pressable
            onPress={resetFilters}
            style={{ borderCurve: "continuous" }}
            className="flex-row items-center gap-1 px-3 py-1.5 rounded-full bg-[#007AFF]"
          >
            <RotateCcw size={12} color="#FFFFFF" strokeWidth={2.4} />
            <Text className="text-[12px] font-jakarta-bold text-white">
              Reset
            </Text>
          </Pressable>
        )}
      </ScrollView>

      {/* ── 3. Net Cashflow & KPI Summary Hero Card (GPU Sand-Dot Matrix) ─ */}
      <View
        style={{
          backgroundColor: isDark ? "#161618" : "#FFFFFF",
          borderColor: isDark
            ? "rgba(255,255,255,0.11)"
            : "rgba(0,0,0,0.06)",
          borderWidth: 1,
          borderCurve: "continuous",
        }}
        className="rounded-[28px] p-5 mb-4 overflow-hidden relative"
      >
        {/* GPU-Cached Sand-Dot Stipple & Ambient Glow Overlay */}
        <View
          pointerEvents="none"
          renderToHardwareTextureAndroid
          style={StyleSheet.absoluteFill}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 400 220"
            preserveAspectRatio="xMaxYMin slice"
          >
            <Defs>
              <RadialGradient
                id="statsHeroAmbientGlow"
                cx="370"
                cy="20"
                rx="220"
                ry="150"
                gradientUnits="userSpaceOnUse"
              >
                <Stop
                  offset="0%"
                  stopColor="#007AFF"
                  stopOpacity={isDark ? 0.1 : 0.06}
                />
                <Stop offset="100%" stopColor="#007AFF" stopOpacity={0} />
              </RadialGradient>
              <RadialGradient
                id="statsHeroSandFade"
                cx="375"
                cy="24"
                rx="255"
                ry="180"
                gradientUnits="userSpaceOnUse"
              >
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={1} />
                <Stop offset="48%" stopColor="#FFFFFF" stopOpacity={0.55} />
                <Stop offset="85%" stopColor="#FFFFFF" stopOpacity={0.12} />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
              </RadialGradient>
              <Mask id="statsHeroSandMask">
                <Rect
                  x="0"
                  y="0"
                  width="400"
                  height="220"
                  fill="url(#statsHeroSandFade)"
                />
              </Mask>
            </Defs>

            <Rect
              x="0"
              y="0"
              width="400"
              height="220"
              fill="url(#statsHeroAmbientGlow)"
            />

            <G mask="url(#statsHeroSandMask)">
              {HERO_SAND_DOTS.map((d, idx) => (
                <Circle
                  key={idx}
                  cx={d.cx}
                  cy={d.cy}
                  r={d.r}
                  fill={isDark ? "#FFFFFF" : "#007AFF"}
                  fillOpacity={isDark ? d.o * 0.24 : d.o * 0.18}
                />
              ))}
            </G>
          </Svg>
        </View>

        <View className="flex-row items-center justify-between gap-2">
          <Text
            style={{ color: textSecondary }}
            className="text-[13px] font-jakarta-semibold"
          >
            {heroLabel} · {periodLabel}
          </Text>
          {typeFilter === "all" && summary.totalIncome > 0 && (
            <View className="px-2.5 py-0.5 rounded-full bg-[#34C759]/14">
              <Text
                style={{ fontVariant: ["tabular-nums"] }}
                className="text-[11px] font-jakarta-bold text-[#34C759]"
              >
                {summary.savingsRatePct >= 0 ? "+" : ""}
                {summary.savingsRatePct}% saved
              </Text>
            </View>
          )}
        </View>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            color: heroColor,
            fontVariant: ["tabular-nums"],
          }}
          className="text-[35px] font-jakarta-bold tracking-[-1px] mt-1.5"
        >
          {balancesHidden
            ? "••••••"
            : formatMoney(heroValue, currency, {
                sign: typeFilter === "all" && heroValue > 0 ? "always" : "auto",
              })}
        </Text>

        {/* Period-over-period delta badge */}
        <View className="flex-row items-center gap-1.5 mt-1.5 mb-4">
          {deltaPct !== null ? (
            <View
              style={{ backgroundColor: `${deltaColor}18` }}
              className="flex-row items-center gap-1 px-2.5 py-1 rounded-full"
            >
              {deltaPct >= 0 ? (
                <ArrowUpRight size={13} color={deltaColor} strokeWidth={2.5} />
              ) : (
                <ArrowDownRight size={13} color={deltaColor} strokeWidth={2.5} />
              )}
              <Text
                style={{ color: deltaColor, fontVariant: ["tabular-nums"] }}
                className="text-[12px] font-jakarta-bold"
              >
                {Math.abs(deltaPct)}% {deltaPct >= 0 ? "higher" : "lower"}{" "}
                {typeFilter === "income" ? "income" : "spend"} vs prev{" "}
                {summary.rangeDays}d
              </Text>
            </View>
          ) : (
            <Text
              style={{ color: textSecondary }}
              className="text-[12px] font-jakarta"
            >
              {dateRange.isAllTime
                ? `Across ${summary.transactionCount} total records`
                : `No prior ${summary.rangeDays}-day baseline to compare`}
            </Text>
          )}
        </View>

        {/* Refined 3-Column iOS Inset Metric Sub-Tiles */}
        <View
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && Math.abs(w - kpiRowWidth) >= 2) {
              setKpiRowWidth(w);
            }
          }}
          className="flex-row gap-2.5"
        >
          <View
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.04)"
                : "rgba(242,242,247,0.80)",
              borderColor: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.04)",
              borderWidth: 1,
              borderCurve: "continuous",
            }}
            className="flex-1 rounded-2xl px-3 py-2.5"
          >
            <View className="flex-row items-center gap-1.5">
              <View className="w-1.5 h-1.5 rounded-full bg-[#007AFF]" />
              <Text className="text-[11px] font-jakarta-semibold text-[#007AFF]">
                Spent
              </Text>
            </View>
            <Text
              numberOfLines={1}
              fit
              fitContainerWidth={kpiTileInnerWidth}
              style={{
                color: textPrimary,
                fontVariant: ["tabular-nums"],
              }}
              className="text-[14px] font-jakarta-bold mt-1"
            >
              {balancesHidden
                ? "••••"
                : formatMoney(summary.totalSpent, currency, {
                    compact: summary.totalSpent >= 100_000,
                  })}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.04)"
                : "rgba(242,242,247,0.80)",
              borderColor: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.04)",
              borderWidth: 1,
              borderCurve: "continuous",
            }}
            className="flex-1 rounded-2xl px-3 py-2.5"
          >
            <View className="flex-row items-center gap-1.5">
              <View className="w-1.5 h-1.5 rounded-full bg-[#34C759]" />
              <Text className="text-[11px] font-jakarta-semibold text-[#34C759]">
                Income
              </Text>
            </View>
            <Text
              numberOfLines={1}
              fit
              fitContainerWidth={kpiTileInnerWidth}
              style={{
                color: textPrimary,
                fontVariant: ["tabular-nums"],
              }}
              className="text-[14px] font-jakarta-bold mt-1"
            >
              {balancesHidden
                ? "••••"
                : formatMoney(summary.totalIncome, currency, {
                    compact: summary.totalIncome >= 100_000,
                  })}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.04)"
                : "rgba(242,242,247,0.80)",
              borderColor: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.04)",
              borderWidth: 1,
              borderCurve: "continuous",
            }}
            className="flex-1 rounded-2xl px-3 py-2.5"
          >
            <View className="flex-row items-center gap-1.5">
              <View className="w-1.5 h-1.5 rounded-full bg-[#8E8E93]" />
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                Daily Avg
              </Text>
            </View>
            <Text
              numberOfLines={1}
              fit
              fitContainerWidth={kpiTileInnerWidth}
              style={{
                color: textPrimary,
                fontVariant: ["tabular-nums"],
              }}
              className="text-[14px] font-jakarta-bold mt-1"
            >
              {balancesHidden
                ? "••••"
                : formatMoney(summary.avgDailySpend, currency, {
                    compact: summary.avgDailySpend >= 100_000,
                  })}
            </Text>
          </View>
        </View>
      </View>

      {/* ── 4. Interactive Trend Chart ──────────────────────────────────── */}
      <StatsTrendChart
        points={statsData.trendPoints}
        granularity={statsData.trendGranularity}
        periodLabel={periodLabel}
        typeFilter={typeFilter}
        currency={currency}
        balancesHidden={balancesHidden}
        defaultMode={typeFilter === "all" ? "in_out" : "expense"}
      />

      {/* ── 5. Category Distribution Donut & Ranked Breakdown ───────────── */}
      <StatsCategoryCard
        categories={statsData.categoryBreakdown}
        breakdownType={statsData.categoryBreakdownType}
        selectedCategoryId={safeCategoryId}
        currency={currency}
        balancesHidden={balancesHidden}
        onToggleCategory={handleToggleCategoryFilter}
      />

      {/* ── 6. Wallet Assets & Payment Modes Card ───────────────────────── */}
      <StatsAssetBreakdown
        assetBreakdown={statsData.assetBreakdown}
        paymentBreakdown={statsData.paymentMethodBreakdown}
        selectedAssetId={safeAssetId}
        typeFilter={typeFilter}
        currency={currency}
        balancesHidden={balancesHidden}
        onToggleAsset={handleToggleAssetFilter}
      />

      {/* ── 7. Smart Highlights Grid (2x2 Compact Apple Cards) ──────────── */}
      <View className="mb-4">
        <Text
          style={{ color: textPrimary }}
          className="text-[17px] font-jakarta-bold tracking-[-0.2px] mb-2.5 px-0.5"
        >
          Smart Highlights
        </Text>

        <View className="gap-2.5">
          {/* Row 1 */}
          <View
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && Math.abs(w - kpiRowWidth) >= 2) {
              setKpiRowWidth(w);
            }
          }}
          className="flex-row gap-2.5"
        >
            {/* Peak Expense */}
            <Pressable
              disabled={!highlights.highestExpense}
              onPress={() => {
                if (!highlights.highestExpense) return;
                Haptics.selectionAsync().catch(() => {});
                setDetailTx(highlights.highestExpense);
              }}
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="flex-1 rounded-[20px] p-3.5 active:opacity-80"
            >
              <View className="flex-row items-center justify-between mb-2">
                <View className="w-8 h-8 rounded-xl bg-[#FF3B30]/12 items-center justify-center">
                  <Flame size={15} color="#FF3B30" strokeWidth={2.2} />
                </View>
                {highlights.highestExpense && (
                  <Text className="text-[10px] font-jakarta-semibold text-[#007AFF]">
                    Inspect
                  </Text>
                )}
              </View>
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                Peak Expense
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: textPrimary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[15px] font-jakarta-bold mt-0.5"
              >
                {highlights.highestExpense
                  ? balancesHidden
                    ? "••••"
                    : formatMoney(highlights.highestExpense.amount, currency)
                  : "—"}
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta mt-0.5"
              >
                {highlights.highestExpense
                  ? highlights.highestExpense.title
                  : "No expenses yet"}
              </Text>
            </Pressable>

            {/* Top Merchant */}
            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="flex-1 rounded-[20px] p-3.5"
            >
              <View className="w-8 h-8 rounded-xl bg-[#FF9500]/12 items-center justify-center mb-2">
                <Store size={15} color="#FF9500" strokeWidth={2.2} />
              </View>
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                Top Merchant
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: textPrimary }}
                className="text-[15px] font-jakarta-bold mt-0.5"
              >
                {highlights.topMerchant ? highlights.topMerchant.name : "—"}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: textSecondary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[11px] font-jakarta mt-0.5"
              >
                {highlights.topMerchant
                  ? `${balancesHidden ? "••••" : formatMoney(highlights.topMerchant.amount, currency)} · ${highlights.topMerchant.count}x`
                  : "No merchant data"}
              </Text>
            </View>
          </View>

          {/* Row 2 */}
          <View
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && Math.abs(w - kpiRowWidth) >= 2) {
              setKpiRowWidth(w);
            }
          }}
          className="flex-row gap-2.5"
        >
            {/* Top Category */}
            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="flex-1 rounded-[20px] p-3.5"
            >
              <View className="w-8 h-8 rounded-xl bg-[#AF52DE]/12 items-center justify-center mb-2">
                <Sparkles size={15} color="#AF52DE" strokeWidth={2.2} />
              </View>
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                Top Category
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: textPrimary }}
                className="text-[15px] font-jakarta-bold mt-0.5"
              >
                {highlights.mostFrequentCategory
                  ? highlights.mostFrequentCategory.name
                  : "—"}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: textSecondary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[11px] font-jakarta mt-0.5"
              >
                {highlights.mostFrequentCategory
                  ? `${highlights.mostFrequentCategory.percentage}% · ${highlights.mostFrequentCategory.count} txns`
                  : "No category share"}
              </Text>
            </View>

            {/* Activity */}
            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="flex-1 rounded-[20px] p-3.5"
            >
              <View className="w-8 h-8 rounded-xl bg-[#007AFF]/12 items-center justify-center mb-2">
                <Activity size={15} color="#007AFF" strokeWidth={2.2} />
              </View>
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                Activity
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: textPrimary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[15px] font-jakarta-bold mt-0.5"
              >
                {summary.transactionCount}{" "}
                {summary.transactionCount === 1 ? "Txn" : "Txns"}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: textSecondary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[11px] font-jakarta mt-0.5"
              >
                {typeFilter === "income"
                  ? `Over ${summary.rangeDays}d window`
                  : `${highlights.activeSpendDays} spending ${highlights.activeSpendDays === 1 ? "day" : "days"}`}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* ── 8. Filtered & Sortable Transactions List ────────────────────── */}
      <View className="mb-2">
        <View className="flex-row items-center justify-between gap-2 mb-3">
          <Text
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.2px]"
          >
            Transactions ({statsData.transactions.length})
          </Text>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSortMenuOpen(true);
            }}
            style={{
              backgroundColor: cardBg,
              borderColor,
              borderWidth: 1,
              borderCurve: "continuous",
            }}
            className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
          >
            <ArrowUpDown size={12} color="#007AFF" strokeWidth={2.3} />
            <Text
              style={{ color: textPrimary }}
              className="text-[12px] font-jakarta-semibold"
            >
              {activeSortOption.shortLabel}
            </Text>
            <ChevronDown size={12} color={textSecondary} strokeWidth={2.3} />
          </Pressable>
        </View>

        {/* Search Input */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="flex-row items-center px-3.5 h-11 rounded-2xl mb-3"
        >
          <Search size={15} color={textSecondary} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search title, merchant, or note..."
            placeholderTextColor={textSecondary}
            autoCorrect={false}
            className="flex-1 ml-2.5 text-[14px] font-jakarta text-black dark:text-white"
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => setSearchQuery("")}
              hitSlop={10}
              className="w-6 h-6 rounded-full bg-black/[0.06] dark:bg-white/[0.10] items-center justify-center"
            >
              <X size={13} color={textSecondary} />
            </Pressable>
          )}
        </View>

        {statsData.transactions.length === 0 ? (
          <View
            style={{
              backgroundColor: cardBg,
              borderColor,
              borderWidth: 1,
              borderCurve: "continuous",
            }}
            className="rounded-[24px] py-8 px-5 items-center"
          >
            <View className="w-12 h-12 rounded-full bg-[#007AFF]/12 items-center justify-center mb-3">
              <TrendingUp size={22} color="#007AFF" strokeWidth={2} />
            </View>
            <Text
              style={{ color: textPrimary }}
              className="text-[15px] font-jakarta-bold text-center"
            >
              No matching transactions
            </Text>
            <Text
              style={{ color: textSecondary }}
              className="text-[13px] font-jakarta text-center mt-1 max-w-[260px] leading-[18px]"
            >
              {hasNonDefaultFilters
                ? "Try clearing your active filters or expanding your date range."
                : `No transactions recorded during ${periodLabel}.`}
            </Text>
            {hasNonDefaultFilters && (
              <Pressable
                onPress={resetFilters}
                className="mt-4 px-4 h-10 rounded-full bg-[#007AFF] items-center justify-center active:opacity-85"
              >
                <Text className="text-[13px] font-jakarta-bold text-white">
                  Clear Filters
                </Text>
              </Pressable>
            )}
          </View>
        ) : useDateGrouping ? (
          <View className="gap-3.5">
            {groupedDateSections.map((section) => {
              const hasExp = section.spentTotal > 0;
              const hasInc = section.incomeTotal > 0;
              const subText = balancesHidden
                ? "••••"
                : hasExp && !hasInc
                  ? formatMoney(-section.spentTotal, currency)
                  : !hasExp && hasInc
                    ? formatMoney(section.incomeTotal, currency, {
                        sign: "always",
                      })
                    : formatMoney(section.netTotal, currency, {
                        sign: "always",
                      });
              const subColor = balancesHidden
                ? textSecondary
                : hasExp && !hasInc
                  ? isDark
                    ? "#FF453A"
                    : "#FF3B30"
                  : !hasExp && hasInc
                    ? "#34C759"
                    : section.netTotal >= 0
                      ? "#34C759"
                      : isDark
                        ? "#FF453A"
                        : "#FF3B30";

              return (
                <View key={section.key} className="gap-2">
                  <View className="flex-row items-center justify-between px-1">
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[12px] font-jakarta-bold uppercase tracking-[0.6px]"
                    >
                      {section.label}
                    </Text>
                    <Text
                      style={{
                        color: subColor,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[12px] font-jakarta-bold"
                    >
                      {subText}
                    </Text>
                  </View>

                  <View className="gap-2.5">
                    {section.data.map((tx) => {
                      const hydratedItem = tx as StatsTransactionItem;
                      const asset = assetMap.get(tx.assetId);
                      const meta =
                        hydratedItem.categoryMeta ??
                        getCategoryById(tx.categoryId, tx.type, customCategories);
                      return (
                        <TransactionListRow
                          key={tx.id}
                          tx={tx}
                          assetName={asset?.name ?? hydratedItem.assetName}
                          categoryMetaOverride={meta}
                          currencyCode={asset?.currency ?? currency}
                          includeTime={prefs.includeTransactionTime}
                          customCategories={customCategories}
                          showInlineDate={false}
                          balancesHidden={balancesHidden}
                          isDark={isDark}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setDetailTx(tx);
                          }}
                        />
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <View className="gap-2.5">
            {statsData.transactions.map((tx) => {
              const asset = assetMap.get(tx.assetId);
              return (
                <TransactionListRow
                  key={tx.id}
                  tx={tx}
                  assetName={tx.assetName}
                  categoryMetaOverride={tx.categoryMeta}
                  currencyCode={asset?.currency ?? currency}
                  includeTime={prefs.includeTransactionTime}
                  customCategories={customCategories}
                  showInlineDate
                  balancesHidden={balancesHidden}
                  isDark={isDark}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setDetailTx(tx);
                  }}
                />
              );
            })}
          </View>
        )}
      </View>
    </TabScreenWrapper>
  );
}
