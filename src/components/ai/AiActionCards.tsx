import { HapticsController as Haptics } from "@/utils/haptics";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { CurrencyAmountInput } from "@/components/ui/currency-amount-input";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard,
  FileSpreadsheet,
  Pencil,
  Receipt,
  SkipForward,
  Trash2,
} from "lucide-react-native";
import { CategoryBadge } from "@/components/transactions/CategoryBadge";
import type { CreateTransactionInput } from "@/db/database";
import type {
  AiActionCard,
  DeleteTransactionsActionCard,
  SingleTransactionActionCard,
  StatementReviewQueueActionCard,
  UpdateTransactionActionCard,
} from "@/lib/ai-chat-schema";
import {
  formatFormDateLabel,
  getCategoriesByType,
  getCategoryById,
  getOtherCategoryId,
  type TransactionType,
} from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import { WALLET_THEMES } from "@/lib/wallet-constants";
import { parseCanonicalAmount } from "@/utils/amount-input";
import { formatMoney, isWholeAmount } from "@/utils/currency";

export interface AiActionCardProps {
  messageId: string;
  card: AiActionCard;
  onUpdateCard: (messageId: string, nextCard: AiActionCard) => void;
  onOpenFullForm: (
    draft: Partial<CreateTransactionInput>,
    messageId: string,
    card: SingleTransactionActionCard,
  ) => void;
  onToast?: (msg: string) => void;
}

export function AiActionCardRenderer(props: AiActionCardProps) {
  switch (props.card.kind) {
    case "single_transaction":
      return <SingleTransactionActionCardView {...props} card={props.card} />;
    case "statement_review_queue":
      return <StatementReviewQueueCardView {...props} card={props.card} />;
    case "update_transaction":
      return <UpdateTransactionDiffCardView {...props} card={props.card} />;
    case "delete_transactions":
      return <DeleteTransactionsListCardView {...props} card={props.card} />;
    default:
      return null;
  }
}

