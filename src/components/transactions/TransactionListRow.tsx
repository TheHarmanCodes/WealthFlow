import { Paperclip } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { CategoryBadge } from "@/components/transactions/CategoryBadge";
import type { TransactionRecord } from "@/db/database";
import {
  getCategoryById,
  type CategoryMeta,
  type CustomCategoryRecord,
} from "@/lib/categories";
import { formatCurrency } from "@/lib/currency";
import { formatSmartTransactionDate } from "@/lib/format-date";

export interface TransactionListRowProps {
  tx: TransactionRecord;
  assetName?: string;
  currencyCode: string;
  includeTime: boolean;
  customCategories?: readonly CustomCategoryRecord[];
  categoryMetaOverride?: CategoryMeta;
  showInlineDate?: boolean;
  balancesHidden?: boolean;
  isDark: boolean;
  onPress: () => void;
}

const LIGHT_SPRINKLE_PARTICLES = [
  { top: "24%", left: "18%", size: 4, delay: 0, dx: -10, dy: -6 },
  { top: "68%", left: "26%", size: 3, delay: 20, dx: -6, dy: 8 },
  { top: "28%", left: "46%", size: 3.5, delay: 10, dx: 4, dy: -8 },
  { top: "72%", left: "58%", size: 4, delay: 30, dx: 8, dy: 6 },
  { top: "22%", left: "76%", size: 3, delay: 15, dx: 10, dy: -5 },
  { top: "66%", left: "84%", size: 3.5, delay: 25, dx: 7, dy: 7 },
] as const;

function SprinkleDot({
  top,
  left,
  size,
  dx,
  dy,
  trigger,
}: {
  top: `${number}%`;
  left: `${number}%`;
  size: number;
  dx: number;
  dy: number;
  trigger: SharedValue<number>;
}) {
  const animStyle = useAnimatedStyle(() => {
    const p = trigger.get();
    return {
      opacity: p > 0.01 ? (1 - p) * 0.65 : 0,
      transform: [
        { translateX: p * dx },
        { translateY: p * dy },
        { scale: 0.6 + p * 0.7 },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top,
          left,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "rgba(0, 122, 255, 0.55)",
        },
        animStyle,
      ]}
    />
  );
}

/**
 * Unified Apple-styled transaction row shared across Home, Stats, and View All.
 * - Light mode: clipped Android sparkle/sprinkle ripple + radial tint + micro-sprinkles.
 * - Dark mode: zero ripple/sparkle; crisp Reanimated press-scale (0.985) + #1C1C1E -> #2A2A2D highlight.
 */
