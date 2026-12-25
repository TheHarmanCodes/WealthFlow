import React, { useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  Paperclip,
  Pencil,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react-native";
import { CategoryBadge } from "@/components/transactions/CategoryBadge";
import { TransactionDetailSheet } from "@/components/transactions/TransactionDetailSheet";
import { TransactionFormSheet } from "@/components/transactions/TransactionFormSheet";
import { PillSwitch } from "@/components/ui/pill-switch";
import type { AssetHistoryEntry, TransactionRecord } from "@/db/database";
import {
  formatTransactionDisplayDate,
  getCategoryById,
} from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import { usePreferences } from "@/lib/preferences";
import { formatMoney, isWholeAmount } from "@/utils/currency";
import {
  getAvailableBalance,
  type WalletAsset,
} from "@/lib/wallet-constants";
import { BrandLogoMark } from "./brand-icons";
import { WalletCard } from "./wallet-card";

export interface CardDetailSheetProps {
  visible: boolean;
  asset: WalletAsset | null;
  balancesHidden?: boolean;
  onClose: () => void;
  onEdit: (asset: WalletAsset) => void;
}

function isSameMonth(isoDate: string, now: Date): boolean {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  );
}

export function CardDetailSheet({
  visible,
  asset,
  balancesHidden = false,
  onClose,
  onEdit,
}: CardDetailSheetProps) {
  useSystemBarSyncOnVisibility(visible && Boolean(asset));
  return (
    <Modal
      visible={visible && Boolean(asset)}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      {visible && asset ? (
        <CardDetailBody
          key={asset.id}
          asset={asset}
          balancesHidden={balancesHidden}
          onClose={onClose}
          onEdit={onEdit}
        />
      ) : null}
    </Modal>
  );
}

