import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  Pencil,
  Receipt,
  Tag,
  Trash2,
  X,
} from "lucide-react-native";
import type { TransactionRecord } from "@/db/database";
import {
  formatFormDateLabel,
  formatFormTimeLabel,
  getCategoryById,
  getPaymentMethodLabel,
} from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import { usePreferences } from "@/lib/preferences";
import {
  formatAttachmentSize,
  type TransactionAttachment,
} from "@/lib/transaction-schema";
import { WALLET_THEMES, formatMoney } from "@/lib/wallet-constants";
import { AttachmentPreviewModal } from "./AttachmentPreviewModal";
import { CategoryBadge } from "./CategoryBadge";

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
  return (
    <Modal
      visible={visible && Boolean(transaction)}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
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

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [receiptExpanded, setReceiptExpanded] = useState(false);
  const [previewAttachment, setPreviewAttachment] =
    useState<TransactionAttachment | null>(null);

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
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const amountColor = isIncome ? "#30D158" : isDark ? "#FF453A" : "#FF3B30";

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      await deleteTransaction(liveTx.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      {/* Top Header */}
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
          accessibilityRole="button"
          accessibilityLabel="Close transaction details"
        >
          <X size={16} color={textPrimary} />
        </Pressable>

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
          className="flex-row items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#007AFF] active:opacity-80"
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
          paddingHorizontal: 20,
          paddingTop: 20,
          paddingBottom: Math.max(insets.bottom, 24) + 36,
          gap: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card */}
        <View
          style={{
            backgroundColor: groupBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="rounded-3xl p-5 items-center gap-3"
        >
          <CategoryBadge category={category} size={56} borderRadius={18} />

          <View className="items-center gap-1">
            <Text
              selectable
              style={{ color: textPrimary }}
              className="text-[20px] font-jakarta-bold tracking-[-0.4px] text-center"
            >
              {liveTx.title}
            </Text>
            <Text
              style={{ color: textMuted }}
              className="text-[13px] font-jakarta-medium"
            >
              {category.label} · {isIncome ? "Income" : "Expense"}
            </Text>
          </View>

          <Text
            selectable
            style={{ color: amountColor, fontVariant: ["tabular-nums"] }}
            className="text-[36px] font-jakarta-bold tracking-[-1px]"
          >
            {isIncome ? "+" : "-"}
            {formatMoney(liveTx.amount, currencyCode)}
          </Text>
        </View>

        {/* Metadata Grouped Card */}
        <View>
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
          >
            Summary
          </Text>
          <View
            style={{
              backgroundColor: groupBg,
              borderColor,
              borderWidth: 1,
              borderCurve: "continuous",
            }}
            className="rounded-2xl overflow-hidden"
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

            {/* Time (when recorded or preference enabled) */}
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

            {/* Linked Account */}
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
                    ? `${linkedAsset.name}${linkedAsset.cardNumberLast4 ? ` ••${linkedAsset.cardNumberLast4}` : ""}`
                    : "Removed Account"}
                </Text>
              </View>
            </View>

            {/* Payment Mode */}
            {liveTx.paymentMethod && (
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
                    Payment Mode
                  </Text>
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-semibold"
                  >
                    {getPaymentMethodLabel(liveTx.paymentMethod)}
                  </Text>
                </View>
              </>
            )}

            {/* Reference ID / UTR / Order ID */}
            {liveTx.referenceId ? (
              <>
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                  className="mx-4"
                />
                <View className="flex-row items-center justify-between px-4 py-3.5 gap-3">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    Reference ID
                  </Text>
                  <Text
                    selectable
                    numberOfLines={1}
                    style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                    className="text-[13px] font-jakarta-semibold flex-1 text-right"
                  >
                    {liveTx.referenceId}
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        </View>

        {/* Expandable Itemized Receipt Breakdown */}
        {liveTx.lineItems.length > 0 && (
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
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
              className="rounded-2xl overflow-hidden"
            >
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setReceiptExpanded((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Toggle itemized receipt, ${liveTx.lineItems.length} items`}
                className="flex-row items-center justify-between px-4 py-3.5 active:opacity-75"
              >
                <View className="flex-row items-center gap-2.5">
                  <View className="w-8 h-8 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                    <Receipt size={16} color="#007AFF" />
                  </View>
                  <View>
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold"
                    >
                      Itemized Receipt ({liveTx.lineItems.length}{" "}
                      {liveTx.lineItems.length === 1 ? "item" : "items"})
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
                {receiptExpanded ? (
                  <ChevronUp size={18} color={textMuted} />
                ) : (
                  <ChevronDown size={18} color={textMuted} />
                )}
              </Pressable>

              {receiptExpanded && (
                <View>
                  <View
                    style={{
                      height: StyleSheet.hairlineWidth,
                      backgroundColor: dividerColor,
                    }}
                    className="mx-4"
                  />
                  <View className="px-4 py-3 gap-2.5">
                    {liveTx.lineItems.map((item, idx) => (
                      <View
                        key={`${item.name}-${idx}`}
                        className="flex-row items-start justify-between gap-3"
                      >
                        <View className="flex-1">
                          <Text
                            selectable
                            style={{ color: textPrimary }}
                            className="text-[13px] font-jakarta-medium"
                          >
                            {item.name}
                          </Text>
                          <Text
                            style={{
                              color: textMuted,
                              fontVariant: ["tabular-nums"],
                            }}
                            className="text-[11px] font-jakarta mt-0.5"
                          >
                            Qty {item.qty} ×{" "}
                            {formatMoney(item.unitPrice, currencyCode)}
                          </Text>
                        </View>
                        <Text
                          selectable
                          style={{
                            color: textPrimary,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[13px] font-jakarta-semibold"
                        >
                          {formatMoney(item.totalPrice, currencyCode)}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {(liveTx.subTotal !== undefined ||
                    liveTx.taxAmount !== undefined ||
                    liveTx.discountAmount !== undefined) && (
                    <>
                      <View
                        style={{
                          height: StyleSheet.hairlineWidth,
                          backgroundColor: dividerColor,
                        }}
                        className="mx-4"
                      />
                      <View className="px-4 py-3 gap-1.5">
                        {liveTx.subTotal !== undefined && (
                          <View className="flex-row items-center justify-between">
                            <Text
                              style={{ color: textMuted }}
                              className="text-[12px] font-jakarta-medium"
                            >
                              Subtotal
                            </Text>
                            <Text
                              style={{
                                color: textPrimary,
                                fontVariant: ["tabular-nums"],
                              }}
                              className="text-[12px] font-jakarta-semibold"
                            >
                              {formatMoney(liveTx.subTotal, currencyCode)}
                            </Text>
                          </View>
                        )}
                        {liveTx.taxAmount !== undefined && (
                          <View className="flex-row items-center justify-between">
                            <Text
                              style={{ color: textMuted }}
                              className="text-[12px] font-jakarta-medium"
                            >
                              Tax
                            </Text>
                            <Text
                              style={{
                                color: textPrimary,
                                fontVariant: ["tabular-nums"],
                              }}
                              className="text-[12px] font-jakarta-semibold"
                            >
                              {formatMoney(liveTx.taxAmount, currencyCode)}
                            </Text>
                          </View>
                        )}
                        {liveTx.discountAmount !== undefined &&
                          liveTx.discountAmount > 0 && (
                            <View className="flex-row items-center justify-between">
                              <Text
                                style={{ color: "#30D158" }}
                                className="text-[12px] font-jakarta-medium"
                              >
                                Discount
                              </Text>
                              <Text
                                style={{
                                  color: "#30D158",
                                  fontVariant: ["tabular-nums"],
                                }}
                                className="text-[12px] font-jakarta-semibold"
                              >
                                -{formatMoney(liveTx.discountAmount, currencyCode)}
                              </Text>
                            </View>
                          )}
                      </View>
                    </>
                  )}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Notes */}
        {liveTx.notes ? (
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Notes
            </Text>
            <View
              style={{
                backgroundColor: groupBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-2xl px-4 py-3.5"
            >
              <Text
                selectable
                style={{ color: textPrimary }}
                className="text-[14px] font-jakarta-regular leading-[20px]"
              >
                {liveTx.notes}
              </Text>
            </View>
          </View>
        ) : null}

        {/* Tags */}
        {liveTx.tags.length > 0 && (
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Tags
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {liveTx.tags.map((tag) => (
                <View
                  key={tag}
                  style={{
                    backgroundColor: groupBg,
                    borderColor,
                    borderWidth: 1,
                  }}
                  className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full"
                >
                  <Tag size={12} color="#007AFF" />
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[12px] font-jakarta-semibold"
                  >
                    {tag}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Receipts & Documents */}
        {liveTx.attachments.length > 0 && (
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Receipts &amp; Attachments
            </Text>
            <View className="gap-2.5">
              {liveTx.attachments.map((att) => {
                const isImage = att.kind === "image";
                const isCsv = att.mimeType === "text/csv";
                return (
                  <Pressable
                    key={att.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setPreviewAttachment(att);
                    }}
                    style={{
                      backgroundColor: groupBg,
                      borderColor,
                      borderWidth: 1,
                      borderCurve: "continuous",
                    }}
                    className="flex-row items-center gap-3 p-3 rounded-2xl active:opacity-80"
                  >
                    {isImage ? (
                      <Image
                        source={{ uri: att.uri }}
                        style={{ width: 48, height: 48, borderRadius: 12 }}
                        contentFit="cover"
                      />
                    ) : (
                      <View className="w-12 h-12 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                        {isCsv ? (
                          <FileSpreadsheet size={22} color="#007AFF" />
                        ) : (
                          <FileText size={22} color="#007AFF" />
                        )}
                      </View>
                    )}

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
                        {isImage ? "Receipt Photo" : isCsv ? "CSV" : "PDF"} ·{" "}
                        {formatAttachmentSize(att.size)} · Tap to view
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* Delete Transaction Action + Confirmation */}
        <View className="gap-3 pt-1">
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
              borderCurve: "continuous",
            }}
            className="h-12 rounded-2xl flex-row items-center justify-center gap-2 active:opacity-75"
            accessibilityRole="button"
            accessibilityLabel="Delete transaction"
          >
            <Trash2 size={16} color="#FF3B30" />
            <Text className="text-[14px] font-jakarta-bold text-[#FF3B30]">
              Delete Transaction
            </Text>
          </Pressable>

          {confirmDelete && (
            <View
              style={{
                backgroundColor: isDark
                  ? "rgba(255, 59, 48, 0.14)"
                  : "#FFEAEA",
                borderColor: "rgba(255, 59, 48, 0.35)",
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-2xl p-4 gap-3"
            >
              <Text
                style={{ color: textPrimary }}
                className="text-[14px] font-jakarta-semibold"
              >
                Delete &ldquo;{liveTx.title}&rdquo;?
              </Text>
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta leading-[17px]"
              >
                This will reverse{" "}
                {formatMoney(liveTx.amount, currencyCode)} on{" "}
                {linkedAsset?.name ?? "your linked card"} and remove any attached
                receipts from this device.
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
                  onPress={() => void handleConfirmDelete()}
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
      </ScrollView>

      <AttachmentPreviewModal
        visible={Boolean(previewAttachment)}
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </View>
  );
}
