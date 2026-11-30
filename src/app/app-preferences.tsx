import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { BlurTargetView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  Layers,
  MoreVertical,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react-native";
import { HEADER_TOP_MARGIN } from "@/components/navigation/dynamic-screen-header";
import {
  LiquidGlassCircleButton,
  LiquidGlassSurface,
} from "@/components/navigation/liquid-glass-circle-button";
import {
  DEFAULT_GLASS_BLUR_INTENSITY,
  MAX_GLASS_BLUR_INTENSITY,
  MIN_GLASS_BLUR_INTENSITY,
  clampGlassBlurIntensity,
  usePreferences,
} from "@/lib/preferences";

const PRESETS = [
  { label: "Subtle", value: 25 },
  { label: "Balanced", value: 50 },
  { label: "Default", value: 65 },
  { label: "Frosted", value: 90 },
] as const;

const THUMB_SIZE = 26;

interface BlurRangeSliderProps {
  value: number;
  isDark: boolean;
  onLiveChange: (nextValue: number) => void;
  onCommit: (nextValue: number) => void;
}

function BlurRangeSlider({
  value,
  isDark,
  onLiveChange,
  onCommit,
}: BlurRangeSliderProps) {
  const trackWidth = useSharedValue(260);
  const progress = useSharedValue(
    (value - MIN_GLASS_BLUR_INTENSITY) /
      (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY),
  );
  const isDragging = useSharedValue(0);

  useEffect(() => {
    if (isDragging.get() === 1) return;
    const target =
      (value - MIN_GLASS_BLUR_INTENSITY) /
      (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY);
    progress.set(withSpring(target, { damping: 24, stiffness: 280 }));
  }, [isDragging, progress, value]);

  const emitLive = useCallback(
    (p: number) => {
      const next = clampGlassBlurIntensity(
        MIN_GLASS_BLUR_INTENSITY +
          p * (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY),
      );
      onLiveChange(next);
    },
    [onLiveChange],
  );

  const emitCommit = useCallback(
    (p: number) => {
      const next = clampGlassBlurIntensity(
        MIN_GLASS_BLUR_INTENSITY +
          p * (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY),
      );
      Haptics.selectionAsync().catch(() => {});
      onCommit(next);
    },
    [onCommit],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop({ top: 10, bottom: 10 })
        .onBegin((e) => {
          isDragging.set(1);
          const w = Math.max(1, trackWidth.get());
          const p = Math.max(0, Math.min(1, e.x / w));
          progress.set(p);
          runOnJS(emitLive)(p);
        })
        .onUpdate((e) => {
          const w = Math.max(1, trackWidth.get());
          const p = Math.max(0, Math.min(1, e.x / w));
          progress.set(p);
          runOnJS(emitLive)(p);
        })
        .onEnd((e) => {
          const w = Math.max(1, trackWidth.get());
          const p = Math.max(0, Math.min(1, e.x / w));
          progress.set(p);
          isDragging.set(0);
          runOnJS(emitCommit)(p);
        })
        .onFinalize(() => {
          isDragging.set(0);
        }),
    [emitCommit, emitLive, isDragging, progress, trackWidth],
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap().onEnd((e) => {
        const w = Math.max(1, trackWidth.get());
        const p = Math.max(0, Math.min(1, e.x / w));
        progress.set(withSpring(p, { damping: 24, stiffness: 280 }));
        runOnJS(emitLive)(p);
        runOnJS(emitCommit)(p);
      }),
    [emitCommit, emitLive, progress, trackWidth],
  );

  const gesture = useMemo(
    () => Gesture.Race(panGesture, tapGesture),
    [panGesture, tapGesture],
  );

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(4, Math.min(100, progress.get() * 100))}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => {
    const usable = Math.max(0, trackWidth.get() - THUMB_SIZE);
    return {
      transform: [{ translateX: progress.get() * usable }],
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) trackWidth.set(w);
        }}
        className="h-10 justify-center"
      >
        <View
          className="h-[10px] rounded-full overflow-hidden justify-center"
          style={{
            backgroundColor: isDark
              ? "rgba(255,255,255,0.12)"
              : "rgba(0,0,0,0.08)",
          }}
        >
          <Animated.View
            style={[
              styles.sliderFill,
              { backgroundColor: "#0094FF" },
              fillStyle,
            ]}
          />
        </View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.sliderThumb,
            {
              borderColor: isDark
                ? "rgba(255,255,255,0.22)"
                : "rgba(0,0,0,0.08)",
            },
            thumbStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

