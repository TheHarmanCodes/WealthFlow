import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { AlertCircle } from "lucide-react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { AppText as Text } from "@/components/ui/app-text";
import {
  useResolvedColorScheme,
  useSystemBarOverride,
  useSystemBarSyncOnVisibility,
} from "@/components/navigation/system-bars-controller";
import {
  type DateRange,
  type DateRangePreset,
  computePresetDateRange,
  detectActivePreset,
  formatDateRangeLabel,
  formatShortDate,
  startOfDay,
  validateDateRange,
} from "@/utils/date-range";
import { hapticSelection } from "@/utils/haptics";
import { LiquidGlassSurface } from "./liquid-glass-circle-button";
import { NativeDateRangePicker } from "./native-date-range-picker";

export {
  type DateRange,
  formatDateRangeLabel,
  startOfDay,
  validateDateRange,
};

const PRESETS: readonly { key: DateRangePreset; label: string }[] = [
  { key: "week", label: "This Week" },
  { key: "month", label: "This Month" },
  { key: "30d", label: "Last 30D" },
  { key: "6m", label: "Last 6M" },
  { key: "all", label: "All Time" },
] as const;

export interface DateRangeDropdownProps {
  visible: boolean;
  value: DateRange;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  topOffset: number;
  onApply: (range: DateRange) => void;
  onClose: () => void;
}

export function DateRangeDropdown({
  visible,
  value,
  blurTarget,
  topOffset,
  onApply,
  onClose,
}: DateRangeDropdownProps) {
  useSystemBarOverride({
    id: "date-range-dropdown",
    active: Platform.OS === "android" && visible,
    statusBarStyle: "light",
  });
  useSystemBarSyncOnVisibility(visible);

  if (!visible) return null;

  return (
    <DateRangeDropdownBody
      value={value}
      blurTarget={blurTarget}
      topOffset={topOffset}
      onApply={onApply}
      onClose={onClose}
    />
  );
}

