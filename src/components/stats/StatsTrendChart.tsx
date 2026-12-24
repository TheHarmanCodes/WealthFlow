import { HapticsController as Haptics } from "@/utils/haptics";
import { Maximize2, X } from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  type TextStyle,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { useTypography } from "@/lib/font-preference-context";
import {
  BarChart,
  LineChart,
  type barDataItem,
  type lineDataItem,
} from "react-native-gifted-charts";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import type { StatsTrendPoint, StatsTypeFilter } from "@/db/database";
import { formatCurrency, getCurrencySymbol } from "@/lib/currency";

type ChartMode = "expense" | "in_out" | "trend";

export interface StatsTrendChartProps {
  points: StatsTrendPoint[];
  granularity: "daily" | "monthly";
  periodLabel?: string;
  typeFilter?: StatsTypeFilter;
  currency: string;
  balancesHidden?: boolean;
  defaultMode?: ChartMode;
}

interface SelectedBucket {
  dateKey: string;
  series: "expense" | "income";
}

function formatCompactYAxis(value: number, symbol: string): string {
  const abs = Math.abs(value);
  if (abs === 0) return `${symbol}0`;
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

function computeChartMetrics(
  availableWidth: number,
  bucketCount: number,
  mode: ChartMode,
  isFullscreen: boolean,
) {
  const n = Math.max(1, bucketCount);
  const initialSpacing = 14;
  const endSpacing = 16;
  // Reserve ~42px for Y-axis + initial/end padding so rightmost labels never clip
  const usableWidth = Math.max(140, availableWidth - 46 - initialSpacing - endSpacing);

  if (mode === "in_out") {
    const minSlot = isFullscreen ? 34 : 26;
    const slot = Math.max(minSlot, Math.floor(usableWidth / n));
    const innerGap = slot >= 34 ? 4 : 2;
    const groupGap = Math.max(isFullscreen ? 12 : 8, Math.floor(slot * 0.34));
    const barWidth = Math.min(
      isFullscreen ? 20 : 14,
      Math.max(5, Math.floor((slot - innerGap - groupGap) / 2)),
    );
    return {
      initialSpacing,
      endSpacing,
      barWidth,
      innerGap,
      spacing: Math.max(isFullscreen ? 12 : 8, slot - barWidth * 2 - innerGap),
      lineSpacing: Math.max(24, Math.floor(usableWidth / Math.max(1, n - 1))),
    };
  }

  const minSlot = isFullscreen ? 24 : 16;
  const slot = Math.max(minSlot, Math.floor(usableWidth / n));
  const barWidth = Math.min(
    isFullscreen ? 34 : 26,
    Math.max(7, Math.floor(slot * 0.54)),
  );
  const spacing = Math.max(6, slot - barWidth);
  const lineSpacing = Math.max(
    isFullscreen ? 26 : 18,
    Math.floor(usableWidth / Math.max(1, n - 1)),
  );

  return {
    initialSpacing,
    endSpacing,
    barWidth,
    innerGap: 4,
    spacing,
    lineSpacing,
  };
}

function buildChartDatasets({
  points,
  mode,
  primarySeries,
  labelInterval,
  labelTextStyle,
  barWidth,
  spacing,
  innerGap,
  onSelectBucket,
}: {
  points: StatsTrendPoint[];
  mode: ChartMode;
  primarySeries: "expense" | "income";
  labelInterval: number;
  labelTextStyle: TextStyle;
  barWidth: number;
  spacing: number;
  innerGap: number;
  onSelectBucket: (bucket: SelectedBucket) => void;
}): { barData: barDataItem[]; lineData: lineDataItem[] } {
  const isIncomePrimary = primarySeries === "income";
  const primaryColor = isIncomePrimary ? "#34C759" : "#007AFF";

  if (mode === "trend") {
    const lineData: lineDataItem[] = points.map((pt, idx) => {
      const showLabel = idx % labelInterval === 0 || idx === points.length - 1;
      const val = isIncomePrimary ? pt.income : pt.expense;
      return {
        value: val,
        label: showLabel ? pt.label : "",
        labelTextStyle,
        dataPointColor: primaryColor,
        onPress: () => {
          Haptics.selectionAsync().catch(() => {});
          onSelectBucket({
            dateKey: pt.dateKey,
            series: primarySeries,
          });
        },
      };
    });
    return { barData: [], lineData };
  }

  if (mode === "in_out") {
    const grouped: barDataItem[] = [];
    points.forEach((pt, idx) => {
      const showLabel = idx % labelInterval === 0 || idx === points.length - 1;
      grouped.push({
        value: pt.income,
        label: showLabel ? pt.label : "",
        spacing: innerGap,
        labelWidth: Math.max(30, barWidth * 2 + innerGap + 8),
        labelTextStyle,
        frontColor: "#34C759",
        barBorderTopLeftRadius: 6,
        barBorderTopRightRadius: 6,
        onPress: () => {
          Haptics.selectionAsync().catch(() => {});
          onSelectBucket({
            dateKey: pt.dateKey,
            series: "income",
          });
        },
      });
      grouped.push({
        value: pt.expense,
        frontColor: "#007AFF",
        spacing,
        barBorderTopLeftRadius: 6,
        barBorderTopRightRadius: 6,
        onPress: () => {
          Haptics.selectionAsync().catch(() => {});
          onSelectBucket({
            dateKey: pt.dateKey,
            series: "expense",
          });
        },
      });
    });
    return { barData: grouped, lineData: [] };
  }

  const singleBars: barDataItem[] = points.map((pt, idx) => {
    const showLabel = idx % labelInterval === 0 || idx === points.length - 1;
    const val = isIncomePrimary ? pt.income : pt.expense;
    return {
      value: val,
      label: showLabel ? pt.label : "",
      labelWidth: Math.max(34, barWidth + spacing),
      labelTextStyle,
      frontColor: primaryColor,
      barBorderTopLeftRadius: 6,
      barBorderTopRightRadius: 6,
      onPress: () => {
        Haptics.selectionAsync().catch(() => {});
        onSelectBucket({
          dateKey: pt.dateKey,
          series: primarySeries,
        });
      },
    };
  });

  return { barData: singleBars, lineData: [] };
}

export function StatsTrendChart({
  points,
  granularity,
  periodLabel,
  typeFilter = "all",
  currency,
  balancesHidden = false,
  defaultMode = "expense",
}: StatsTrendChartProps) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { getChartLabelStyle } = useTypography();

  const [mode, setMode] = useState<ChartMode>(defaultMode);
  const [selectedBucket, setSelectedBucket] = useState<SelectedBucket | null>(
    null,
  );
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  useSystemBarSyncOnVisibility(fullscreenOpen);

  const isIncomeOnly = typeFilter === "income";
  const primarySeries: "expense" | "income" = isIncomeOnly
    ? "income"
    : "expense";
  const primaryColor = isIncomeOnly ? "#34C759" : "#007AFF";
  const primaryFillStart = isIncomeOnly
    ? "rgba(52, 199, 89, 0.28)"
    : "rgba(0, 122, 255, 0.28)";
  const primaryFillEnd = isIncomeOnly
    ? "rgba(52, 199, 89, 0.01)"
    : "rgba(0, 122, 255, 0.01)";

  const effectiveMode: ChartMode =
    isIncomeOnly && mode === "in_out" ? "expense" : mode;

  const availableTabs = useMemo(() => {
    if (isIncomeOnly) {
      return [
        { key: "expense" as const, label: "Income" },
        { key: "trend" as const, label: "Trend" },
      ];
    }
    return [
      { key: "expense" as const, label: "Expense" },
      { key: "in_out" as const, label: "In vs Out" },
      { key: "trend" as const, label: "Trend" },
    ];
  }, [isIncomeOnly]);

  const selectedCallout = useMemo(() => {
    if (!selectedBucket) return null;
    if (typeFilter === "income" && selectedBucket.series === "expense") {
      return null;
    }
    if (typeFilter === "expense" && selectedBucket.series === "income") {
      return null;
    }
    const pt = points.find((p) => p.dateKey === selectedBucket.dateKey);
    if (!pt) return null;
    const isInc = selectedBucket.series === "income";
    const amount = isInc ? pt.income : pt.expense;
    return {
      label: `${pt.fullLabel} · ${isInc ? "Income" : "Expense"}`,
      valueText: balancesHidden ? "••••" : formatCurrency(amount, currency),
      color: isInc ? "#34C759" : "#007AFF",
    };
  }, [balancesHidden, currency, points, selectedBucket, typeFilter]);

  const symbol = getCurrencySymbol(currency);
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const ruleColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const axisColor = isDark ? "#98989D" : "#6E6E73";
  const segBg = isDark ? "rgba(255,255,255,0.08)" : "#F2F2F7";
  const segActiveBg = isDark ? "#2C2C2E" : "#FFFFFF";
  const portraitAxisTextStyle = useMemo(
    () => getChartLabelStyle({ size: 10, weight: "medium", color: axisColor }),
    [axisColor, getChartLabelStyle],
  );
  const fsAxisTextStyle = useMemo(
    () => getChartLabelStyle({ size: 11, weight: "medium", color: axisColor }),
    [axisColor, getChartLabelStyle],
  );

  // Card inner plot width: screenWidth - 40 (outer margin) - 36 (card padding) - 24 (safety)
  const portraitChartWidth = Math.max(220, windowWidth - 102);

  const hasActivity = useMemo(
    () => points.some((p) => p.expense > 0 || p.income > 0),
    [points],
  );

  const portraitLabelInterval = useMemo(() => {
    if (points.length <= 8) return 1;
    if (points.length <= 15) return 2;
    if (points.length <= 25) return 4;
    return 6;
  }, [points.length]);

  const portraitMetrics = useMemo(
    () =>
      computeChartMetrics(
        portraitChartWidth,
        points.length,
        effectiveMode,
        false,
      ),
    [effectiveMode, points.length, portraitChartWidth],
  );

  const portraitDatasets = useMemo(
    () =>
      buildChartDatasets({
        points,
        mode: effectiveMode,
        primarySeries,
        labelInterval: portraitLabelInterval,
        labelTextStyle: portraitAxisTextStyle,
        barWidth: portraitMetrics.barWidth,
        spacing: portraitMetrics.spacing,
        innerGap: portraitMetrics.innerGap,
        onSelectBucket: setSelectedBucket,
      }),
    [
      effectiveMode,
      points,
      portraitAxisTextStyle,
      portraitLabelInterval,
      portraitMetrics,
      primarySeries,
    ],
  );

  // Fullscreen rotated dimensions: swap screen height & width
  const rotatedWidth = windowHeight;
  const rotatedHeight = windowWidth;
  const fsPadLeft = Math.max(insets.top, 20);
  const fsPadRight = Math.max(insets.bottom, 20);
  const fsPadTop = Math.max(insets.right, 16);
  const fsPadBottom = Math.max(insets.left, 16);
  const fsChartWidth = Math.max(
    320,
    rotatedWidth - fsPadLeft - fsPadRight - 64,
  );
  const fsChartHeight = Math.max(
    140,
    rotatedHeight - fsPadTop - fsPadBottom - 118,
  );

  const fsLabelInterval = useMemo(() => {
    if (points.length <= 16) return 1;
    if (points.length <= 32) return 2;
    return 4;
  }, [points.length]);

  const fsMetrics = useMemo(
    () => computeChartMetrics(fsChartWidth, points.length, effectiveMode, true),
    [effectiveMode, fsChartWidth, points.length],
  );

  const fsDatasets = useMemo(
    () =>
      buildChartDatasets({
        points,
        mode: effectiveMode,
        primarySeries,
        labelInterval: fsLabelInterval,
        labelTextStyle: fsAxisTextStyle,
        barWidth: fsMetrics.barWidth,
        spacing: fsMetrics.spacing,
        innerGap: fsMetrics.innerGap,
        onSelectBucket: setSelectedBucket,
      }),
    [
      effectiveMode,
      fsAxisTextStyle,
      fsLabelInterval,
      fsMetrics,
      points,
      primarySeries,
    ],
  );

  const handleSwitchMode = (nextMode: ChartMode) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedBucket(null);
    setMode(nextMode);
  };

  return (
    <>
      <View
        style={{
          backgroundColor: cardBg,
          borderColor,
          borderWidth: 1,
          borderCurve: "continuous",
        }}
        className="rounded-[24px] p-[18px] mb-4"
      >
        {/* Top Row: Title + Circular Expand Button */}
        <View className="flex-row items-center justify-between gap-2 mb-3">
          <View className="flex-1">
            <Text
              style={{ color: textPrimary }}
              className="text-[16px] font-jakarta-bold tracking-[-0.2px]"
            >
              Cashflow Trend
            </Text>
            <Text
              style={{ color: textSecondary }}
              className="text-[12px] font-jakarta mt-0.5"
            >
              {granularity === "daily" ? "Daily breakdown" : "Monthly breakdown"}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
              setFullscreenOpen(true);
            }}
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.08)"
                : "#F2F2F7",
              borderColor: isDark
                ? "rgba(255,255,255,0.12)"
                : "rgba(0,0,0,0.06)",
              borderWidth: 1,
            }}
            className="w-9 h-9 rounded-full items-center justify-center active:opacity-75"
            accessibilityRole="button"
            accessibilityLabel="Expand chart fullscreen"
          >
            <Maximize2 size={15} color={textPrimary} strokeWidth={2.2} />
          </Pressable>
        </View>

        {/* Segmented Control */}
        <View
          style={{ backgroundColor: segBg, borderCurve: "continuous" }}
          className="flex-row items-center p-[3px] rounded-xl mb-3"
        >
          {availableTabs.map((tab) => {
            const active = effectiveMode === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => handleSwitchMode(tab.key)}
                style={
                  active
                    ? { backgroundColor: segActiveBg, borderCurve: "continuous" }
                    : undefined
                }
                className="flex-1 py-1.5 rounded-[9px] items-center"
                accessibilityRole="button"
              >
                <Text
                  style={{ color: active ? textPrimary : textSecondary }}
                  className="text-[12px] font-jakarta-semibold"
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Legend & Floating Selected Value Callout Pill */}
        <View className="flex-row items-center justify-between mb-3 min-h-[28px] gap-2">
          <View className="flex-row items-center gap-3">
            {(effectiveMode === "in_out" || isIncomeOnly) && (
              <View className="flex-row items-center gap-1.5">
                <View className="w-2.5 h-2.5 rounded-full bg-[#34C759]" />
                <Text
                  style={{ color: textSecondary }}
                  className="text-[11px] font-jakarta-semibold"
                >
                  Income
                </Text>
              </View>
            )}
            {!isIncomeOnly && (
              <View className="flex-row items-center gap-1.5">
                <View className="w-2.5 h-2.5 rounded-full bg-[#007AFF]" />
                <Text
                  style={{ color: textSecondary }}
                  className="text-[11px] font-jakarta-semibold"
                >
                  Expense
                </Text>
              </View>
            )}
          </View>

          {selectedCallout ? (
            <View
              style={{
                backgroundColor: isDark
                  ? "rgba(0,122,255,0.18)"
                  : "rgba(0,122,255,0.10)",
                borderColor: "rgba(0,122,255,0.28)",
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="flex-row items-center gap-2 px-2.5 py-1 rounded-full"
            >
              <View
                style={{ backgroundColor: selectedCallout.color }}
                className="w-2 h-2 rounded-full"
              />
              <Text
                numberOfLines={1}
                style={{ color: textSecondary }}
                className="text-[11px] font-jakarta-medium max-w-[125px]"
              >
                {selectedCallout.label}
              </Text>
              <Text
                style={{
                  color: textPrimary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[11px] font-jakarta-bold"
              >
                {selectedCallout.valueText}
              </Text>
            </View>
          ) : (
            <Text
              style={{ color: textSecondary }}
              className="text-[11px] font-jakarta"
            >
              Tap {effectiveMode === "trend" ? "or scrub chart" : "bars to inspect"}
            </Text>
          )}
        </View>

        {/* Portrait Chart Canvas */}
        {!hasActivity ? (
          <View className="h-[156px] items-center justify-center rounded-2xl bg-black/[0.02] dark:bg-white/[0.03]">
            <Text
              style={{ color: textSecondary }}
              className="text-[13px] font-jakarta-medium"
            >
              No cashflow activity recorded for this filter.
            </Text>
          </View>
        ) : effectiveMode === "trend" ? (
          <View className="overflow-hidden pt-2">
            <LineChart
              data={portraitDatasets.lineData}
              width={portraitChartWidth}
              height={165}
              spacing={portraitMetrics.lineSpacing}
              initialSpacing={portraitMetrics.initialSpacing}
              endSpacing={portraitMetrics.endSpacing}
              color={primaryColor}
              thickness={2.6}
              areaChart
              curved
              startFillColor={primaryFillStart}
              endFillColor={primaryFillEnd}
              dataPointsRadius={points.length > 20 ? 2.5 : 4}
              dataPointsColor={primaryColor}
              noOfSections={4}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor={ruleColor}
              rulesColor={ruleColor}
              yAxisTextStyle={portraitAxisTextStyle}
              formatYLabel={(lbl) =>
                balancesHidden
                  ? "••"
                  : formatCompactYAxis(Number(lbl) || 0, symbol)
              }
              isAnimated
              animationDuration={320}
              pointerConfig={{
                pointerStripHeight: 145,
                pointerStripColor: ruleColor,
                pointerStripWidth: 1.5,
                pointerColor: primaryColor,
                radius: 5,
                pointerLabelWidth: 120,
                pointerLabelHeight: 46,
                autoAdjustPointerLabelPosition: true,
                pointerLabelComponent: (items: lineDataItem[]) => {
                  const pt = items[0];
                  if (!pt) return null;
                  return (
                    <View
                      style={{
                        backgroundColor: isDark ? "#2C2C2E" : "#1C1C1E",
                        borderCurve: "continuous",
                      }}
                      className="px-2.5 py-1.5 rounded-xl items-center"
                    >
                      <Text
                        style={{ fontVariant: ["tabular-nums"] }}
                        className="text-[11px] font-jakarta-bold text-white"
                      >
                        {balancesHidden
                          ? "••••"
                          : formatCurrency(Number(pt.value ?? 0), currency)}
                      </Text>
                    </View>
                  );
                },
              }}
            />
          </View>
        ) : (
          <View className="overflow-hidden pt-2">
            <BarChart
              key={`portrait_${effectiveMode}_${primarySeries}_${points.length}_${portraitChartWidth}`}
              data={portraitDatasets.barData}
              width={portraitChartWidth}
              height={165}
              barWidth={portraitMetrics.barWidth}
              spacing={portraitMetrics.spacing}
              initialSpacing={portraitMetrics.initialSpacing}
              endSpacing={portraitMetrics.endSpacing}
              noOfSections={4}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor={ruleColor}
              rulesColor={ruleColor}
              rulesType="solid"
              yAxisTextStyle={portraitAxisTextStyle}
              formatYLabel={(lbl) =>
                balancesHidden
                  ? "••"
                  : formatCompactYAxis(Number(lbl) || 0, symbol)
              }
              isAnimated
              animationDuration={320}
            />
          </View>
        )}
      </View>

      {/* ── Dedicated Rotated 90° Fullscreen Chart Modal ─────────────────── */}
      <Modal
        visible={fullscreenOpen}
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setFullscreenOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: isDark ? "#000000" : "#F2F2F7",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: rotatedWidth,
              height: rotatedHeight,
              transform: [{ rotate: "90deg" }],
              paddingLeft: fsPadLeft,
              paddingRight: fsPadRight,
              paddingTop: fsPadTop,
              paddingBottom: fsPadBottom,
              backgroundColor: isDark ? "#000000" : "#F2F2F7",
            }}
            className="justify-between"
          >
            {/* Top Rotated Toolbar */}
            <View className="flex-row items-center justify-between gap-3">
              {/* Left: Title + Date Range Badge */}
              <View className="flex-row items-center gap-2.5">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[18px] font-jakarta-bold tracking-[-0.3px]"
                >
                  Cashflow Trend
                </Text>
                {periodLabel && (
                  <View
                    style={{
                      backgroundColor: cardBg,
                      borderColor,
                      borderWidth: 1,
                    }}
                    className="px-2.5 py-1 rounded-full"
                  >
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[11px] font-jakarta-semibold"
                    >
                      {periodLabel}
                    </Text>
                  </View>
                )}
              </View>

              {/* Center: Segmented Switcher */}
              <View
                style={{ backgroundColor: segBg, borderCurve: "continuous" }}
                className="flex-row items-center p-[3px] rounded-xl"
              >
                {availableTabs.map((tab) => {
                  const active = effectiveMode === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => handleSwitchMode(tab.key)}
                      style={
                        active
                          ? {
                              backgroundColor: segActiveBg,
                              borderCurve: "continuous",
                            }
                          : undefined
                      }
                      className="px-3 py-1.5 rounded-[9px]"
                    >
                      <Text
                        style={{ color: active ? textPrimary : textSecondary }}
                        className="text-[12px] font-jakarta-semibold"
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Right: Live Callout Pill + Close Button */}
              <View className="flex-row items-center gap-2.5">
                {selectedCallout && (
                  <View
                    style={{
                      backgroundColor: isDark
                        ? "rgba(0,122,255,0.20)"
                        : "rgba(0,122,255,0.12)",
                      borderColor: "rgba(0,122,255,0.32)",
                      borderWidth: 1,
                    }}
                    className="flex-row items-center gap-2 px-3 py-1.5 rounded-full"
                  >
                    <View
                      style={{ backgroundColor: selectedCallout.color }}
                      className="w-2 h-2 rounded-full"
                    />
                    <Text
                      numberOfLines={1}
                      style={{ color: textSecondary }}
                      className="text-[11px] font-jakarta-medium max-w-[140px]"
                    >
                      {selectedCallout.label}
                    </Text>
                    <Text
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[12px] font-jakarta-bold"
                    >
                      {selectedCallout.valueText}
                    </Text>
                  </View>
                )}

                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(
                      Haptics.ImpactFeedbackStyle.Light,
                    ).catch(() => {});
                    setFullscreenOpen(false);
                  }}
                  style={{
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: 1,
                  }}
                  className="w-10 h-10 rounded-full items-center justify-center active:opacity-75"
                  accessibilityRole="button"
                  accessibilityLabel="Close fullscreen chart"
                >
                  <X size={18} color={textPrimary} strokeWidth={2.3} />
                </Pressable>
              </View>
            </View>

            {/* High-Precision Landscape Chart Container */}
            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="flex-1 mt-3 rounded-[24px] p-4 justify-center"
            >
              {!hasActivity ? (
                <View className="flex-1 items-center justify-center">
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    No cashflow activity recorded for this filter.
                  </Text>
                </View>
              ) : effectiveMode === "trend" ? (
                <View className="overflow-hidden">
                  <LineChart
                    data={fsDatasets.lineData}
                    width={fsChartWidth}
                    height={fsChartHeight}
                    spacing={fsMetrics.lineSpacing}
                    initialSpacing={fsMetrics.initialSpacing}
                    endSpacing={fsMetrics.endSpacing}
                    color={primaryColor}
                    thickness={3}
                    areaChart
                    curved
                    startFillColor={primaryFillStart}
                    endFillColor={primaryFillEnd}
                    dataPointsRadius={4.5}
                    dataPointsColor={primaryColor}
                    noOfSections={5}
                    yAxisThickness={0}
                    xAxisThickness={1}
                    xAxisColor={ruleColor}
                    rulesColor={ruleColor}
                    yAxisTextStyle={fsAxisTextStyle}
                    formatYLabel={(lbl) =>
                      balancesHidden
                        ? "••"
                        : formatCompactYAxis(Number(lbl) || 0, symbol)
                    }
                    pointerConfig={{
                      pointerStripHeight: fsChartHeight - 10,
                      pointerStripColor: ruleColor,
                      pointerStripWidth: 1.5,
                      pointerColor: primaryColor,
                      radius: 5.5,
                      pointerLabelWidth: 120,
                      pointerLabelHeight: 44,
                      autoAdjustPointerLabelPosition: true,
                      pointerLabelComponent: (items: lineDataItem[]) => {
                        const pt = items[0];
                        if (!pt) return null;
                        return (
                          <View
                            style={{
                              backgroundColor: isDark ? "#2C2C2E" : "#1C1C1E",
                              borderCurve: "continuous",
                            }}
                            className="px-2.5 py-1.5 rounded-xl items-center"
                          >
                            <Text
                              style={{ fontVariant: ["tabular-nums"] }}
                              className="text-[12px] font-jakarta-bold text-white"
                            >
                              {balancesHidden
                                ? "••••"
                                : formatCurrency(
                                    Number(pt.value ?? 0),
                                    currency,
                                  )}
                            </Text>
                          </View>
                        );
                      },
                    }}
                  />
                </View>
              ) : (
                <View className="overflow-hidden">
                  <BarChart
                    key={`fs_${effectiveMode}_${primarySeries}_${points.length}_${fsChartWidth}`}
                    data={fsDatasets.barData}
                    width={fsChartWidth}
                    height={fsChartHeight}
                    barWidth={fsMetrics.barWidth}
                    spacing={fsMetrics.spacing}
                    initialSpacing={fsMetrics.initialSpacing}
                    endSpacing={fsMetrics.endSpacing}
                    noOfSections={5}
                    yAxisThickness={0}
                    xAxisThickness={1}
                    xAxisColor={ruleColor}
                    rulesColor={ruleColor}
                    rulesType="solid"
                    yAxisTextStyle={fsAxisTextStyle}
                    formatYLabel={(lbl) =>
                      balancesHidden
                        ? "••"
                        : formatCompactYAxis(Number(lbl) || 0, symbol)
                    }
                  />
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
