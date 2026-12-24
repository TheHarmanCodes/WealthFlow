import { HapticsController as Haptics } from "@/utils/haptics";
import { Check, Globe, Search } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import {
  SUPPORTED_CURRENCIES,
  formatCurrency,
  getCurrencyMeta,
  type CurrencyMeta,
} from "@/lib/currency";
import { useFinanceStore } from "@/lib/finance-store";

interface CurrencyOnboardingModalProps {
  visible: boolean;
  onConfirmed?: () => void;
}

export function CurrencyOnboardingModal({
  visible,
  onConfirmed,
}: CurrencyOnboardingModalProps) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useSystemBarSyncOnVisibility(visible);
  const { currency, confirmInitialCurrency } = useFinanceStore();

  const [selectedCode, setSelectedCode] = useState<string>(currency || "INR");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const selectedMeta = useMemo(
    () => getCurrencyMeta(selectedCode),
    [selectedCode],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SUPPORTED_CURRENCIES;
    return SUPPORTED_CURRENCIES.filter(
      (item) =>
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.symbol.toLowerCase().includes(q),
    );
  }, [search]);

  const handleSelect = (code: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedCode(code);
    setErrorText(null);
  };

  const handleConfirm = async () => {
    if (saving) return;
    setSaving(true);
    setErrorText(null);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => {},
      );
      await confirmInitialCurrency(selectedMeta.code);
      onConfirmed?.();
    } catch (e) {
      setErrorText(
        e instanceof Error && e.message.trim()
          ? e.message
          : "Could not save your currency preference. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({
    item,
    index,
  }: {
    item: CurrencyMeta;
    index: number;
  }) => {
    const isSelected = item.code === selectedMeta.code;
    const isLast = index === filtered.length - 1;
    const sample = formatCurrency(125000, item.code);

    return (
      <View>
        <Pressable
          onPress={() => handleSelect(item.code)}
          className="flex-row items-center justify-between px-4 py-3.5 active:opacity-75"
          style={
            isSelected
              ? {
                  backgroundColor: isDark
                    ? "rgba(0,122,255,0.12)"
                    : "rgba(0,122,255,0.08)",
                }
              : undefined
          }
        >
          <View className="flex-row items-center gap-3 flex-1 pr-3">
            <View className="w-10 h-10 rounded-full items-center justify-center bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.05] dark:border-white/[0.08]">
              <Text className="text-[18px]">{item.flag}</Text>
            </View>
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <Text
                  className="text-[15px] font-jakarta-semibold text-black dark:text-white"
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <Text className="text-[12px] font-jakarta-bold text-[#8E8E93]">
                  {item.code}
                </Text>
              </View>
              <Text
                className="text-[12px] font-jakarta-medium text-[#8E8E93] mt-0.5"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                Sample: {sample}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2.5">
            <Text className="text-[14px] font-jakarta-bold text-[#3C3C43] dark:text-[#EBEBF5]">
              {item.symbol}
            </Text>
            {isSelected ? (
              <View className="w-6 h-6 rounded-full bg-[#007AFF] items-center justify-center">
                <Check size={14} color="#FFFFFF" strokeWidth={2.8} />
              </View>
            ) : (
              <View className="w-6 h-6 rounded-full border border-black/[0.12] dark:border-white/[0.16]" />
            )}
          </View>
        </Pressable>
        {!isLast && (
          <View className="h-[0.5px] bg-black/[0.08] dark:bg-white/[0.10] ml-[68px]" />
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {}}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 bg-[#F2F2F7] dark:bg-black"
        style={{ paddingTop: insets.top }}
      >
        <View className="px-5 pt-6 pb-4 items-center">
          <View className="w-16 h-16 rounded-full bg-[#007AFF] items-center justify-center mb-4 shadow-sm">
            <Globe size={30} color="#FFFFFF" strokeWidth={2} />
          </View>
          <Text className="text-[24px] font-jakarta-bold text-black dark:text-white tracking-tight text-center">
            Choose Your Currency
          </Text>
          <Text className="text-[13px] font-jakarta-medium text-[#6C6C70] dark:text-[#98989D] text-center mt-2 leading-5 px-2">
            Select the primary currency for your wallets, expenses, and
            analytics. To keep balances accurate, changing it later resets
            existing records.
          </Text>
        </View>

        <View className="px-4 mb-3">
          <View className="flex-row items-center bg-white dark:bg-[#1C1C1E] rounded-2xl px-3.5 h-11 border border-black/[0.06] dark:border-white/[0.09]">
            <Search size={16} color="#8E8E93" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search currency, code, or symbol..."
              placeholderTextColor="#8E8E93"
              autoCorrect={false}
              autoCapitalize="none"
              className="flex-1 ml-2.5 text-[14px] font-jakarta-medium text-black dark:text-white"
            />
          </View>
        </View>

        <View className="flex-1 px-4">
          <View className="flex-1 bg-white dark:bg-[#1C1C1E] rounded-[22px] border border-black/[0.06] dark:border-white/[0.09] overflow-hidden">
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.code}
              renderItem={renderItem}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View className="py-10 items-center">
                  <Text className="text-[14px] font-jakarta-medium text-[#8E8E93]">
                    No currencies match &ldquo;{search}&rdquo;
                  </Text>
                </View>
              }
            />
          </View>
        </View>

        <View
          className="px-4 pt-3 bg-[#F2F2F7] dark:bg-black"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}
        >
          {errorText && (
            <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] text-center mb-2">
              {errorText}
            </Text>
          )}
          <Pressable
            onPress={handleConfirm}
            disabled={saving}
            className="h-14 rounded-full bg-[#007AFF] items-center justify-center active:opacity-85"
            style={saving ? { opacity: 0.7 } : undefined}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="text-[16px] font-jakarta-bold text-white">
                Continue with {selectedMeta.code} ({selectedMeta.symbol})
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
