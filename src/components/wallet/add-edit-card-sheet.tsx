import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronRight, X } from "lucide-react-native";
import { getCurrencyByCode } from "@/constants/currencies";
import { PillSwitch } from "@/components/ui/pill-switch";
import {
  WALLET_BRANDS,
  WALLET_PATTERN_LIST,
  WALLET_THEMES,
  WALLET_THEME_LIST,
  useWalletStore,
  type WalletAsset,
  type WalletAssetType,
  type WalletBrandId,
  type WalletPatternId,
  type WalletThemeId,
} from "@/lib/wallet-store";
import { BrandLogoMark } from "./brand-icons";
import { BrandPickerModal } from "./brand-picker-modal";
import { CardPatternOverlay } from "./card-patterns";
import { WalletCard } from "./wallet-card";

export interface AddEditCardSheetProps {
  visible: boolean;
  editingAsset?: WalletAsset | null;
  defaultHolderName?: string;
  onClose: () => void;
  onSaved?: (assetId: string) => void;
}

const ASSET_TYPE_OPTIONS: { value: WalletAssetType; label: string }[] = [
  { value: "bank", label: "Bank / Debit" },
  { value: "credit", label: "Credit Card" },
  { value: "cash", label: "Cash" },
  { value: "wallet", label: "Wallet" },
];

function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function defaultBrandForType(type: WalletAssetType): WalletBrandId {
  switch (type) {
    case "bank":
      return "hdfc";
    case "credit":
      return "visa";
    case "cash":
      return "cash";
    case "wallet":
      return "wallet";
  }
}

interface FormErrors {
  name?: string;
  balance?: string;
  creditLimit?: string;
  billingDay?: string;
  last4?: string;
  expiry?: string;
}

