import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import { Search, X } from "lucide-react-native";
import { TxRow } from "@/components/finance/home-dashboard-components";
import type { TransactionRecord } from "@/db/database";
import { getCategoryById } from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import { usePreferences } from "@/lib/preferences";

export interface AllTransactionsSheetProps {
  visible: boolean;
  transactions: TransactionRecord[];
  periodLabel: string;
  onClose: () => void;
  onSelectTransaction: (tx: TransactionRecord) => void;
}

export function AllTransactionsSheet({
  visible,
  transactions,
  periodLabel,
  onClose,
  onSelectTransaction,
}: AllTransactionsSheetProps) {
  useSystemBarSyncOnVisibility(visible);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {visible ? (
        <AllTransactionsBody
          transactions={transactions}
          periodLabel={periodLabel}
          onClose={onClose}
          onSelectTransaction={onSelectTransaction}
        />
      ) : null}
    </Modal>
  );
}

function AllTransactionsBody({
  transactions,
  periodLabel,
  onClose,
  onSelectTransaction,
}: Omit<AllTransactionsSheetProps, "visible">) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { prefs } = usePreferences();
  const { assets, balancesHidden, displayCurrency } = useFinanceStore();

  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "expense" | "income">(
    "all",
  );

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterType !== "all" && tx.type !== filterType) return false;
      if (!q) return true;
      const cat = getCategoryById(tx.categoryId, tx.type).label.toLowerCase();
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
  }, [assetMap, filterType, query, transactions]);

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const groupBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* Header */}
      <View
        style={{
          paddingTop: Platform.OS === "ios" ? 16 : Math.max(insets.top, 16) + 6,
          borderBottomColor: dividerColor,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
        className="flex-row items-center justify-between px-5 pb-3.5"
      >
        <Pressable
          onPress={onClose}
          hitSlop={10}
          style={{
            backgroundColor: isDark
              ? "rgba(255,255,255,0.10)"
              : "rgba(0,0,0,0.06)",
          }}
          className="w-8 h-8 rounded-full items-center justify-center"
        >
          <X size={16} color={textPrimary} />
        </Pressable>

        <View className="items-center">
          <Text
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
          >
            All Transactions
          </Text>
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-medium"
          >
            {periodLabel} · {filtered.length} shown
          </Text>
        </View>

        <View className="w-8" />
      </View>

      {/* Search & Type Filter */}
      <View className="px-5 pt-3.5 pb-2 gap-3">
        <View
          style={{
            backgroundColor: groupBg,
            borderCurve: "continuous",
          }}
          className="flex-row items-center gap-2.5 px-3.5 h-11 rounded-2xl border border-black/[0.05] dark:border-white/[0.08]"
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

        <View
          style={{
            backgroundColor: isDark
              ? "rgba(255,255,255,0.08)"
              : "rgba(118,118,128,0.12)",
          }}
          className="flex-row p-1 rounded-2xl"
        >
          {(
            [
              { key: "all", label: "All" },
              { key: "expense", label: "Expenses" },
              { key: "income", label: "Income" },
            ] as const
          ).map((tab) => {
            const selected = filterType === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setFilterType(tab.key)}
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
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 24) + 20,
          gap: 10,
        }}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const asset = assetMap.get(item.assetId);
          return (
            <TxRow
              tx={item}
              assetName={asset?.name}
              currencyCode={asset?.currency ?? displayCurrency}
              includeTime={prefs.includeTransactionTime}
              balancesHidden={balancesHidden}
              isDark={isDark}
              onPress={() => {
                onClose();
                setTimeout(() => onSelectTransaction(item), 220);
              }}
            />
          );
        }}
        ListEmptyComponent={
          <View
            style={{
              backgroundColor: groupBg,
              borderCurve: "continuous",
            }}
            className="rounded-3xl p-8 items-center justify-center mt-4 border border-black/[0.04] dark:border-white/[0.08]"
          >
            <Text
              style={{ color: textPrimary }}
              className="text-[15px] font-jakarta-bold"
            >
              No matching transactions
            </Text>
            <Text
              style={{ color: textMuted }}
              className="text-[13px] font-jakarta text-center mt-1"
            >
              Try clearing your search or choosing another filter.
            </Text>
          </View>
        }
      />
    </View>
  );
}