export function TransactionListRow({
  tx,
  assetName,
  currencyCode,
  includeTime,
  customCategories = [],
  categoryMetaOverride,
  showInlineDate = true,
  balancesHidden = false,
  isDark,
  onPress,
}: TransactionListRowProps) {
  const [darkPressed, setDarkPressed] = useState(false);

  const isIncome = tx.type === "income";
  const amountColor = isIncome ? "#34C759" : isDark ? "#FF453A" : "#FF3B30";
  const category = useMemo(
    () =>
      categoryMetaOverride ??
      getCategoryById(tx.categoryId, tx.type, customCategories),
    [categoryMetaOverride, customCategories, tx.categoryId, tx.type],
  );
  const formattedAmount = formatCurrency(tx.amount, currencyCode);
  const showTime = includeTime || tx.hasExplicitTime;
  const dateLabel = formatSmartTransactionDate(tx.occurredAt, showTime);
  const timeOnlyLabel = useMemo(() => {
    const d = new Date(tx.occurredAt);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }, [tx.occurredAt]);
  const hasAttachments = tx.attachments.length > 0;

  const subtitleText = showInlineDate
    ? `${dateLabel}${assetName ? ` · ${assetName}` : ""}`
    : `${showTime && timeOnlyLabel ? timeOnlyLabel : category.label}${
        assetName ? ` · ${assetName}` : ""
      }`;

  // Dark mode tactile press animation
  const darkScale = useSharedValue(1);
  // Light mode soft radial tint + micro-sprinkles
  const lightTintOpacity = useSharedValue(0);
  const sprinkleProgress = useSharedValue(0);

  const darkContainerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: darkScale.get() }],
  }));

  const lightTintAnimStyle = useAnimatedStyle(() => ({
    opacity: lightTintOpacity.get(),
  }));

  const handlePressIn = () => {
    if (isDark) {
      setDarkPressed(true);
      darkScale.set(
        withTiming(0.985, {
          duration: 100,
          easing: Easing.out(Easing.quad),
        }),
      );
      return;
    }

    lightTintOpacity.set(withTiming(1, { duration: 100 }));
    sprinkleProgress.set(0);
    sprinkleProgress.set(
      withSequence(
        withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) }),
        withTiming(0, { duration: 0 }),
      ),
    );
  };

  const handlePressOut = () => {
    if (isDark) {
      setDarkPressed(false);
      darkScale.set(
        withTiming(1, {
          duration: 140,
          easing: Easing.out(Easing.quad),
        }),
      );
      return;
    }
    lightTintOpacity.set(withTiming(0, { duration: 180 }));
  };

  const rowSurfaceColor = isDark
    ? darkPressed
      ? "#2A2A2D"
      : "#1C1C1E"
    : "#FFFFFF";

  const rowBorderColor = isDark
    ? "rgba(255,255,255,0.08)"
    : "rgba(0,0,0,0.06)";

  return (
    <Animated.View
      style={[
        styles.clipOuter,
        {
          backgroundColor: rowSurfaceColor,
          borderColor: rowBorderColor,
        },
        isDark ? darkContainerAnimStyle : undefined,
      ]}
    >
      {/* Light mode soft press tint + micro-sprinkles clipped to rounded-[20px] */}
      {!isDark && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.lightTintOverlay,
              lightTintAnimStyle,
            ]}
          />
          {LIGHT_SPRINKLE_PARTICLES.map((particle, idx) => (
            <SprinkleDot
              key={idx}
              top={particle.top}
              left={particle.left}
              size={particle.size}
              dx={particle.dx}
              dy={particle.dy}
              trigger={sprinkleProgress}
            />
          ))}
        </>
      )}

      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        android_ripple={
          isDark
            ? undefined
            : {
                color: "rgba(0, 0, 0, 0.08)",
                foreground: true,
              }
        }
        accessibilityRole="button"
        accessibilityLabel={
          balancesHidden
            ? `${tx.title}, amount hidden`
            : `${tx.title} ${isIncome ? "+" : "-"}${formattedAmount}`
        }
        style={styles.rowInner}
      >
        <CategoryBadge category={category} size={42} borderRadius={14} />

        <View style={styles.txMeta}>
          <View style={styles.txTitleRow}>
            <Text
              style={[
                styles.txTitle,
                { color: isDark ? "#FFFFFF" : "#000000" },
              ]}
              numberOfLines={1}
            >
              {tx.title}
            </Text>
            {hasAttachments && (
              <Paperclip
                size={12}
                color={isDark ? "#8E8E93" : "#6E6E73"}
                strokeWidth={2.2}
              />
            )}
          </View>
          <Text
            style={[
              styles.txSub,
              {
                color: isDark ? "rgba(255,255,255,0.52)" : "rgba(0,0,0,0.50)",
              },
            ]}
            numberOfLines={1}
          >
            {subtitleText}
          </Text>
        </View>

        <View style={styles.txRight}>
          <Text
            style={[
              styles.txAmount,
              {
                color: balancesHidden
                  ? isDark
                    ? "#8E8E93"
                    : "#6E6E73"
                  : amountColor,
                fontVariant: ["tabular-nums"],
              },
            ]}
          >
            {balancesHidden
              ? "••••"
              : `${isIncome ? "+" : "-"}${formattedAmount}`}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clipOuter: {
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: 1,
    overflow: "hidden",
  },
  rowInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  lightTintOverlay: {
    backgroundColor: "rgba(0, 122, 255, 0.055)",
  },
  txMeta: {
    flex: 1,
    gap: 3,
  },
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
  txRight: {
    alignItems: "flex-end",
  },
  txAmount: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.3,
  },
});
