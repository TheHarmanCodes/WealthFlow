import { BlurTargetView } from "expo-blur";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  SectionList,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Plus, Search, X } from "lucide-react-native";
import { TxRow } from "@/components/finance/home-dashboard-components";
import { HEADER_TOP_MARGIN } from "@/components/navigation/dynamic-screen-header";
import { LiquidGlassCircleButton } from "@/components/navigation/liquid-glass-circle-button";
import { TopStatusBarScrim } from "@/components/navigation/top-status-bar-scrim";
import { TransactionDetailSheet } from "@/components/transactions/TransactionDetailSheet";
import { TransactionFormSheet } from "@/components/transactions/TransactionFormSheet";
import type { TransactionRecord } from "@/db/database";
import { getCategoryById, type TransactionType } from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import {
  groupTransactionsByDate,
  type TransactionDateSection,
} from "@/lib/format-date";
import { usePreferences } from "@/lib/preferences";
import { formatMoney, isWholeAmount } from "@/utils/currency";

function formatSectionSubtotal(
  section: TransactionDateSection,
  currencyCode: string,
  balancesHidden: boolean,
): { text: string; color: string } {
  if (balancesHidden) {
    return { text: "••••", color: "#8E8E93" };
  }
  const hasExpenses = section.spentTotal > 0;
  const hasIncome = section.incomeTotal > 0;
  if (hasExpenses && !hasIncome) {
    return {
      text: formatMoney(-section.spentTotal, currencyCode, {
        decimals: isWholeAmount(section.spentTotal) ? 0 : undefined,
      }),
      color: "#FF3B30",
    };
  }
  if (!hasExpenses && hasIncome) {
    return {
      text: formatMoney(section.incomeTotal, currencyCode, {
        sign: "always",
        decimals: isWholeAmount(section.incomeTotal) ? 0 : undefined,
      }),
      color: "#30D158",
    };
  }
  return {
    text: formatMoney(section.netTotal, currencyCode, {
      sign: "always",
      decimals: isWholeAmount(section.netTotal) ? 0 : undefined,
    }),
    color: section.netTotal >= 0 ? "#30D158" : "#FF3B30",
  };
}