function CardDetailBody({
  asset,
  balancesHidden = false,
  onClose,
  onEdit,
}: Omit<CardDetailSheetProps, "visible"> & { asset: WalletAsset }) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { prefs } = usePreferences();
  const {
    assets,
    customCategories,
    getAssetHistory,
    setPrimaryAsset,
    deleteAsset,
  } = useFinanceStore();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  // Always resolve the freshest copy of the asset from the store
  const liveAsset = useMemo(
    () => assets.find((a) => a.id === asset.id) ?? asset,
    [assets, asset],
  );

  const cardHistory = useMemo(() => {
    if (!liveAsset) return [];
    return getAssetHistory(liveAsset.id);
  }, [getAssetHistory, liveAsset]);

  const monthlyTotals = useMemo(() => {
    if (!liveAsset) return { inflow: 0, outflow: 0 };
    const now = new Date();
    let inflow = 0;
    let outflow = 0;

    for (const entry of cardHistory) {
      if (!isSameMonth(entry.occurredAt, now)) continue;
      if (entry.kind === "transaction") {
        if (entry.transaction.type === "income") {
          inflow += entry.transaction.amount;
        } else {
          outflow += entry.transaction.amount;
        }
      } else if (entry.kind === "transfer") {
        if (entry.transfer.toAssetId === liveAsset.id) {
          inflow += entry.transfer.amount;
        } else if (entry.transfer.fromAssetId === liveAsset.id) {
          outflow += entry.transfer.amount;
        }
      }
    }
    return { inflow, outflow };
  }, [cardHistory, liveAsset]);

  if (!liveAsset) return null;

  const isCredit = liveAsset.type === "credit";
  const creditLimit = Math.max(0, liveAsset.creditLimit ?? 0);
  const availableCredit = getAvailableBalance(liveAsset);
  const utilizationPct =
    creditLimit > 0
      ? Math.min(100, (Math.max(0, liveAsset.balance) / creditLimit) * 100)
      : 0;

  const handleDeleteConfirm = async () => {
    if (deleting) return;
    setDeleting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {},
    );
    await deleteAsset(liveAsset.id);
    setDeleting(false);
    onClose();
  };

  const assetNameMap = new Map(assets.map((a) => [a.id, a.name]));

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const groupBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const renderHistoryRow = (entry: AssetHistoryEntry, idx: number) => {
    if (entry.kind === "transfer") {
      const xfer = entry.transfer;
      const isInbound = xfer.toAssetId === liveAsset.id;
      const fromName = xfer.fromAssetId
        ? (assetNameMap.get(xfer.fromAssetId) ?? "Deleted Account")
        : "Deleted Account";
      const toName = xfer.toAssetId
        ? (assetNameMap.get(xfer.toAssetId) ?? "Deleted Account")
        : "Deleted Account";

      return (
        <React.Fragment key={entry.id}>
          {idx > 0 && (
            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: dividerColor,
              }}
              className="ml-14"
            />
          )}
          <View className="flex-row items-center justify-between px-4 py-3.5 gap-3">
            <View className="flex-row items-center gap-3 flex-1">
              <View
                style={{ backgroundColor: "rgba(10, 132, 255, 0.14)" }}
                className="w-9 h-9 rounded-full items-center justify-center"
              >
                <ArrowLeftRight size={16} color="#007AFF" />
              </View>

              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  {isInbound ? `From ${fromName}` : `To ${toName}`}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta mt-0.5"
                >
                  {xfer.note ? `${xfer.note} · ` : "Transfer · "}
                  {formatTransactionDisplayDate(
                    xfer.occurredAt,
                    prefs.includeTransactionTime,
                  )}
                </Text>
              </View>
            </View>

            <Text
              style={{
                color: isInbound ? "#34C759" : "#007AFF",
                fontVariant: ["tabular-nums"],
              }}
              className="text-[14px] font-jakarta-bold"
            >
              {balancesHidden
                ? "••••"
                : formatMoney(
                    isInbound ? xfer.amount : -xfer.amount,
                    liveAsset.currency,
                    {
                      sign: isInbound ? "always" : "auto",
                      decimals: isWholeAmount(xfer.amount) ? 0 : undefined,
                    },
                  )}
            </Text>
          </View>
        </React.Fragment>
      );
    }

    const tx = entry.transaction;
    const isIncome = tx.type === "income";
    const category = getCategoryById(tx.categoryId, tx.type, customCategories);
    const hasAttachments = tx.attachments.length > 0;

    return (
      <React.Fragment key={entry.id}>
        {idx > 0 && (
          <View
            style={{
              height: StyleSheet.hairlineWidth,
              backgroundColor: dividerColor,
            }}
            className="ml-14"
          />
        )}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setSelectedTx(tx);
          }}
          className="flex-row items-center justify-between px-4 py-3.5 gap-3 active:opacity-75"
        >
          <View className="flex-row items-center gap-3 flex-1">
            <CategoryBadge category={category} size={36} borderRadius={12} />

            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Text
                  numberOfLines={1}
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold flex-shrink"
                >
                  {tx.title}
                </Text>
                {hasAttachments && (
                  <Paperclip size={11} color={textMuted} strokeWidth={2.2} />
                )}
              </View>
              <Text
                numberOfLines={1}
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta mt-0.5"
              >
                {category.label} ·{" "}
                {formatTransactionDisplayDate(
                  tx.occurredAt,
                  prefs.includeTransactionTime || tx.hasExplicitTime,
                )}
              </Text>
            </View>
          </View>

          <Text
            style={{
              color: isIncome
                ? "#30D158"
                : isDark
                  ? "#FF453A"
                  : "#FF3B30",
              fontVariant: ["tabular-nums"],
            }}
            className="text-[14px] font-jakarta-bold"
          >
            {balancesHidden
              ? "••••"
              : formatMoney(
                  isIncome ? tx.amount : -tx.amount,
                  liveAsset.currency,
                  {
                    sign: isIncome ? "always" : "auto",
                    decimals: isWholeAmount(tx.amount) ? 0 : undefined,
                  },
                )}
          </Text>
        </Pressable>
      </React.Fragment>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* Header with prominent Edit button on top-right */}
      <View
        style={{
          paddingTop: Platform.OS === "ios" ? 16 : Math.max(insets.top, 16) + 6,
          borderBottomColor: dividerColor,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
        className="flex-row items-center justify-between px-5 pb-3.5 gap-3"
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

        <View className="flex-row items-center gap-2 flex-1 justify-center">
          <BrandLogoMark
            brandId={liveAsset.brandId}
            customLogoUri={liveAsset.customLogoUri}
            size={24}
          />
          <Text
            numberOfLines={1}
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
          >
            {liveAsset.name}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onClose();
            setTimeout(() => onEdit(liveAsset), 220);
          }}
          hitSlop={10}
          className="flex-row items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#007AFF] active:opacity-80"
        >
          <Pencil size={13} color="#FFFFFF" strokeWidth={2.4} />
          <Text className="text-[13px] font-jakarta-bold text-white">Edit</Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 18,
          paddingBottom: Math.max(insets.bottom, 24) + 32,
          gap: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Card Visual Summary */}
        <View className="items-center">
          <View className="w-full max-w-[360px]">
            <WalletCard
              asset={liveAsset}
              balancesHidden={balancesHidden}
              isPreview
              compact
            />
          </View>
        </View>

        {/* This Month's Inflow vs Outflow */}
        <View className="flex-row gap-3">
          <View
            style={{
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
            }}
            className="flex-1 rounded-2xl p-4"
          >
            <View className="flex-row items-center gap-1.5 mb-1.5">
              <ArrowDownLeft size={14} color="#30D158" />
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta-semibold"
              >
                Month Inflow
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={{
                color: "#30D158",
                fontVariant: ["tabular-nums"],
              }}
              className="text-[19px] font-jakarta-bold tracking-[-0.4px]"
            >
              {balancesHidden
                ? "••••••"
                : formatMoney(monthlyTotals.inflow, liveAsset.currency)}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
            }}
            className="flex-1 rounded-2xl p-4"
          >
            <View className="flex-row items-center gap-1.5 mb-1.5">
              <ArrowUpRight size={14} color="#FF3B30" />
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta-semibold"
              >
                Month Outflow
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={{
                color: textPrimary,
                fontVariant: ["tabular-nums"],
              }}
              className="text-[19px] font-jakarta-bold tracking-[-0.4px]"
            >
              {balancesHidden
                ? "••••••"
                : formatMoney(monthlyTotals.outflow, liveAsset.currency)}
            </Text>
          </View>
        </View>

        {/* Credit Utilization Breakdown (Credit Cards only) */}
        {isCredit && (
          <View
            style={{
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
            }}
            className="rounded-2xl p-4 gap-3"
          >
            <View className="flex-row items-center justify-between">
              <Text
                style={{ color: textPrimary }}
                className="text-[15px] font-jakarta-bold"
              >
                Credit Utilization
              </Text>
              <Text
                style={{
                  color:
                    utilizationPct > 75
                      ? "#FF3B30"
                      : utilizationPct > 45
                        ? "#FF9500"
                        : "#34C759",
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[13px] font-jakarta-bold"
              >
                {utilizationPct.toFixed(1)}% Used
              </Text>
            </View>

            <View
              style={{
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.10)"
                  : "rgba(0,0,0,0.08)",
              }}
              className="w-full h-2.5 rounded-full overflow-hidden"
            >
              <View
                style={{
                  width: `${utilizationPct}%`,
                  backgroundColor:
                    utilizationPct > 75
                      ? "#FF3B30"
                      : utilizationPct > 45
                        ? "#FF9500"
                        : "#34C759",
                }}
                className="h-full rounded-full"
              />
            </View>

            <View className="flex-row items-center justify-between pt-1">
              <View>
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-medium"
                >
                  Available Credit
                </Text>
                <Text
                  style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                  className="text-[14px] font-jakarta-bold mt-0.5"
                >
                  {balancesHidden
                    ? "••••••"
                    : formatMoney(availableCredit, liveAsset.currency)}
                </Text>
              </View>

              <View className="items-center">
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-medium"
                >
                  Total Limit
                </Text>
                <Text
                  style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                  className="text-[14px] font-jakarta-bold mt-0.5"
                >
                  {balancesHidden
                    ? "••••••"
                    : formatMoney(creditLimit, liveAsset.currency)}
                </Text>
              </View>

              {liveAsset.billingDay ? (
                <View className="items-end">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[11px] font-jakarta-medium"
                  >
                    Due Day
                  </Text>
                  <View className="flex-row items-center gap-1 mt-0.5">
                    <Calendar size={12} color="#007AFF" />
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-bold"
                    >
                      Day {liveAsset.billingDay}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        )}

        {/* Card Settings & Actions */}
        <View>
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
          >
            Card Controls
          </Text>

          <View
            style={{
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
            }}
            className="rounded-2xl overflow-hidden"
          >
            <View className="px-4 py-3.5 flex-row items-center justify-between">
              <View className="flex-row items-center gap-3 flex-1 pr-3">
                <View className="w-9 h-9 rounded-xl bg-[#30D158]/15 items-center justify-center">
                  <ShieldCheck size={18} color="#30D158" />
                </View>
                <View className="flex-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[15px] font-jakarta-semibold"
                  >
                    Set as Default Payment Card
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta mt-0.5"
                  >
                    Default source for Home tab expenses
                  </Text>
                </View>
              </View>
              <PillSwitch
                value={liveAsset.isPrimary}
                disabled={liveAsset.isPrimary}
                onValueChange={(next) => {
                  if (next) {
                    Haptics.notificationAsync(
                      Haptics.NotificationFeedbackType.Success,
                    ).catch(() => {});
                    void setPrimaryAsset(liveAsset.id);
                  }
                }}
                accessibilityLabel="Set as default payment card"
              />
            </View>
          </View>
        </View>

        {/* Delete Card Action */}
        <View className="gap-3">
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setConfirmDelete((v) => !v);
            }}
            style={{
              backgroundColor: groupBg,
              borderColor: confirmDelete
                ? "rgba(255, 59, 48, 0.45)"
                : borderColor,
              borderWidth: 1,
            }}
            className="h-12 rounded-2xl flex-row items-center justify-center gap-2 active:opacity-75"
          >
            <Trash2 size={16} color="#FF3B30" />
            <Text className="text-[14px] font-jakarta-bold text-[#FF3B30]">
              Delete Card
            </Text>
          </Pressable>

          {confirmDelete && (
            <View
              style={{
                backgroundColor: isDark ? "rgba(255, 59, 48, 0.14)" : "#FFEAEA",
                borderColor: "rgba(255, 59, 48, 0.35)",
                borderWidth: 1,
              }}
              className="rounded-2xl p-4 gap-3"
            >
              <Text
                style={{ color: textPrimary }}
                className="text-[14px] font-jakarta-semibold"
              >
                Remove {liveAsset.name} from your wallet?
              </Text>
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta leading-[17px]"
              >
                This deletes the card and its linked transactions from this
                device. Transfers with other accounts remain visible on those
                surviving accounts (shown as “From Deleted Account” or “To
                Deleted Account”).
              </Text>
              <View className="flex-row gap-2.5">
                <Pressable
                  onPress={() => setConfirmDelete(false)}
                  style={{
                    backgroundColor: groupBg,
                    borderColor,
                    borderWidth: 1,
                  }}
                  className="flex-1 h-10 rounded-xl items-center justify-center"
                >
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[13px] font-jakarta-semibold"
                  >
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleDeleteConfirm()}
                  disabled={deleting}
                  className="flex-1 h-10 rounded-xl bg-[#FF3B30] items-center justify-center"
                >
                  <Text className="text-[13px] font-jakarta-bold text-white">
                    {deleting ? "Deleting..." : "Confirm Delete"}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* Card Activity List */}
        <View>
          <View className="flex-row items-center justify-between mb-2 px-1">
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px]"
            >
              Card Activity
            </Text>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-medium"
            >
              {cardHistory.length}{" "}
              {cardHistory.length === 1 ? "entry" : "entries"}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
            }}
            className="rounded-2xl overflow-hidden"
          >
            {cardHistory.length === 0 ? (
              <View className="py-8 px-5 items-center justify-center">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  No activity on this card yet
                </Text>
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta text-center mt-1"
                >
                  Expenses, income, and transfers linked to this card will
                  appear here.
                </Text>
              </View>
            ) : (
              cardHistory.map((entry, idx) => renderHistoryRow(entry, idx))
            )}
          </View>
        </View>
      </ScrollView>

      <TransactionDetailSheet
        visible={Boolean(selectedTx)}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onEdit={(tx) => {
          setSelectedTx(null);
          setEditingTx(tx);
        }}
      />

      <TransactionFormSheet
        visible={Boolean(editingTx)}
        editingTransaction={editingTx}
        onClose={() => setEditingTx(null)}
      />
    </View>
  );
}