export default function AppPreferencesScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { prefs, update } = usePreferences();

  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;
  const pageBlurTargetRef = useRef<View | null>(null);
  const previewBlurTargetRef = useRef<View | null>(null);

  const isIos = Platform.OS === "ios";
  const hasNativeIosGlass = isIos && isLiquidGlassAvailable();

  const [draftOverride, setDraftOverride] = useState<number | null>(null);
  const activeIntensity = draftOverride ?? prefs.glassBlurIntensity;

  const handleCommitIntensity = useCallback(
    (nextValue: number) => {
      setDraftOverride(null);
      void update({ glassBlurIntensity: nextValue });
    },
    [update],
  );

  const handleSelectPreset = (presetValue: number) => {
    Haptics.selectionAsync().catch(() => {});
    setDraftOverride(null);
    void update({ glassBlurIntensity: presetValue });
  };

  const iconColor = isDark ? "#FFFFFF" : "#000000";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#9CA3AF" : "#6B7280";

  return (
    <GestureHandlerRootView
      style={[
        styles.root,
        { backgroundColor: isDark ? "#000000" : "#F8FAFC" },
      ]}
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
          {/* ── Live Liquid Glass Preview Stage ────────────────────────── */}
          <View className="mb-5">
            <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
              Live Glass Preview
            </Text>

            <View
              className="rounded-[26px] overflow-hidden border"
              style={{
                height: 218,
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
                <View className="p-5 justify-end flex-1">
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

              {/* Floating Live Glass Rings & Popover Preview */}
              <View
                pointerEvents="none"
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
                        : `Blur · ${activeIntensity}%`}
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
                      tintAlphaDark={0.50}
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
                        <Icon size={14} color={iconColor} strokeWidth={2} />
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
                    style={{
                      borderColor: isDark
                        ? "rgba(255,255,255,0.18)"
                        : "rgba(0,0,0,0.08)",
                    }}
                    className="absolute inset-0 rounded-[20px] border"
                  />
                </View>
              </View>
            </View>
          </View>

          {/* ── Platform-Specific Liquid Glass Controls ─────────────────── */}
          {isIos ? (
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
                      {hasNativeIosGlass ? "ACTIVE" : "SYSTEM"}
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

          {/* Android (or older iOS without native GlassView API) Range Slider */}
          {!hasNativeIosGlass && (
            <View className="mb-5">
              <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
                {isIos ? "Fallback Blur Intensity" : "Expo Blur Customization"}
              </Text>

              <View className="rounded-[22px] border p-5 bg-white dark:bg-[#1C1C1E] border-[#E5E7EB] dark:border-white/[0.08]">
                <View className="flex-row items-center justify-between mb-1">
                  <View className="flex-row items-center gap-2.5">
                    <View className="w-9 h-9 rounded-[11px] bg-[#0094FF]/15 items-center justify-center">
                      <SlidersHorizontal size={18} color="#0094FF" />
                    </View>
                    <View>
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[16px] font-jakarta-bold"
                      >
                        Liquid Glass Blur Range
                      </Text>
                      <Text
                        style={{ color: textMuted }}
                        className="text-[12px] font-jakarta-regular"
                      >
                        Profile ring, 3-dot menu & popovers
                      </Text>
                    </View>
                  </View>

                  <View className="px-3 py-1 rounded-full bg-[#0094FF]/15">
                    <Text className="text-[13px] font-jakarta-bold text-[#0094FF]">
                      {activeIntensity}%
                    </Text>
                  </View>
                </View>

                {/* Interactive Range Slider */}
                <View className="mt-4">
                  <BlurRangeSlider
                    value={activeIntensity}
                    isDark={isDark}
                    onLiveChange={setDraftOverride}
                    onCommit={handleCommitIntensity}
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
                    const selected = activeIntensity === preset.value;
                    return (
                      <Pressable
                        key={preset.label}
                        onPress={() => handleSelectPreset(preset.value)}
                        accessibilityRole="button"
                        accessibilityLabel={`Set blur to ${preset.label} ${preset.value}%`}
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
                            color: selected
                              ? "rgba(255,255,255,0.82)"
                              : textMuted,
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
                {activeIntensity !== DEFAULT_GLASS_BLUR_INTENSITY && (
                  <Pressable
                    onPress={() =>
                      handleSelectPreset(DEFAULT_GLASS_BLUR_INTENSITY)
                    }
                    className="mt-4 h-[42px] rounded-[14px] bg-black/[0.05] dark:bg-white/[0.08] flex-row items-center justify-center gap-2"
                  >
                    <RotateCcw size={14} color={textPrimary} />
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[13px] font-jakarta-semibold"
                    >
                      Reset to Default ({DEFAULT_GLASS_BLUR_INTENSITY}%)
                    </Text>
                  </Pressable>
                )}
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
                    Header Rings, Menus & Glass Cards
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
  sliderFill: {
    height: "100%",
    borderRadius: 999,
  },
  sliderThumb: {
    position: "absolute",
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 4,
  },
});
