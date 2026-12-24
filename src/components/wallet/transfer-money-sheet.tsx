import React, { useMemo, useState } from "react";
import {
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
import { HapticsController as Haptics } from "@/utils/haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import { ArrowDownUp, Check, X } from "lucide-react-native";
import { getCurrencyByCode } from "@/constants/currencies";
import {
  formatMoney,
  getAvailableBalance,
  useWalletStore,
  type WalletAsset,
} from "@/lib/wallet-store";
import { BrandLogoMark } from "./brand-icons";

export interface TransferMoneySheetProps {
  visible: boolean;
  initialFromId?: string | null;
  onClose: () => void;
}

function parseStrictTransferAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isValidFormat = trimmed.includes(",")
    ? /^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/.test(
        trimmed,
      )
    : /^\d+(?:\.\d+)?$/.test(trimmed);

  if (!isValidFormat) return null;

  const num = Number(trimmed.replace(/,/g, ""));
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function TransferMoneySheet({
  visible,
  initialFromId,
  onClose,
}: TransferMoneySheetProps) {
  useSystemBarSyncOnVisibility(visible);
  return (
    <Modal
      visible={visible}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      {visible ? (
        <TransferMoneyBody
          key={initialFromId ?? "xfer"}
          initialFromId={initialFromId}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function getInitialTransferIds(
  assets: WalletAsset[],
  initialFromId?: string | null,
): { from: string; to: string } {
  if (assets.length >= 2) {
    const preferredFrom =
      (initialFromId && assets.find((a) => a.id === initialFromId)) ||
      assets.find((a) => a.type !== "credit") ||
      assets[0];
    const firstOther =
      assets.find((a) => a.id !== preferredFrom.id) ?? assets[1];
    return { from: preferredFrom.id, to: firstOther.id };
  }
  if (assets.length === 1) {
    return { from: assets[0].id, to: "" };
  }
  return { from: "", to: "" };
}

function TransferMoneyBody({
  initialFromId,
  onClose,
}: Omit<TransferMoneySheetProps, "visible">) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { assets, transferBetweenAssets, displayCurrency } = useWalletStore();

  const initialIds = getInitialTransferIds(assets, initialFromId);
  const [fromId, setFromId] = useState<string>(initialIds.from);
  const [toId, setToId] = useState<string>(initialIds.to);
  const [amountStr, setAmountStr] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fromAsset = useMemo(
    () => assets.find((a) => a.id === fromId) ?? null,
    [assets, fromId],
  );
  const toAsset = useMemo(
    () => assets.find((a) => a.id === toId) ?? null,
    [assets, toId],
  );

  const availableBalance = fromAsset ? getAvailableBalance(fromAsset) : 0;
  const activeCurrency = fromAsset?.currency ?? displayCurrency;
  const currencyInfo = getCurrencyByCode(activeCurrency);
  const parsedAmount = parseStrictTransferAmount(amountStr);
  const hasCurrencyMismatch = Boolean(
    fromAsset && toAsset && fromAsset.currency !== toAsset.currency,
  );

  const handleSelectFrom = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setError(null);
    setFromId(id);
    if (id === toId) {
      const fallback = assets.find((a) => a.id !== id);
      if (fallback) setToId(fallback.id);
    }
  };

  const handleSelectTo = (id: string) => {
    if (id === fromId) return;
    Haptics.selectionAsync().catch(() => {});
    setError(null);
    setToId(id);
  };

  const handleSwap = () => {
    if (!fromId || !toId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setError(null);
    setFromId(toId);
    setToId(fromId);
  };

  const handleTransfer = async () => {
    if (submitting || !fromAsset || !toAsset) return;
    setError(null);

    if (hasCurrencyMismatch) {
      setError(
        `Transfers between different currencies (${fromAsset.currency} → ${toAsset.currency}) are not supported.`,
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      return;
    }

    if (parsedAmount === null) {
      setError("Enter a valid transfer amount greater than 0.");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      return;
    }

    if (parsedAmount > availableBalance) {
      setError(
        `Exceeds available balance (${formatMoney(availableBalance, fromAsset.currency)}).`,
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await transferBetweenAssets({
        fromId: fromAsset.id,
        toId: toAsset.id,
        amount: parsedAmount,
        note,
        date: new Date().toISOString(),
      });

      if (!res.ok) {
        setError(res.error ?? "Transfer could not be completed.");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {},
        );
        return;
      }

      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const groupBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const renderAssetOption = (
    item: WalletAsset,
    selected: boolean,
    disabled: boolean,
    onPress: () => void,
  ) => {
    const avail = getAvailableBalance(item);
    return (
      <Pressable
        key={item.id}
        disabled={disabled}
        onPress={onPress}
        style={{
          backgroundColor: selected
            ? isDark
              ? "rgba(0, 122, 255, 0.16)"
              : "#EBF5FF"
            : groupBg,
          borderColor: selected ? "#007AFF" : borderColor,
          borderWidth: selected ? 1.5 : 1,
          opacity: disabled ? 0.42 : 1,
        }}
        className="w-[152px] rounded-2xl p-3 gap-2"
      >
        <View className="flex-row items-center justify-between">
          <BrandLogoMark
            brandId={item.brandId}
            customLogoUri={item.customLogoUri}
            size={26}
            foreground={isDark ? "light" : "dark"}
          />
          {selected && (
            <View className="w-5 h-5 rounded-full bg-[#007AFF] items-center justify-center">
              <Check size={12} color="#FFFFFF" strokeWidth={2.6} />
            </View>
          )}
        </View>
        <View>
          <Text
            numberOfLines={1}
            style={{ color: textPrimary }}
            className="text-[13px] font-jakarta-bold"
          >
            {item.name}
          </Text>
          <Text
            numberOfLines={1}
            style={{ color: textMuted, fontVariant: ["tabular-nums"] }}
            className="text-[11px] font-jakarta-medium mt-0.5"
          >
            {item.type === "credit"
              ? `Avail ${formatMoney(avail, item.currency)}`
              : formatMoney(item.balance, item.currency)}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: bgColor }}
    >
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

          <Text
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
          >
            Move Money
          </Text>

          <View className="w-8" />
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
          {assets.length < 2 ? (
            <View
              style={{
                backgroundColor: groupBg,
                borderColor,
                borderWidth: 1,
              }}
              className="rounded-2xl p-6 items-center gap-2"
            >
              <Text
                style={{ color: textPrimary }}
                className="text-[16px] font-jakarta-bold text-center"
              >
                Add Another Card to Transfer
              </Text>
              <Text
                style={{ color: textMuted }}
                className="text-[13px] font-jakarta text-center leading-[19px]"
              >
                You need at least 2 cards or wallets to move money internally
                between accounts.
              </Text>
            </View>
          ) : (
            <>
              {/* Amount Hero Card */}
              <View
                style={{
                  backgroundColor: groupBg,
                  borderColor,
                  borderWidth: 1,
                }}
                className="rounded-2xl p-5 items-center gap-1.5"
              >
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px]"
                >
                  Transfer Amount
                </Text>

                <View className="flex-row items-center justify-center gap-1 my-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[32px] font-jakarta-bold"
                  >
                    {currencyInfo.symbol}
                  </Text>
                  <TextInput
                    value={amountStr}
                    onChangeText={(val) => {
                      setAmountStr(val);
                      if (error) setError(null);
                    }}
                    placeholder="0.00"
                    placeholderTextColor={textMuted}
                    keyboardType="decimal-pad"
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[36px] font-jakarta-bold min-w-[110px] text-center py-0"
                  />
                </View>

                {fromAsset && (
                  <Text
                    style={{ color: textMuted, fontVariant: ["tabular-nums"] }}
                    className="text-[12px] font-jakarta-medium"
                  >
                    Available in {fromAsset.name}:{" "}
                    {formatMoney(availableBalance, fromAsset.currency)}
                  </Text>
                )}
              </View>

              {/* From Asset Selector */}
              <View>
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
                >
                  From Asset
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {assets.map((item) =>
                    renderAssetOption(
                      item,
                      item.id === fromId,
                      false,
                      () => handleSelectFrom(item.id),
                    ),
                  )}
                </ScrollView>
              </View>

              {/* Swap Button */}
              <View className="items-center -my-2">
                <Pressable
                  onPress={handleSwap}
                  style={{
                    backgroundColor: groupBg,
                    borderColor,
                    borderWidth: 1,
                  }}
                  className="flex-row items-center gap-1.5 px-3.5 py-2 rounded-full active:opacity-75"
                >
                  <ArrowDownUp size={14} color="#007AFF" />
                  <Text className="text-[12px] font-jakarta-semibold text-[#007AFF]">
                    Swap Cards
                  </Text>
                </Pressable>
              </View>

              {/* To Asset Selector */}
              <View>
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
                >
                  To Asset
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                >
                  {assets.map((item) =>
                    renderAssetOption(
                      item,
                      item.id === toId,
                      item.id === fromId,
                      () => handleSelectTo(item.id),
                    ),
                  )}
                </ScrollView>
              </View>

              {/* Optional Note */}
              <View
                style={{
                  backgroundColor: groupBg,
                  borderColor,
                  borderWidth: 1,
                }}
                className="rounded-2xl px-4 py-3"
              >
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-semibold uppercase tracking-[0.5px] mb-1"
                >
                  Note (Optional)
                </Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="e.g. Monthly savings or credit bill payoff"
                  placeholderTextColor={textMuted}
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-medium py-1"
                />
              </View>

              {/* Live Balance Preview */}
              {fromAsset &&
              toAsset &&
              !hasCurrencyMismatch &&
              parsedAmount !== null &&
              parsedAmount <= availableBalance ? (
                <View
                  style={{
                    backgroundColor: groupBg,
                    borderColor,
                    borderWidth: 1,
                  }}
                  className="rounded-2xl p-4 gap-2"
                >
                  <Text
                    style={{ color: textMuted }}
                    className="text-[11px] font-jakarta-semibold uppercase tracking-[0.5px]"
                  >
                    After Transfer
                  </Text>
                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[13px] font-jakarta-semibold"
                    >
                      {fromAsset.name}
                    </Text>
                    <Text
                      style={{ color: textMuted, fontVariant: ["tabular-nums"] }}
                      className="text-[13px] font-jakarta-bold"
                    >
                      {fromAsset.type === "credit"
                        ? `${formatMoney(fromAsset.balance + parsedAmount, fromAsset.currency)} bill`
                        : formatMoney(
                            Math.max(0, fromAsset.balance - parsedAmount),
                            fromAsset.currency,
                          )}
                    </Text>
                  </View>
                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[13px] font-jakarta-semibold"
                    >
                      {toAsset.name}
                    </Text>
                    <Text
                      style={{ color: "#30D158", fontVariant: ["tabular-nums"] }}
                      className="text-[13px] font-jakarta-bold"
                    >
                      {toAsset.type === "credit"
                        ? `${formatMoney(Math.max(0, toAsset.balance - parsedAmount), toAsset.currency)} bill`
                        : formatMoney(
                            toAsset.balance + parsedAmount,
                            toAsset.currency,
                          )}
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Inline Error / Currency Mismatch */}
              {error ? (
                <Text className="text-[13px] font-jakarta-semibold text-[#FF3B30] px-1">
                  {error}
                </Text>
              ) : hasCurrencyMismatch && fromAsset && toAsset ? (
                <Text className="text-[13px] font-jakarta-semibold text-[#FF3B30] px-1">
                  Transfers between different currencies ({fromAsset.currency} →{" "}
                  {toAsset.currency}) are not supported.
                </Text>
              ) : null}

              {/* Confirm CTA */}
              <Pressable
                onPress={handleTransfer}
                disabled={submitting || hasCurrencyMismatch}
                style={{ opacity: submitting || hasCurrencyMismatch ? 0.55 : 1 }}
                className="h-13 rounded-2xl bg-[#007AFF] items-center justify-center active:opacity-85"
              >
                <Text className="text-[16px] font-jakarta-bold text-white">
                  {submitting ? "Moving Money..." : "Confirm Transfer"}
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
  );
}
