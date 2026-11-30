/**
 * HomeScreenHeader
 *
 * Scrollable header rendered inside the Home tab ScrollView:
 * - Left: circular avatar (Clerk imageUrl or initials fallback) + greeting + name
 * - Right: date-range pill positioned to the left of the fixed 40×40 three-dot ring
 */
import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { Calendar, ChevronDown } from "lucide-react-native";
import {
  formatDateRangeLabel,
  type DateRange,
} from "./date-range-dropdown";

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
}

export function HomeScreenHeader({
  firstName,
  imageUrl,
  dateRange,
  onPressDateRange,
  onPressProfile,
}: HomeScreenHeaderProps) {
  const isDark = useColorScheme() === "dark";

  const greeting = getGreeting();
  const displayName = firstName ?? "there";
  const initials = (firstName ?? "W").slice(0, 1).toUpperCase();
  const rangeLabel = formatDateRangeLabel(dateRange);

  const contentColor = isDark ? "#FFFFFF" : "#000000";
  const muteColor = isDark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.45)";

  return (
    <View style={styles.row}>
      {/* Left: avatar + greeting */}
      <View style={styles.leftGroup}>
        <Pressable
          onPress={onPressProfile}
          accessibilityRole="button"
          accessibilityLabel="View logged-in devices and account options"
          hitSlop={6}
          style={[
            styles.avatarRing,
            {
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
              <Text style={[styles.avatarInitial, { color: contentColor }]}>
                {initials}
              </Text>
            </View>
          )}
        </Pressable>

        <View style={styles.greetingWrap}>
          <Text style={[styles.greetingSmall, { color: muteColor }]}>
            {greeting}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.greetingName, { color: contentColor }]}
          >
            {displayName}
          </Text>
        </View>
      </View>

      {/* Right: date-range pill (leaves 50px space on the right for the fixed three-dot ring) */}
      <Pressable
        onPress={onPressDateRange}
        accessibilityRole="button"
        accessibilityLabel={`Selected date range: ${rangeLabel}. Tap to change.`}
        style={[
          styles.rangePill,
          {
            backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
            borderColor: isDark
              ? "rgba(255,255,255,0.14)"
              : "rgba(0,0,0,0.08)",
          },
        ]}
      >
        <Calendar size={13} color="#007AFF" strokeWidth={2.2} />
        <Text
          numberOfLines={1}
          style={[styles.rangeLabel, { color: contentColor }]}
        >
          {rangeLabel}
        </Text>
        <ChevronDown size={13} color={muteColor} strokeWidth={2.4} />
      </Pressable>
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
    gap: 8,
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  greetingWrap: {
    flex: 1,
    minWidth: 0,
  },
  avatarRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    overflow: "hidden",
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
    fontSize: 16,
    fontFamily: "PlusJakartaSans-Bold",
  },
  greetingSmall: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Medium",
    lineHeight: 16,
  },
  greetingName: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.4,
  },
  rangePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  rangeLabel: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
});