export default function AllTransactionsScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    startMs?: string;
    endMs?: string;
    isAllTime?: string;
    periodLabel?: string;
  }>();

  const { prefs } = usePreferences();
  const {
    assets,
    transactions,
    customCategories,
    balancesHidden,
    displayCurrency,
  } = useFinanceStore();

  const pageBlurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;

  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "expense" | "income">(
    "all",
  );
  const [scopeToPeriod, setScopeToPeriod] = useState<boolean>(
    Boolean(params.startMs && params.endMs && params.isAllTime !== "1"),
  );
  const [detailTx, setDetailTx] = useState<TransactionRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [formType, setFormType] = useState<TransactionType>("expense");

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets],
  );

  const periodStartMs = params.startMs ? Number(params.startMs) : null;
  const periodEndMs = params.endMs ? Number(params.endMs) : null;
  const hasPeriodParam = Boolean(
    periodStartMs !== null &&
      periodEndMs !== null &&
      Number.isFinite(periodStartMs) &&
      Number.isFinite(periodEndMs) &&
      params.isAllTime !== "1",
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (scopeToPeriod && periodStartMs !== null && periodEndMs !== null) {
        const ms = new Date(tx.occurredAt).getTime();
        if (ms < periodStartMs || ms > periodEndMs) return false;
      }
      if (filterType !== "all" && tx.type !== filterType) return false;
      if (!q) return true;
      const cat = getCategoryById(
        tx.categoryId,
        tx.type,
        customCategories,
      ).label.toLowerCase();
      const assetName = (assetMap.get(tx.assetId)?.name ?? "").toLowerCase();
      const tagsStr = tx.tags.join(" ").toLowerCase();
      return (
        tx.title.toLowerCase().includes(q) ||
        cat.includes(q) ||
        assetName.includes(q) ||
        tagsStr.includes(q) ||
        (tx.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    assetMap,
    customCategories,
    filterType,
    periodEndMs,
    periodStartMs,
    query,
    scopeToPeriod,
    transactions,
  ]);

  const sections = useMemo(
    () => groupTransactionsByDate(filtered),
    [filtered],
  );

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";
  const iconColor = isDark ? "#FFFFFF" : "#000000";

  const isGrouped = prefs.transactionGrouping === "grouped";

  const listHeader = (
    <View className="gap-3 pb-3">
      {/* Search Bar */}
      <View
        style={{
          backgroundColor: cardBg,
          borderColor,
          borderWidth: StyleSheet.hairlineWidth,
          borderCurve: "continuous",
        }}
        className="flex-row items-center gap-2.5 px-3.5 h-11 rounded-[18px]"
      >
        <Search size={16} color={textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search title, category, card, or tag..."
          placeholderTextColor={textMuted}
          style={{ color: textPrimary }}
          className="flex-1 text-[14px] font-jakarta-medium py-0"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} hitSlop={8}>
            <X size={14} color={textMuted} />
          </Pressable>
        )}
      </View>

      {/* Filter Pills */}
      <View className="flex-row items-center gap-2">
        <View
          style={{
            backgroundColor: isDark
              ? "rgba(255,255,255,0.08)"
              : "rgba(118,118,128,0.12)",
          }}
          className="flex-1 flex-row p-1 rounded-2xl"
        >
          {(
            [
              { key: "all", label: "All" },
              { key: "expense", label: "Expense" },
              { key: "income", label: "Income" },
            ] as const
          ).map((tab) => {
            const selected = filterType === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilterType(tab.key);
                }}
                style={{
                  backgroundColor: selected
                    ? isDark
                      ? "#2C2C2E"
                      : "#FFFFFF"
                    : "transparent",
                }}
                className="flex-1 py-2 rounded-xl items-center"
              >
                <Text
                  style={{ color: selected ? textPrimary : textMuted }}
                  className={`text-[13px] ${
                    selected ? "font-jakarta-bold" : "font-jakarta-medium"
                  }`}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {hasPeriodParam && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setScopeToPeriod((v) => !v);
            }}
            style={{
              backgroundColor: scopeToPeriod ? "#007AFF" : cardBg,
              borderColor: scopeToPeriod ? "#007AFF" : borderColor,
              borderWidth: StyleSheet.hairlineWidth,
            }}
            className="px-3.5 py-2.5 rounded-2xl"
          >
            <Text
              style={{ color: scopeToPeriod ? "#FFFFFF" : textPrimary }}
              className="text-[12px] font-jakarta-semibold"
            >
              {scopeToPeriod ? params.periodLabel ?? "Period" : "All Time"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  const emptyComponent = (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: StyleSheet.hairlineWidth,
        borderCurve: "continuous",
      }}
      className="rounded-[22px] p-8 items-center justify-center mt-2 gap-2"
    >
      <Text
        style={{ color: textPrimary }}
        className="text-[15px] font-jakarta-bold"
      >
        No matching transactions
      </Text>
      <Text
        style={{ color: textMuted }}
        className="text-[13px] font-jakarta text-center leading-[18px]"
      >
        {transactions.length === 0
          ? "Log your first expense or income to start tracking."
          : "Try clearing your search or switching filters."}
      </Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      <BlurTargetView ref={pageBlurTargetRef} style={{ flex: 1 }}>
        {isGrouped ? (
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            stickySectionHeadersEnabled={false}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={emptyComponent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingTop: headerTop + 68,
              paddingHorizontal: 16,
              paddingBottom: Math.max(insets.bottom, 24) + 28,
            }}
            renderSectionHeader={({ section }) => {
              const subtotal = formatSectionSubtotal(
                section,
                displayCurrency,
                balancesHidden,
              );
              return (
                <View className="flex-row items-center justify-between pt-3 pb-2 px-1">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta-bold uppercase tracking-[0.6px]"
                  >
                    {section.label}
                  </Text>
                  <Text
                    style={{
                      color: subtotal.color,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[12px] font-jakarta-bold"
                  >
                    {subtotal.text}
                  </Text>
                </View>
              );
            }}
            renderItem={({ item }) => {
              const asset = assetMap.get(item.assetId);
              return (
                <View className="mb-2.5">
                  <TxRow
                    tx={item}
                    assetName={asset?.name}
                    currencyCode={asset?.currency ?? displayCurrency}
                    includeTime={prefs.includeTransactionTime}
                    customCategories={customCategories}
                    showInlineDate={false}
                    balancesHidden={balancesHidden}
                    isDark={isDark}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setDetailTx(item);
                    }}
                  />
                </View>
              );
            }}
          />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={emptyComponent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingTop: headerTop + 68,
              paddingHorizontal: 16,
              paddingBottom: Math.max(insets.bottom, 24) + 28,
              gap: 10,
            }}
            renderItem={({ item }) => {
              const asset = assetMap.get(item.assetId);
              return (
                <TxRow
                  tx={item}
                  assetName={asset?.name}
                  currencyCode={asset?.currency ?? displayCurrency}
                  includeTime={prefs.includeTransactionTime}
                  customCategories={customCategories}
                  showInlineDate
                  balancesHidden={balancesHidden}
                  isDark={isDark}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setDetailTx(item);
                  }}
                />
              );
            }}
          />
        )}
      </BlurTargetView>

      {/* Fixed Top Bar Overlay */}
      <TopStatusBarScrim
        height={headerTop + 56}
        isDark={isDark}
        lightSurfaceRgb="242, 242, 247"
      />
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          paddingTop: headerTop,
          zIndex: 1000,
        }}
        className="flex-row items-center justify-between px-5 py-3"
      >
        <LiquidGlassCircleButton
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          blurTarget={pageBlurTargetRef}
        >
          <ArrowLeft size={18} color={iconColor} strokeWidth={2.2} />
        </LiquidGlassCircleButton>

        <View className="items-center">
          <Text
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
          >
            All Transactions
          </Text>
          <Text
            style={{ color: textMuted, fontVariant: ["tabular-nums"] }}
            className="text-[11px] font-jakarta-medium"
          >
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"}
          </Text>
        </View>

        <LiquidGlassCircleButton
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setEditingTx(null);
            setFormType("expense");
            setFormOpen(true);
          }}
          accessibilityLabel="New transaction"
          blurTarget={pageBlurTargetRef}
        >
          <Plus size={18} color={iconColor} strokeWidth={2.3} />
        </LiquidGlassCircleButton>
      </View>

      <TransactionDetailSheet
        visible={Boolean(detailTx)}
        transaction={detailTx}
        onClose={() => setDetailTx(null)}
        onEdit={(tx) => {
          setDetailTx(null);
          setEditingTx(tx);
          setFormType(tx.type);
          setFormOpen(true);
        }}
      />

      <TransactionFormSheet
        visible={formOpen}
        initialType={formType}
        editingTransaction={editingTx}
        onClose={() => {
          setFormOpen(false);
          setEditingTx(null);
        }}
      />
    </View>
  );
}
