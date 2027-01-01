import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { useConfirmDelete } from "@/components/ui/confirm-delete-provider";
import {
  useResolvedColorScheme,
  useSystemBarOverride,
  useSystemBarSyncOnVisibility,
} from "@/components/navigation/system-bars-controller";
import { BlurTargetView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import {
  HapticsController as Haptics,
  hapticError,
  hapticSelection,
  hapticWarning,
} from "@/utils/haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TopStatusBarScrim } from "@/components/navigation/top-status-bar-scrim";
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Globe,
  Layers,
  ListFilter,
  MoreVertical,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react-native";
import { HEADER_TOP_MARGIN } from "@/components/navigation/dynamic-screen-header";
import { FloatingGlassTabBarPreview } from "@/components/navigation/floating-glass-tab-bar";
import {
  LiquidGlassCircleButton,
  LiquidGlassSurface,
} from "@/components/navigation/liquid-glass-circle-button";
import { CurrencyPickerSheet } from "@/components/profile/currency-picker-sheet";
import { BlurRangeSlider } from "@/components/ui/blur-range-slider";
import { PillSwitch } from "@/components/ui/pill-switch";
import { getCurrencyMeta } from "@/utils/currency";
import { useFinanceStore } from "@/lib/finance-store";
import {
  DEFAULT_GLASS_BLUR_INTENSITY,
  DEFAULT_NAVBAR_BLUR_INTENSITY,
  MAX_GLASS_BLUR_INTENSITY,
  MIN_GLASS_BLUR_INTENSITY,
  usePreferences,
  type TransactionGroupingMode,
  type WalletLayoutMode,
} from "@/lib/preferences";

const PRESETS = [
  { label: "Subtle", value: 25 },
  { label: "Balanced", value: 50 },
  { label: "Default", value: 65 },
  { label: "Frosted", value: 90 },
] as const;

interface BlurIntensityCardProps {
  title: string;
  subtitle: string;
  value: number;
  defaultValue: number;
  isDark: boolean;
  textPrimary: string;
  textMuted: string;
  onLiveChange: (value: number) => void;
  onCommit: (value: number) => void;
  onCancel: () => void;
  onSelectPreset: (value: number) => void;
}

function BlurIntensityCard({
  title,
  subtitle,
  value,
  defaultValue,
  isDark,
  textPrimary,
  textMuted,
  onLiveChange,
  onCommit,
  onCancel,
  onSelectPreset,
}: BlurIntensityCardProps) {
  return (
    <View className="rounded-[22px] border p-5 bg-white dark:bg-[#1C1C1E] border-[#E5E7EB] dark:border-white/[0.08]">
      <View className="flex-row items-center justify-between mb-1">
        <View className="flex-row items-center gap-2.5 flex-1 pr-2">
          <View className="w-9 h-9 rounded-[11px] bg-[#0094FF]/15 items-center justify-center">
            <SlidersHorizontal size={18} color="#0094FF" />
          </View>
          <View className="flex-1">
            <Text
              style={{ color: textPrimary }}
              className="text-[16px] font-jakarta-bold"
            >
              {title}
            </Text>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-regular"
            >
              {subtitle}
            </Text>
          </View>
        </View>

        <View className="px-3 py-1 rounded-full bg-[#0094FF]/15">
          <Text className="text-[13px] font-jakarta-bold text-[#0094FF]">
            {value}%
          </Text>
        </View>
      </View>

      {/* Interactive Range Slider */}
      <View className="mt-4">
        <BlurRangeSlider
          value={value}
          isDark={isDark}
          accessibilityLabel={title}
          onLiveChange={onLiveChange}
          onCommit={onCommit}
          onCancel={onCancel}
        />
        <View className="flex-row justify-between mt-1">
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-medium"
          >
            {MIN_GLASS_BLUR_INTENSITY}% Clear
          </Text>
          <Text
            style={{ color: textMuted }}
            className="text-[11px] font-jakarta-medium"
          >
            {MAX_GLASS_BLUR_INTENSITY}% Frosted
          </Text>
        </View>
      </View>

      {/* Quick Presets */}
      <View className="flex-row gap-2 mt-4">
        {PRESETS.map((preset) => {
          const selected = value === preset.value;
          return (
            <Pressable
              key={preset.label}
              onPress={() => onSelectPreset(preset.value)}
              accessibilityRole="button"
              accessibilityLabel={`Set ${title} to ${preset.label} ${preset.value}%`}
              style={{
                backgroundColor: selected
                  ? "#0094FF"
                  : isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(0,0,0,0.05)",
              }}
              className="flex-1 py-2.5 rounded-[12px] items-center"
            >
              <Text
                style={{
                  color: selected ? "#FFFFFF" : textPrimary,
                }}
                className="text-[12px] font-jakarta-semibold"
              >
                {preset.label}
              </Text>
              <Text
                style={{
                  color: selected ? "rgba(255,255,255,0.82)" : textMuted,
                }}
                className="text-[10px] font-jakarta-medium mt-0.5"
              >
                {preset.value}%
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Reset Button */}
      {value !== defaultValue && (
        <Pressable
          onPress={() => onSelectPreset(defaultValue)}
          className="mt-4 h-[42px] rounded-[14px] bg-black/[0.05] dark:bg-white/[0.08] flex-row items-center justify-center gap-2"
        >
          <RotateCcw size={14} color={textPrimary} />
          <Text
            style={{ color: textPrimary }}
            className="text-[13px] font-jakarta-semibold"
          >
            Reset to Default ({defaultValue}%)
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function AppPreferencesScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { prefs, update } = usePreferences();
  const {
    assets,
    transactions,
    currency,
    currencySymbol,
    resetDataAndChangeCurrency,
  } = useFinanceStore();

  const { confirmDelete } = useConfirmDelete();
  const resolvedScheme = useResolvedColorScheme();
  const isResolvedDark = resolvedScheme === "dark";
  const { width: windowWidth, fontScale } = useWindowDimensions();

  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  const [currencyToast, setCurrencyToast] = useState<string | null>(null);
  const [pendingWipeCurrency, setPendingWipeCurrency] = useState<string | null>(
    null,
  );
  const [typedDeleteConfirm, setTypedDeleteConfirm] = useState("");
  const [wipingData, setWipingData] = useState(false);
  const [wipeError, setWipeError] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wipeModalOpen = Boolean(pendingWipeCurrency);

  useSystemBarOverride({
    id: "currency-wipe-step2-modal",
    active: Platform.OS === "android" && wipeModalOpen,
    statusBarStyle: "light",
  });
  useSystemBarSyncOnVisibility(wipeModalOpen);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showCurrencyToast = useCallback((message: string) => {
    setCurrencyToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setCurrencyToast(null);
    }, 2800);
  }, []);

  const handleSelectPrimaryCurrency = useCallback(
    async (nextCode: string) => {
      setCurrencyPickerOpen(false);
      const normalized = nextCode.trim().toUpperCase();
      if (!normalized || normalized === currency) return;

      const nextMeta = getCurrencyMeta(normalized);
      const applySwitch = async () => {
        try {
          await resetDataAndChangeCurrency(normalized);
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success,
          ).catch(() => {});
          showCurrencyToast(
            `Primary currency switched to ${nextMeta.code} (${nextMeta.symbol})`,
          );
        } catch (err) {
          Alert.alert(
            "Unable to Change Currency",
            err instanceof Error && err.message.trim()
              ? err.message
              : "Something went wrong while updating your currency.",
          );
        }
      };

      if (assets.length === 0 && transactions.length === 0) {
        await applySwitch();
        return;
      }

      confirmDelete({
        title: `Change Currency to ${nextMeta.code} (${nextMeta.symbol})?`,
        message: `WealthFlow tracks exact amounts without currency conversion. Switching to ${nextMeta.code} will permanently delete all existing Wallet cards, transactions, transfers, and saved receipts for this account so your totals stay accurate.\n\nYou will be asked to type DELETE on the next step to confirm.`,
        itemSummary: `${assets.length} card${assets.length === 1 ? "" : "s"} · ${transactions.length} transaction${transactions.length === 1 ? "" : "s"}`,
        destructiveTone: "warning",
        confirmLabel: "Continue",
        cancelLabel: "Cancel",
        onConfirm: () => {
          setTypedDeleteConfirm("");
          setWipeError(null);
          // Slight delay on Android so step 1 modal exit finishes cleanly before step 2 opens
          if (Platform.OS === "ios") {
            setPendingWipeCurrency(normalized);
          } else {
            setTimeout(() => setPendingWipeCurrency(normalized), 160);
          }
        },
      });
    },
    [
      assets.length,
      confirmDelete,
      currency,
      resetDataAndChangeCurrency,
      showCurrencyToast,
      transactions.length,
    ],
  );

  const handleCloseWipeModal = useCallback(() => {
    if (wipingData) return;
    hapticSelection();
    setPendingWipeCurrency(null);
    setTypedDeleteConfirm("");
    setWipeError(null);
  }, [wipingData]);

  const handleConfirmTypedWipe = useCallback(async () => {
    if (!pendingWipeCurrency || wipingData) return;
    if (typedDeleteConfirm.trim().toUpperCase() !== "DELETE") return;

    const nextMeta = getCurrencyMeta(pendingWipeCurrency);
    setWipingData(true);
    setWipeError(null);
    hapticWarning();
    try {
      await resetDataAndChangeCurrency(pendingWipeCurrency);
      setPendingWipeCurrency(null);
      setTypedDeleteConfirm("");
      await Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      showCurrencyToast(
        `Primary currency switched to ${nextMeta.code} (${nextMeta.symbol})`,
      );
    } catch (err) {
      hapticError();
      setWipeError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Something went wrong while updating your currency.",
      );
    } finally {
      setWipingData(false);
    }
  }, [
    pendingWipeCurrency,
    resetDataAndChangeCurrency,
    showCurrencyToast,
    typedDeleteConfirm,
    wipingData,
  ]);

  const pendingWipeMeta = pendingWipeCurrency
    ? getCurrencyMeta(pendingWipeCurrency)
    : null;
  const isDeleteTextValid =
    typedDeleteConfirm.trim().toUpperCase() === "DELETE";
  const shouldStackWipeButtons = fontScale > 1.25 || windowWidth < 360;

  const activeCurrencyMeta = getCurrencyMeta(currency);

  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;
  const pageBlurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const previewBlurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const isIos = Platform.OS === "ios";
  const hasNativeIosGlass = isIos && isLiquidGlassAvailable();

  const [draftOverride, setDraftOverride] = useState<number | null>(null);
  const [navbarDraftOverride, setNavbarDraftOverride] = useState<number | null>(
    null,
  );
  const [previewTab, setPreviewTab] = useState<string>("index");
  const activeIntensity = draftOverride ?? prefs.glassBlurIntensity;
  const activeNavbarIntensity =
    navbarDraftOverride ?? prefs.navbarBlurIntensity;

  const handleCommitIntensity = useCallback(
    (nextValue: number) => {
      setDraftOverride(null);
      void update({ glassBlurIntensity: nextValue });
    },
    [update],
  );

  const handleCancelIntensity = useCallback(() => {
    setDraftOverride(null);
  }, []);

  const handleSelectPreset = (presetValue: number) => {
    Haptics.selectionAsync().catch(() => {});
    setDraftOverride(null);
    void update({ glassBlurIntensity: presetValue });
  };

  const handleCommitNavbarIntensity = useCallback(
    (nextValue: number) => {
      setNavbarDraftOverride(null);
      void update({ navbarBlurIntensity: nextValue });
    },
    [update],
  );

  const handleCancelNavbarIntensity = useCallback(() => {
    setNavbarDraftOverride(null);
  }, []);

  const handleSelectNavbarPreset = (presetValue: number) => {
    Haptics.selectionAsync().catch(() => {});
    setNavbarDraftOverride(null);
    void update({ navbarBlurIntensity: presetValue });
  };

  const handleSelectWalletLayout = (layout: WalletLayoutMode) => {
    Haptics.selectionAsync().catch(() => {});
    void update({ walletLayout: layout });
  };

  const handleToggleIncludeTime = (nextValue: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    void update({ includeTransactionTime: nextValue });
  };

  const handleSelectTransactionGrouping = (mode: TransactionGroupingMode) => {
    Haptics.selectionAsync().catch(() => {});
    void update({ transactionGrouping: mode });
  };

  const iconColor = isDark ? "#FFFFFF" : "#000000";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#9CA3AF" : "#6B7280";

  return (
    <GestureHandlerRootView
      style={[styles.root, { backgroundColor: isDark ? "#000000" : "#F8FAFC" }]}
    >
      {/* Top Bar with reusable Liquid Glass Back Arrow */}
      <BlurTargetView ref={pageBlurTargetRef} style={styles.root}>
        <ScrollView
          style={styles.root}
          contentContainerStyle={{
            paddingTop: headerTop + 68,
            paddingHorizontal: 20,
            paddingBottom: Math.max(insets.bottom, 24) + 28,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Primary Currency Section ────────────────────────────────── */}
          <View className="mb-5">
            <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6E6E73] dark:text-[#8E8E93] mb-2 pl-1">
              Currency
            </Text>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setCurrencyPickerOpen(true);
              }}
              className="rounded-[22px] border p-4 bg-white dark:bg-[#1C1C1E] border-black/[0.04] dark:border-white/[0.08] flex-row items-center justify-between active:opacity-80"
            >
              <View className="flex-row items-center gap-3 flex-1 pr-2">
                <View className="w-9 h-9 rounded-[11px] bg-[#007AFF]/12 items-center justify-center">
                  <Globe size={18} color="#007AFF" />
                </View>
                <View className="flex-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[15px] font-jakarta-bold"
                  >
                    Primary Currency
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta-regular mt-0.5"
                    numberOfLines={1}
                  >
                    {activeCurrencyMeta.name}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-1.5">
                <Text className="text-[14px] font-jakarta-semibold text-[#007AFF]">
                  {currency} ({currencySymbol})
                </Text>
                <ChevronRight size={16} color="#8E8E93" />
              </View>
            </Pressable>

            <Text className="text-[12px] font-jakarta-regular text-[#6E6E73] dark:text-[#8E8E93] mt-2 px-1 leading-[17px]">
              Changing currency clears existing wallets and transactions to
              prevent mixed-currency totals.
            </Text>
          </View>

          {/* ── Wallet View Layout Selector ─────────────────────────────── */}
          <View className="mb-5">
            <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6E6E73] dark:text-[#8E8E93] mb-2 pl-1">
              Wallet View
            </Text>

            <View className="rounded-[22px] border p-5 bg-white dark:bg-[#1C1C1E] border-black/[0.04] dark:border-white/[0.08] gap-4">
              <View className="flex-row items-center gap-3">
                <View className="w-9 h-9 rounded-[11px] bg-[#007AFF]/12 items-center justify-center">
                  <CreditCard size={18} color="#007AFF" />
                </View>
                <View className="flex-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[16px] font-jakarta-bold"
                  >
                    Card Layout Style
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta-regular mt-0.5"
                  >
                    {prefs.walletLayout === "stack"
                      ? "Overlapping Apple Wallet card stack"
                      : "Scannable vertical list of cards & assets"}
                  </Text>
                </View>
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
                    { value: "list", label: "List" },
                    { value: "stack", label: "Stacked" },
                  ] as const
                ).map((option) => {
                  const selected = prefs.walletLayout === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => handleSelectWalletLayout(option.value)}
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
                          color: selected ? textPrimary : textMuted,
                        }}
                        className={`text-[13px] ${
                          selected ? "font-jakarta-bold" : "font-jakarta-medium"
                        }`}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* ── Transactions Preferences ────────────────────────────────── */}
          <View className="mb-5 gap-3">
            <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6E6E73] dark:text-[#8E8E93] pl-1">
              Transactions
            </Text>

            <Pressable
              onPress={() =>
                handleToggleIncludeTime(!prefs.includeTransactionTime)
              }
              accessibilityRole="switch"
              accessibilityState={{ checked: prefs.includeTransactionTime }}
              accessibilityLabel="Record Transaction Time"
              className="rounded-[22px] border p-5 bg-white dark:bg-[#1C1C1E] border-black/[0.04] dark:border-white/[0.08] flex-row items-center justify-between gap-3 active:opacity-90"
            >
              <View className="flex-row items-center gap-3 flex-1">
                <View className="w-9 h-9 rounded-[11px] bg-[#007AFF]/12 items-center justify-center">
                  <Clock size={18} color="#007AFF" />
                </View>
                <View className="flex-1 pr-2">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[16px] font-jakarta-bold"
                  >
                    Record Transaction Time
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta-regular mt-0.5 leading-[17px]"
                  >
                    Show time picker when logging expenses &amp; income
                  </Text>
                </View>
              </View>

              <PillSwitch
                value={prefs.includeTransactionTime}
                onValueChange={handleToggleIncludeTime}
                accessibilityLabel="Record Transaction Time"
              />
            </Pressable>

            <View className="rounded-[22px] border p-5 bg-white dark:bg-[#1C1C1E] border-black/[0.04] dark:border-white/[0.08] gap-4">
              <View className="flex-row items-center gap-3">
                <View className="w-9 h-9 rounded-[11px] bg-[#34C759]/12 items-center justify-center">
                  <ListFilter size={18} color="#34C759" />
                </View>
                <View className="flex-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[16px] font-jakarta-bold"
                  >
                    Transaction Grouping
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta-regular mt-0.5"
                  >
                    {prefs.transactionGrouping === "grouped"
                      ? "Grouped under Today, Yesterday & date headers"
                      : "Flat chronological list with inline date badges"}
                  </Text>
                </View>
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
                    { value: "grouped", label: "Grouped by Date" },
                    { value: "compact", label: "Compact List" },
                  ] as const
                ).map((option) => {
                  const selected = prefs.transactionGrouping === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() =>
                        handleSelectTransactionGrouping(option.value)
                      }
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
                          color: selected ? textPrimary : textMuted,
                        }}
                        className={`text-[13px] ${
                          selected ? "font-jakarta-bold" : "font-jakarta-medium"
                        }`}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* ── Live Liquid Glass Preview Stage ────────────────────────── */}
          <View className="mb-5">
            <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
              Live Glass Preview
            </Text>

            <View
              className="rounded-[26px] overflow-hidden border"
              style={{
                height: 304,
                borderColor: isDark
                  ? "rgba(255,255,255,0.10)"
                  : "rgba(0,0,0,0.07)",
              }}
            >
              {/* Colorful background behind the glass elements */}
              <BlurTargetView
                ref={previewBlurTargetRef}
                style={StyleSheet.absoluteFill}
              >
                <LinearGradient
                  colors={
                    isDark
                      ? ["#071426", "#0D274D", "#12131A"]
                      : ["#E0F2FE", "#EFF6FF", "#F5F3FF"]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />

                {/* Vibrant orbs behind blur so intensity changes are unmistakable */}
                <View
                  style={[
                    styles.orb,
                    {
                      top: -18,
                      left: 24,
                      width: 112,
                      height: 112,
                      backgroundColor: isDark
                        ? "rgba(0, 148, 255, 0.72)"
                        : "rgba(0, 148, 255, 0.52)",
                    },
                  ]}
                />
                <View
                  style={[
                    styles.orb,
                    {
                      bottom: -24,
                      right: 16,
                      width: 136,
                      height: 136,
                      backgroundColor: isDark
                        ? "rgba(48, 209, 88, 0.56)"
                        : "rgba(48, 209, 88, 0.42)",
                    },
                  ]}
                />
                <View
                  style={[
                    styles.orb,
                    {
                      top: 54,
                      right: 110,
                      width: 92,
                      height: 92,
                      backgroundColor: isDark
                        ? "rgba(191, 90, 242, 0.55)"
                        : "rgba(191, 90, 242, 0.36)",
                    },
                  ]}
                />

                {/* Sample content underneath the glass */}
                <View className="p-5 pb-[92px] justify-end flex-1">
                  <Text
                    style={{
                      color: isDark
                        ? "rgba(255,255,255,0.65)"
                        : "rgba(0,0,0,0.55)",
                    }}
                    className="text-[12px] font-jakarta-medium"
                  >
                    Total Balance
                  </Text>
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[28px] font-jakarta-bold tracking-[-0.8px]"
                  >
                    $48,924.50
                  </Text>
                  <Text
                    style={{ color: "#30D158" }}
                    className="text-[12px] font-jakarta-semibold mt-0.5"
                  >
                    +8.2% this month
                  </Text>
                </View>
              </BlurTargetView>

              {/* Floating Live Glass Rings, Popover & Bottom Navbar Preview */}
              <View
                pointerEvents="box-none"
                style={StyleSheet.absoluteFill}
                className="p-4 justify-between"
              >
                <View className="flex-row items-center justify-between">
                  <LiquidGlassCircleButton
                    onPress={() => {}}
                    accessibilityLabel="Preview back ring"
                    blurTarget={previewBlurTargetRef}
                    intensityOverride={activeIntensity}
                  >
                    <ArrowLeft size={18} color={iconColor} strokeWidth={2.2} />
                  </LiquidGlassCircleButton>

                  <View
                    className="px-3 py-1 rounded-full"
                    style={{
                      backgroundColor: isDark
                        ? "rgba(0,0,0,0.45)"
                        : "rgba(255,255,255,0.72)",
                    }}
                  >
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[11px] font-jakarta-bold"
                    >
                      {hasNativeIosGlass
                        ? "System Liquid Glass"
                        : `Glass ${activeIntensity}% · Nav ${activeNavbarIntensity}%`}
                    </Text>
                  </View>

                  <LiquidGlassCircleButton
                    onPress={() => {}}
                    accessibilityLabel="Preview options ring"
                    blurTarget={previewBlurTargetRef}
                    intensityOverride={activeIntensity}
                  >
                    <MoreVertical
                      size={18}
                      color={iconColor}
                      strokeWidth={2.2}
                    />
                  </LiquidGlassCircleButton>
                </View>

                {/* Simulated Ring Popover Menu */}
                <View className="self-end w-[196px] rounded-[20px]">
                  <View className="rounded-[20px] overflow-hidden py-1">
                    <LiquidGlassSurface
                      blurTarget={previewBlurTargetRef}
                      intensityOverride={activeIntensity}
                      tintAlphaLight={0.48}
                      tintAlphaDark={0.5}
                    />

                    {[
                      { label: "Date Range Filter", Icon: Calendar },
                      { label: "Export Statement", Icon: Download },
                      { label: "App Preferences", Icon: Settings },
                    ].map(({ label, Icon }) => (
                      <View
                        key={label}
                        className="flex-row items-center gap-2.5 px-3.5 py-2"
                      >
                        <Icon size={12} color={iconColor} strokeWidth={2} />
                        <Text
                          style={{ color: iconColor }}
                          className="text-[12px] font-jakarta-medium"
                        >
                          {label}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <View
                    pointerEvents="none"
                    style={{
                      borderColor: isDark
                        ? "rgba(255,255,255,0.18)"
                        : "rgba(0,0,0,0.08)",
                    }}
                    className="absolute inset-0 rounded-[20px] border"
                  />
                </View>

                {/* Live Floating Bottom Navbar Preview */}
                <View className="items-center">
                  <FloatingGlassTabBarPreview
                    activeTab={previewTab}
                    onSelectTab={setPreviewTab}
                    blurTarget={previewBlurTargetRef}
                    intensityOverride={activeNavbarIntensity}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* ── Platform-Specific Liquid Glass Controls ─────────────────── */}
          {hasNativeIosGlass ? (
            <View className="mb-5">
              <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
                iOS Liquid Glass
              </Text>

              <View className="rounded-[22px] border p-5 bg-white dark:bg-[#1C1C1E] border-[#E5E7EB] dark:border-white/[0.08]">
                <View className="flex-row items-center justify-between mb-3">
                  <View className="flex-row items-center gap-2.5">
                    <View className="w-9 h-9 rounded-[11px] bg-[#0094FF]/15 items-center justify-center">
                      <Sparkles size={18} color="#0094FF" />
                    </View>
                    <View>
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[16px] font-jakarta-bold"
                      >
                        Device Default Liquid Glass
                      </Text>
                      <Text
                        style={{ color: textMuted }}
                        className="text-[12px] font-jakarta-regular"
                      >
                        Managed natively by iOS
                      </Text>
                    </View>
                  </View>

                  <View className="px-2.5 py-1 rounded-full bg-[#30D158]/15">
                    <Text className="text-[11px] font-jakarta-bold text-[#30D158]">
                      ACTIVE
                    </Text>
                  </View>
                </View>

                <Text
                  style={{ color: textMuted }}
                  className="text-[13px] font-jakarta-regular leading-[19px] mb-4"
                >
                  On iOS devices, WealthFlow uses the system&apos;s native
                  Liquid Glass rendering across the navigation rings, popover
                  menus, and profile cards. To customize transparency or motion,
                  open your iPhone Settings under{" "}
                  <Text
                    style={{ color: textPrimary }}
                    className="font-jakarta-semibold"
                  >
                    Accessibility → Display & Text Size
                  </Text>
                  .
                </Text>

                <Pressable
                  onPress={() => void Linking.openSettings()}
                  accessibilityRole="button"
                  accessibilityLabel="Open iOS Device Settings"
                  style={{ backgroundColor: "#0094FF" }}
                  className="h-[48px] rounded-full flex-row items-center justify-center gap-2 active:opacity-85"
                >
                  <ExternalLink size={16} color="#FFFFFF" strokeWidth={2.3} />
                  <Text className="text-[15px] font-jakarta-bold text-white">
                    Open Device Settings
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Android (or older iOS without native GlassView API) Range Sliders */}
          {!hasNativeIosGlass && (
            <View className="mb-5 gap-4">
              <View>
                <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
                  {isIos
                    ? "Fallback Blur Intensity"
                    : "Expo Blur Customization"}
                </Text>

                <BlurIntensityCard
                  title="Liquid Glass Blur Range"
                  subtitle="Profile ring, 3-dot menu & popovers"
                  value={activeIntensity}
                  defaultValue={DEFAULT_GLASS_BLUR_INTENSITY}
                  isDark={isDark}
                  textPrimary={textPrimary}
                  textMuted={textMuted}
                  onLiveChange={setDraftOverride}
                  onCommit={handleCommitIntensity}
                  onCancel={handleCancelIntensity}
                  onSelectPreset={handleSelectPreset}
                />
              </View>

              <View>
                <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
                  Bottom Navbar Blur
                </Text>

                <BlurIntensityCard
                  title="Navbar Liquid Glass Blur"
                  subtitle="Floating bottom navigation bar"
                  value={activeNavbarIntensity}
                  defaultValue={DEFAULT_NAVBAR_BLUR_INTENSITY}
                  isDark={isDark}
                  textPrimary={textPrimary}
                  textMuted={textMuted}
                  onLiveChange={setNavbarDraftOverride}
                  onCommit={handleCommitNavbarIntensity}
                  onCancel={handleCancelNavbarIntensity}
                  onSelectPreset={handleSelectNavbarPreset}
                />
              </View>
            </View>
          )}

          {/* ── Included Surfaces Scope Info ───────────────────────────── */}
          <View>
            <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
              Controlled Components
            </Text>

            <View className="rounded-[20px] border p-4 bg-white dark:bg-[#1C1C1E] border-[#E5E7EB] dark:border-white/[0.08]">
              <View className="flex-row items-start gap-3">
                <View className="w-8 h-8 rounded-[10px] bg-[#0094FF]/12 items-center justify-center mt-0.5">
                  <Layers size={16} color="#0094FF" />
                </View>
                <View className="flex-1">
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-semibold"
                  >
                    Bottom Navbar, Header Rings & Menus
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta-regular leading-[18px] mt-1"
                  >
                    {hasNativeIosGlass
                      ? "Your iOS system settings manage the Liquid Glass appearance of the Profile back ring, three-dot options menu, Home account card, and calendar picker."
                      : "This range currently tunes the shared glass effect across the Profile back arrow ring, three-dot ring & options menu, Home profile quick card, calendar dropdown, and floating tab bar."}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </BlurTargetView>

      {/* Fixed Top Bar Overlay */}
      <TopStatusBarScrim
        height={headerTop + 56}
        isDark={isDark}
        lightSurfaceRgb="248, 250, 252"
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

        <Text
          style={{ color: textPrimary }}
          className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
        >
          App Preferences
        </Text>

        <View className="w-10 h-10" />
      </View>

      <CurrencyPickerSheet
        visible={currencyPickerOpen}
        selectedCode={currency}
        isAutoDetected={false}
        onClose={() => setCurrencyPickerOpen(false)}
        onSelect={(code) => {
          void handleSelectPrimaryCurrency(code);
        }}
      />

      {/* Step 2 Full-Data Wipe Confirmation Modal (requires typed "DELETE") */}
      <Modal
        visible={wipeModalOpen}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={handleCloseWipeModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 24,
            backgroundColor: isResolvedDark
              ? "rgba(0, 0, 0, 0.64)"
              : "rgba(0, 0, 0, 0.46)",
          }}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleCloseWipeModal}
            disabled={wipingData}
            accessibilityLabel="Dismiss final confirmation"
          />
          <View
            style={{
              width: "100%",
              maxWidth: 348,
              borderRadius: 28,
              borderCurve: "continuous",
              borderWidth: StyleSheet.hairlineWidth,
              backgroundColor: isResolvedDark ? "#1C1C1E" : "#FFFFFF",
              borderColor: isResolvedDark
                ? "rgba(255, 255, 255, 0.12)"
                : "rgba(0, 0, 0, 0.06)",
              paddingHorizontal: 20,
              paddingTop: 22,
              paddingBottom: 20,
              gap: 14,
            }}
          >
            <View className="gap-1.5">
              <Text
                style={{
                  color: isResolvedDark ? "#FFFFFF" : "#000000",
                  textAlign: "center",
                }}
                className="text-[18px] font-jakarta-bold leading-[24px]"
              >
                Final Confirmation
              </Text>
              <Text
                style={{
                  color: isResolvedDark ? "#EBEBF5B3" : "#3C3C43CC",
                  textAlign: "center",
                }}
                className="text-[13.5px] font-jakarta-regular leading-[19px]"
              >
                Type{" "}
                <Text
                  style={{ color: isResolvedDark ? "#FF453A" : "#FF3B30" }}
                  className="font-jakarta-bold"
                >
                  DELETE
                </Text>{" "}
                to permanently erase all local cards, transactions, transfers,
                and receipts and switch to{" "}
                {pendingWipeMeta
                  ? `${pendingWipeMeta.code} (${pendingWipeMeta.symbol})`
                  : "the new currency"}
                .
              </Text>
            </View>

            <TextInput
              value={typedDeleteConfirm}
              onChangeText={(val) => {
                setTypedDeleteConfirm(val);
                if (wipeError) setWipeError(null);
              }}
              placeholder="Type DELETE"
              placeholderTextColor={isResolvedDark ? "#8E8E93" : "#9CA3AF"}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!wipingData}
              accessibilityLabel="Type DELETE to confirm"
              style={{
                backgroundColor: isResolvedDark ? "#2C2C2E" : "#F2F2F7",
                color: isResolvedDark ? "#FFFFFF" : "#000000",
                borderColor: isResolvedDark
                  ? "rgba(255, 255, 255, 0.14)"
                  : "rgba(0, 0, 0, 0.08)",
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: 14,
                minHeight: 48,
                paddingHorizontal: 14,
                fontSize: 15,
                textAlign: "center",
              }}
            />

            {wipeError ? (
              <Text
                style={{
                  color: isResolvedDark ? "#FF453A" : "#FF3B30",
                  textAlign: "center",
                }}
                className="text-[13px] font-jakarta-medium"
              >
                {wipeError}
              </Text>
            ) : null}

            <View
              style={{
                flexDirection: shouldStackWipeButtons ? "column" : "row",
                gap: 10,
              }}
            >
              <Pressable
                onPress={handleCloseWipeModal}
                disabled={wipingData}
                accessibilityRole="button"
                accessibilityLabel="Cancel currency wipe"
                android_ripple={{
                  color: isResolvedDark
                    ? "rgba(255, 255, 255, 0.16)"
                    : "rgba(0, 0, 0, 0.10)",
                  borderless: false,
                  foreground: true,
                }}
                style={({ pressed }) => ({
                  flex: shouldStackWipeButtons ? undefined : 1,
                  width: shouldStackWipeButtons ? "100%" : undefined,
                  minHeight: 48,
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  overflow: "hidden",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: isResolvedDark ? "#2C2C2E" : "#F2F2F7",
                  opacity:
                    wipingData
                      ? 0.55
                      : Platform.OS !== "android" && pressed
                        ? 0.78
                        : 1,
                })}
              >
                <Text
                  style={{ color: isResolvedDark ? "#FFFFFF" : "#000000" }}
                  className="text-[15px] font-jakarta-semibold"
                >
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleConfirmTypedWipe()}
                disabled={!isDeleteTextValid || wipingData}
                accessibilityRole="button"
                accessibilityLabel="Clear Data and Switch"
                android_ripple={{
                  color: "rgba(255, 255, 255, 0.24)",
                  borderless: false,
                  foreground: true,
                }}
                style={({ pressed }) => ({
                  flex: shouldStackWipeButtons ? undefined : 1,
                  width: shouldStackWipeButtons ? "100%" : undefined,
                  minHeight: 48,
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  overflow: "hidden",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    isDeleteTextValid && !wipingData
                      ? isResolvedDark
                        ? "#FF453A"
                        : "#FF3B30"
                      : isResolvedDark
                        ? "rgba(255, 69, 58, 0.28)"
                        : "rgba(255, 59, 48, 0.30)",
                  opacity: Platform.OS !== "android" && pressed ? 0.82 : 1,
                })}
              >
                {wipingData ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text
                    style={{
                      color: "#FFFFFF",
                      textAlign: "center",
                    }}
                    className="text-[14.5px] font-jakarta-bold"
                  >
                    Clear & Switch
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {currencyToast && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 20,
            right: 20,
            bottom: Math.max(insets.bottom, 20) + 12,
            zIndex: 1200,
          }}
          className="items-center"
        >
          <View className="px-4 py-2.5 rounded-full bg-[#1C1C1E] dark:bg-white shadow-lg">
            <Text className="text-[13px] font-jakarta-semibold text-white dark:text-black text-center">
              {currencyToast}
            </Text>
          </View>
        </View>
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  orb: {
    position: "absolute",
    borderRadius: 999,
  },
});