function SingleTransactionActionCardView({
  messageId,
  card,
  onUpdateCard,
  onOpenFullForm,
  onToast,
}: Omit<AiActionCardProps, "card"> & { card: SingleTransactionActionCard }) {
  const isDark = useColorScheme() === "dark";
  const {
    assets,
    primaryAsset,
    customCategories,
    displayCurrency,
    createTransaction,
    quickCreateCashWallet,
  } = useFinanceStore();

  const [type, setType] = useState<TransactionType>(card.draft.type);
  const [title, setTitle] = useState(card.draft.title);
  const [amountText, setAmountText] = useState(
    card.draft.amount > 0 ? String(card.draft.amount) : "",
  );
  const [categoryId, setCategoryId] = useState(card.draft.categoryId);
  const [assetId, setAssetId] = useState(
    card.draft.assetId ?? primaryAsset?.id ?? assets[0]?.id ?? "",
  );
  const [itemsExpanded, setItemsExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const subtleBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const borderColor = isDark
    ? "rgba(255,255,255,0.10)"
    : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#111827";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const resolvedAsset =
    assets.find((a) => a.id === assetId) ?? primaryAsset ?? assets[0] ?? null;
  const currency = resolvedAsset?.currency ?? displayCurrency;
  const categories = useMemo(
    () => getCategoriesByType(type, customCategories),
    [type, customCategories],
  );
  const lineItems = card.draft.lineItems ?? [];
  const parsedDate = new Date(card.draft.occurredAt);
  const dateLabel = Number.isNaN(parsedDate.getTime())
    ? card.draft.occurredAt
    : formatFormDateLabel(parsedDate);

  const isLocked = card.status === "saved" || card.status === "dismissed";

  const handleToggleType = (nextType: TransactionType) => {
    if (isLocked || nextType === type) return;
    Haptics.selectionAsync().catch(() => {});
    setType(nextType);
    const valid = getCategoriesByType(nextType, customCategories);
    if (!valid.some((c) => c.id === categoryId)) {
      setCategoryId(getOtherCategoryId(nextType));
    }
  };

  const handleSave = async () => {
    if (isLocked || saving) return;
    setErrorMsg(null);
    const parsedAmount = parseCanonicalAmount(amountText);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg("Enter a valid amount greater than 0.");
      return;
    }
    if (!title.trim()) {
      setErrorMsg("Enter a merchant or title.");
      return;
    }

    setSaving(true);
    try {
      let targetAssetId = resolvedAsset?.id ?? "";
      if (!targetAssetId) {
        const cash = await quickCreateCashWallet();
        targetAssetId = cash.id;
        setAssetId(cash.id);
      }

      const saved = await createTransaction({
        type,
        amount: Math.round(parsedAmount * 100) / 100,
        title: title.trim(),
        merchantName: card.draft.merchantName ?? title.trim(),
        categoryId,
        assetId: targetAssetId,
        paymentMethod: card.draft.paymentMethod ?? undefined,
        occurredAt: card.draft.occurredAt,
        hasExplicitTime: Boolean(card.draft.hasExplicitTime),
        notes: card.draft.notes,
        tags: card.draft.tags,
        attachments: card.draft.attachments,
        subTotal: card.draft.subTotal,
        taxAmount: card.draft.taxAmount,
        discountAmount: card.draft.discountAmount,
        lineItems: card.draft.lineItems,
        sourceType: card.draft.sourceType,
        referenceId: card.draft.referenceId,
      });

      onUpdateCard(messageId, {
        ...card,
        status: "saved",
        savedTransactionId: saved.id,
        draft: {
          ...card.draft,
          type,
          title: title.trim(),
          amount: saved.amount,
          categoryId,
          assetId: targetAssetId,
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      onToast?.(`Added ${formatMoney(saved.amount, currency)}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save transaction.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: 1,
        borderCurve: "continuous",
      }}
      className="mt-2.5 rounded-[22px] p-4 gap-3 w-full"
    >
      {/* Header + Status */}
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <View className="w-8 h-8 rounded-xl bg-[#007AFF]/12 items-center justify-center">
            <Receipt size={16} color="#007AFF" />
          </View>
          <Text
            style={{ color: textPrimary }}
            className="text-[14px] font-jakarta-bold"
          >
            Draft Transaction
          </Text>
        </View>

        {card.status === "saved" && (
          <View className="flex-row items-center gap-1 rounded-full bg-[#30D158]/15 px-2.5 py-1">
            <CheckCircle2 size={13} color="#30D158" strokeWidth={2.4} />
            <Text className="text-[11px] font-jakarta-bold text-[#30D158]">
              Added ✓
            </Text>
          </View>
        )}
      </View>

      {/* Type Segmented Pill */}
      <View
        style={{ backgroundColor: subtleBg, borderCurve: "continuous" }}
        className="flex-row p-1 rounded-xl"
      >
        {(["expense", "income"] as const).map((t) => {
          const active = type === t;
          return (
            <Pressable
              key={t}
              disabled={isLocked}
              onPress={() => handleToggleType(t)}
              style={{
                backgroundColor: active ? cardBg : "transparent",
                borderCurve: "continuous",
              }}
              className="flex-1 py-1.5 rounded-lg items-center"
            >
              <Text
                style={{
                  color: active
                    ? t === "income"
                      ? "#30D158"
                      : "#007AFF"
                    : textMuted,
                }}
                className="text-[12.5px] font-jakarta-bold capitalize"
              >
                {t}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Title & Amount Row */}
      <View className="flex-row gap-2.5">
        <View
          style={{
            backgroundColor: subtleBg,
            borderCurve: "continuous",
          }}
          className="flex-1 rounded-xl px-3 py-2"
        >
          <Text
            style={{ color: textMuted }}
            className="text-[10px] font-jakarta-semibold uppercase tracking-[0.4px]"
          >
            Title / Merchant
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            editable={!isLocked}
            style={{ color: textPrimary }}
            className="text-[14px] font-jakarta-semibold mt-0.5 p-0"
            placeholder="Merchant name"
            placeholderTextColor={textMuted}
          />
        </View>

        <View
          style={{
            backgroundColor: subtleBg,
            borderCurve: "continuous",
          }}
          className="w-[122px] rounded-xl px-3 py-2"
        >
          <Text
            style={{ color: textMuted }}
            className="text-[10px] font-jakarta-semibold uppercase tracking-[0.4px]"
          >
            Amount ({currency})
          </Text>
          <CurrencyAmountInput
            variant="inline"
            value={amountText}
            onChangeValue={(result) => setAmountText(result.raw)}
            currencyCode={currency}
            editable={!isLocked}
            accentColor={type === "income" ? "#30D158" : textPrimary}
            align="left"
            showSymbol={false}
            placeholder="0"
            baseFontSize={15}
            minFontSize={12}
            accessibilityLabel={`Amount in ${currency}`}
            containerStyle={{ marginTop: 2 }}
            inputStyle={{ paddingHorizontal: 2, paddingVertical: 2 }}
          />
        </View>
      </View>

      {/* Category Pill Picker */}
      <View className="gap-1.5">
        <Text
          style={{ color: textMuted }}
          className="text-[11px] font-jakarta-semibold px-0.5"
        >
          Category
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 6 }}
        >
          {categories.map((cat) => {
            const selected = cat.id === categoryId;
            return (
              <Pressable
                key={cat.id}
                disabled={isLocked}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setCategoryId(cat.id);
                }}
                style={{
                  backgroundColor: selected
                    ? isDark
                      ? "rgba(10,132,255,0.22)"
                      : "rgba(0,122,255,0.12)"
                    : subtleBg,
                  borderColor: selected ? "#007AFF" : "transparent",
                  borderWidth: 1,
                  borderCurve: "continuous",
                }}
                className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-full"
              >
                <CategoryBadge
                  category={cat}
                  size={20}
                  borderRadius={6}
                  selected={false}
                />
                <Text
                  numberOfLines={1}
                  style={{ color: selected ? "#007AFF" : textPrimary }}
                  className="text-[12px] font-jakarta-semibold"
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Wallet Account Picker */}
      <View className="gap-1.5">
        <View className="flex-row items-center justify-between px-0.5">
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-semibold"
          >
            {type === "income" ? "Deposit To" : "Pay With"}
          </Text>
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-medium"
          >
            {dateLabel}
          </Text>
        </View>

        {assets.length === 0 ? (
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta"
          >
            A Cash wallet will be created automatically when you save.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 6 }}
          >
            {assets.map((asset) => {
              const selected = asset.id === (resolvedAsset?.id ?? "");
              const dotColor =
                WALLET_THEMES[asset.themeId]?.swatchColor ?? "#007AFF";
              return (
                <Pressable
                  key={asset.id}
                  disabled={isLocked}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setAssetId(asset.id);
                  }}
                  style={{
                    backgroundColor: selected
                      ? isDark
                        ? "rgba(10,132,255,0.22)"
                        : "rgba(0,122,255,0.12)"
                      : subtleBg,
                    borderColor: selected ? "#007AFF" : "transparent",
                    borderWidth: 1,
                    borderCurve: "continuous",
                  }}
                  className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
                >
                  <View
                    style={{ backgroundColor: dotColor }}
                    className="w-2.5 h-2.5 rounded-full"
                  />
                  <Text
                    numberOfLines={1}
                    style={{ color: selected ? "#007AFF" : textPrimary }}
                    className="text-[12px] font-jakarta-semibold"
                  >
                    {asset.name}
                    {asset.cardNumberLast4 ? ` ••${asset.cardNumberLast4}` : ""}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Collapsible Receipt Line Items */}
      {lineItems.length > 0 && (
        <View
          style={{
            backgroundColor: subtleBg,
            borderCurve: "continuous",
          }}
          className="rounded-xl overflow-hidden"
        >
          <Pressable
            onPress={() => setItemsExpanded((v) => !v)}
            className="flex-row items-center justify-between px-3 py-2.5 active:opacity-75"
          >
            <Text
              style={{ color: textPrimary }}
              className="text-[12.5px] font-jakarta-semibold"
            >
              Line Items ({lineItems.length})
            </Text>
            {itemsExpanded ? (
              <ChevronUp size={15} color={textMuted} />
            ) : (
              <ChevronDown size={15} color={textMuted} />
            )}
          </Pressable>

          {itemsExpanded && (
            <View
              style={{
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: borderColor,
              }}
              className="px-3 py-2 gap-1.5"
            >
              {lineItems.map((item, idx) => (
                <View
                  key={`${item.name}-${idx}`}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text
                    numberOfLines={1}
                    style={{ color: textPrimary }}
                    className="text-[12px] font-jakarta flex-1"
                  >
                    {item.qty > 1 ? `${item.qty}× ` : ""}
                    {item.name}
                  </Text>
                  <Text
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[12px] font-jakarta-semibold"
                  >
                    {formatMoney(item.totalPrice, currency)}
                  </Text>
                </View>
              ))}
              {(card.draft.subTotal !== undefined ||
                card.draft.taxAmount !== undefined ||
                card.draft.discountAmount !== undefined) && (
                <View
                  style={{
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: borderColor,
                  }}
                  className="pt-1.5 mt-1 gap-0.5"
                >
                  {card.draft.subTotal !== undefined && (
                    <View className="flex-row justify-between">
                      <Text
                        style={{ color: textMuted }}
                        className="text-[11px] font-jakarta"
                      >
                        Subtotal
                      </Text>
                      <Text
                        style={{
                          color: textMuted,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[11px] font-jakarta-semibold"
                      >
                        {formatMoney(card.draft.subTotal, currency)}
                      </Text>
                    </View>
                  )}
                  {card.draft.taxAmount !== undefined && (
                    <View className="flex-row justify-between">
                      <Text
                        style={{ color: textMuted }}
                        className="text-[11px] font-jakarta"
                      >
                        Tax
                      </Text>
                      <Text
                        style={{
                          color: textMuted,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[11px] font-jakarta-semibold"
                      >
                        {formatMoney(card.draft.taxAmount, currency)}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {errorMsg && (
        <Text className="text-[12px] font-jakarta-medium text-[#FF3B30]">
          {errorMsg}
        </Text>
      )}

      {/* Actions */}
      {!isLocked && (
        <View className="flex-row gap-2 pt-0.5">
          <Pressable
            onPress={() => {
              const parsedAmount = parseCanonicalAmount(amountText);
              const resolvedAmount =
                Number.isFinite(parsedAmount) && parsedAmount > 0
                  ? parsedAmount
                  : card.draft.amount;
              onOpenFullForm(
                {
                  type,
                  amount: resolvedAmount,
                  title: title.trim() || card.draft.title,
                  merchantName: card.draft.merchantName,
                  categoryId,
                  assetId: resolvedAsset?.id ?? undefined,
                  paymentMethod: card.draft.paymentMethod ?? undefined,
                  occurredAt: card.draft.occurredAt,
                  hasExplicitTime: Boolean(card.draft.hasExplicitTime),
                  notes: card.draft.notes,
                  tags: card.draft.tags,
                  attachments: card.draft.attachments,
                  subTotal: card.draft.subTotal,
                  taxAmount: card.draft.taxAmount,
                  discountAmount: card.draft.discountAmount,
                  lineItems: card.draft.lineItems,
                  sourceType: card.draft.sourceType,
                  referenceId: card.draft.referenceId,
                },
                messageId,
                card,
              );
            }}
            style={{
              backgroundColor: subtleBg,
              borderCurve: "continuous",
            }}
            className="px-3.5 h-10 rounded-xl flex-row items-center justify-center gap-1.5 active:opacity-75"
          >
            <Pencil size={13} color={textPrimary} />
            <Text
              style={{ color: textPrimary }}
              className="text-[12.5px] font-jakarta-semibold"
            >
              Open Full Form
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void handleSave()}
            disabled={saving}
            style={{ borderCurve: "continuous" }}
            className="flex-1 h-10 rounded-xl bg-[#007AFF] flex-row items-center justify-center gap-1.5 active:opacity-85"
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Check size={15} color="#FFFFFF" strokeWidth={2.5} />
                <Text className="text-[13px] font-jakarta-bold text-white">
                  Approve &amp; Save
                </Text>
              </>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

function StatementReviewQueueCardView({
  messageId,
  card,
  onUpdateCard,
  onToast,
}: Omit<AiActionCardProps, "card"> & { card: StatementReviewQueueActionCard }) {
  const isDark = useColorScheme() === "dark";
  const {
    assets,
    primaryAsset,
    customCategories,
    displayCurrency,
    createTransaction,
    createTransactionsBatch,
    quickCreateCashWallet,
  } = useFinanceStore();

  const [saving, setSaving] = useState(false);
  const [batchSaving, setBatchSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [queueExpanded, setQueueExpanded] = useState(true);

  const items = card.items;
  const activeIndex = Math.max(0, Math.min(card.activeIndex, items.length - 1));
  const activeItem = items[activeIndex];

  // Draft edits for the currently focused step item
  const [editItemId, setEditItemId] = useState(activeItem?.id ?? "");
  const [stepTitle, setStepTitle] = useState(activeItem?.title ?? "");
  const [stepType, setStepType] = useState<TransactionType>(
    activeItem?.type ?? "expense",
  );
  const [stepCategoryId, setStepCategoryId] = useState(
    activeItem?.categoryId ?? "other_expense",
  );
  const [stepNotes, setStepNotes] = useState(activeItem?.notes ?? "");

  if (activeItem && activeItem.id !== editItemId) {
    setEditItemId(activeItem.id);
    setStepTitle(activeItem.title);
    setStepType(activeItem.type);
    setStepCategoryId(activeItem.categoryId);
    setStepNotes(activeItem.notes ?? "");
  }

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const subtleBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const borderColor = isDark
    ? "rgba(255,255,255,0.10)"
    : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#111827";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const selectedAsset =
    assets.find((a) => a.id === card.targetAssetId) ??
    primaryAsset ??
    assets[0] ??
    null;
  const currency = selectedAsset?.currency ?? displayCurrency;

  const addedCount = items.filter((i) => i.status === "added").length;
  const needReviewCount = items.filter(
    (i) => i.needsReview && i.status === "pending",
  ).length;
  const clearPendingItems = items.filter(
    (i) =>
      i.status === "pending" &&
      !i.needsReview &&
      !i.isDuplicate &&
      i.confidence !== "low",
  );

  const stepCategories = useMemo(
    () => getCategoriesByType(stepType, customCategories),
    [stepType, customCategories],
  );

  const findNextPendingIndex = (
    updatedItems: typeof items,
    fromIdx: number,
  ): number => {
    for (let i = fromIdx + 1; i < updatedItems.length; i += 1) {
      if (updatedItems[i].status === "pending") return i;
    }
    const anyPending = updatedItems.findIndex((i) => i.status === "pending");
    return anyPending !== -1 ? anyPending : fromIdx;
  };

  const jumpToNextNeedsReview = () => {
    const after = items.findIndex(
      (item, idx) =>
        idx > activeIndex && item.status === "pending" && item.needsReview,
    );
    const target =
      after !== -1
        ? after
        : items.findIndex(
            (item) => item.status === "pending" && item.needsReview,
          );
    if (target !== -1) {
      Haptics.selectionAsync().catch(() => {});
      onUpdateCard(messageId, { ...card, activeIndex: target });
    }
  };

  const handleVerifyAndAddActive = async () => {
    if (!activeItem || activeItem.status !== "pending" || saving) return;
    setErrorMsg(null);
    const cleanTitle = stepTitle.trim() || activeItem.title;
    setSaving(true);
    try {
      let targetAssetId = selectedAsset?.id ?? "";
      if (!targetAssetId) {
        const cash = await quickCreateCashWallet();
        targetAssetId = cash.id;
      }

      const saved = await createTransaction({
        type: stepType,
        amount: activeItem.amount,
        title: cleanTitle,
        merchantName: activeItem.merchantName ?? cleanTitle,
        categoryId: stepCategoryId,
        assetId: targetAssetId,
        paymentMethod: activeItem.paymentMethod ?? undefined,
        occurredAt: activeItem.occurredAt,
        hasExplicitTime: false,
        notes: stepNotes.trim() || undefined,
        sourceType: "ai_statement",
        referenceId: activeItem.referenceId,
      });

      const updatedItems = items.map((item, idx) =>
        idx === activeIndex
          ? {
              ...item,
              title: cleanTitle,
              type: stepType,
              categoryId: stepCategoryId,
              notes: stepNotes.trim() || undefined,
              status: "added" as const,
              needsReview: false,
              savedTransactionId: saved.id,
            }
          : item,
      );
      const nextIdx = findNextPendingIndex(updatedItems, activeIndex);
      onUpdateCard(messageId, {
        ...card,
        targetAssetId,
        items: updatedItems,
        activeIndex: nextIdx,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      onToast?.(`Verified ${cleanTitle}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save entry.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSkipActive = () => {
    if (!activeItem || activeItem.status !== "pending") return;
    Haptics.selectionAsync().catch(() => {});
    const updatedItems = items.map((item, idx) =>
      idx === activeIndex ? { ...item, status: "skipped" as const } : item,
    );
    const nextIdx = findNextPendingIndex(updatedItems, activeIndex);
    onUpdateCard(messageId, {
      ...card,
      items: updatedItems,
      activeIndex: nextIdx,
    });
  };

  const handleAddAllClearItems = async () => {
    if (clearPendingItems.length === 0 || batchSaving) return;
    setErrorMsg(null);
    setBatchSaving(true);
    try {
      let targetAssetId = selectedAsset?.id ?? "";
      if (!targetAssetId) {
        const cash = await quickCreateCashWallet();
        targetAssetId = cash.id;
      }

      const clearIds = new Set(clearPendingItems.map((i) => i.id));
      const savedRows = await createTransactionsBatch(
        clearPendingItems.map((item) => ({
          type: item.type,
          amount: item.amount,
          title: item.title,
          merchantName: item.merchantName ?? item.title,
          categoryId: item.categoryId,
          assetId: targetAssetId,
          paymentMethod: item.paymentMethod ?? undefined,
          occurredAt: item.occurredAt,
          hasExplicitTime: false,
          notes: item.notes,
          sourceType: "ai_statement",
          referenceId: item.referenceId,
        })),
      );
      const savedMap = new Map<string, string>();
      clearPendingItems.forEach((item, idx) => {
        if (savedRows[idx]) {
          savedMap.set(item.id, savedRows[idx].id);
        }
      });

      const updatedItems = items.map((item) =>
        clearIds.has(item.id)
          ? {
              ...item,
              status: "added" as const,
              savedTransactionId: savedMap.get(item.id),
            }
          : item,
      );
      const nextIdx = findNextPendingIndex(updatedItems, activeIndex);
      onUpdateCard(messageId, {
        ...card,
        targetAssetId,
        items: updatedItems,
        activeIndex: nextIdx,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      onToast?.(`Added ${clearPendingItems.length} clear entries`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Batch save encountered an error.",
      );
    } finally {
      setBatchSaving(false);
    }
  };

  if (items.length === 0) return null;

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: 1,
        borderCurve: "continuous",
      }}
      className="mt-2.5 rounded-[22px] p-4 gap-3.5 w-full"
    >
      {/* Header & Progress */}
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2 flex-1">
          <View className="w-8 h-8 rounded-xl bg-[#007AFF]/12 items-center justify-center">
            <FileSpreadsheet size={16} color="#007AFF" />
          </View>
          <View className="flex-1">
            <Text
              style={{ color: textPrimary }}
              className="text-[14px] font-jakarta-bold"
            >
              Statement Review Queue
            </Text>
            <Text
              style={{ color: textMuted, fontVariant: ["tabular-nums"] }}
              className="text-[11.5px] font-jakarta-medium"
            >
              Verified {addedCount} of {items.length}
              {needReviewCount > 0 ? ` · ${needReviewCount} Need Review` : ""}
            </Text>
          </View>
        </View>
      </View>

      {/* Reconciliation Summary Pill */}
      {card.statementSummary && (
        <View
          style={{
            backgroundColor: subtleBg,
            borderCurve: "continuous",
          }}
          className="rounded-xl px-3 py-2 flex-row items-center justify-between flex-wrap gap-1.5"
        >
          <Text
            style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
            className="text-[11.5px] font-jakarta-semibold"
          >
            {card.statementSummary.debitCount} Debits ·{" "}
            {formatMoney(card.statementSummary.totalDebits, currency)}
          </Text>
          <Text
            style={{ color: "#30D158", fontVariant: ["tabular-nums"] }}
            className="text-[11.5px] font-jakarta-semibold"
          >
            {card.statementSummary.creditCount} Credits ·{" "}
            {formatMoney(card.statementSummary.totalCredits, currency)}
          </Text>
        </View>
      )}

      {/* Target Wallet Account Selector */}
      <View className="gap-1.5">
        <Text
          style={{ color: textMuted }}
          className="text-[11px] font-jakarta-semibold"
        >
          Target Account{card.matchedBankHint ? ` (${card.matchedBankHint})` : ""}
        </Text>
        {assets.length === 0 ? (
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta"
          >
            No Wallet cards yet — verifying creates a Cash wallet automatically.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 6 }}
          >
            {assets.map((asset) => {
              const selected = asset.id === (selectedAsset?.id ?? "");
              const dotColor =
                WALLET_THEMES[asset.themeId]?.swatchColor ?? "#007AFF";
              return (
                <Pressable
                  key={asset.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onUpdateCard(messageId, { ...card, targetAssetId: asset.id });
                  }}
                  style={{
                    backgroundColor: selected
                      ? isDark
                        ? "rgba(10,132,255,0.22)"
                        : "rgba(0,122,255,0.12)"
                      : subtleBg,
                    borderColor: selected ? "#007AFF" : "transparent",
                    borderWidth: 1,
                    borderCurve: "continuous",
                  }}
                  className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
                >
                  <CreditCard size={12} color={dotColor} />
                  <Text
                    numberOfLines={1}
                    style={{ color: selected ? "#007AFF" : textPrimary }}
                    className="text-[12px] font-jakarta-semibold"
                  >
                    {asset.name}
                    {asset.cardNumberLast4 ? ` ••${asset.cardNumberLast4}` : ""}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Focused Step-by-Step Verification Card */}
      {activeItem && (
        <View
          style={{
            backgroundColor: subtleBg,
            borderCurve: "continuous",
            borderColor: activeItem.needsReview
              ? "rgba(255, 149, 0, 0.45)"
              : borderColor,
            borderWidth: 1,
          }}
          className="rounded-2xl p-3.5 gap-2.5"
        >
          {/* Stepper Bar */}
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-1.5">
              <Pressable
                disabled={activeIndex === 0}
                onPress={() =>
                  onUpdateCard(messageId, {
                    ...card,
                    activeIndex: Math.max(0, activeIndex - 1),
                  })
                }
                style={{ opacity: activeIndex === 0 ? 0.35 : 1 }}
                className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 items-center justify-center"
              >
                <ChevronLeft size={15} color={textPrimary} />
              </Pressable>
              <Text
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[12px] font-jakarta-bold px-1"
              >
                Item {activeIndex + 1} of {items.length}
              </Text>
              <Pressable
                disabled={activeIndex >= items.length - 1}
                onPress={() =>
                  onUpdateCard(messageId, {
                    ...card,
                    activeIndex: Math.min(items.length - 1, activeIndex + 1),
                  })
                }
                style={{ opacity: activeIndex >= items.length - 1 ? 0.35 : 1 }}
                className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 items-center justify-center"
              >
                <ChevronRight size={15} color={textPrimary} />
              </Pressable>
            </View>

            {needReviewCount > 0 && (
              <Pressable
                onPress={jumpToNextNeedsReview}
                className="px-2.5 py-1 rounded-full bg-[#FF9500]/15 active:opacity-75"
              >
                <Text className="text-[11px] font-jakarta-bold text-[#FF9500]">
                  Jump to Needs Review
                </Text>
              </Pressable>
            )}
          </View>

          {/* Status & Review Flags */}
          {activeItem.needsReview && activeItem.status === "pending" && (
            <View className="flex-row items-start gap-2 rounded-xl bg-[#FF9500]/14 px-2.5 py-2">
              <AlertTriangle size={14} color="#FF9500" style={{ marginTop: 1 }} />
              <Text className="flex-1 text-[11.5px] font-jakarta-semibold text-[#C97100] dark:text-[#FFB340]">
                {activeItem.reviewReason ||
                  "Flagged for review — confirm merchant & category before adding."}
              </Text>
            </View>
          )}

          {activeItem.isDuplicate && (
            <View className="flex-row items-start gap-2 rounded-xl bg-[#FF9500]/14 px-2.5 py-2">
              <AlertTriangle size={14} color="#FF9500" style={{ marginTop: 1 }} />
              <Text className="flex-1 text-[11.5px] font-jakarta-semibold text-[#C97100] dark:text-[#FFB340]">
                Already Logged: {activeItem.duplicateReason || "Matches an existing entry."}
              </Text>
            </View>
          )}

          {/* Amount + Date + Type */}
          <View className="flex-row items-center justify-between gap-2">
            <View>
              <Text
                selectable
                style={{
                  color: stepType === "income" ? "#30D158" : textPrimary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[20px] font-jakarta-bold"
              >
                {formatMoney(
                  stepType === "income" ? activeItem.amount : -activeItem.amount,
                  currency,
                  {
                    sign: stepType === "income" ? "always" : "auto",
                    decimals: isWholeAmount(activeItem.amount) ? 0 : undefined,
                  },
                )}
              </Text>
              <Text
                style={{ color: textMuted }}
                className="text-[11px] font-jakarta-medium"
              >
                {formatFormDateLabel(new Date(activeItem.occurredAt))}
                {activeItem.referenceId ? ` · UTR ${activeItem.referenceId}` : ""}
              </Text>
            </View>

            <View className="flex-row rounded-lg overflow-hidden border border-black/10 dark:border-white/10">
              {(["expense", "income"] as const).map((t) => (
                <Pressable
                  key={t}
                  disabled={activeItem.status !== "pending"}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setStepType(t);
                    const valid = getCategoriesByType(t, customCategories);
                    if (!valid.some((c) => c.id === stepCategoryId)) {
                      setStepCategoryId(getOtherCategoryId(t));
                    }
                  }}
                  style={{
                    backgroundColor:
                      stepType === t
                        ? t === "income"
                          ? "#30D158"
                          : "#007AFF"
                        : "transparent",
                  }}
                  className="px-2.5 py-1"
                >
                  <Text
                    style={{
                      color: stepType === t ? "#FFFFFF" : textMuted,
                    }}
                    className="text-[11px] font-jakarta-bold capitalize"
                  >
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Editable Title & Notes */}
          <TextInput
            value={stepTitle}
            onChangeText={setStepTitle}
            editable={activeItem.status === "pending"}
            placeholder="Title / Payee"
            placeholderTextColor={textMuted}
            style={{
              backgroundColor: cardBg,
              color: textPrimary,
              borderCurve: "continuous",
            }}
            className="rounded-xl px-3 py-2 text-[13.5px] font-jakarta-semibold"
          />

          <TextInput
            value={stepNotes}
            onChangeText={setStepNotes}
            editable={activeItem.status === "pending"}
            placeholder="Optional note or clarification..."
            placeholderTextColor={textMuted}
            style={{
              backgroundColor: cardBg,
              color: textPrimary,
              borderCurve: "continuous",
            }}
            className="rounded-xl px-3 py-1.5 text-[12px] font-jakarta"
          />

          {activeItem.rawNarration ? (
            <Text
              numberOfLines={2}
              selectable
              style={{ color: textMuted }}
              className="text-[11px] font-jakarta leading-[15px] px-0.5"
            >
              Narration: {activeItem.rawNarration}
            </Text>
          ) : null}

          {/* Category Strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 6 }}
          >
            {stepCategories.map((cat) => {
              const selected = cat.id === stepCategoryId;
              return (
                <Pressable
                  key={cat.id}
                  disabled={activeItem.status !== "pending"}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setStepCategoryId(cat.id);
                  }}
                  style={{
                    backgroundColor: selected
                      ? isDark
                        ? "rgba(10,132,255,0.22)"
                        : "rgba(0,122,255,0.12)"
                      : cardBg,
                    borderColor: selected ? "#007AFF" : "transparent",
                    borderWidth: 1,
                    borderCurve: "continuous",
                  }}
                  className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full"
                >
                  <CategoryBadge category={cat} size={18} borderRadius={6} />
                  <Text
                    style={{ color: selected ? "#007AFF" : textPrimary }}
                    className="text-[11.5px] font-jakarta-semibold"
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {errorMsg && (
            <Text className="text-[12px] font-jakarta-medium text-[#FF3B30]">
              {errorMsg}
            </Text>
          )}

          {/* Active Item Controls */}
          {activeItem.status === "pending" ? (
            <View className="flex-row gap-2 pt-0.5">
              <Pressable
                onPress={handleSkipActive}
                style={{ backgroundColor: cardBg, borderCurve: "continuous" }}
                className="px-3.5 h-9 rounded-xl flex-row items-center gap-1 active:opacity-75"
              >
                <SkipForward size={13} color={textMuted} />
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta-semibold"
                >
                  Skip
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleVerifyAndAddActive()}
                disabled={saving}
                style={{ borderCurve: "continuous" }}
                className="flex-1 h-9 rounded-xl bg-[#007AFF] flex-row items-center justify-center gap-1.5 active:opacity-85"
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
                    <Text className="text-[12.5px] font-jakarta-bold text-white">
                      Verify &amp; Add
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          ) : (
            <View className="flex-row items-center gap-1.5 py-1">
              <CheckCircle2
                size={14}
                color={activeItem.status === "added" ? "#30D158" : textMuted}
              />
              <Text
                style={{
                  color: activeItem.status === "added" ? "#30D158" : textMuted,
                }}
                className="text-[12px] font-jakarta-bold"
              >
                {activeItem.status === "added"
                  ? "Added ✓ to your Wallet & Dashboard"
                  : "Skipped"}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Compact Queue Overview List */}
      <View className="gap-1.5">
        <Pressable
          onPress={() => setQueueExpanded((v) => !v)}
          className="flex-row items-center justify-between px-0.5"
        >
          <Text
            style={{ color: textMuted }}
            className="text-[11.5px] font-jakarta-semibold uppercase tracking-[0.5px]"
          >
            All Parsed Rows ({items.length})
          </Text>
          {queueExpanded ? (
            <ChevronUp size={15} color={textMuted} />
          ) : (
            <ChevronDown size={15} color={textMuted} />
          )}
        </Pressable>

        {queueExpanded && (
          <View
            style={{
              backgroundColor: subtleBg,
              borderCurve: "continuous",
            }}
            className="rounded-2xl overflow-hidden"
          >
            {items.map((item, idx) => {
              const isFocused = idx === activeIndex;
              const pillLabel =
                item.status === "added"
                  ? "Added ✓"
                  : item.status === "skipped"
                    ? "Skipped"
                    : item.isDuplicate
                      ? "Duplicate"
                      : item.needsReview
                        ? "Needs Review"
                        : "Pending";
              const pillColor =
                item.status === "added"
                  ? "#30D158"
                  : item.status === "skipped"
                    ? textMuted
                    : item.isDuplicate || item.needsReview
                      ? "#FF9500"
                      : "#007AFF";

              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onUpdateCard(messageId, { ...card, activeIndex: idx });
                  }}
                  style={{
                    backgroundColor: isFocused
                      ? isDark
                        ? "rgba(10,132,255,0.16)"
                        : "rgba(0,122,255,0.08)"
                      : "transparent",
                    borderBottomWidth:
                      idx < items.length - 1 ? StyleSheet.hairlineWidth : 0,
                    borderBottomColor: borderColor,
                  }}
                  className="flex-row items-center justify-between px-3 py-2.5 gap-2"
                >
                  <View className="flex-1 min-w-0">
                    <Text
                      numberOfLines={1}
                      style={{ color: textPrimary }}
                      className="text-[12.5px] font-jakarta-semibold"
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={{ color: textMuted, fontVariant: ["tabular-nums"] }}
                      className="text-[11px] font-jakarta"
                    >
                      {formatMoney(
                        item.type === "income" ? item.amount : -item.amount,
                        currency,
                        {
                          sign: item.type === "income" ? "always" : "auto",
                          decimals: isWholeAmount(item.amount) ? 0 : undefined,
                        },
                      )}
                    </Text>
                  </View>

                  <View
                    style={{ backgroundColor: `${pillColor}1F` }}
                    className="px-2 py-0.5 rounded-full"
                  >
                    <Text
                      style={{ color: pillColor }}
                      className="text-[10.5px] font-jakarta-bold"
                    >
                      {pillLabel}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Secondary Batch Add Clear Items */}
      {clearPendingItems.length > 0 && (
        <Pressable
          onPress={() => void handleAddAllClearItems()}
          disabled={batchSaving}
          style={{
            backgroundColor: isDark
              ? "rgba(48, 209, 88, 0.16)"
              : "rgba(48, 209, 88, 0.12)",
            borderColor: "rgba(48, 209, 88, 0.35)",
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="h-10 rounded-xl flex-row items-center justify-center gap-2 active:opacity-80"
        >
          {batchSaving ? (
            <ActivityIndicator size="small" color="#30D158" />
          ) : (
            <>
              <CheckCircle2 size={15} color="#30D158" />
              <Text className="text-[12.5px] font-jakarta-bold text-[#248A3D] dark:text-[#30D158]">
                Add All Remaining Clear Items ({clearPendingItems.length})
              </Text>
            </>
          )}
        </Pressable>
      )}
    </View>
  );
}

function UpdateTransactionDiffCardView({
  messageId,
  card,
  onUpdateCard,
  onToast,
}: Omit<AiActionCardProps, "card"> & { card: UpdateTransactionActionCard }) {
  const isDark = useColorScheme() === "dark";
  const {
    assets,
    customCategories,
    transactions,
    displayCurrency,
    updateTransaction,
  } = useFinanceStore();
  const [applying, setApplying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const subtleBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const borderColor = isDark
    ? "rgba(255,255,255,0.10)"
    : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#111827";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const beforeAsset = assets.find((a) => a.id === card.before.assetId);
  const afterAsset = assets.find((a) => a.id === card.after.assetId);
  const currency =
    afterAsset?.currency ?? beforeAsset?.currency ?? displayCurrency ?? "INR";

  const beforeCat = getCategoryById(
    card.before.categoryId,
    card.before.type,
    customCategories,
  );
  const afterCat = getCategoryById(
    card.after.categoryId,
    card.after.type,
    customCategories,
  );

  const diffs: { label: string; from: string; to: string }[] = [];
  if (card.before.title !== card.after.title) {
    diffs.push({ label: "Title", from: card.before.title, to: card.after.title });
  }
  if (card.before.amount !== card.after.amount) {
    diffs.push({
      label: "Amount",
      from: formatMoney(card.before.amount, currency),
      to: formatMoney(card.after.amount, currency),
    });
  }
  if (card.before.categoryId !== card.after.categoryId) {
    diffs.push({ label: "Category", from: beforeCat.label, to: afterCat.label });
  }
  if (card.before.type !== card.after.type) {
    diffs.push({ label: "Type", from: card.before.type, to: card.after.type });
  }
  if (card.before.assetId !== card.after.assetId) {
    diffs.push({
      label: "Account",
      from: beforeAsset?.name ?? "Account",
      to: afterAsset?.name ?? "Account",
    });
  }
  if (
    card.before.occurredAt.slice(0, 10) !== card.after.occurredAt.slice(0, 10)
  ) {
    diffs.push({
      label: "Date",
      from: card.before.occurredAt.slice(0, 10),
      to: card.after.occurredAt.slice(0, 10),
    });
  }
  if ((card.before.notes ?? "") !== (card.after.notes ?? "")) {
    diffs.push({
      label: "Notes",
      from: card.before.notes || "None",
      to: card.after.notes || "None",
    });
  }

  const isLocked = card.status !== "pending";

  const handleConfirm = async () => {
    if (isLocked || applying) return;
    setErrorMsg(null);
    setApplying(true);
    try {
      const existing = transactions.find((t) => t.id === card.transactionId);
      if (!existing) {
        throw new Error("Original transaction could not be found.");
      }

      const typeChanged = card.before.type !== card.after.type;
      const amountChanged =
        Math.abs(card.before.amount - card.after.amount) >= 0.01;
      const titleChanged = card.before.title !== card.after.title;
      const categoryChanged = card.before.categoryId !== card.after.categoryId;
      const assetChanged = card.before.assetId !== card.after.assetId;
      const dateChanged =
        card.before.occurredAt.slice(0, 10) !==
        card.after.occurredAt.slice(0, 10);
      const notesChanged =
        (card.before.notes ?? "") !== (card.after.notes ?? "");

      const conflicts: string[] = [];
      if (typeChanged && existing.type !== card.before.type) {
        conflicts.push("Type");
      }
      if (
        amountChanged &&
        Math.abs(existing.amount - card.before.amount) >= 0.01
      ) {
        conflicts.push("Amount");
      }
      if (titleChanged && existing.title !== card.before.title) {
        conflicts.push("Title");
      }
      if (categoryChanged && existing.categoryId !== card.before.categoryId) {
        conflicts.push("Category");
      }
      if (assetChanged && existing.assetId !== card.before.assetId) {
        conflicts.push("Account");
      }
      if (
        dateChanged &&
        existing.occurredAt.slice(0, 10) !==
          card.before.occurredAt.slice(0, 10)
      ) {
        conflicts.push("Date");
      }
      if (notesChanged && (existing.notes ?? "") !== (card.before.notes ?? "")) {
        conflicts.push("Notes");
      }

      if (conflicts.length > 0) {
        throw new Error(
          `Transaction changed since this proposal (${conflicts.join(", ")}). Please ask Aura to review it again.`,
        );
      }

      await updateTransaction(card.transactionId, {
        type: typeChanged ? card.after.type : existing.type,
        amount: amountChanged ? card.after.amount : existing.amount,
        title: titleChanged ? card.after.title : existing.title,
        categoryId: categoryChanged ? card.after.categoryId : existing.categoryId,
        assetId: assetChanged ? card.after.assetId : existing.assetId,
        paymentMethod: existing.paymentMethod ?? undefined,
        occurredAt: dateChanged ? card.after.occurredAt : existing.occurredAt,
        hasExplicitTime: existing.hasExplicitTime,
        notes: notesChanged ? card.after.notes : existing.notes,
        tags: existing.tags,
        attachments: existing.attachments,
      });

      onUpdateCard(messageId, { ...card, status: "applied" });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      onToast?.("Transaction updated");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: 1,
        borderCurve: "continuous",
      }}
      className="mt-2.5 rounded-[22px] p-4 gap-3 w-full"
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2 flex-1">
          <View className="w-8 h-8 rounded-xl bg-[#007AFF]/12 items-center justify-center">
            <Pencil size={15} color="#007AFF" />
          </View>
          <Text
            numberOfLines={1}
            style={{ color: textPrimary }}
            className="text-[14px] font-jakarta-bold flex-1"
          >
            {card.summaryLabel}
          </Text>
        </View>

        {card.status === "applied" && (
          <Text className="text-[11px] font-jakarta-bold text-[#30D158]">
            Updated ✓
          </Text>
        )}
        {card.status === "cancelled" && (
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-bold"
          >
            Cancelled
          </Text>
        )}
      </View>

      <View
        style={{ backgroundColor: subtleBg, borderCurve: "continuous" }}
        className="rounded-xl p-3 gap-2"
      >
        {diffs.length === 0 ? (
          <Text style={{ color: textMuted }} className="text-[12px] font-jakarta">
            No field changes detected.
          </Text>
        ) : (
          diffs.map((d) => (
            <View key={d.label} className="gap-0.5">
              <Text
                style={{ color: textMuted }}
                className="text-[10.5px] font-jakarta-semibold uppercase tracking-[0.4px]"
              >
                {d.label}
              </Text>
              <View className="flex-row items-center gap-1.5 flex-wrap">
                <Text
                  style={{ color: textMuted }}
                  className="text-[12.5px] font-jakarta line-through"
                >
                  {d.from}
                </Text>
                <ArrowRight size={12} color="#007AFF" />
                <Text
                  style={{ color: textPrimary }}
                  className="text-[12.5px] font-jakarta-bold"
                >
                  {d.to}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      {errorMsg && (
        <Text className="text-[12px] font-jakarta-medium text-[#FF3B30]">
          {errorMsg}
        </Text>
      )}

      {!isLocked && (
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => onUpdateCard(messageId, { ...card, status: "cancelled" })}
            style={{ backgroundColor: subtleBg, borderCurve: "continuous" }}
            className="flex-1 h-10 rounded-xl items-center justify-center"
          >
            <Text
              style={{ color: textPrimary }}
              className="text-[12.5px] font-jakarta-semibold"
            >
              Cancel
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleConfirm()}
            disabled={applying}
            style={{ borderCurve: "continuous" }}
            className="flex-1 h-10 rounded-xl bg-[#007AFF] items-center justify-center"
          >
            {applying ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text className="text-[12.5px] font-jakarta-bold text-white">
                Confirm Update
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

function DeleteTransactionsListCardView({
  messageId,
  card,
  onUpdateCard,
  onToast,
}: Omit<AiActionCardProps, "card"> & { card: DeleteTransactionsActionCard }) {
  const isDark = useColorScheme() === "dark";
  const { customCategories, deleteTransaction } = useFinanceStore();
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const subtleBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const borderColor = isDark
    ? "rgba(255,255,255,0.10)"
    : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#111827";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const isLocked = card.status !== "pending";
  const selectedItems = card.items.filter((i) => i.selected);

  const toggleItem = (txId: string) => {
    if (isLocked) return;
    Haptics.selectionAsync().catch(() => {});
    onUpdateCard(messageId, {
      ...card,
      items: card.items.map((item) =>
        item.transactionId === txId
          ? { ...item, selected: !item.selected }
          : item,
      ),
    });
  };

  const handleConfirmDelete = async () => {
    if (isLocked || deleting || selectedItems.length === 0) return;
    setErrorMsg(null);
    setDeleting(true);
    try {
      for (const item of selectedItems) {
        await deleteTransaction(item.transactionId);
      }
      onUpdateCard(messageId, { ...card, status: "deleted" });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      onToast?.(`Deleted ${selectedItems.length} transaction(s)`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not delete selected rows.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor:
          card.status === "pending"
            ? "rgba(255, 59, 48, 0.32)"
            : borderColor,
        borderWidth: 1,
        borderCurve: "continuous",
      }}
      className="mt-2.5 rounded-[22px] p-4 gap-3 w-full"
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2 flex-1">
          <View className="w-8 h-8 rounded-xl bg-[#FF3B30]/12 items-center justify-center">
            <Trash2 size={15} color="#FF3B30" />
          </View>
          <View className="flex-1">
            <Text
              style={{ color: textPrimary }}
              className="text-[14px] font-jakarta-bold"
            >
              Confirm Deletion
            </Text>
            {card.reason ? (
              <Text
                style={{ color: textMuted }}
                className="text-[11.5px] font-jakarta mt-0.5"
              >
                {card.reason}
              </Text>
            ) : null}
          </View>
        </View>

        {card.status === "deleted" && (
          <Text className="text-[11px] font-jakarta-bold text-[#FF3B30]">
            Deleted ✓
          </Text>
        )}
        {card.status === "cancelled" && (
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-bold"
          >
            Cancelled
          </Text>
        )}
      </View>

      <View
        style={{ backgroundColor: subtleBg, borderCurve: "continuous" }}
        className="rounded-2xl overflow-hidden"
      >
        {card.items.map((item, idx) => {
          const cat = getCategoryById(
            item.categoryId,
            item.type,
            customCategories,
          );
          const dateObj = new Date(item.occurredAt);
          const dateText = Number.isNaN(dateObj.getTime())
            ? item.occurredAt.slice(0, 10)
            : formatFormDateLabel(dateObj);
          return (
            <Pressable
              key={item.transactionId}
              disabled={isLocked}
              onPress={() => toggleItem(item.transactionId)}
              style={{
                borderBottomWidth:
                  idx < card.items.length - 1 ? StyleSheet.hairlineWidth : 0,
                borderBottomColor: borderColor,
              }}
              className="flex-row items-center gap-2.5 px-3 py-2.5 active:opacity-75"
            >
              <View
                style={{
                  backgroundColor: item.selected ? "#FF3B30" : "transparent",
                  borderColor: item.selected ? "#FF3B30" : textMuted,
                  borderWidth: 1.5,
                }}
                className="w-5 h-5 rounded-md items-center justify-center"
              >
                {item.selected && (
                  <Check size={12} color="#FFFFFF" strokeWidth={3} />
                )}
              </View>

              <CategoryBadge category={cat} size={32} borderRadius={10} />

              <View className="flex-1 min-w-0">
                <Text
                  numberOfLines={1}
                  style={{ color: textPrimary }}
                  className="text-[13px] font-jakarta-semibold"
                >
                  {item.title}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta"
                >
                  {dateText} · {item.assetName}
                </Text>
              </View>

              <Text
                style={{
                  color: item.type === "income" ? "#30D158" : "#FF3B30",
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[13px] font-jakarta-bold"
              >
                {formatMoney(
                  item.type === "income" ? item.amount : -item.amount,
                  item.currency,
                  {
                    sign: item.type === "income" ? "always" : "auto",
                    decimals: isWholeAmount(item.amount) ? 0 : undefined,
                  },
                )}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {errorMsg && (
        <Text className="text-[12px] font-jakarta-medium text-[#FF3B30]">
          {errorMsg}
        </Text>
      )}

      {!isLocked && (
        <View className="flex-row gap-2">
          <Pressable
            onPress={() =>
              onUpdateCard(messageId, { ...card, status: "cancelled" })
            }
            style={{ backgroundColor: subtleBg, borderCurve: "continuous" }}
            className="flex-1 h-10 rounded-xl items-center justify-center"
          >
            <Text
              style={{ color: textPrimary }}
              className="text-[12.5px] font-jakarta-semibold"
            >
              Cancel
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleConfirmDelete()}
            disabled={deleting || selectedItems.length === 0}
            style={{
              backgroundColor:
                selectedItems.length > 0 ? "#FF3B30" : subtleBg,
              borderCurve: "continuous",
            }}
            className="flex-1 h-10 rounded-xl items-center justify-center"
          >
            {deleting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text
                style={{
                  color: selectedItems.length > 0 ? "#FFFFFF" : textMuted,
                }}
                className="text-[12.5px] font-jakarta-bold"
              >
                Confirm Delete ({selectedItems.length})
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}
