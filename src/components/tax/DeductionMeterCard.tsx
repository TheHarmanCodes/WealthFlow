import React from "react";
import { StyleSheet, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { formatCurrency } from "@/lib/currency";
import {
  SECTION_80CCD1B_CAP,
  SECTION_80C_CAP,
  SECTION_80D_CAP_SENIOR,
  SECTION_80D_CAP_UNDER_60,
} from "@/lib/tax-engine";

export interface DeductionMeterCardProps {
  used80C: number;
  used80D: number;
  usedNps: number;
  currency: string;
  isSenior80D?: boolean;
  sourceLabel?: string;
}

interface MeterRowProps {
  title: string;
  subtitle: string;
  used: number;
  cap: number;
  color: string;
  currency: string;
  isDark: boolean;
}

function MeterRow({
  title,
  subtitle,
  used,
  cap,
  color,
  currency,
  isDark,
}: MeterRowProps) {
  const safeUsed = Math.min(cap, Math.max(0, used));
  const remaining = Math.max(0, cap - safeUsed);
  const pct = cap > 0 ? Math.min(100, Math.round((safeUsed / cap) * 100)) : 0;
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const trackBg = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(0, 0, 0, 0.06)";

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text
            style={{ color: textPrimary }}
            className="text-[13px] font-jakarta-semibold"
          >
            {title}
          </Text>
          <Text
            style={{ color: textSecondary }}
            className="text-[11px] font-jakarta"
          >
            {subtitle}
          </Text>
        </View>

        <View className="items-end">
          <Text
            selectable
            style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
            className="text-[13px] font-jakarta-bold"
          >
            {formatCurrency(safeUsed, currency, { decimals: 0 })}
            <Text
              style={{ color: textSecondary }}
              className="text-[11px] font-jakarta-medium"
            >
              {" "}
              / {formatCurrency(cap, currency, { decimals: 0 })}
            </Text>
          </Text>
          <Text
            style={{
              color: remaining === 0 ? "#34C759" : textSecondary,
              fontVariant: ["tabular-nums"],
            }}
            className="text-[10px] font-jakarta-semibold"
          >
            {remaining === 0
              ? "Maxed out"
              : `${formatCurrency(remaining, currency, { decimals: 0 })} left`}
          </Text>
        </View>
      </View>

      <View
        style={{ backgroundColor: trackBg }}
        className="h-2 rounded-full overflow-hidden"
      >
        <View
          style={{
            width: `${pct > 0 ? Math.max(4, pct) : 0}%`,
            backgroundColor: color,
          }}
          className="h-full rounded-full"
        />
      </View>
    </View>
  );
}

/**
 * Tax-Saver Deduction Meter Card tracking Old Regime headroom across
 * Section 80C, Section 80D Health, and NPS 80CCD(1B).
 */
export function DeductionMeterCard({
  used80C,
  used80D,
  usedNps,
  currency,
  isSenior80D = false,
  sourceLabel,
}: DeductionMeterCardProps) {
  const isDark = useColorScheme() === "dark";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : "rgba(0, 0, 0, 0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";

  const cap80D = isSenior80D
    ? SECTION_80D_CAP_SENIOR
    : SECTION_80D_CAP_UNDER_60;

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: StyleSheet.hairlineWidth,
        borderCurve: "continuous",
      }}
      className="rounded-[24px] p-5 gap-4"
    >
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text
            style={{ color: textPrimary }}
            className="text-[16px] font-jakarta-bold tracking-[-0.2px]"
          >
            Tax-Saver Deduction Meter
          </Text>
          <Text
            style={{ color: textSecondary }}
            className="text-[12px] font-jakarta mt-0.5"
          >
            {sourceLabel ?? "Old Regime headroom across key sections"}
          </Text>
        </View>
        <View className="px-2.5 py-1 rounded-full bg-[#34C759]/12">
          <Text className="text-[11px] font-jakarta-bold text-[#34C759]">
            Old Regime
          </Text>
        </View>
      </View>

      <View className="gap-3.5">
        <MeterRow
          title="Section 80C"
          subtitle="PPF, ELSS, EPF, Life Insurance, Tuition"
          used={used80C}
          cap={SECTION_80C_CAP}
          color="#007AFF"
          currency={currency}
          isDark={isDark}
        />
        <MeterRow
          title="Section 80D Health"
          subtitle={`Medical insurance (${formatCurrency(SECTION_80D_CAP_UNDER_60, currency, { decimals: 0 })} / ${formatCurrency(SECTION_80D_CAP_SENIOR, currency, { decimals: 0 })} senior)`}
          used={used80D}
          cap={cap80D}
          color="#34C759"
          currency={currency}
          isDark={isDark}
        />
        <MeterRow
          title="NPS 80CCD(1B)"
          subtitle="Additional National Pension System Tier-I"
          used={usedNps}
          cap={SECTION_80CCD1B_CAP}
          color="#AF52DE"
          currency={currency}
          isDark={isDark}
        />
      </View>
    </View>
  );
}
