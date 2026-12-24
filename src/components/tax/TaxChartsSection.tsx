import React, { useMemo } from "react";
import {
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { useTypography } from "@/lib/font-preference-context";
import {
  BarChart,
  PieChart,
  type barDataItem,
  type pieDataItem,
} from "react-native-gifted-charts";
import { formatCurrency, getCurrencySymbol } from "@/lib/currency";
import type { RegimeTaxResult, SalaryComparisonResult } from "@/lib/tax-engine";

export interface TaxChartsSectionProps {
  comparison: SalaryComparisonResult;
  activeRegimeResult: RegimeTaxResult;
}

function formatCompactAxis(value: number, symbol: string, isInr: boolean): string {
  const abs = Math.abs(value);
  if (abs === 0) return `${symbol}0`;
  if (isInr) {
    if (abs >= 100_000) {
      const l = abs / 100_000;
      return `${symbol}${l % 1 === 0 ? l.toFixed(0) : l.toFixed(1)}L`;
    }
    if (abs >= 1_000) {
      const k = abs / 1_000;
      return `${symbol}${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
    }
    return `${symbol}${Math.round(abs)}`;
  }
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${symbol}${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    const k = abs / 1_000;
    return `${symbol}${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
  }
  return `${symbol}${Math.round(abs)}`;
}

/**
 * Renders the Grouped Bar Chart (New vs Old Regime Tax) and Take-Home Donut Chart
 * using react-native-gifted-charts.
 */
export function TaxChartsSection({
  comparison,
  activeRegimeResult,
}: TaxChartsSectionProps) {
  const isDark = useColorScheme() === "dark";
  const { width: windowWidth } = useWindowDimensions();
  const { getChartLabelStyle } = useTypography();

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : "rgba(0, 0, 0, 0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const ruleColor = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(0, 0, 0, 0.06)";
  const axisColor = isDark ? "#98989D" : "#6E6E73";
  const barLabelStyle = useMemo(
    () => getChartLabelStyle({ size: 11, weight: "medium", color: axisColor }),
    [axisColor, getChartLabelStyle],
  );
  const yAxisLabelStyle = useMemo(
    () => getChartLabelStyle({ size: 10, weight: "medium", color: axisColor }),
    [axisColor, getChartLabelStyle],
  );

  const { currency, isInrMode, newRegime, oldRegime } = comparison;
  const symbol = getCurrencySymbol(currency);
  const chartWidth = Math.max(210, windowWidth - 116);

  const groupedBarData = useMemo<barDataItem[]>(() => {
    if (!isInrMode && comparison.customRegime) {
      return [
        {
          value: comparison.customRegime.netTakeHome,
          label: "Net Pay",
          labelWidth: 74,
          labelTextStyle: barLabelStyle,
          frontColor: "#34C759",
          barBorderTopLeftRadius: 8,
          barBorderTopRightRadius: 8,
          spacing: 32,
        },
        {
          value: comparison.customRegime.totalTax,
          label: "Tax",
          labelWidth: 74,
          labelTextStyle: barLabelStyle,
          frontColor: "#007AFF",
          barBorderTopLeftRadius: 8,
          barBorderTopRightRadius: 8,
        },
      ];
    }

    return [
      {
        value: newRegime.totalTax,
        label: "New Regime",
        labelWidth: 96,
        labelTextStyle: barLabelStyle,
        frontColor: "#007AFF",
        barBorderTopLeftRadius: 8,
        barBorderTopRightRadius: 8,
        spacing: 10,
      },
      {
        value: newRegime.netTakeHome,
        frontColor: "rgba(0, 122, 255, 0.25)",
        barBorderTopLeftRadius: 8,
        barBorderTopRightRadius: 8,
        spacing: 34,
      },
      {
        value: oldRegime.totalTax,
        label: "Old Regime",
        labelWidth: 96,
        labelTextStyle: barLabelStyle,
        frontColor: "#AF52DE",
        barBorderTopLeftRadius: 8,
        barBorderTopRightRadius: 8,
        spacing: 10,
      },
      {
        value: oldRegime.netTakeHome,
        frontColor: "rgba(175, 82, 222, 0.25)",
        barBorderTopLeftRadius: 8,
        barBorderTopRightRadius: 8,
      },
    ];
  }, [barLabelStyle, comparison.customRegime, isInrMode, newRegime, oldRegime]);

  const hasChartIncome = comparison.grossTotalIncome > 0;

  const pieSlices = useMemo<pieDataItem[]>(() => {
    const netVal = Math.max(0, activeRegimeResult.netTakeHome);
    const taxVal = Math.max(0, activeRegimeResult.totalTax);
    const dedVal = Math.max(0, activeRegimeResult.totalDeductions);

    const items: pieDataItem[] = [];
    if (netVal > 0) {
      items.push({ value: netVal, color: "#34C759" });
    }
    if (taxVal > 0) {
      items.push({ value: taxVal, color: "#FF3B30" });
    }
    if (dedVal > 0) {
      items.push({ value: dedVal, color: "#007AFF" });
    }
    if (items.length === 0) {
      items.push({ value: 1, color: ruleColor });
    }
    return items;
  }, [activeRegimeResult, ruleColor]);

  const activeRegimeName =
    activeRegimeResult.regime === "new"
      ? "New Regime"
      : activeRegimeResult.regime === "old"
        ? "Old Regime"
        : "Custom Rate";

  return (
    <View className="gap-5">
      {/* 1. Grouped Bar Chart Card */}
      <View
        style={{
          backgroundColor: cardBg,
          borderColor,
          borderWidth: StyleSheet.hairlineWidth,
          borderCurve: "continuous",
        }}
        className="rounded-[24px] p-5 gap-3.5"
      >
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-1">
            <Text
              style={{ color: textPrimary }}
              className="text-[16px] font-jakarta-bold tracking-[-0.2px]"
            >
              {isInrMode ? "New vs. Old Regime" : "Tax & Net Breakdown"}
            </Text>
            <Text
              style={{ color: textSecondary }}
              className="text-[12px] font-jakarta mt-0.5"
            >
              {isInrMode
                ? "Total annual tax vs. net take-home pay"
                : "Estimated flat tax vs. net take-home"}
            </Text>
          </View>
        </View>

        {isInrMode && (
          <View className="flex-row items-center flex-wrap gap-3">
            <View className="flex-row items-center gap-1.5">
              <View className="w-2.5 h-2.5 rounded-full bg-[#007AFF]" />
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                New Tax
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <View className="w-2.5 h-2.5 rounded-full bg-[#AF52DE]" />
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                Old Tax
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <View className="w-2.5 h-2.5 rounded-full bg-[#007AFF]/30" />
              <Text
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-semibold"
              >
                Take-Home
              </Text>
            </View>
          </View>
        )}

        {!hasChartIncome ? (
          <View className="h-[148px] rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] items-center justify-center">
            <Text
              style={{ color: textSecondary }}
              className="text-[13px] font-jakarta-medium"
            >
              Enter income to compare regime tax & take-home
            </Text>
          </View>
        ) : (
          <View className="overflow-hidden pt-1">
            <BarChart
              key={`tax_bar_${comparison.grossTotalIncome}_${newRegime.totalTax}_${oldRegime.totalTax}_${chartWidth}`}
              data={groupedBarData}
              width={chartWidth}
              height={160}
              barWidth={isInrMode ? 28 : 42}
              initialSpacing={24}
              endSpacing={20}
              noOfSections={4}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor={ruleColor}
              rulesColor={ruleColor}
              rulesType="solid"
              yAxisTextStyle={yAxisLabelStyle}
              formatYLabel={(lbl) =>
                formatCompactAxis(Number(lbl) || 0, symbol, isInrMode)
              }
              isAnimated
              animationDuration={280}
            />
          </View>
        )}
      </View>

      {/* 2. Take-Home Donut Chart Card */}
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
              Take-Home Breakdown
            </Text>
            <Text
              style={{ color: textSecondary }}
              className="text-[12px] font-jakarta mt-0.5"
            >
              Based on {activeRegimeName}
            </Text>
          </View>
          <View className="px-2.5 py-1 rounded-full bg-[#34C759]/12">
            <Text
              style={{ fontVariant: ["tabular-nums"] }}
              className="text-[11px] font-jakarta-bold text-[#34C759]"
            >
              {activeRegimeResult.effectiveRatePct.toFixed(1)}% eff.
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-4">
          <PieChart
            data={pieSlices}
            donut
            radius={62}
            innerRadius={42}
            innerCircleColor={cardBg}
            centerLabelComponent={() => (
              <View className="items-center justify-center px-1">
                <Text
                  style={{ color: textSecondary }}
                  className="text-[10px] font-jakarta-semibold uppercase"
                >
                  In-Hand
                </Text>
                <Text
                  numberOfLines={1}
                  fit
                  fitContainerWidth={76}
                  style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                  className="text-[12px] font-jakarta-bold mt-0.5"
                >
                  {formatCurrency(activeRegimeResult.netTakeHome, currency, {
                    compact: true,
                  })}
                </Text>
              </View>
            )}
          />

          <View className="flex-1 gap-2.5">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2 flex-1">
                <View className="w-2.5 h-2.5 rounded-full bg-[#34C759]" />
                <Text
                  numberOfLines={1}
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-medium flex-1"
                >
                  Net In-Hand Pay
                </Text>
              </View>
              <Text
                selectable
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[13px] font-jakarta-bold"
              >
                {formatCurrency(activeRegimeResult.netTakeHome, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>

            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2 flex-1">
                <View className="w-2.5 h-2.5 rounded-full bg-[#FF3B30]" />
                <Text
                  numberOfLines={1}
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-medium flex-1"
                >
                  Income Tax + Cess
                </Text>
              </View>
              <Text
                selectable
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[13px] font-jakarta-bold"
              >
                {formatCurrency(activeRegimeResult.totalTax, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>

            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2 flex-1">
                <View className="w-2.5 h-2.5 rounded-full bg-[#007AFF]" />
                <Text
                  numberOfLines={1}
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-medium flex-1"
                >
                  Exempt Deductions
                </Text>
              </View>
              <Text
                selectable
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[13px] font-jakarta-bold"
              >
                {formatCurrency(activeRegimeResult.totalDeductions, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