export function AddEditCardSheet({
  visible,
  editingAsset,
  defaultHolderName = "Account Holder",
  onClose,
  onSaved,
}: AddEditCardSheetProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      {visible ? (
        <AddEditCardForm
          key={editingAsset?.id ?? "new"}
          editingAsset={editingAsset}
          defaultHolderName={defaultHolderName}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </Modal>
  );
}

function AddEditCardForm({
  editingAsset,
  defaultHolderName,
  onClose,
  onSaved,
}: Omit<AddEditCardSheetProps, "visible"> & { defaultHolderName: string }) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { addAsset, updateAsset, displayCurrency, assets } = useWalletStore();

  const [type, setType] = useState<WalletAssetType>(
    editingAsset?.type ?? "bank",
  );
  const [name, setName] = useState(editingAsset?.name ?? "");
  const [balanceStr, setBalanceStr] = useState(
    editingAsset ? String(editingAsset.balance) : "",
  );
  const [creditLimitStr, setCreditLimitStr] = useState(
    editingAsset?.creditLimit !== undefined
      ? String(editingAsset.creditLimit)
      : "",
  );
  const [billingDayStr, setBillingDayStr] = useState(
    editingAsset
      ? editingAsset.billingDay !== undefined
        ? String(editingAsset.billingDay)
        : ""
      : "15",
  );
  const [holderName, setHolderName] = useState(
    editingAsset?.holderName ?? defaultHolderName,
  );
  const [last4Digits, setLast4Digits] = useState(
    editingAsset?.cardNumberLast4?.replace(/\D/g, "").slice(-4) ?? "",
  );
  const [expiry, setExpiry] = useState(editingAsset?.expiry ?? "");
  const [brandId, setBrandId] = useState<WalletBrandId>(
    editingAsset?.brandId ?? "hdfc",
  );
  const [customLogoUri, setCustomLogoUri] = useState<string | undefined>(
    editingAsset?.customLogoUri,
  );
  const [themeId, setThemeId] = useState<WalletThemeId>(
    editingAsset?.themeId ?? "midnight",
  );
  const [patternId, setPatternId] = useState<WalletPatternId>(
    editingAsset?.patternId ?? "none",
  );
  const [isUpiLinked, setIsUpiLinked] = useState(
    editingAsset ? Boolean(editingAsset.isUpiLinked) : true,
  );
  const [isPrimary, setIsPrimary] = useState(
    editingAsset ? editingAsset.isPrimary : assets.length === 0,
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [brandPickerOpen, setBrandPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(editingAsset);
  const activeCurrency = editingAsset?.currency ?? displayCurrency;
  const currencyInfo = getCurrencyByCode(activeCurrency);

  const handleTypeChange = (nextType: WalletAssetType) => {
    Haptics.selectionAsync().catch(() => {});
    setType(nextType);
    setErrors({});
    if (!isEditing) {
      setBrandId(defaultBrandForType(nextType));
      setCustomLogoUri(undefined);
      if (nextType === "cash") {
        setIsUpiLinked(false);
        if (!holderName.trim() || holderName === defaultHolderName) {
          setHolderName("Physical Wallet");
        }
      } else if (nextType === "bank") {
        setIsUpiLinked(true);
        if (holderName === "Physical Wallet") {
          setHolderName(defaultHolderName);
        }
      } else if (holderName === "Physical Wallet") {
        setHolderName(defaultHolderName);
      }
    }
  };

  const previewAsset: WalletAsset = useMemo(() => {
    const parsedBalance = Number.parseFloat(balanceStr.replace(/,/g, ""));
    const parsedLimit = Number.parseFloat(creditLimitStr.replace(/,/g, ""));
    const cleanLast4 = last4Digits.replace(/\D/g, "").slice(0, 4);

    return {
      id: editingAsset?.id ?? "preview_card",
      name:
        name.trim() ||
        (type === "cash"
          ? "Everyday Cash"
          : type === "credit"
            ? "Credit Card"
            : type === "wallet"
              ? "Digital Wallet"
              : "Bank Account"),
      type,
      balance: Number.isFinite(parsedBalance) ? parsedBalance : 0,
      creditLimit:
        type === "credit" && Number.isFinite(parsedLimit) && parsedLimit > 0
          ? parsedLimit
          : undefined,
      billingDay:
        type === "credit" && billingDayStr
          ? Number.parseInt(billingDayStr, 10) || undefined
          : undefined,
      holderName:
        holderName.trim() ||
        (type === "cash" ? "Physical Wallet" : defaultHolderName),
      cardNumberLast4:
        (type === "bank" || type === "credit") && cleanLast4
          ? cleanLast4
          : undefined,
      expiry:
        (type === "bank" || type === "credit") && expiry.trim()
          ? expiry.trim()
          : undefined,
      brandId,
      customLogoUri,
      themeId,
      patternId,
      isUpiLinked: type !== "cash" ? isUpiLinked : false,
      isPrimary,
      currency: activeCurrency,
      createdAt: editingAsset?.createdAt ?? new Date().toISOString(),
    };
  }, [
    editingAsset,
    name,
    type,
    balanceStr,
    creditLimitStr,
    billingDayStr,
    holderName,
    defaultHolderName,
    last4Digits,
    expiry,
    brandId,
    customLogoUri,
    themeId,
    patternId,
    isUpiLinked,
    isPrimary,
    activeCurrency,
  ]);

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};
    if (name.trim().length < 2) {
      nextErrors.name = "Enter a name (at least 2 characters).";
    }

    const parsedBalance = Number.parseFloat(balanceStr.replace(/,/g, ""));
    if (!balanceStr.trim() || !Number.isFinite(parsedBalance) || parsedBalance < 0) {
      nextErrors.balance =
        type === "credit"
          ? "Enter current bill amount (0 or more)."
          : "Enter a valid balance (0 or more).";
    }

    if (type === "credit") {
      const parsedLimit = Number.parseFloat(creditLimitStr.replace(/,/g, ""));
      if (!creditLimitStr.trim() || !Number.isFinite(parsedLimit) || parsedLimit <= 0) {
        nextErrors.creditLimit = "Credit limit must be greater than 0.";
      }
      if (billingDayStr.trim()) {
        const day = Number.parseInt(billingDayStr, 10);
        if (!Number.isFinite(day) || day < 1 || day > 31) {
          nextErrors.billingDay = "Billing day must be between 1 and 31.";
        }
      }
    }

    if (type === "bank" || type === "credit") {
      const digits = last4Digits.replace(/\D/g, "");
      if (digits.length > 0 && digits.length !== 4) {
        nextErrors.last4 = "Enter exactly 4 digits (e.g. 3196).";
      }
      if (expiry.trim()) {
        const match = /^(\d{2})\/(\d{2})$/.exec(expiry.trim());
        const month = match ? Number.parseInt(match[1], 10) : 0;
        if (!match || month < 1 || month > 12) {
          nextErrors.expiry = "Use MM/YY format (e.g. 08/29).";
        }
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (saving) return;
    if (!validate()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      return;
    }

    setSaving(true);
    try {
      const parsedBalance =
        Math.round(Number.parseFloat(balanceStr.replace(/,/g, "")) * 100) / 100;
      const parsedLimit =
        type === "credit"
          ? Math.round(
              Number.parseFloat(creditLimitStr.replace(/,/g, "")) * 100,
            ) / 100
          : undefined;
      const parsedBillingDay =
        type === "credit" && billingDayStr.trim()
          ? Number.parseInt(billingDayStr, 10)
          : undefined;
      const digits = last4Digits.replace(/\D/g, "");
      const cleanLast4 = digits.length === 4 ? digits : undefined;

      const payload = {
        name: name.trim(),
        type,
        balance: parsedBalance,
        creditLimit: parsedLimit,
        billingDay: parsedBillingDay,
        holderName:
          holderName.trim() ||
          (type === "cash" ? "Physical Wallet" : defaultHolderName),
        cardNumberLast4:
          type === "bank" || type === "credit" ? cleanLast4 : undefined,
        expiry:
          (type === "bank" || type === "credit") && expiry.trim()
            ? expiry.trim()
            : undefined,
        brandId,
        customLogoUri,
        themeId,
        patternId,
        isUpiLinked: type !== "cash" ? isUpiLinked : false,
        isPrimary,
        currency: activeCurrency,
      };

      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});

      if (editingAsset) {
        await updateAsset(editingAsset.id, payload);
        onSaved?.(editingAsset.id);
      } else {
        const created = await addAsset(payload);
        onSaved?.(created.id);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const groupBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const selectedBrandMeta = WALLET_BRANDS.find((b) => b.id === brandId);
  const showCardFields = type === "bank" || type === "credit";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: bgColor }}
    >
        {/* Top Modal Header */}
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
            className="w-8 h-8 rounded-full items-center justify-center"
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.10)"
                : "rgba(0,0,0,0.06)",
            }}
          >
            <X size={16} color={textPrimary} />
          </Pressable>

          <Text
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
          >
            {isEditing ? "Edit Card & Asset" : "Add Card or Asset"}
          </Text>

          <Pressable
            onPress={handleSave}
            disabled={saving}
            hitSlop={10}
            className="px-3.5 py-1.5 rounded-full bg-[#007AFF] active:opacity-80"
          >
            <Text className="text-[13px] font-jakarta-bold text-white">
              {saving ? "Saving..." : "Save"}
            </Text>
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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Live Interactive Preview */}
          <View className="items-center">
            <View className="w-full max-w-[340px]">
              <WalletCard
                asset={previewAsset}
                isPreview
                compact
              />
            </View>
          </View>

          {/* Segmented Asset Type Control */}
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Asset Type
            </Text>
            <View
              style={{
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(118,118,128,0.12)",
              }}
              className="flex-row p-1 rounded-2xl"
            >
              {ASSET_TYPE_OPTIONS.map((opt) => {
                const selected = type === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => handleTypeChange(opt.value)}
                    style={{
                      backgroundColor: selected
                        ? isDark
                          ? "#2C2C2E"
                          : "#FFFFFF"
                        : "transparent",
                    }}
                    className="flex-1 py-2 px-1.5 rounded-xl items-center justify-center"
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        color: selected ? textPrimary : textMuted,
                      }}
                      className={`text-[12px] ${
                        selected ? "font-jakarta-bold" : "font-jakarta-medium"
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Theme Swatches (Titanium Metallic + Classic) */}
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2.5 pl-1"
            >
              Card Theme
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingRight: 4 }}
            >
              {WALLET_THEME_LIST.map((t) => {
                const selected = themeId === t.id;
                const checkColor =
                  t.foreground === "dark" ? "#1D1D1F" : "#FFFFFF";
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setThemeId(t.id);
                    }}
                    className="items-center gap-1.5 w-[58px]"
                  >
                    <View
                      style={{
                        borderWidth: selected ? 2.5 : 1,
                        borderColor: selected
                          ? "#007AFF"
                          : isDark
                            ? "rgba(255,255,255,0.20)"
                            : "rgba(0,0,0,0.14)",
                      }}
                      className="w-11 h-11 rounded-full overflow-hidden items-center justify-center"
                    >
                      <LinearGradient
                        colors={t.colors}
                        locations={t.locations}
                        start={t.start ?? { x: 0, y: 0 }}
                        end={t.end ?? { x: 1, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                      {selected && (
                        <Check size={16} color={checkColor} strokeWidth={2.8} />
                      )}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{ color: selected ? textPrimary : textMuted }}
                      className={`text-[10px] ${
                        selected ? "font-jakarta-bold" : "font-jakarta-medium"
                      }`}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Selectable Card Surface Pattern */}
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2.5 pl-1"
            >
              Card Pattern
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingRight: 4 }}
            >
              {WALLET_PATTERN_LIST.map((pat) => {
                const selected = patternId === pat.id;
                const activeTheme = WALLET_THEMES[themeId] ?? WALLET_THEMES.midnight;
                return (
                  <Pressable
                    key={pat.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setPatternId(pat.id);
                    }}
                    className="items-center gap-1.5"
                  >
                    <View
                      style={{
                        width: 58,
                        height: 38,
                        borderRadius: 10,
                        borderWidth: selected ? 2 : 1,
                        borderColor: selected
                          ? "#007AFF"
                          : isDark
                            ? "rgba(255,255,255,0.16)"
                            : "rgba(0,0,0,0.12)",
                      }}
                      className="overflow-hidden items-center justify-center"
                    >
                      <LinearGradient
                        colors={activeTheme.colors}
                        locations={activeTheme.locations}
                        start={activeTheme.start ?? { x: 0, y: 0 }}
                        end={activeTheme.end ?? { x: 1, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                      <CardPatternOverlay
                        patternId={pat.id}
                        foreground={activeTheme.foreground}
                        isBrightOrGold={Boolean(activeTheme.isBrightOrGold)}
                        isSwatch
                      />
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{ color: selected ? textPrimary : textMuted }}
                      className={`text-[10px] ${
                        selected ? "font-jakarta-bold" : "font-jakarta-medium"
                      }`}
                    >
                      {pat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Primary Details Grouped Section */}
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Account Details
            </Text>

            <View
              style={{
                backgroundColor: groupBg,
                borderColor,
                borderWidth: 1,
              }}
              className="rounded-2xl overflow-hidden"
            >
              {/* Name */}
              <View className="px-4 py-3">
                <View className="flex-row items-center justify-between gap-3">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-semibold w-28"
                  >
                    Name
                  </Text>
                  <TextInput
                    value={name}
                    onChangeText={(val) => {
                      setName(val);
                      if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
                    }}
                    placeholder={
                      type === "cash"
                        ? "e.g. Everyday Cash"
                        : type === "credit"
                          ? "e.g. HDFC Regalia"
                          : type === "wallet"
                            ? "e.g. UPI Lite"
                            : "e.g. HDFC Millennia"
                    }
                    placeholderTextColor={textMuted}
                    style={{ color: textPrimary }}
                    className="flex-1 text-right text-[15px] font-jakarta-medium py-0.5"
                  />
                </View>
                {errors.name && (
                  <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] mt-1 text-right">
                    {errors.name}
                  </Text>
                )}
              </View>

              <View
                style={{
                  height: StyleSheet.hairlineWidth,
                  backgroundColor: dividerColor,
                }}
                className="ml-4"
              />

              {/* Balance / Current Bill */}
              <View className="px-4 py-3">
                <View className="flex-row items-center justify-between gap-3">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-semibold w-32"
                  >
                    {type === "credit" ? "Current Bill" : "Balance"}
                  </Text>
                  <View className="flex-1 flex-row items-center justify-end gap-1">
                    <Text
                      style={{ color: textMuted }}
                      className="text-[15px] font-jakarta-semibold"
                    >
                      {currencyInfo.symbol}
                    </Text>
                    <TextInput
                      value={balanceStr}
                      onChangeText={(val) => {
                        setBalanceStr(val);
                        if (errors.balance)
                          setErrors((e) => ({ ...e, balance: undefined }));
                      }}
                      placeholder="0.00"
                      placeholderTextColor={textMuted}
                      keyboardType="decimal-pad"
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="min-w-[80px] text-right text-[15px] font-jakarta-semibold py-0.5"
                    />
                  </View>
                </View>
                {errors.balance && (
                  <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] mt-1 text-right">
                    {errors.balance}
                  </Text>
                )}
              </View>

              {/* Credit Card specific fields */}
              {type === "credit" && (
                <>
                  <View
                    style={{
                      height: StyleSheet.hairlineWidth,
                      backgroundColor: dividerColor,
                    }}
                    className="ml-4"
                  />
                  <View className="px-4 py-3">
                    <View className="flex-row items-center justify-between gap-3">
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[14px] font-jakarta-semibold w-32"
                      >
                        Credit Limit
                      </Text>
                      <View className="flex-1 flex-row items-center justify-end gap-1">
                        <Text
                          style={{ color: textMuted }}
                          className="text-[15px] font-jakarta-semibold"
                        >
                          {currencyInfo.symbol}
                        </Text>
                        <TextInput
                          value={creditLimitStr}
                          onChangeText={(val) => {
                            setCreditLimitStr(val);
                            if (errors.creditLimit)
                              setErrors((e) => ({
                                ...e,
                                creditLimit: undefined,
                              }));
                          }}
                          placeholder="100000"
                          placeholderTextColor={textMuted}
                          keyboardType="decimal-pad"
                          style={{
                            color: textPrimary,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="min-w-[80px] text-right text-[15px] font-jakarta-semibold py-0.5"
                        />
                      </View>
                    </View>
                    {errors.creditLimit && (
                      <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] mt-1 text-right">
                        {errors.creditLimit}
                      </Text>
                    )}
                  </View>

                  <View
                    style={{
                      height: StyleSheet.hairlineWidth,
                      backgroundColor: dividerColor,
                    }}
                    className="ml-4"
                  />
                  <View className="px-4 py-3">
                    <View className="flex-row items-center justify-between gap-3">
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[14px] font-jakarta-semibold w-36"
                      >
                        Billing Due Day
                      </Text>
                      <TextInput
                        value={billingDayStr}
                        onChangeText={(val) => {
                          setBillingDayStr(val.replace(/\D/g, "").slice(0, 2));
                          if (errors.billingDay)
                            setErrors((e) => ({ ...e, billingDay: undefined }));
                        }}
                        placeholder="1 – 31"
                        placeholderTextColor={textMuted}
                        keyboardType="number-pad"
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="flex-1 text-right text-[15px] font-jakarta-medium py-0.5"
                      />
                    </View>
                    {errors.billingDay && (
                      <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] mt-1 text-right">
                        {errors.billingDay}
                      </Text>
                    )}
                  </View>
                </>
              )}

              <View
                style={{
                  height: StyleSheet.hairlineWidth,
                  backgroundColor: dividerColor,
                }}
                className="ml-4"
              />

              {/* Holder Name */}
              <View className="px-4 py-3 flex-row items-center justify-between gap-3">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold w-32"
                >
                  {type === "cash" ? "Label" : "Holder Name"}
                </Text>
                <TextInput
                  value={holderName}
                  onChangeText={setHolderName}
                  placeholder={defaultHolderName}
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

              {/* Card Icon / Bank Picker Row */}
              <Pressable
                onPress={() => setBrandPickerOpen(true)}
                className="px-4 py-3 flex-row items-center justify-between active:opacity-75"
              >
                <Text
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  Card Icon / Bank
                </Text>
                <View className="flex-row items-center gap-2.5">
                  <BrandLogoMark
                    brandId={brandId}
                    customLogoUri={customLogoUri}
                    size={26}
                  />
                  <Text
                    style={{ color: textMuted }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    {brandId === "custom" && customLogoUri
                      ? "Custom Logo"
                      : selectedBrandMeta?.label ?? "Select"}
                  </Text>
                  <ChevronRight size={16} color={textMuted} />
                </View>
              </Pressable>
            </View>
          </View>

          {/* Card Identifiers Section (Optional — Last 4 Digits & Expiry only) */}
          {showCardFields && (
            <View>
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
              >
                Card Identifiers (Optional)
              </Text>

              <View
                style={{
                  backgroundColor: groupBg,
                  borderColor,
                  borderWidth: 1,
                }}
                className="rounded-2xl overflow-hidden"
              >
                {/* Last 4 Digits */}
                <View className="px-4 py-3">
                  <View className="flex-row items-center justify-between gap-3">
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold w-32"
                    >
                      Last 4 Digits
                    </Text>
                    <TextInput
                      value={last4Digits}
                      onChangeText={(val) => {
                        setLast4Digits(val.replace(/\D/g, "").slice(0, 4));
                        if (errors.last4)
                          setErrors((e) => ({ ...e, last4: undefined }));
                      }}
                      placeholder="3196"
                      placeholderTextColor={textMuted}
                      keyboardType="number-pad"
                      maxLength={4}
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="flex-1 text-right text-[15px] font-jakarta-medium py-0.5"
                    />
                  </View>
                  {errors.last4 && (
                    <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] mt-1 text-right">
                      {errors.last4}
                    </Text>
                  )}
                </View>

                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: dividerColor,
                  }}
                  className="ml-4"
                />

                {/* Expiry */}
                <View className="px-4 py-3">
                  <View className="flex-row items-center justify-between gap-3">
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold w-28"
                    >
                      Expiry
                    </Text>
                    <TextInput
                      value={expiry}
                      onChangeText={(val) => {
                        setExpiry(formatExpiryInput(val));
                        if (errors.expiry)
                          setErrors((e) => ({ ...e, expiry: undefined }));
                      }}
                      placeholder="MM/YY"
                      placeholderTextColor={textMuted}
                      keyboardType="number-pad"
                      maxLength={5}
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="flex-1 text-right text-[15px] font-jakarta-medium py-0.5"
                    />
                  </View>
                  {errors.expiry && (
                    <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] mt-1 text-right">
                      {errors.expiry}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          )}

          {/* Preferences Toggles Section */}
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Options
            </Text>

            <View
              style={{
                backgroundColor: groupBg,
                borderColor,
                borderWidth: 1,
              }}
              className="rounded-2xl overflow-hidden"
            >
              {type !== "cash" && (
                <>
                  <View className="px-4 py-3 flex-row items-center justify-between">
                    <View className="flex-1 pr-3">
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[14px] font-jakarta-semibold"
                      >
                        UPI Linked
                      </Text>
                      <Text
                        style={{ color: textMuted }}
                        className="text-[12px] font-jakarta mt-0.5"
                      >
                        Shows a UPI badge on the card face
                      </Text>
                    </View>
                    <PillSwitch
                      value={isUpiLinked}
                      onValueChange={(next) => {
                        Haptics.selectionAsync().catch(() => {});
                        setIsUpiLinked(next);
                      }}
                      accessibilityLabel="Toggle UPI Linked"
                    />
                  </View>
                  <View
                    style={{
                      height: StyleSheet.hairlineWidth,
                      backgroundColor: dividerColor,
                    }}
                    className="ml-4"
                  />
                </>
              )}

              <View className="px-4 py-3 flex-row items-center justify-between">
                <View className="flex-1 pr-3">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-semibold"
                  >
                    Default Payment Card
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta mt-0.5"
                  >
                    Used as primary card for Home expenses
                  </Text>
                </View>
                <PillSwitch
                  value={isPrimary}
                  onValueChange={(next) => {
                    Haptics.selectionAsync().catch(() => {});
                    setIsPrimary(next);
                  }}
                  accessibilityLabel="Set as primary card"
                />
              </View>
            </View>
          </View>

          {/* Primary Save CTA */}
          <Pressable
            onPress={handleSave}
            disabled={saving}
            className="h-13 rounded-2xl bg-[#007AFF] items-center justify-center active:opacity-85 mt-1"
          >
            <Text className="text-[16px] font-jakarta-bold text-white">
              {saving
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Add to Wallet"}
            </Text>
          </Pressable>
        </ScrollView>

        <BrandPickerModal
          visible={brandPickerOpen}
          selectedBrandId={brandId}
          customLogoUri={customLogoUri}
          onSelectBrand={(nextBrand, nextUri) => {
            setBrandId(nextBrand);
            setCustomLogoUri(nextUri);
          }}
          onClose={() => setBrandPickerOpen(false)}
        />
    </KeyboardAvoidingView>
  );
}