function DateRangeDropdownBody({
  value,
  blurTarget,
  topOffset,
  onApply,
  onClose,
}: Omit<DateRangeDropdownProps, "visible">) {
  const colorScheme = useResolvedColorScheme();
  const isDark = colorScheme === "dark";
  const { width: windowWidth } = useWindowDimensions();
  const outerMarginHorizontal =
    Platform.OS === "android" ? (windowWidth < 380 ? 0 : 8) : 20;
  const today = useMemo(() => startOfDay(new Date()), []);

  const [draftStart, setDraftStart] = useState<Date | null>(
    startOfDay(value.start),
  );
  const [draftEnd, setDraftEnd] = useState<Date | null>(startOfDay(value.end));
  const [draftAllTime, setDraftAllTime] = useState<boolean>(
    Boolean(value.isAllTime),
  );
  const [syncKey, setSyncKey] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);

  const isClosing = useRef(false);
  const scale = useSharedValue(0.94);
  const opacity = useSharedValue(0);

  useEffect(() => {
    isClosing.current = false;
    scale.set(0.94);
    opacity.set(0);
    scale.set(
      withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }),
    );
    opacity.set(
      withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }),
    );
  }, [scale, opacity]);

  const finishClose = useCallback(() => {
    isClosing.current = false;
    onClose();
  }, [onClose]);

  const closeDropdown = useCallback(() => {
    if (isClosing.current) return;
    isClosing.current = true;
    opacity.set(
      withTiming(0, { duration: 130, easing: Easing.in(Easing.quad) }),
    );
    scale.set(
      withTiming(
        0.94,
        { duration: 150, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) {
            scheduleOnRN(finishClose);
          }
        },
      ),
    );
  }, [finishClose, opacity, scale]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      hapticSelection();
      closeDropdown();
      return true;
    });
    return () => sub.remove();
  }, [closeDropdown]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }],
  }));

  const handleNativeRangeChange = useCallback(
    (nextStart: Date | null, nextEnd: Date | null) => {
      setDraftAllTime(false);
      setDraftStart(nextStart);
      setDraftEnd(nextEnd);
      if (!nextStart || !nextEnd) {
        setValidationError(null);
        return;
      }
      setValidationError(validateDateRange(nextStart, nextEnd, today));
    },
    [today],
  );

  const applyPreset = useCallback(
    (preset: DateRangePreset) => {
      hapticSelection();
      const range = computePresetDateRange(preset, today);
      setDraftAllTime(Boolean(range.isAllTime));
      setDraftStart(range.start);
      setDraftEnd(range.end);
      setSyncKey((k) => k + 1);
      setValidationError(null);
    },
    [today],
  );

  const handleApply = useCallback(() => {
    if (draftAllTime) {
      hapticSelection();
      onApply({
        start: new Date(2000, 0, 1),
        end: today,
        isAllTime: true,
      });
      closeDropdown();
      return;
    }
    const err = validateDateRange(draftStart, draftEnd, today);
    if (err) {
      setValidationError(err);
      return;
    }
    if (draftStart && draftEnd) {
      hapticSelection();
      onApply({ start: draftStart, end: draftEnd, isAllTime: false });
      closeDropdown();
    }
  }, [closeDropdown, draftAllTime, draftEnd, draftStart, onApply, today]);

  const activePreset = useMemo(
    () => detectActivePreset(draftStart, draftEnd, draftAllTime, today),
    [draftAllTime, draftEnd, draftStart, today],
  );

  const isRangeReady = useMemo(
    () => draftAllTime || validateDateRange(draftStart, draftEnd, today) === null,
    [draftAllTime, draftEnd, draftStart, today],
  );

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "rgba(255,255,255,0.54)" : "rgba(0,0,0,0.48)";
  const chipBg = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const borderCol = isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.08)";
  const chipRipple = isDark
    ? "rgba(255,255,255,0.18)"
    : "rgba(0,0,0,0.10)";
  const applyRipple = "rgba(255,255,255,0.24)";

  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 1100 }]}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={closeDropdown}
        accessible={false}
      />
      <Animated.View
        style={[
          styles.dropdownWrap,
          {
            top: topOffset,
            left: outerMarginHorizontal,
            right: outerMarginHorizontal,
          },
          animStyle,
        ]}
      >
        <View className="rounded-[24px]">
          {/* Clipped Liquid Glass surface — zero horizontal card padding so Android Compose gets full width */}
          <View style={styles.cardInner}>
            <LiquidGlassSurface
              blurTarget={blurTarget}
              tintAlphaLight={0.86}
              tintAlphaDark={0.90}
            />

            {/* Quick Presets */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presetRow}
              style={styles.presetScroll}
            >
              {PRESETS.map((p) => {
                const isActivePreset = activePreset === p.key;
                return (
                  <Pressable
                    key={p.key}
                    onPress={() => applyPreset(p.key)}
                    android_ripple={{
                      color: isActivePreset ? applyRipple : chipRipple,
                      borderless: false,
                      foreground: true,
                    }}
                    style={({ pressed }) => [
                      styles.presetChip,
                      {
                        backgroundColor: isActivePreset ? "#007AFF" : chipBg,
                        opacity:
                          Platform.OS !== "android" && pressed ? 0.78 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActivePreset }}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.presetText,
                        { color: isActivePreset ? "#FFFFFF" : textPrimary },
                      ]}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Selected Start / End Summary */}
            <View style={styles.summaryRow}>
              <View style={[styles.summaryBox, { backgroundColor: chipBg }]}>
                <Text style={[styles.summaryLabel, { color: textMuted }]}>
                  Start
                </Text>
                <Text style={[styles.summaryVal, { color: textPrimary }]}>
                  {draftAllTime
                    ? "Beginning"
                    : draftStart
                      ? formatShortDate(draftStart)
                      : "Pick date"}
                </Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: chipBg }]}>
                <Text style={[styles.summaryLabel, { color: textMuted }]}>
                  End
                </Text>
                <Text style={[styles.summaryVal, { color: textPrimary }]}>
                  {draftAllTime
                    ? "Today"
                    : draftEnd
                      ? formatShortDate(draftEnd)
                      : "Pick end date"}
                </Text>
              </View>
            </View>

            {/* Native @expo/ui Calendar Picker (Android Compose inline full-width / iOS SwiftUI compact / Web grid) */}
            <View
              style={
                Platform.OS === "android"
                  ? styles.pickerWrapAndroid
                  : styles.sectionPad
              }
            >
              <NativeDateRangePicker
                syncKey={syncKey}
                start={draftStart}
                end={draftEnd}
                today={today}
                isAllTime={draftAllTime}
                colorScheme={colorScheme}
                onRangeChange={handleNativeRangeChange}
              />
            </View>

            {/* Inline Validation Error */}
            {validationError && (
              <View style={styles.errorBanner}>
                <AlertCircle size={14} color="#FF453A" />
                <Text style={styles.errorText}>{validationError}</Text>
              </View>
            )}

            {/* Footer Actions */}
            <View style={styles.footer}>
              <Pressable
                onPress={() => applyPreset("30d")}
                android_ripple={{
                  color: chipRipple,
                  borderless: false,
                  foreground: true,
                }}
                style={({ pressed }) => [
                  styles.footerBtn,
                  {
                    backgroundColor: chipBg,
                    opacity: Platform.OS !== "android" && pressed ? 0.78 : 1,
                  },
                ]}
                accessibilityRole="button"
              >
                <Text style={[styles.footerBtnText, { color: textPrimary }]}>
                  Reset
                </Text>
              </Pressable>
              <Pressable
                onPress={handleApply}
                disabled={!isRangeReady}
                android_ripple={{
                  color: applyRipple,
                  borderless: false,
                  foreground: true,
                }}
                style={({ pressed }) => [
                  styles.footerBtn,
                  styles.applyBtn,
                  {
                    opacity: !isRangeReady
                      ? 0.45
                      : Platform.OS !== "android" && pressed
                        ? 0.82
                        : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ disabled: !isRangeReady }}
              >
                <Text style={[styles.footerBtnText, { color: "#FFFFFF" }]}>
                  Apply Range
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Hairline Liquid Glass border */}
          <View
            pointerEvents="none"
            style={{ borderColor: borderCol }}
            className="absolute inset-0 rounded-[24px] border"
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dropdownWrap: {
    position: "absolute",
    borderRadius: 24,
  },
  cardInner: {
    borderRadius: 24,
    overflow: "hidden",
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 0,
  },
  presetScroll: {
    marginBottom: 12,
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
  },
  presetText: {
    fontSize: 11,
    fontWeight: "600",
  },
  summaryRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  sectionPad: {
    paddingHorizontal: 16,
  },
  pickerWrapAndroid: {
    width: "100%",
    alignSelf: "stretch",
    paddingHorizontal: 0,
    marginHorizontal: 0,
  },
  summaryBox: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: "500",
    marginBottom: 2,
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: "700",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    marginHorizontal: 16,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(255, 69, 58, 0.14)",
  },
  errorText: {
    color: "#FF453A",
    fontSize: 12,
    fontWeight: "500",
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    paddingHorizontal: 16,
  },
  footerBtn: {
    flex: 1,
    minHeight: 42,
    paddingVertical: 10,
    borderRadius: 14,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  applyBtn: {
    backgroundColor: "#007AFF",
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
