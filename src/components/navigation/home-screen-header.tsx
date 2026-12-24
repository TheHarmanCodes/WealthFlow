/**
 * HomeScreenHeader
 *
 * Strictly single-row scrollable header rendered inside the Home tab ScrollView:
 * `[Avatar] [Greeting / FirstName] [Optional Date Pill] [space for ⋮]`
 *
 * On compact screens (`width < 400`), enlarged font scales (`fontScale > 1.05`),
 * or whenever showing the pill would truncate either the greeting or the user's
 * first name, the inline pill is hidden (`null`) so the greeting & name expand
 * into the freed horizontal space. `Date Range Filter` remains accessible in `⋮`.
 */
/**
 * HomeScreenHeader
 *
 * Strictly single-row scrollable header rendered inside the Home tab ScrollView:
 * `[Avatar] [Greeting / FirstName] [Optional Date Pill] [space for ⋮]`
 *
 * Automatically hides the inline pill whenever the available row width cannot
 * fit the pill alongside the full greeting and first name.
 * `Date Range Filter` remains accessible inside `⋮`.
 */
/**
 * HomeScreenHeader
 *
 * Strictly single-row scrollable header rendered inside the Home tab ScrollView:
 * `[Avatar] [Greeting / FirstName] [Optional Date Pill] [space for ⋮]`
 *
 * Normal/larger screens show the inline date-range pill normally.
 * Small/narrow screens (`width < 380`) or large font scales (`fontScale > 1.15`)
 * hide the inline pill so the greeting and first name stay fully readable;
 * `Date Range Filter` remains accessible inside `⋮`.
 */
import React from "react";
import {
  Image,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { Calendar, ChevronDown } from "lucide-react-native";
import { formatDateRangeLabel, type DateRange } from "./date-range-dropdown";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning,";
  if (hour < 17) return "Good Afternoon,";
  return "Good Evening,";
}

export interface HomeScreenHeaderProps {
  firstName?: string | null;
  imageUrl?: string | null;
  dateRange: DateRange;
  onPressDateRange: () => void;
  onPressProfile?: () => void;
  onHeaderLayout?: (height: number) => void;
}

export function HomeScreenHeader({
  firstName,
  imageUrl,
  dateRange,
  onPressDateRange,
  onPressProfile,
  onHeaderLayout,
}: HomeScreenHeaderProps) {
  const isDark = useColorScheme() === "dark";
  const { width, fontScale } = useWindowDimensions();

  const greeting = getGreeting();
  const displayName = firstName?.trim() || "there";
  const initials = (firstName?.trim() || "W").slice(0, 1).toUpperCase();
  const rangeLabel = formatDateRangeLabel(dateRange);

  const isCompactScreen = width < 380 || fontScale > 1.15;
  const showInlinePill = !isCompactScreen;

  const isMediumWidth = width < 410;
  const avatarSize = width < 360 ? 36 : isMediumWidth ? 38 : 40;
  const greetingFontSize = isMediumWidth ? 11.5 : 12;
  const nameFontSize = isMediumWidth ? 17 : 18;

  const pillHorizontalPad = isMediumWidth ? 10 : 12;
  const pillVerticalPad = isMediumWidth ? 6.5 : 7.5;
  const pillFontSize = isMediumWidth ? 12 : 13;
  const calendarIconSize = isMediumWidth ? 13 : 14;
  const chevronIconSize = isMediumWidth ? 12 : 13;

  const contentColor = isDark ? "#FFFFFF" : "#000000";
  const muteColor = isDark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.45)";
  const pillRippleColor = isDark
    ? "rgba(255,255,255,0.12)"
    : "rgba(0,0,0,0.08)";

  const handleLayout = (e: LayoutChangeEvent) => {
    const roundedH = Math.round(e.nativeEvent.layout.height);
    if (roundedH > 0 && onHeaderLayout) {
      onHeaderLayout(roundedH);
    }
  };

  return (
    <View onLayout={handleLayout} style={styles.row}>
      {/* Left: avatar + greeting (expands when inline pill is hidden) */}
      <View style={styles.leftGroup}>
        <Pressable
          onPress={onPressProfile}
          accessibilityRole="button"
          accessibilityLabel="View logged-in devices and account options"
          hitSlop={6}
          style={[
            styles.avatarRing,
            {
              width: avatarSize,
              height: avatarSize,
              borderRadius: avatarSize / 2,
              borderColor: isDark
                ? "rgba(255,255,255,0.18)"
                : "rgba(0,0,0,0.10)",
            },
          ]}
        >
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.avatarImage}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.avatarFallback,
                { backgroundColor: isDark ? "#1C1C1E" : "#E5E7EB" },
              ]}
            >
              <Text
                textRole="chrome"
                maxFontSizeMultiplier={1.12}
                style={[
                  styles.avatarInitial,
                  { color: contentColor, fontSize: avatarSize <= 36 ? 14 : 16 },
                ]}
              >
                {initials}
              </Text>
            </View>
          )}
        </Pressable>

        <View style={styles.greetingWrap}>
          <Text
            textRole="chrome"
            numberOfLines={1}
            maxFontSizeMultiplier={1.12}
            style={[
              styles.greetingSmall,
              {
                color: muteColor,
                fontSize: greetingFontSize,
                lineHeight: isMediumWidth ? 15 : 16,
              },
            ]}
          >
            {greeting}
          </Text>
          <Text
            textRole="chrome"
            numberOfLines={1}
            ellipsizeMode="tail"
            maxFontSizeMultiplier={1.14}
            style={[
              styles.greetingName,
              {
                color: contentColor,
                fontSize: nameFontSize,
                lineHeight: isMediumWidth ? 20 : 22,
              },
            ]}
          >
            {displayName}
          </Text>
        </View>
      </View>

      {/* Right: inline date-range pill on normal/larger screens (hidden on small screens; always in ⋮ menu) */}
      {showInlinePill ? (
        <Pressable
          onPress={onPressDateRange}
          android_ripple={{ color: pillRippleColor, borderless: false }}
          accessibilityRole="button"
          accessibilityLabel={`Selected date range: ${rangeLabel}. Tap to change.`}
          style={[
            styles.rangePill,
            {
              backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
              borderColor: isDark
                ? "rgba(255,255,255,0.14)"
                : "rgba(0,0,0,0.08)",
              paddingHorizontal: pillHorizontalPad,
              paddingVertical: pillVerticalPad,
            },
          ]}
        >
          <Calendar size={calendarIconSize} color="#007AFF" strokeWidth={2.2} />
          <Text
            textRole="chrome"
            numberOfLines={1}
            maxFontSizeMultiplier={1.12}
            style={[
              styles.rangeLabel,
              { color: contentColor, fontSize: pillFontSize },
            ]}
          >
            {rangeLabel}
          </Text>
          <ChevronDown
            size={chevronIconSize}
            color={muteColor}
            strokeWidth={2.4}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 40,
    paddingRight: 50, // leaves clean gap before the fixed 40×40 three-dot ring
    marginBottom: 18,
    gap: 6,
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    flex: 1,
    minWidth: 0,
  },
  greetingWrap: {
    flex: 1,
    minWidth: 0,
  },
  avatarRing: {
    borderWidth: 1.5,
    overflow: "hidden",
    flexShrink: 0,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontWeight: "700",
  },
  greetingSmall: {
    fontWeight: "500",
  },
  greetingName: {
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  rangePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
    overflow: "hidden",
  },
  rangeLabel: {
    fontWeight: "600",
    flexShrink: 0,
  },
});
