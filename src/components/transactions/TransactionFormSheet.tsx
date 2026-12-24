import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import * as DocumentPicker from "expo-document-picker";
import { HapticsController as Haptics } from "@/utils/haptics";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Plus,
  Tag,
  Wallet,
  X,
} from "lucide-react-native";
import { AddEditCardSheet } from "@/components/wallet/add-edit-card-sheet";
import { getCurrencyMeta } from "@/lib/currency";
import type {
  CreateTransactionInput,
  TransactionRecord,
} from "@/db/database";
import {
  PAYMENT_METHODS,
  PRESET_TRANSACTION_TAGS,
  formatFormDateLabel,
  formatFormTimeLabel,
  getCategoriesByType,
  getDefaultCategoryId,
  type CategoryMeta,
  type PaymentMethodId,
  type TransactionType,
} from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import { usePreferences } from "@/lib/preferences";
import {
  MAX_TRANSACTION_ATTACHMENTS,
  copyAttachmentToDocuments,
  deleteLocalAttachmentFiles,
  formatAttachmentSize,
  normalizeTransactionMimeType,
  resolveAttachmentSize,
  transactionAttachmentSchema,
  transactionFormSchema,
  type TransactionAttachment,
} from "@/lib/transaction-schema";
import {
  WALLET_THEMES,
  formatMoney,
  getAvailableBalance,
} from "@/lib/wallet-constants";
import { AttachmentPreviewModal } from "./AttachmentPreviewModal";
import { CategoryBadge } from "./CategoryBadge";
import { CategoryEditorModal } from "./CategoryEditorModal";

export interface TransactionFormSheetProps {
  visible: boolean;
  initialType?: TransactionType;
  editingTransaction?: TransactionRecord | null;
  initialDraft?: Partial<CreateTransactionInput> | null;
  autoTriggerScanReceipt?: boolean;
  onClose: () => void;
  onSaved?: (tx: TransactionRecord) => void;
}

