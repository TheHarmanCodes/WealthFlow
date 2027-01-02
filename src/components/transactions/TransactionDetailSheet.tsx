import * as Clipboard from "expo-clipboard";
import { HapticsController as Haptics } from "@/utils/haptics";
import { Image } from "expo-image";
import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { useConfirmDelete } from "@/components/ui/confirm-delete-provider";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import Svg, { Defs, Line, RadialGradient, Rect, Stop } from "react-native-svg";
import {
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  Pencil,
  Receipt,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react-native";
import type { TransactionRecord } from "@/db/database";
import {
  formatFormDateLabel,
  formatFormTimeLabel,
  getCategoryById,
  getPaymentMethodLabel,
} from "@/lib/categories";
import { formatMoney, isWholeAmount } from "@/utils/currency";
import { useFinanceStore } from "@/lib/finance-store";
import { usePreferences } from "@/lib/preferences";
import {
  formatAttachmentSize,
  type TransactionAttachment,
} from "@/lib/transaction-schema";
import { WALLET_THEMES } from "@/lib/wallet-constants";
import { AttachmentPreviewModal } from "./AttachmentPreviewModal";
import { CategoryBadge } from "./CategoryBadge";
import { LiquidGlassCircleButton } from "../navigation/liquid-glass-circle-button";

export interface TransactionDetailSheetProps {
  visible: boolean;
  transaction: TransactionRecord | null;
  onClose: () => void;
  onEdit: (tx: TransactionRecord) => void;
}

export function TransactionDetailSheet({
  visible,
  transaction,
  onClose,
  onEdit,
}: TransactionDetailSheetProps) {
  useSystemBarSyncOnVisibility(visible && Boolean(transaction));
  return (
    <Modal
      visible={visible && Boolean(transaction)}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {visible && transaction ? (
        <TransactionDetailBody
          key={transaction.id}
          transaction={transaction}
          onClose={onClose}
          onEdit={onEdit}
        />
      ) : null}
    </Modal>
  );
}

function DashedReceiptDivider({ color }: { color: string }) {
  return (
    <View className="px-4 my-2">
      <Svg width="100%" height={2}>
        <Line
          x1="0"
          y1="1"
          x2="100%"
          y2="1"
          stroke={color}
          strokeWidth="1.2"
          strokeDasharray="4, 4"
        />
      </Svg>
    </View>
  );
}

function TransactionDetailBody({
  transaction,
  onClose,
  onEdit,
}: {
  transaction: TransactionRecord;
  onClose: () => void;
  onEdit: (tx: TransactionRecord) => void;
}) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { prefs } = usePreferences();
  const {
    assets,
    transactions,
    customCategories,
    displayCurrency,
    deleteTransaction,
  } = useFinanceStore();

  const { confirmDelete } = useConfirmDelete();
  const [deleting, setDeleting] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [previewAttachment, setPreviewAttachment] =
    useState<TransactionAttachment | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const liveTx = useMemo(
    () => transactions.find((t) => t.id === transaction.id) ?? transaction,
    [transactions, transaction],
  );

  const linkedAsset = useMemo(
    () => assets.find((a) => a.id === liveTx.assetId) ?? null,
    [assets, liveTx.assetId],
  );

  const category = getCategoryById(
    liveTx.categoryId,
    liveTx.type,
    customCategories,
  );
  const isIncome = liveTx.type === "income";
  const currencyCode = linkedAsset?.currency ?? displayCurrency;
  const occurredDate = new Date(liveTx.occurredAt);
  const showTime = liveTx.hasExplicitTime || prefs.includeTransactionTime;

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const groupBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const amountColor = isIncome ? "#34C759" : textPrimary;

  const sourceBadgeLabel =
    liveTx.sourceType === "ai_receipt"
      ? "Logged via Aura AI Receipt"
      : liveTx.sourceType === "ai_statement"
        ? "Imported from Statement"
        : null;

  const handleCopyRef = async () => {
    if (!liveTx.referenceId) return;
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopyError(false);
    try {
      const ok = await Clipboard.setStringAsync(liveTx.referenceId);
      if (ok === true) {
        Haptics.selectionAsync().catch(() => {});
        setCopiedRef(true);
        copyTimerRef.current = setTimeout(() => setCopiedRef(false), 2000);
      } else {
        setCopiedRef(false);
        setCopyError(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {},
        );
      }
    } catch {
      setCopiedRef(false);
      setCopyError(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
    }
  };

  const executeDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteTransaction(liveTx.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const deleteDialogTitle = `Delete “${liveTx.title}”?`;
  const deleteDialogMessage = `This will reverse ${formatMoney(
    liveTx.amount,
    currencyCode,
  )} on ${
    linkedAsset?.name ?? "your linked card"
  } and attempt to clean up any attached receipt files from this device.`;
  const formattedTxAmount = formatMoney(liveTx.amount, currencyCode, {
    decimals: isWholeAmount(liveTx.amount) ? 0 : undefined,
  });
  const deleteItemSummary = category?.label
    ? `${formattedTxAmount} • ${category.label}`
    : formattedTxAmount;

  const handlePressDelete = () => {
    if (deleting) return;
    confirmDelete({
      title: deleteDialogTitle,
      message: deleteDialogMessage,
      itemSummary: deleteItemSummary,
      confirmLabel: "Delete",
      onConfirm: executeDelete,
    });
  };

  const imageAttachments = liveTx.attachments.filter((a) => a.kind === "image");
  const docAttachments = liveTx.attachments.filter((a) => a.kind !== "image");
  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* Sticky Full-Bleed Safe-Area Header */}
      <View
        style={{
          paddingTop: Math.max(insets.top, 16) + 4,
          backgroundColor: bgColor,
          borderBottomColor: dividerColor,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
        className="flex-row items-center justify-between px-4 pb-3 gap-3"
      >
        <LiquidGlassCircleButton
          icon="close"
          size={36}
          onPress={onClose}
          accessibilityLabel="Close transaction details"
        />

        <Text
          style={{ color: textPrimary }}
          className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
        >
          Transaction Details
        </Text>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onClose();
            setTimeout(() => onEdit(liveTx), 220);
          }}
          hitSlop={10}
          className="flex-row items-center gap-1 px-3.5 h-9 rounded-full bg-[#007AFF] active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Edit transaction"
        >
          <Pencil size={13} color="#FFFFFF" strokeWidth={2.4} />
          <Text className="text-[13px] font-jakarta-bold text-white">Edit</Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 18,
          paddingBottom: Math.max(insets.bottom, 24) + 32,
          gap: 18,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Apple Wallet–Style Merchant & Amount Hero Card */}
        <View
          style={{
            backgroundColor: groupBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="rounded-[28px] p-6 items-center overflow-hidden"
        >
          {/* Ambient radial halo behind icon */}
          <View className="relative items-center justify-center mb-3.5">
            <View
              pointerEvents="none"
              style={{ width: 120, height: 120, position: "absolute" }}
            >
              <Svg width={120} height={120}>
                <Defs>
                  <RadialGradient id="heroIconHalo" cx="50%" cy="50%" r="50%">
                    <Stop
                      offset="0%"
                      stopColor={category.color}
                      stopOpacity={isDark ? 0.34 : 0.22}
                    />
                    <Stop
                      offset="100%"
                      stopColor={category.color}
                      stopOpacity={0}
                    />
                  </RadialGradient>
                </Defs>
                <Rect
                  x="0"
                  y="0"
                  width="120"
                  height="120"
                  fill="url(#heroIconHalo)"
                />
              </Svg>
            </View>
            <CategoryBadge category={category} size={64} borderRadius={20} />
          </View>

          <Text
            selectable
            style={{ color: textPrimary }}
            className="text-[22px] font-jakarta-bold tracking-[-0.4px] text-center"
          >
            {liveTx.title}
          </Text>

          <View
            style={{
              backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#F2F2F7",
              borderCurve: "continuous",
            }}
            className="flex-row items-center gap-1.5 px-3 py-1 rounded-full mt-2"
          >
            <View
              style={{ backgroundColor: category.color }}
              className="w-2 h-2 rounded-full"
            />
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold"
            >
              {category.label} · {isIncome ? "Income" : "Expense"}
            </Text>
          </View>

          <Text
            selectable
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ color: amountColor, fontVariant: ["tabular-nums"] }}
            className="text-[36px] font-jakarta-bold tracking-[-1px] mt-3.5"
          >
            {isIncome ? "+" : "-"}
            {formatMoney(liveTx.amount, currencyCode)}
          </Text>

          {sourceBadgeLabel && (
            <View className="flex-row items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-[#007AFF]/12">
              <Sparkles size={12} color="#007AFF" strokeWidth={2.2} />
              <Text className="text-[11px] font-jakarta-semibold text-[#007AFF]">
                {sourceBadgeLabel}
              </Text>
            </View>
          )}
        </View>

        {/* 2. iOS Inset Grouped Details Card */}
        <View>
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-2"
          >
            Details
          </Text>
          <View
            style={{
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
              borderCurve: "continuous",
            }}
            className="rounded-[22px] overflow-hidden"
          >
            {/* Date */}
            <View className="flex-row items-center justify-between px-4 py-3.5">
              <Text
                style={{ color: textMuted }}
                className="text-[14px] font-jakarta-medium"
              >
                Date
              </Text>
              <Text
                style={{ color: textPrimary }}
                className="text-[14px] font-jakarta-semibold"
              >
                {Number.isNaN(occurredDate.getTime())
                  ? liveTx.occurredAt
                  : formatFormDateLabel(occurredDate)}
              </Text>
            </View>

            {/* Time */}
            {showTime && !Number.isNaN(occurredDate.getTime()) && (
              <>
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                  className="mx-4"
                />
                <View className="flex-row items-center justify-between px-4 py-3.5">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    Time
                  </Text>
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-semibold"
                  >
                    {formatFormTimeLabel(occurredDate)}
                  </Text>
                </View>
              </>
            )}

            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: dividerColor,
              }}
              className="mx-4"
            />

            {/* Paid With / Deposited To */}
            <View className="flex-row items-center justify-between px-4 py-3.5 gap-3">
              <Text
                style={{ color: textMuted }}
                className="text-[14px] font-jakarta-medium"
              >
                {isIncome ? "Deposited To" : "Paid With"}
              </Text>
              <View className="flex-row items-center gap-2 flex-1 justify-end">
                {linkedAsset && (
                  <View
                    style={{
                      backgroundColor:
                        WALLET_THEMES[linkedAsset.themeId]?.swatchColor ??
                        "#007AFF",
                    }}
                    className="w-2.5 h-2.5 rounded-full"
                  />
                )}
                <Text
                  numberOfLines={1}
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  {linkedAsset
                    ? `${linkedAsset.name}${linkedAsset.cardNumberLast4 ? ` •••• ${linkedAsset.cardNumberLast4}` : ""}`
                    : "Removed Account"}
                </Text>
              </View>
            </View>

            {/* Payment Mode Pill */}
            {liveTx.paymentMethod && (
              <>
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                  className="mx-4"
                />
                <View className="flex-row items-center justify-between px-4 py-3">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    Payment Mode
                  </Text>
                  <View
                    style={{
                      backgroundColor: isDark
                        ? "rgba(255,255,255,0.08)"
                        : "#F2F2F7",
                      borderCurve: "continuous",
                    }}
                    className="px-2.5 py-1 rounded-full"
                  >
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[12px] font-jakarta-semibold"
                    >
                      {getPaymentMethodLabel(liveTx.paymentMethod)}
                    </Text>
                  </View>
                </View>
              </>
            )}

            {/* Reference ID with Copy */}
            {liveTx.referenceId ? (
              <>
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                  className="mx-4"
                />
                <View className="flex-row items-center justify-between px-4 py-3 gap-3">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    Reference ID
                  </Text>
                  <Pressable
                    onPress={() => void handleCopyRef()}
                    className="flex-row items-center gap-1.5 flex-1 justify-end active:opacity-70"
                    accessibilityRole="button"
                    accessibilityLabel="Copy reference ID"
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[13px] font-jakarta-semibold flex-shrink text-right"
                    >
                      {liveTx.referenceId}
                    </Text>
                    <View
                      className={`flex-row items-center gap-1 px-2 py-0.5 rounded-full ${
                        copiedRef
                          ? "bg-[#34C759]/15"
                          : copyError
                            ? "bg-[#FF3B30]/15"
                            : "bg-black/[0.05] dark:bg-white/[0.09]"
                      }`}
                    >
                      {copiedRef ? (
                        <>
                          <Check size={11} color="#34C759" strokeWidth={2.5} />
                          <Text className="text-[10px] font-jakarta-bold text-[#34C759]">
                            Copied
                          </Text>
                        </>
                      ) : copyError ? (
                        <Text className="text-[10px] font-jakarta-bold text-[#FF3B30]">
                          Failed · Retry
                        </Text>
                      ) : (
                        <Copy size={11} color={textMuted} strokeWidth={2.2} />
                      )}
                    </View>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        </View>

        {/* 3. Receipt-Style Itemized Breakdown Card */}
        {liveTx.lineItems.length > 0 && (
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-2"
            >
              Receipt Breakdown
            </Text>
            <View
              style={{
                backgroundColor: groupBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-[22px] py-4 overflow-hidden"
            >
              <View className="flex-row items-center gap-2.5 px-4 pb-3">
                <View className="w-8 h-8 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                  <Receipt size={16} color="#007AFF" />
                </View>
                <View className="flex-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-bold"
                  >
                    Itemized Receipt · {liveTx.lineItems.length}{" "}
                    {liveTx.lineItems.length === 1 ? "item" : "items"}
                  </Text>
                  {liveTx.merchantName ? (
                    <Text
                      style={{ color: textMuted }}
                      className="text-[12px] font-jakarta mt-0.5"
                    >
                      {liveTx.merchantName}
                    </Text>
                  ) : null}
                </View>
              </View>

              <DashedReceiptDivider color={dividerColor} />

              <View className="px-4 py-1.5 gap-2.5">
                {liveTx.lineItems.map((item, idx) => (
                  <View
                    key={`${item.name}-${idx}`}
                    className="flex-row items-start justify-between gap-3"
                  >
                    <View className="flex-1">
                      <Text
                        selectable
                        style={{ color: textPrimary }}
                        className="text-[13px] font-jakarta-semibold"
                      >
                        {item.qty} × {item.name}
                      </Text>
                      <Text
                        style={{
                          color: textMuted,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[11px] font-jakarta mt-0.5"
                      >
                        {formatMoney(item.unitPrice, currencyCode)} each
                      </Text>
                    </View>
                    <Text
                      selectable
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[13px] font-jakarta-bold"
                    >
                      {formatMoney(item.totalPrice, currencyCode)}
                    </Text>
                  </View>
                ))}
              </View>

              <DashedReceiptDivider color={dividerColor} />

              <View className="px-4 pt-1 gap-1.5">
                {liveTx.subTotal !== undefined && (
                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{ color: textMuted }}
                      className="text-[13px] font-jakarta-medium"
                    >
                      Subtotal
                    </Text>
                    <Text
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[13px] font-jakarta-semibold"
                    >
                      {formatMoney(liveTx.subTotal, currencyCode)}
                    </Text>
                  </View>
                )}

                {liveTx.taxAmount !== undefined && (
                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{ color: textMuted }}
                      className="text-[13px] font-jakarta-medium"
                    >
                      Tax
                    </Text>
                    <Text
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[13px] font-jakarta-semibold"
                    >
                      {formatMoney(liveTx.taxAmount, currencyCode)}
                    </Text>
                  </View>
                )}

                {liveTx.discountAmount !== undefined &&
                  liveTx.discountAmount > 0 && (
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[13px] font-jakarta-medium text-[#34C759]">
                        Discount
                      </Text>
                      <Text
                        style={{ fontVariant: ["tabular-nums"] }}
                        className="text-[13px] font-jakarta-semibold text-[#34C759]"
                      >
                        {formatMoney(-liveTx.discountAmount, currencyCode)}
                      </Text>
                    </View>
                  )}

                <View className="flex-row items-center justify-between pt-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-bold"
                  >
                    Total
                  </Text>
                  <Text
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[15px] font-jakarta-bold"
                  >
                    {formatMoney(liveTx.amount, currencyCode)}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* 4. Notes & Tags Card */}
        {(liveTx.notes || liveTx.tags.length > 0) && (
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-2"
            >
              Notes &amp; Tags
            </Text>
            <View
              style={{
                backgroundColor: groupBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-[22px] p-4 gap-3"
            >
              {liveTx.notes ? (
                <Text
                  selectable
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta leading-[20px]"
                >
                  {liveTx.notes}
                </Text>
              ) : null}

              {liveTx.notes && liveTx.tags.length > 0 && (
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                />
              )}

              {liveTx.tags.length > 0 && (
                <View className="flex-row flex-wrap gap-2">
                  {liveTx.tags.map((tag) => (
                    <View
                      key={tag}
                      style={{
                        backgroundColor: isDark
                          ? "rgba(255,255,255,0.08)"
                          : "#F2F2F7",
                        borderCurve: "continuous",
                      }}
                      className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
                    >
                      <Tag size={11} color="#007AFF" />
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[12px] font-jakarta-semibold"
                      >
                        #{tag}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* 5. Attachment Previews (Images + Documents) */}
        {liveTx.attachments.length > 0 && (
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-2"
            >
              Receipts &amp; Attachments
            </Text>
            <View
              style={{
                backgroundColor: groupBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-[22px] overflow-hidden"
            >
              {imageAttachments.length > 0 && (
                <View className="p-3.5 gap-3">
                  {imageAttachments.map((att) => (
                    <Pressable
                      key={att.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setPreviewAttachment(att);
                      }}
                      style={{ borderCurve: "continuous" }}
                      className="rounded-2xl overflow-hidden active:opacity-85"
                    >
                      <Image
                        source={{ uri: att.uri }}
                        style={{ width: "100%", height: 180 }}
                        contentFit="cover"
                      />
                      <View className="flex-row items-center justify-between px-3 py-2 bg-black/[0.04] dark:bg-white/[0.06]">
                        <Text
                          numberOfLines={1}
                          style={{ color: textPrimary }}
                          className="text-[13px] font-jakarta-semibold flex-1 pr-2"
                        >
                          {att.name}
                        </Text>
                        <Text className="text-[11px] font-jakarta-semibold text-[#007AFF]">
                          Tap to zoom
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}

              {imageAttachments.length > 0 && docAttachments.length > 0 && (
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                  className="mx-4"
                />
              )}

              {docAttachments.map((att, idx) => {
                const isCsv = att.mimeType === "text/csv";
                return (
                  <View key={att.id}>
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setPreviewAttachment(att);
                      }}
                      className="flex-row items-center gap-3 px-4 py-3.5 active:opacity-75"
                    >
                      <View className="w-10 h-10 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                        {isCsv ? (
                          <FileSpreadsheet size={20} color="#007AFF" />
                        ) : (
                          <FileText size={20} color="#007AFF" />
                        )}
                      </View>
                      <View className="flex-1 min-w-0">
                        <Text
                          numberOfLines={1}
                          style={{ color: textPrimary }}
                          className="text-[14px] font-jakarta-semibold"
                        >
                          {att.name}
                        </Text>
                        <Text
                          style={{ color: textMuted }}
                          className="text-[12px] font-jakarta-medium mt-0.5"
                        >
                          {isCsv ? "CSV" : "PDF"} ·{" "}
                          {formatAttachmentSize(att.size)} · Tap to open
                        </Text>
                      </View>
                    </Pressable>
                    {idx < docAttachments.length - 1 && (
                      <View
                        style={{
                          height: StyleSheet.hairlineWidth,
                          backgroundColor: dividerColor,
                        }}
                        className="mx-4"
                      />
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* 6. Destructive Delete Row */}
        <View className="pt-1">
          <Pressable
            onPress={handlePressDelete}
            disabled={deleting}
            android_ripple={{
              color: isDark
                ? "rgba(255, 69, 58, 0.24)"
                : "rgba(255, 59, 48, 0.16)",
              borderless: false,
              foreground: true,
            }}
            style={({ pressed }) => ({
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
              borderCurve: "continuous",
              opacity:
                deleting
                  ? 0.6
                  : Platform.OS !== "android" && pressed
                    ? 0.75
                    : 1,
            })}
            className="h-14 rounded-[22px] overflow-hidden flex-row items-center justify-center gap-2"
            accessibilityRole="button"
            accessibilityLabel="Delete transaction"
          >
            <Trash2 size={16} color="#FF3B30" />
            <Text className="text-[15px] font-jakarta-bold text-[#FF3B30]">
              {deleting ? "Deleting..." : "Delete Transaction"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <AttachmentPreviewModal
        visible={Boolean(previewAttachment)}
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </View>
  );
}
