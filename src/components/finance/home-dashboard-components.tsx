import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { CategoryIconBadge } from "@/components/ui/badge";
import {
  formatCurrency,
  formatTransactionDate,
  type MockTransaction,
} from "@/constants/mock-transactions";

// ── Mini Bar Chart ─────────────────────────────────────────────────────────────
const BAR_DATA = [42, 65, 50, 78, 55, 90, 68]; // mock weekly heights %

/** Compact weekly spark-bar chart for the Balance card. */
export function MiniBarChart({ isDark }: { isDark: boolean }) {
  const barColor = isDark ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.65)";
  return (
    <View style={styles.miniChart}>
      {BAR_DATA.map((h, i) => (
        <View
          key={i}
          style={[
            styles.miniBar,
            {
              height: `${h}%` as `${number}%`,
              backgroundColor: barColor,
              opacity: i === BAR_DATA.length - 1 ? 1 : 0.5 + i * 0.08,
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
      <Animated.View style={animStyle}>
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

// ── Cashflow Segmented Tick Strip ─────────────────────────────────────────────
const TICK_COUNT = 22;
const TICK_INDICES = Array.from({ length: TICK_COUNT }, (_, i) => i);

/** Segmented vertical tick strip used in the Cashflow breakdown columns. */
export function CashflowTicks({ color }: { color: string }) {
  return (
    <View style={styles.cfTicksRow}>
      {TICK_INDICES.map((i) => (
        <View
          key={i}
          style={[styles.cfTick, { backgroundColor: color }]}
        />
      ))}
    </View>
  );
}

// ── Transaction Row (in Recent list) ──────────────────────────────────────────
export interface TxRowProps {
  tx: MockTransaction;
  isDark: boolean;
  onPress: () => void;
}

/** Clickable recent-transaction row for the Home dashboard. */
export function TxRow({ tx, isDark, onPress }: TxRowProps) {
  const { dollars, cents, sign } = formatCurrency(tx.amount);
  const isIncome = tx.type === "income";
  const amountColor = isIncome ? "#30D158" : isDark ? "#FF453A" : "#FF3B30";

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const Icon = tx.Icon;

  return (
    <Pressable
      onPressIn={() => scale.set(withTiming(0.98, { duration: 70 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 150 }))}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tx.merchant} ${sign}${dollars}${cents}`}
    >
      <Animated.View
        style={[
          styles.txRow,
          {
            backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
            borderColor: isDark
              ? "rgba(255,255,255,0.07)"
              : "rgba(0,0,0,0.06)",
          },
          animStyle,
        ]}
      >
        <CategoryIconBadge
          icon={
            <Icon
              size={18}
              color={isIncome ? "#30D158" : isDark ? "#FFFFFF" : "#1C1C1E"}
            />
          }
          theme={tx.categoryTheme}
          size={42}
        />
        <View style={styles.txMeta}>
          <Text
            style={[
              styles.txTitle,
              { color: isDark ? "#FFFFFF" : "#000000" },
            ]}
            numberOfLines={1}
          >
            {tx.merchant}
          </Text>
          <Text
            style={[
              styles.txSub,
              { color: isDark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.45)" },
            ]}
          >
            {formatTransactionDate(tx.date)} · {tx.category}
          </Text>
        </View>
        <View style={styles.txRight}>
          <Text style={[styles.txAmount, { color: amountColor }]}>
            {isIncome ? "+" : "-"}
            {dollars}
            <Text style={[styles.txCents, { color: amountColor }]}>{cents}</Text>
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ── Transaction Detail Sheet ───────────────────────────────────────────────────
export interface TxDetailProps {
  tx: MockTransaction;
  isDark: boolean;
}

/** Transaction detail body rendered inside the bottom sheet. */
export function TxDetail({ tx, isDark }: TxDetailProps) {
  const { dollars, cents } = formatCurrency(tx.amount);
  const isIncome = tx.type === "income";
  const amountColor = isIncome ? "#30D158" : isDark ? "#FF453A" : "#FF3B30";
  const labelColor = isDark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.45)";
  const valueColor = isDark ? "#FFFFFF" : "#000000";
  const dividerColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
  const Icon = tx.Icon;

  const rows: { label: string; value: string }[] = [
    { label: "Date & Time", value: formatTransactionDate(tx.date, true) },
    { label: "Category", value: tx.category },
    { label: "Payment Method", value: tx.paymentMethod },
    {
      label: "Status",
      value: tx.status.charAt(0).toUpperCase() + tx.status.slice(1),
    },
    ...(tx.notes ? [{ label: "Notes", value: tx.notes }] : []),
  ];

  return (
    <View style={styles.detailRoot}>
      {/* Amount hero */}
      <View style={styles.detailHero}>
        <CategoryIconBadge
          icon={
            <Icon
              size={22}
              color={isIncome ? "#30D158" : isDark ? "#FFFFFF" : "#1C1C1E"}
            />
          }
          theme={tx.categoryTheme}
          size={52}
        />
        <View style={styles.detailHeroText}>
          <Text style={[styles.detailMerchant, { color: valueColor }]}>
            {tx.merchant}
          </Text>
          <Text style={[styles.detailAmount, { color: amountColor }]}>
            {isIncome ? "+" : "-"}
            {dollars}
            <Text style={[styles.detailCents, { color: amountColor }]}>
              {cents}
            </Text>
          </Text>
        </View>
      </View>

      {/* Info rows */}
      <View
        style={[
          styles.detailCard,
          { backgroundColor: isDark ? "#1C1C1E" : "#F5F5F7" },
        ]}
      >
        {rows.map((row, i) => (
          <View key={row.label}>
            {i > 0 && (
              <View
                style={[styles.detailDivider, { backgroundColor: dividerColor }]}
              />
            )}
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: labelColor }]}>
                {row.label}
              </Text>
              <Text
                style={[styles.detailValue, { color: valueColor }]}
                numberOfLines={2}
              >
                {row.value}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Mini chart
  miniChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 52,
    paddingBottom: 2,
  },
  miniBar: {
    width: 6,
    borderRadius: 3,
    minHeight: 4,
  },

  // Quick actions
  actionBtnOuter: {
    alignItems: "center",
    flex: 1,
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

  // Cashflow ticks
  cfTicksRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 14,
  },
  cfTick: {
    width: 2.5,
    height: 14,
    borderRadius: 1.5,
  },

  // Transaction row
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  txMeta: { flex: 1, gap: 2 },
  txTitle: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-SemiBold",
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
  txCents: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-SemiBold",
  },

  // Transaction detail sheet
  detailRoot: { paddingBottom: 24 },
  detailHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },
  detailHeroText: { flex: 1 },
  detailMerchant: {
    fontSize: 20,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  detailAmount: {
    fontSize: 28,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.8,
  },
  detailCents: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  detailCard: {
    marginHorizontal: 20,
    borderRadius: 16,
    overflow: "hidden",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  detailLabel: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Medium",
  },
  detailValue: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-SemiBold",
    textAlign: "right",
    maxWidth: "55%",
  },
  detailDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
});