function buildAttachmentId(): string {
  return `txatt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function extractNameFromUri(uri: string, fallback: string): string {
  const segment = uri.split("/").pop()?.split("?")[0];
  return segment && segment.trim().length > 0 ? segment : fallback;
}

/**
 * Formats integer portion with locale commas (en-IN for INR, en-US otherwise)
 * while preserving user decimal typing (e.g. "5500" -> "5,500", "163400." -> "1,63,400.").
 */
function formatLiveAmountInput(raw: string, currencyCode: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return "";

  const dotIndex = cleaned.indexOf(".");
  const hasDot = dotIndex !== -1;
  const rawInt = hasDot ? cleaned.slice(0, dotIndex) : cleaned;
  const rawDec = hasDot
    ? cleaned
        .slice(dotIndex + 1)
        .replace(/\./g, "")
        .slice(0, 2)
    : "";

  const normalizedInt = rawInt.replace(/^0+(?=\d)/, "");
  const locale = getCurrencyMeta(currencyCode).locale;
  let formattedInt = normalizedInt;
  if (normalizedInt.length > 0) {
    const intNum = Number(normalizedInt);
    if (Number.isFinite(intNum)) {
      formattedInt = intNum.toLocaleString(locale);
    }
  } else if (hasDot) {
    formattedInt = "0";
  }

  return hasDot ? `${formattedInt}.${rawDec}` : formattedInt;
}

function parseFormattedAmount(formatted: string): number {
  const cleaned = formatted.replace(/,/g, "").trim();
  if (!cleaned) return 0;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

type CategoryGridItem =
  | { kind: "category"; category: CategoryMeta }
  | { kind: "add_custom" };

export function TransactionFormSheet({
  visible,
  initialType = "expense",
  editingTransaction = null,
  initialDraft = null,
  autoTriggerScanReceipt = false,
  onClose,
  onSaved,
}: TransactionFormSheetProps) {
  const [saving, setSaving] = useState(false);
  useSystemBarSyncOnVisibility(visible);
  const cancelRef = useRef<(() => void) | null>(null);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        if (saving) return;
        if (cancelRef.current) {
          cancelRef.current();
        } else {
          onClose();
        }
      }}
    >
      {visible ? (
        <TransactionFormBody
          key={
            editingTransaction?.id ??
            (initialDraft
              ? `draft_${initialDraft.type ?? initialType}_${initialDraft.title ?? ""}_${initialDraft.amount ?? 0}`
              : `new_${initialType}_${autoTriggerScanReceipt ? "scan" : "std"}`)
          }
          initialType={initialType}
          editingTransaction={editingTransaction}
          initialDraft={initialDraft}
          autoTriggerScanReceipt={autoTriggerScanReceipt}
          saving={saving}
          setSaving={setSaving}
          cancelRef={cancelRef}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </Modal>
  );
}

function TransactionFormBody({
  initialType,
  editingTransaction,
  initialDraft,
  autoTriggerScanReceipt,
  saving,
  setSaving,
  cancelRef,
  onClose,
  onSaved,
}: Omit<TransactionFormSheetProps, "visible"> & {
  saving: boolean;
  setSaving: (value: boolean) => void;
  cancelRef: React.MutableRefObject<(() => void) | null>;
}) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { prefs } = usePreferences();
  const {
    userId,
    assets,
    primaryAsset,
    customCategories,
    displayCurrency,
    quickCreateCashWallet,
    createTransaction,
    updateTransaction,
  } = useFinanceStore();

  const isEditing = Boolean(editingTransaction);
  const seed = editingTransaction ?? initialDraft;
  const resolvedInitialType: TransactionType =
    seed?.type ?? initialType ?? "expense";

  const initialCurrency = useMemo(() => {
    const targetAsset =
      assets.find((a) => a.id === seed?.assetId) ?? primaryAsset;
    return targetAsset?.currency ?? displayCurrency;
  }, [assets, displayCurrency, seed?.assetId, primaryAsset]);

  const [type, setType] = useState<TransactionType>(resolvedInitialType);
  const [amountDisplay, setAmountDisplay] = useState<string>(() =>
    seed?.amount && seed.amount > 0
      ? formatLiveAmountInput(String(seed.amount), initialCurrency)
      : "",
  );
  const [categoryId, setCategoryId] = useState<string>(
    seed?.categoryId ?? getDefaultCategoryId(resolvedInitialType),
  );
  const [title, setTitle] = useState<string>(seed?.title ?? "");
  const [assetId, setAssetId] = useState<string>(
    seed?.assetId ?? primaryAsset?.id ?? assets[0]?.id ?? "",
  );
  const [occurredDate, setOccurredDate] = useState<Date>(() =>
    seed?.occurredAt ? new Date(seed.occurredAt) : new Date(),
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId | null>(
    seed?.paymentMethod ?? null,
  );
  const [notes, setNotes] = useState<string>(seed?.notes ?? "");
  const [tags, setTags] = useState<string[]>(seed?.tags ?? []);
  const [customTagInput, setCustomTagInput] = useState<string>("");
  const [attachments, setAttachments] = useState<TransactionAttachment[]>(
    seed?.attachments ?? [],
  );

  const sessionCopiedUrisRef = useRef<Set<string>>(new Set());
  const scanTriggeredRef = useRef(false);
  const amountInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);

  const [assetPickerOpen, setAssetPickerOpen] = useState<boolean>(
    assets.length === 0,
  );
  const [datePickerOpen, setDatePickerOpen] = useState<boolean>(false);
  const [timePickerOpen, setTimePickerOpen] = useState<boolean>(false);
  const [moreDetailsOpen, setMoreDetailsOpen] = useState<boolean>(() =>
    Boolean(
      autoTriggerScanReceipt ||
        seed?.paymentMethod ||
        seed?.notes ||
        (seed?.tags?.length ?? 0) > 0 ||
        (seed?.attachments?.length ?? 0) > 0,
    ),
  );
  const [addCardSheetOpen, setAddCardSheetOpen] = useState<boolean>(false);
  const [customCategoryModalOpen, setCustomCategoryModalOpen] =
    useState<boolean>(false);
  const [creatingCashWallet, setCreatingCashWallet] = useState<boolean>(false);
  const [attachmentBusy, setAttachmentBusy] = useState<boolean>(false);
  const [previewAttachment, setPreviewAttachment] =
    useState<TransactionAttachment | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (autoTriggerScanReceipt) return;
    const timer = setTimeout(() => {
      amountInputRef.current?.focus();
    }, 180);
    return () => clearTimeout(timer);
  }, [autoTriggerScanReceipt]);

  const resolvedAssetId = useMemo(() => {
    if (assetId && assets.some((a) => a.id === assetId)) {
      return assetId;
    }
    return primaryAsset?.id ?? assets[0]?.id ?? "";
  }, [assetId, assets, primaryAsset]);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === resolvedAssetId) ?? null,
    [assets, resolvedAssetId],
  );

  const activeCurrencyCode = selectedAsset?.currency ?? displayCurrency;
  const currencyInfo = getCurrencyMeta(activeCurrencyCode);
  const categories = useMemo(
    () => getCategoriesByType(type, customCategories),
    [type, customCategories],
  );

  // Pair items into 2-row columns for compact horizontal scrolling
  const categoryColumns = useMemo(() => {
    const items: CategoryGridItem[] = [
      ...categories.map((category) => ({
        kind: "category" as const,
        category,
      })),
      { kind: "add_custom" as const },
    ];
    const cols: [CategoryGridItem, CategoryGridItem | null][] = [];
    for (let i = 0; i < items.length; i += 2) {
      cols.push([items[i], items[i + 1] ?? null]);
    }
    return cols;
  }, [categories]);

  const rawNumericAmount = parseFormattedAmount(amountDisplay);
  const showLiquidInsufficientWarning = useMemo(() => {
    if (type !== "expense" || !selectedAsset) return false;
    if (selectedAsset.type === "credit") return false;
    if (!Number.isFinite(rawNumericAmount) || rawNumericAmount <= 0)
      return false;
    return rawNumericAmount > selectedAsset.balance;
  }, [rawNumericAmount, selectedAsset, type]);

  const handleAmountChange = (val: string) => {
    setAmountDisplay(formatLiveAmountInput(val, activeCurrencyCode));
    if (errorMessage) setErrorMessage(null);
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    if (nextType === type) return;
    Haptics.selectionAsync().catch(() => {});
    setType(nextType);
    const nextCats = getCategoriesByType(nextType, customCategories);
    if (!nextCats.some((c) => c.id === categoryId)) {
      setCategoryId(getDefaultCategoryId(nextType));
    }
    setErrorMessage(null);
  };

  const addValidatedAttachment = useCallback(
    async (params: {
      kind: "image" | "file";
      uri: string;
      name?: string | null;
      mimeType?: string | null;
      reportedSize?: number | null;
    }) => {
      if (!userId) return;
      if (attachments.length >= MAX_TRANSACTION_ATTACHMENTS) {
        setErrorMessage(
          `You can attach up to ${MAX_TRANSACTION_ATTACHMENTS} files per transaction.`,
        );
        return;
      }

      const resolvedName =
        params.name?.trim() ||
        extractNameFromUri(
          params.uri,
          params.kind === "image" ? "receipt.jpg" : "document.pdf",
        );
      const resolvedMime = normalizeTransactionMimeType(
        params.mimeType,
        resolvedName,
        params.uri,
      );
      const resolvedSize = await resolveAttachmentSize(
        params.uri,
        params.reportedSize,
      );

      const validation = transactionAttachmentSchema.safeParse({
        id: buildAttachmentId(),
        kind: params.kind,
        uri: params.uri,
        name: resolvedName,
        mimeType: resolvedMime,
        size: resolvedSize,
      });

      if (!validation.success) {
        setErrorMessage(
          validation.error.issues[0]?.message ?? "Invalid attachment file.",
        );
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {},
        );
        return;
      }

      const persisted = await copyAttachmentToDocuments(
        validation.data,
        userId,
      );
      sessionCopiedUrisRef.current.add(persisted.uri);
      setAttachments((prev) => [...prev, persisted]);
      setErrorMessage(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
    },
    [attachments.length, userId],
  );

  const handlePickImage = useCallback(
    async (source: "camera" | "library") => {
      if (attachmentBusy) return;
      if (attachments.length >= MAX_TRANSACTION_ATTACHMENTS) {
        setErrorMessage(
          `Maximum ${MAX_TRANSACTION_ATTACHMENTS} attachments allowed per transaction.`,
        );
        return;
      }

      setAttachmentBusy(true);
      setMoreDetailsOpen(true);
      try {
        if (source === "camera") {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            setErrorMessage(
              "Camera permission is required to capture a receipt photo.",
            );
            return;
          }
          const res = await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            quality: 0.85,
          });
          if (res.canceled || !res.assets?.[0]) return;
          const asset = res.assets[0];
          await addValidatedAttachment({
            kind: "image",
            uri: asset.uri,
            name:
              asset.fileName ??
              extractNameFromUri(asset.uri, "receipt-camera.jpg"),
            mimeType: asset.mimeType,
            reportedSize: asset.fileSize,
          });
        } else {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            setErrorMessage(
              "Photo library permission is required to select a receipt image.",
            );
            return;
          }
          const res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.85,
          });
          if (res.canceled || !res.assets?.[0]) return;
          const asset = res.assets[0];
          await addValidatedAttachment({
            kind: "image",
            uri: asset.uri,
            name:
              asset.fileName ?? extractNameFromUri(asset.uri, "receipt.jpg"),
            mimeType: asset.mimeType,
            reportedSize: asset.fileSize,
          });
        }
      } catch {
        setErrorMessage("Could not open image picker. Please try again.");
      } finally {
        setAttachmentBusy(false);
      }
    },
    [addValidatedAttachment, attachmentBusy, attachments.length],
  );

  const handlePickDocument = useCallback(async () => {
    if (attachmentBusy) return;
    if (attachments.length >= MAX_TRANSACTION_ATTACHMENTS) {
      setErrorMessage(
        `Maximum ${MAX_TRANSACTION_ATTACHMENTS} attachments allowed per transaction.`,
      );
      return;
    }

    setAttachmentBusy(true);
    setMoreDetailsOpen(true);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "text/csv", "text/comma-separated-values"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      await addValidatedAttachment({
        kind: "file",
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        reportedSize: asset.size,
      });
    } catch {
      setErrorMessage("Could not open document picker. Please try again.");
    } finally {
      setAttachmentBusy(false);
    }
  }, [addValidatedAttachment, attachmentBusy, attachments.length]);

  useEffect(() => {
    if (!autoTriggerScanReceipt || scanTriggeredRef.current) return;
    scanTriggeredRef.current = true;
    const timer = setTimeout(() => {
      if (Platform.OS === "web") {
        void handlePickImage("library");
        return;
      }
      Alert.alert(
        "Scan Receipt",
        "Capture a receipt photo or choose an image from your library.",
        [
          {
            text: "Take Photo",
            onPress: () => void handlePickImage("camera"),
          },
          {
            text: "Photo Library",
            onPress: () => void handlePickImage("library"),
          },
          { text: "Cancel", style: "cancel" },
        ],
      );
    }, 260);
    return () => clearTimeout(timer);
  }, [autoTriggerScanReceipt, handlePickImage]);

  const handleRemoveAttachment = (att: TransactionAttachment) => {
    if (saving) return;
    Haptics.selectionAsync().catch(() => {});
    setAttachments((prev) => prev.filter((item) => item.id !== att.id));
    if (sessionCopiedUrisRef.current.has(att.uri)) {
      sessionCopiedUrisRef.current.delete(att.uri);
      void deleteLocalAttachmentFiles([att]);
    }
  };

  const handleCancel = useCallback(() => {
    if (saving) return;
    const unsavedUris = Array.from(sessionCopiedUrisRef.current).map((uri) => ({
      uri,
    }));
    if (unsavedUris.length > 0) {
      void deleteLocalAttachmentFiles(unsavedUris);
      sessionCopiedUrisRef.current.clear();
    }
    onClose();
  }, [onClose, saving]);

  useEffect(() => {
    cancelRef.current = handleCancel;
    return () => {
      cancelRef.current = null;
    };
  }, [cancelRef, handleCancel]);

  const handleQuickCreateCash = async () => {
    if (creatingCashWallet) return;
    setCreatingCashWallet(true);
    try {
      Haptics.selectionAsync().catch(() => {});
      const cashAsset = await quickCreateCashWallet();
      setAssetId(cashAsset.id);
      setAssetPickerOpen(false);
      setErrorMessage(null);
    } catch (e) {
      setErrorMessage(
        e instanceof Error ? e.message : "Could not create Cash wallet.",
      );
    } finally {
      setCreatingCashWallet(false);
    }
  };

  const handleToggleTag = (tagLabel: string) => {
    Haptics.selectionAsync().catch(() => {});
    setTags((prev) =>
      prev.includes(tagLabel)
        ? prev.filter((t) => t !== tagLabel)
        : prev.length >= 10
          ? prev
          : [...prev, tagLabel],
    );
  };

  const handleAddCustomTag = () => {
    const clean = customTagInput.trim();
    if (!clean) return;
    if (tags.includes(clean)) {
      setCustomTagInput("");
      return;
    }
    if (tags.length >= 10) {
      setErrorMessage("You can add up to 10 tags per transaction.");
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setTags((prev) => [...prev, clean]);
    setCustomTagInput("");
  };

  const handleSave = async () => {
    if (saving) return;
    setErrorMessage(null);

    const parsed = transactionFormSchema.safeParse({
      type,
      amount: rawNumericAmount,
      title,
      categoryId,
      assetId: resolvedAssetId,
      paymentMethod: paymentMethod ?? undefined,
      occurredAt: occurredDate.toISOString(),
      hasExplicitTime: prefs.includeTransactionTime,
      notes: notes.trim() || undefined,
      tags,
      attachments,
    });

    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message ??
        "Please check all required fields before saving.";
      setErrorMessage(msg);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      return;
    }

    setSaving(true);
    try {
      const savedTx = editingTransaction
        ? await updateTransaction(editingTransaction.id, parsed.data)
        : await createTransaction({
            ...parsed.data,
            merchantName: initialDraft?.merchantName,
            subTotal: initialDraft?.subTotal,
            taxAmount: initialDraft?.taxAmount,
            discountAmount: initialDraft?.discountAmount,
            lineItems: initialDraft?.lineItems,
            sourceType: initialDraft?.sourceType,
            referenceId: initialDraft?.referenceId,
          });

      sessionCopiedUrisRef.current.clear();
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      onSaved?.(savedTx);
      onClose();
    } catch (e) {
      setErrorMessage(
        e instanceof Error ? e.message : "Unable to save transaction.",
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
    } finally {
      setSaving(false);
    }
  };

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const subtleBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const hairlineBorder = isDark
    ? "rgba(255,255,255,0.09)"
    : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const headerTitle = isEditing
    ? "Edit Transaction"
    : type === "income"
      ? "New Income"
      : "New Expense";

  const titlePlaceholder =
    type === "income"
      ? "e.g. Parents Transfer, Stipend, or Salary"
      : "e.g. Coffee at Blue Tokai";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: bgColor }}
    >
      {/* 1. Top Nav Bar */}
      <View
        style={{
          paddingTop: Platform.OS === "ios" ? 16 : Math.max(insets.top, 16) + 6,
          borderBottomColor: dividerColor,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
        className="flex-row items-center justify-between px-4 pb-3.5"
      >
        <Pressable
          onPress={handleCancel}
          disabled={saving}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          style={{ opacity: saving ? 0.45 : 1 }}
          className="py-1 pr-2 active:opacity-65"
        >
          <Text className="text-[16px] font-jakarta-medium text-[#007AFF]">
            Cancel
          </Text>
        </Pressable>

        <Text
          style={{ color: textPrimary }}
          className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
        >
          {headerTitle}
        </Text>

        <Pressable
          onPress={() => void handleSave()}
          disabled={saving}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Save transaction"
          style={{ opacity: saving ? 0.5 : 1 }}
          className="py-1 pl-2 active:opacity-65"
        >
          <Text className="text-[16px] font-jakarta-bold text-[#007AFF]">
            {saving ? "Saving..." : "Save"}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 24) + 36,
          gap: 14,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Inline Zod Validation Error Banner */}
        {errorMessage && (
          <View
            style={{ borderCurve: "continuous" }}
            className="mx-4 rounded-[22px] bg-[#FF3B30]/12 border border-[#FF3B30]/25 px-4 py-3 flex-row items-center gap-2.5"
          >
            <AlertCircle size={16} color="#FF3B30" strokeWidth={2.2} />
            <Text
              selectable
              className="flex-1 text-[13px] font-jakarta-semibold text-[#D70015] dark:text-[#FF6961]"
            >
              {errorMessage}
            </Text>
            <Pressable
              onPress={() => setErrorMessage(null)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Dismiss error"
            >
              <X size={14} color="#FF3B30" />
            </Pressable>
          </View>
        )}

        {/* 2. iOS Segmented Control: Expense | Income */}
        <View
          style={{
            backgroundColor: isDark
              ? "rgba(255,255,255,0.08)"
              : "rgba(118,118,128,0.12)",
          }}
          className="mx-4 flex-row p-1 rounded-2xl"
        >
          {(
            [
              { value: "expense", label: "Expense" },
              { value: "income", label: "Income" },
            ] as const
          ).map((opt) => {
            const selected = type === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => handleTypeSwitch(opt.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={{
                  backgroundColor: selected
                    ? isDark
                      ? "#2C2C2E"
                      : "#FFFFFF"
                    : "transparent",
                }}
                className="flex-1 py-2.5 rounded-xl items-center justify-center"
              >
                <Text
                  style={{
                    color: selected
                      ? opt.value === "income"
                        ? "#30D158"
                        : textPrimary
                      : textMuted,
                  }}
                  className={`text-[14px] ${
                    selected ? "font-jakarta-bold" : "font-jakarta-medium"
                  }`}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 3. Hero Amount Card */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor: hairlineBorder,
            borderWidth: StyleSheet.hairlineWidth,
            borderCurve: "continuous",
          }}
          className="mx-4 rounded-[22px] py-5 px-4 items-center gap-1"
        >
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-semibold uppercase tracking-[0.7px]"
          >
            {type === "income" ? "Income Amount" : "Expense Amount"}
          </Text>

          <View className="flex-row items-center justify-center gap-1.5 mt-1">
            <Text
              style={{
                color: type === "income" ? "#30D158" : textPrimary,
              }}
              className="text-[34px] font-jakarta-bold"
            >
              {currencyInfo.symbol}
            </Text>
            <TextInput
              ref={amountInputRef}
              value={amountDisplay}
              onChangeText={handleAmountChange}
              placeholder="0"
              placeholderTextColor={textMuted}
              keyboardType="decimal-pad"
              returnKeyType="done"
              style={{
                color: type === "income" ? "#30D158" : textPrimary,
                fontVariant: ["tabular-nums"],
              }}
              className="text-[40px] font-jakarta-bold min-w-[90px] text-center py-0"
            />
          </View>
        </View>

        {/* 4. Details Group (Title, Pay With / Deposit To, Date [+ Time]) */}
        <View className="mx-4 gap-1.5">
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] pl-1.5"
          >
            Details
          </Text>

          <View
            style={{
              backgroundColor: cardBg,
              borderColor: hairlineBorder,
              borderWidth: StyleSheet.hairlineWidth,
              borderCurve: "continuous",
            }}
            className="rounded-[22px] overflow-hidden"
          >
            {/* Title */}
            <View className="px-4 py-3.5 flex-row items-center justify-between gap-3">
              <Text
                style={{ color: textPrimary }}
                className="text-[14px] font-jakarta-semibold w-20"
              >
                Title
              </Text>
              <TextInput
                value={title}
                onChangeText={(val) => {
                  setTitle(val);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder={titlePlaceholder}
                placeholderTextColor={textMuted}
                style={{ color: textPrimary }}
                className="flex-1 text-right text-[15px] font-jakarta-medium py-0.5"
              />
            </View>

            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: dividerColor,
              }}
              className="ml-4"
            />

            {/* Pay With / Deposit To */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setAssetPickerOpen((v) => !v);
              }}
              accessibilityRole="button"
              accessibilityLabel={
                type === "income" ? "Deposit To account" : "Pay With account"
              }
              className="px-4 py-3.5 flex-row items-center justify-between gap-3 active:opacity-80"
            >
              <Text
                style={{ color: textPrimary }}
                className="text-[14px] font-jakarta-semibold"
              >
                {type === "income" ? "Deposit To" : "Pay With"}
              </Text>

              <View className="flex-row items-center gap-2 flex-1 justify-end">
                {selectedAsset ? (
                  <>
                    <View
                      style={{
                        backgroundColor:
                          WALLET_THEMES[selectedAsset.themeId]?.swatchColor ??
                          "#007AFF",
                      }}
                      className="w-2.5 h-2.5 rounded-full"
                    />
                    <Text
                      numberOfLines={1}
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold max-w-[165px]"
                    >
                      {selectedAsset.name}
                      {selectedAsset.cardNumberLast4
                        ? ` ·•${selectedAsset.cardNumberLast4}`
                        : ""}
                    </Text>
                  </>
                ) : (
                  <Text className="text-[14px] font-jakarta-semibold text-[#007AFF]">
                    Add Account
                  </Text>
                )}
                {assetPickerOpen ? (
                  <ChevronUp size={16} color={textMuted} />
                ) : (
                  <ChevronDown size={16} color={textMuted} />
                )}
              </View>
            </Pressable>

            {/* Expandable Inline Wallet Asset Picker */}
            {assetPickerOpen && (
              <View
                style={{
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.03)"
                    : "rgba(0,0,0,0.02)",
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: dividerColor,
                }}
                className="p-3.5 gap-2"
              >
                {assets.length === 0 ? (
                  <View className="items-center py-3 px-2 gap-3">
                    <View className="w-11 h-11 rounded-2xl bg-[#007AFF]/12 items-center justify-center">
                      <CreditCard size={20} color="#007AFF" />
                    </View>
                    <View className="items-center gap-0.5">
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[14px] font-jakarta-bold text-center"
                      >
                        No Cards or Accounts Yet
                      </Text>
                      <Text
                        style={{ color: textMuted }}
                        className="text-[12px] font-jakarta text-center leading-[17px]"
                      >
                        Create your first card or quick-start a Cash wallet to
                        log this transaction.
                      </Text>
                    </View>

                    <View className="flex-row gap-2 w-full">
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setAddCardSheetOpen(true);
                        }}
                        className="flex-1 h-10 rounded-xl bg-[#007AFF] flex-row items-center justify-center gap-1.5 active:opacity-85"
                      >
                        <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                        <Text className="text-[12px] font-jakarta-bold text-white">
                          Create Card
                        </Text>
                      </Pressable>

                      <Pressable
                        disabled={creatingCashWallet}
                        onPress={() => void handleQuickCreateCash()}
                        style={{
                          backgroundColor: cardBg,
                          borderColor: hairlineBorder,
                          borderWidth: 1,
                        }}
                        className="flex-1 h-10 rounded-xl flex-row items-center justify-center gap-1.5 active:opacity-80"
                      >
                        <Wallet size={14} color="#34C759" />
                        <Text
                          style={{ color: textPrimary }}
                          className="text-[12px] font-jakarta-semibold"
                        >
                          {creatingCashWallet ? "Adding..." : "Quick Cash"}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <>
                    {assets.map((item) => {
                      const selected = item.id === resolvedAssetId;
                      const swatch =
                        WALLET_THEMES[item.themeId]?.swatchColor ?? "#007AFF";
                      const liveDisplay =
                        item.type === "credit"
                          ? `Avail ${formatMoney(getAvailableBalance(item), item.currency)}`
                          : formatMoney(item.balance, item.currency);
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setAssetId(item.id);
                            setAssetPickerOpen(false);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          style={{
                            backgroundColor: selected
                              ? isDark
                                ? "rgba(0, 122, 255, 0.16)"
                                : "#EBF5FF"
                              : cardBg,
                            borderColor: selected ? "#007AFF" : hairlineBorder,
                            borderWidth: selected ? 1.5 : 1,
                          }}
                          className="flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl"
                        >
                          <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                            <View
                              style={{ backgroundColor: swatch }}
                              className="w-3 h-3 rounded-full"
                            />
                            <View className="flex-1">
                              <Text
                                numberOfLines={1}
                                style={{ color: textPrimary }}
                                className="text-[14px] font-jakarta-semibold"
                              >
                                {item.name}
                                {item.cardNumberLast4
                                  ? ` •••• ${item.cardNumberLast4}`
                                  : ""}
                              </Text>
                              <Text
                                style={{
                                  color: textMuted,
                                  fontVariant: ["tabular-nums"],
                                }}
                                className="text-[11px] font-jakarta-medium"
                              >
                                {liveDisplay}
                              </Text>
                            </View>
                          </View>
                          {selected && (
                            <View className="w-5 h-5 rounded-full bg-[#007AFF] items-center justify-center">
                              <Check
                                size={12}
                                color="#FFFFFF"
                                strokeWidth={2.6}
                              />
                            </View>
                          )}
                        </Pressable>
                      );
                    })}

                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setAddCardSheetOpen(true);
                      }}
                      className="flex-row items-center justify-center gap-1.5 py-2 active:opacity-75"
                    >
                      <Plus size={14} color="#007AFF" strokeWidth={2.4} />
                      <Text className="text-[12px] font-jakarta-bold text-[#007AFF]">
                        Add Another Card / Account
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            )}

            {/* Insufficient Balance Amber Warning */}
            {showLiquidInsufficientWarning && selectedAsset && (
              <View
                style={{
                  backgroundColor: isDark
                    ? "rgba(255, 159, 10, 0.14)"
                    : "#FFF8EB",
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: "rgba(255, 149, 0, 0.28)",
                }}
                className="px-4 py-2.5 flex-row items-center gap-2"
              >
                <AlertTriangle size={14} color="#FF9500" strokeWidth={2.2} />
                <Text className="flex-1 text-[12px] font-jakarta-medium text-[#B25E00] dark:text-[#FFD60A]">
                  Exceeds {selectedAsset.name} balance (
                  {formatMoney(selectedAsset.balance, selectedAsset.currency)}).
                  Saving will reduce it below zero.
                </Text>
              </View>
            )}

            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: dividerColor,
              }}
              className="ml-4"
            />

            {/* Date Row */}
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setDatePickerOpen((v) => !v);
                setTimePickerOpen(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Select transaction date"
              className="px-4 py-3.5 flex-row items-center justify-between gap-3 active:opacity-80"
            >
              <View className="flex-row items-center gap-2">
                <Calendar size={16} color="#007AFF" />
                <Text
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  Date
                </Text>
              </View>
              <Text className="text-[14px] font-jakarta-semibold text-[#007AFF]">
                {formatFormDateLabel(occurredDate)}
              </Text>
            </Pressable>

            {datePickerOpen && Platform.OS !== "web" && (
              <View
                style={{
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: dividerColor,
                }}
                className="px-3 py-2 items-center"
              >
                <DateTimePicker
                  value={occurredDate}
                  mode="date"
                  display={Platform.OS === "ios" ? "inline" : "default"}
                  presentation={Platform.OS === "ios" ? "inline" : "dialog"}
                  maximumDate={new Date()}
                  accentColor="#007AFF"
                  onValueChange={(_, pickedDate) => {
                    if (Platform.OS === "android") {
                      setDatePickerOpen(false);
                    }
                    if (pickedDate) {
                      setOccurredDate((prev) => {
                        const next = new Date(prev);
                        next.setFullYear(
                          pickedDate.getFullYear(),
                          pickedDate.getMonth(),
                          pickedDate.getDate(),
                        );
                        return next;
                      });
                    }
                  }}
                  onDismiss={() => setDatePickerOpen(false)}
                />
              </View>
            )}

            {/* Conditional Time Row */}
            {prefs.includeTransactionTime && (
              <>
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                  className="ml-4"
                />
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setTimePickerOpen((v) => !v);
                    setDatePickerOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Select transaction time"
                  className="px-4 py-3.5 flex-row items-center justify-between gap-3 active:opacity-80"
                >
                  <View className="flex-row items-center gap-2">
                    <Clock size={16} color="#007AFF" />
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold"
                    >
                      Time
                    </Text>
                  </View>
                  <Text className="text-[14px] font-jakarta-semibold text-[#007AFF]">
                    {formatFormTimeLabel(occurredDate)}
                  </Text>
                </Pressable>

                {timePickerOpen && Platform.OS !== "web" && (
                  <View
                    style={{
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: dividerColor,
                    }}
                    className="px-3 py-2 items-center"
                  >
                    <DateTimePicker
                      value={occurredDate}
                      mode="time"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      presentation={Platform.OS === "ios" ? "inline" : "dialog"}
                      accentColor="#007AFF"
                      onValueChange={(_, pickedTime) => {
                        if (Platform.OS === "android") {
                          setTimePickerOpen(false);
                        }
                        if (pickedTime) {
                          setOccurredDate((prev) => {
                            const next = new Date(prev);
                            next.setHours(
                              pickedTime.getHours(),
                              pickedTime.getMinutes(),
                              0,
                              0,
                            );
                            return next;
                          });
                        }
                      }}
                      onDismiss={() => setTimePickerOpen(false)}
                    />
                  </View>
                )}
              </>
            )}
          </View>
        </View>

        {/* 5. Compact Horizontal 2-Row Scrollable Category Picker (Shifted Below Details) */}
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between px-4">
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] pl-1.5"
            >
              Category
            </Text>
            <Text
              style={{ color: textMuted }}
              className="text-[11px] font-jakarta-medium"
            >
              Swipe for more
            </Text>
          </View>

          <View
            style={{
              backgroundColor: cardBg,
              borderColor: hairlineBorder,
              borderWidth: StyleSheet.hairlineWidth,
              borderCurve: "continuous",
            }}
            className="mx-4 rounded-[22px] py-3"
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingHorizontal: 12,
                gap: 6,
              }}
            >
              {categoryColumns.map(([topItem, bottomItem], colIdx) => {
                const renderItem = (item: CategoryGridItem) => {
                  if (item.kind === "add_custom") {
                    return (
                      <Pressable
                        key="add_custom"
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setCustomCategoryModalOpen(true);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Create custom category"
                        className="w-[76px] items-center py-1.5 px-1 gap-1.5 active:opacity-75"
                      >
                        <View
                          style={{
                            borderWidth: 1.5,
                            borderStyle: "dashed",
                            borderColor: "#007AFF",
                            backgroundColor: "rgba(0,122,255,0.08)",
                            borderCurve: "continuous",
                          }}
                          className="w-10 h-10 rounded-2xl items-center justify-center"
                        >
                          <Plus size={18} color="#007AFF" strokeWidth={2.5} />
                        </View>
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          className="text-[11px] font-jakarta-bold text-[#007AFF] text-center w-full"
                        >
                          + Custom
                        </Text>
                      </Pressable>
                    );
                  }

                  const cat = item.category;
                  const selected = cat.id === categoryId;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setCategoryId(cat.id);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={cat.label}
                      className="w-[76px] items-center py-1.5 px-1 gap-1.5 active:opacity-80"
                    >
                      <CategoryBadge
                        category={cat}
                        size={40}
                        selected={selected}
                        borderRadius={14}
                      />
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={{
                          color: selected ? textPrimary : textMuted,
                        }}
                        className={`text-[11px] text-center w-full ${
                          selected ? "font-jakarta-bold" : "font-jakarta-medium"
                        }`}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                };

                return (
                  <View key={`col_${colIdx}`} className="gap-1.5">
                    {renderItem(topItem)}
                    {bottomItem ? renderItem(bottomItem) : <View className="h-[68px]" />}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>

        {/* 6. Collapsible "More Details (Optional)" Group */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor: hairlineBorder,
            borderWidth: StyleSheet.hairlineWidth,
            borderCurve: "continuous",
          }}
          className="mx-4 rounded-[22px] overflow-hidden"
        >
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setMoreDetailsOpen((v) => !v);
            }}
            accessibilityRole="button"
            accessibilityLabel="More Details Optional"
            className="px-4 py-3.5 flex-row items-center justify-between active:opacity-80"
          >
            <View className="flex-row items-center gap-2">
              <Text
                style={{ color: textPrimary }}
                className="text-[15px] font-jakarta-bold"
              >
                More Details
              </Text>
              <View
                style={{ backgroundColor: subtleBg }}
                className="px-2 py-0.5 rounded-full"
              >
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-medium"
                >
                  Optional
                </Text>
              </View>
            </View>
            {moreDetailsOpen ? (
              <ChevronUp size={18} color={textMuted} />
            ) : (
              <ChevronDown size={18} color={textMuted} />
            )}
          </Pressable>

          {moreDetailsOpen && (
            <View
              style={{
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: dividerColor,
              }}
              className="p-4 gap-5"
            >
              {/* Payment Mode Pills */}
              <View className="gap-2">
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-semibold uppercase tracking-[0.6px]"
                >
                  Payment Mode
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {PAYMENT_METHODS.map((pm) => {
                    const selected = paymentMethod === pm.id;
                    return (
                      <Pressable
                        key={pm.id}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setPaymentMethod((prev) =>
                            prev === pm.id ? null : pm.id,
                          );
                        }}
                        style={{
                          backgroundColor: selected ? "#007AFF" : subtleBg,
                        }}
                        className="px-3.5 py-2 rounded-full active:opacity-80"
                      >
                        <Text
                          style={{
                            color: selected ? "#FFFFFF" : textPrimary,
                          }}
                          className={`text-[12px] ${
                            selected
                              ? "font-jakarta-bold"
                              : "font-jakarta-medium"
                          }`}
                        >
                          {pm.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Notes */}
              <View className="gap-2">
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-semibold uppercase tracking-[0.6px]"
                >
                  Notes
                </Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add context, items, or split details..."
                  placeholderTextColor={textMuted}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={{
                    backgroundColor: subtleBg,
                    color: textPrimary,
                    minHeight: 78,
                    borderCurve: "continuous",
                  }}
                  className="rounded-2xl px-3.5 py-3 text-[14px] font-jakarta-regular"
                />
              </View>

              {/* Tags */}
              <View className="gap-2.5">
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-semibold uppercase tracking-[0.6px]"
                >
                  Tags
                </Text>

                <View className="flex-row flex-wrap gap-2">
                  {PRESET_TRANSACTION_TAGS.map((tag) => {
                    const selected = tags.includes(tag);
                    return (
                      <Pressable
                        key={tag}
                        onPress={() => handleToggleTag(tag)}
                        style={{
                          backgroundColor: selected ? "#007AFF" : subtleBg,
                        }}
                        className="flex-row items-center gap-1 px-3 py-1.5 rounded-full active:opacity-80"
                      >
                        <Tag
                          size={11}
                          color={selected ? "#FFFFFF" : textMuted}
                        />
                        <Text
                          style={{
                            color: selected ? "#FFFFFF" : textPrimary,
                          }}
                          className="text-[12px] font-jakarta-semibold"
                        >
                          {tag}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View className="flex-row items-center gap-2">
                  <TextInput
                    value={customTagInput}
                    onChangeText={setCustomTagInput}
                    onSubmitEditing={handleAddCustomTag}
                    returnKeyType="done"
                    placeholder="Custom tag..."
                    placeholderTextColor={textMuted}
                    style={{
                      backgroundColor: subtleBg,
                      color: textPrimary,
                    }}
                    className="flex-1 h-10 rounded-xl px-3 text-[13px] font-jakarta-medium"
                  />
                  <Pressable
                    onPress={handleAddCustomTag}
                    className="h-10 px-4 rounded-xl bg-[#007AFF]/14 items-center justify-center active:opacity-75"
                  >
                    <Text className="text-[13px] font-jakarta-bold text-[#007AFF]">
                      Add
                    </Text>
                  </Pressable>
                </View>

                {tags.filter(
                  (t) =>
                    !(PRESET_TRANSACTION_TAGS as readonly string[]).includes(t),
                ).length > 0 && (
                  <View className="flex-row flex-wrap gap-2">
                    {tags
                      .filter(
                        (t) =>
                          !(
                            PRESET_TRANSACTION_TAGS as readonly string[]
                          ).includes(t),
                      )
                      .map((t) => (
                        <Pressable
                          key={t}
                          onPress={() => handleToggleTag(t)}
                          className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#007AFF]"
                        >
                          <Text className="text-[12px] font-jakarta-semibold text-white">
                            {t}
                          </Text>
                          <X size={12} color="#FFFFFF" />
                        </Pressable>
                      ))}
                  </View>
                )}
              </View>

              {/* Attachments */}
              <View className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[11px] font-jakarta-semibold uppercase tracking-[0.6px]"
                  >
                    Receipts &amp; Files ({attachments.length}/
                    {MAX_TRANSACTION_ATTACHMENTS})
                  </Text>
                  {attachmentBusy && (
                    <ActivityIndicator size="small" color="#007AFF" />
                  )}
                </View>

                <View className="flex-row gap-2">
                  <Pressable
                    disabled={attachmentBusy}
                    onPress={() => void handlePickImage("camera")}
                    style={{ backgroundColor: subtleBg }}
                    className="flex-1 py-2.5 px-2 rounded-2xl items-center justify-center gap-1 active:opacity-75"
                  >
                    <Camera size={16} color="#007AFF" />
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[11px] font-jakarta-semibold"
                    >
                      Camera
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={attachmentBusy}
                    onPress={() => void handlePickImage("library")}
                    style={{ backgroundColor: subtleBg }}
                    className="flex-1 py-2.5 px-2 rounded-2xl items-center justify-center gap-1 active:opacity-75"
                  >
                    <ImageIcon size={16} color="#007AFF" />
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[11px] font-jakarta-semibold"
                    >
                      Photos
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={attachmentBusy}
                    onPress={() => void handlePickDocument()}
                    style={{ backgroundColor: subtleBg }}
                    className="flex-1 py-2.5 px-2 rounded-2xl items-center justify-center gap-1 active:opacity-75"
                  >
                    <FileText size={16} color="#30D158" />
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[11px] font-jakarta-semibold"
                    >
                      PDF / CSV
                    </Text>
                  </Pressable>
                </View>

                {attachments.length > 0 && (
                  <View className="gap-2 mt-1">
                    {attachments.map((att) => {
                      const isImage = att.kind === "image";
                      const isCsv = att.mimeType === "text/csv";
                      return (
                        <Pressable
                          key={att.id}
                          onPress={() => setPreviewAttachment(att)}
                          style={{
                            backgroundColor: subtleBg,
                            borderCurve: "continuous",
                          }}
                          className="flex-row items-center gap-2.5 p-2 rounded-2xl"
                        >
                          {isImage ? (
                            <Image
                              source={{ uri: att.uri }}
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 10,
                              }}
                              contentFit="cover"
                            />
                          ) : (
                            <View className="w-[38px] h-[38px] rounded-[10px] bg-[#007AFF]/14 items-center justify-center">
                              {isCsv ? (
                                <FileSpreadsheet size={18} color="#007AFF" />
                              ) : (
                                <FileText size={18} color="#007AFF" />
                              )}
                            </View>
                          )}

                          <View className="flex-1 min-w-0">
                            <Text
                              numberOfLines={1}
                              style={{ color: textPrimary }}
                              className="text-[13px] font-jakarta-semibold"
                            >
                              {att.name}
                            </Text>
                            <Text
                              style={{ color: textMuted }}
                              className="text-[11px] font-jakarta-medium"
                            >
                              {formatAttachmentSize(att.size)} · Tap to preview
                            </Text>
                          </View>

                          <Pressable
                            disabled={saving}
                            onPress={(e) => {
                              e.stopPropagation();
                              handleRemoveAttachment(att);
                            }}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${att.name}`}
                            style={{ opacity: saving ? 0.4 : 1 }}
                            className="w-6 h-6 rounded-full bg-black/15 dark:bg-white/20 items-center justify-center"
                          >
                            <X size={12} color="#FFFFFF" strokeWidth={2.5} />
                          </Pressable>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Create Card Sheet */}
      <AddEditCardSheet
        visible={addCardSheetOpen}
        onClose={() => setAddCardSheetOpen(false)}
        onSaved={(newId) => {
          setAssetId(newId);
          setAssetPickerOpen(false);
          setErrorMessage(null);
        }}
      />

      {/* Quick Custom Category Creator */}
      <CategoryEditorModal
        visible={customCategoryModalOpen}
        initialType={type}
        lockType
        onClose={() => setCustomCategoryModalOpen(false)}
        onSaved={(saved) => {
          if (saved.type === type) {
            setCategoryId(saved.id);
          }
        }}
      />

      {/* Attachment Preview Modal */}
      <AttachmentPreviewModal
        visible={Boolean(previewAttachment)}
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />
    </KeyboardAvoidingView>
  );
}
