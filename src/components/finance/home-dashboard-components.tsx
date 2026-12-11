import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  TransactionListRow,
  type TransactionListRowProps,
} from "@/components/transactions/TransactionListRow";

// ── Mini Bar Chart ─────────────────────────────────────────────────────────────
const EMPTY_BARS = [16, 16, 16, 16, 16, 16, 16];

/** Compact 7-day spark-bar chart for the Balance card driven by real transaction activity. */
export function MiniBarChart({
  isDark,
  bars,
}: {
  isDark: boolean;
  bars?: number[];
}) {
  const data = bars && bars.length === 7 ? bars : EMPTY_BARS;
  const hasActivity = data.some((h) => h > 16);
  const barColor = isDark ? "rgba(255,255,255,0.78)" : "rgba(0,0,0,0.68)";
  const mutedColor = isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.12)";

  return (
    <View style={styles.miniChart}>
      {data.map((h, i) => (
        <View
          key={i}
          style={[
            styles.miniBar,
            {
              height: `${Math.max(10, Math.min(100, h))}%` as `${number}%`,
              backgroundColor: hasActivity ? barColor : mutedColor,
              opacity: hasActivity
                ? i === data.length - 1
                  ? 1
                  : 0.45 + i * 0.08
                : 1,
            },
          ]}
        />
      ))}
    </View>
  );
}

// ── Quick Action Button ────────────────────────────────────────────────────────
export interface ActionBtnProps {
  icon: React.ReactNode;
  label: string;
  isDark: boolean;
  onPress: () => void;
  accent?: boolean;
}

/** Circular quick-action button with press-scale feedback. */
export function ActionBtn({
  icon,
  label,
  isDark,
  onPress,
  accent,
}: ActionBtnProps) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));
  return (
    <Pressable
      onPressIn={() => scale.set(withTiming(0.93, { duration: 80 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 160 }))}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.actionBtnOuter}
    >
      <Animated.View style={[styles.actionBtnInner, animStyle]}>
        <View
          style={[
            styles.actionBtnCircle,
            {
              backgroundColor: accent
                ? "#007AFF"
                : isDark
                  ? "#1C1C1E"
                  : "#F0F0F5",
            },
          ]}
        >
          {icon}
        </View>
        <Text
          style={[
            styles.actionBtnLabel,
            { color: isDark ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.6)" },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

// ── Transaction Row (in Recent / View All list) ─────────────────────────────
export type TxRowProps = TransactionListRowProps;

/** Clickable transaction row backed by unified TransactionListRow. */
export function TxRow(props: TxRowProps) {
  return <TransactionListRow {...props} />;
}

const styles = StyleSheet.create({
  miniChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 48,
    paddingBottom: 2,
  },
  miniBar: {
    width: 6,
    borderRadius: 3,
    minHeight: 4,
  },
  actionBtnOuter: {
    alignItems: "center",
    flex: 1,
  },
  actionBtnInner: {
    alignItems: "center",
  },
  actionBtnCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  actionBtnLabel: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans-Medium",
    textAlign: "center",
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
  },
  txMeta: { flex: 1, gap: 3 },
  txTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  txTitle: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-SemiBold",
    flexShrink: 1,
  },
  txSub: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
  },
  txRight: { alignItems: "flex-end" },
  txAmount: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-Bold",
  },
});
