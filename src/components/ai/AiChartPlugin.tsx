import { HapticsController as Haptics } from "@/utils/haptics";
import React, { useMemo, useState } from "react";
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
  LineChart,
  PieChart,
  type barDataItem,
  type lineDataItem,
  type pieDataItem,
} from "react-native-gifted-charts";
import type { AiChartWidget } from "@/lib/ai-chat-schema";
import {
  formatCompactMoney,
  formatMoney,
  isWholeAmount,
} from "@/utils/currency";

const FALLBACK_PALETTE = [
  "#007AFF",
  "#30D158",
  "#FF9500",
  "#AF52DE",
  "#FF2D55",
  "#00C7BE",
  "#5856D6",
  "#EAB308",
];

export interface AiChartPluginProps {
  widget: AiChartWidget;
  defaultCurrency?: string;
}

export function AiChartPlugin({
  widget,
  defaultCurrency = "INR",
}: AiChartPluginProps) {
  const isDark = useColorScheme() === "dark";
  const { width: windowWidth } = useWindowDimensions();
  const { getChartLabelStyle } = useTypography();
  const currency = widget.currency || defaultCurrency;

  const [selectedInfo, setSelectedInfo] = useState<{
    label: string;
    valueText: string;
    color: string;
  } | null>(null);

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark
    ? "rgba(255,255,255,0.10)"
    : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#111827";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";
  const ruleColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const axisLabelColor = isDark ? "#98989D" : "#6E6E73";
  const chartLabelStyle = useMemo(
    () => getChartLabelStyle({ size: 10, weight: "medium", color: axisLabelColor }),
    [axisLabelColor, getChartLabelStyle],
  );

  // Account for 16px outer padding + 16px card inner padding + Y-axis labels
  const chartInnerWidth = Math.max(210, Math.min(windowWidth - 116, 360));

  const primarySeries = useMemo(
    () =>
      widget.series[0] ?? {
        name: "Amount",
        color: "#007AFF",
        data: [],
      },
    [widget.series],
  );
  const secondarySeries = widget.series[1];

  const barData = useMemo<barDataItem[]>(() => {
    if (widget.chartType === "grouped_bar" && secondarySeries) {
      const paired: barDataItem[] = [];
      widget.labels.forEach((lbl, idx) => {
        const v1 = Number(primarySeries.data[idx] ?? 0);
        const v2 = Number(secondarySeries.data[idx] ?? 0);
        const c1 = primarySeries.color || "#30D158";
        const c2 = secondarySeries.color || "#FF453A";
        paired.push({
          value: v1,
          label: lbl,
          spacing: 4,
          labelWidth: 38,
          labelTextStyle: chartLabelStyle,
          frontColor: c1,
          onPress: () => {
            Haptics.selectionAsync().catch(() => {});
            setSelectedInfo({
              label: `${lbl} · ${primarySeries.name}`,
              valueText: formatMoney(v1, currency, { decimals: isWholeAmount(v1) ? 0 : undefined }),
              color: c1,
            });
          },
        });
        paired.push({
          value: v2,
          frontColor: c2,
          spacing: 16,
          onPress: () => {
            Haptics.selectionAsync().catch(() => {});
            setSelectedInfo({
              label: `${lbl} · ${secondarySeries.name}`,
              valueText: formatMoney(v2, currency, { decimals: isWholeAmount(v2) ? 0 : undefined }),
              color: c2,
            });
          },
        });
      });
      return paired;
    }

    return widget.labels.map((lbl, idx) => {
      const val = Number(primarySeries.data[idx] ?? 0);
      const color =
        widget.sliceColors?.[idx] ||
        primarySeries.color ||
        FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length];
      return {
        value: val,
        label: lbl,
        labelTextStyle: chartLabelStyle,
        frontColor: color,
        onPress: () => {
          Haptics.selectionAsync().catch(() => {});
          setSelectedInfo({
            label: `${lbl} · ${primarySeries.name}`,
            valueText: formatMoney(val, currency, { decimals: isWholeAmount(val) ? 0 : undefined }),
            color,
          });
        },
      };
    });
  }, [
    chartLabelStyle,
    currency,
    primarySeries,
    secondarySeries,
    widget.chartType,
    widget.labels,
    widget.sliceColors,
  ]);

  const lineData = useMemo<lineDataItem[]>(() => {
    const color = primarySeries.color || "#007AFF";
    return widget.labels.map((lbl, idx) => {
      const val = Number(primarySeries.data[idx] ?? 0) || 0;
      return {
        value: val,
        label: lbl,
        labelTextStyle: { ...chartLabelStyle },
        dataPointColor: color,
        onPress: () => {
          Haptics.selectionAsync().catch(() => {});
          setSelectedInfo({
            label: `${lbl} · ${primarySeries.name}`,
            valueText: formatMoney(val, currency, { decimals: isWholeAmount(val) ? 0 : undefined }),
            color,
          });
        },
      };
    });
  }, [chartLabelStyle, currency, primarySeries, widget.labels]);

  const donutItems = useMemo(() => {
    const values = primarySeries.data;
    const total = values.reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
    const items = widget.labels.map((label, idx) => {
      const value = Math.max(0, Number(values[idx] ?? 0) || 0);
      const color =
        widget.sliceColors?.[idx] ||
        FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length];
      const pct = total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
      const pieItem: pieDataItem = {
        value: value > 0 ? value : 0.0001,
        color,
        text: `${Math.round(pct)}%`,
        onPress: () => {
          Haptics.selectionAsync().catch(() => {});
          setSelectedInfo({
            label: `${label} (${pct}%)`,
            valueText: formatMoney(value, currency, { decimals: isWholeAmount(value) ? 0 : undefined }),
            color,
          });
        },
      };
      return { label, value, pct, color, pieItem };
    });
    return { total, items };
  }, [currency, primarySeries.data, widget.labels, widget.sliceColors]);

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: 1,
        borderCurve: "continuous",
      }}
      className="mt-2.5 rounded-[22px] p-4 w-full"
    >
      {/* Card Header */}
      <View className="flex-row items-start justify-between gap-2 mb-3">
        <View className="flex-1">
          <Text
            selectable
            style={{ color: textPrimary }}
            className="text-[15px] font-jakarta-bold tracking-[-0.2px]"
          >
            {widget.title}
          </Text>
          {widget.subtitle ? (
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta mt-0.5"
            >
              {widget.subtitle}
            </Text>
          ) : null}
        </View>

        {selectedInfo && (
          <View
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.08)"
                : "#F2F2F7",
              borderCurve: "continuous",
            }}
            className="px-2.5 py-1.5 rounded-xl items-end"
          >
            <View className="flex-row items-center gap-1.5">
              <View
                style={{ backgroundColor: selectedInfo.color }}
                className="w-2 h-2 rounded-full"
              />
              <Text
                numberOfLines={1}
                style={{ color: textMuted }}
                className="text-[10px] font-jakarta-semibold max-w-[110px]"
              >
                {selectedInfo.label}
              </Text>
            </View>
            <Text
              selectable
              style={{
                color: textPrimary,
                fontVariant: ["tabular-nums"],
              }}
              className="text-[12px] font-jakarta-bold mt-0.5"
            >
              {selectedInfo.valueText}
            </Text>
          </View>
        )}
      </View>

      {/* Series Legend (for Bar / Grouped Bar / Line) */}
      {(widget.chartType === "grouped_bar" || widget.chartType === "bar") &&
        widget.series.length > 0 && (
          <View className="flex-row flex-wrap items-center gap-3 mb-2.5">
            {widget.series.map((s, idx) => (
              <View
                key={`${s.name}-${idx}`}
                className="flex-row items-center gap-1.5"
              >
                <View
                  style={{ backgroundColor: s.color || "#007AFF" }}
                  className="w-2.5 h-2.5 rounded-full"
                />
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta-semibold"
                >
                  {s.name}
                </Text>
              </View>
            ))}
          </View>
        )}

      {/* Chart Visualizations */}
      {(widget.chartType === "bar" || widget.chartType === "grouped_bar") &&
        barData.length > 0 && (
          <View className="pt-1 overflow-hidden">
            <BarChart
              data={barData}
              width={chartInnerWidth}
              height={165}
              barWidth={widget.chartType === "grouped_bar" ? 13 : 24}
              spacing={widget.chartType === "grouped_bar" ? 14 : 18}
              initialSpacing={10}
              roundedTop
              noOfSections={4}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor={ruleColor}
              rulesColor={ruleColor}
              rulesType="solid"
              yAxisTextStyle={chartLabelStyle}
              formatYLabel={(lbl) => formatCompactMoney(Number(lbl) || 0, currency)}
              isAnimated
              animationDuration={350}
            />
          </View>
        )}

      {widget.chartType === "line" && lineData.length > 0 && (
        <View className="pt-1 overflow-hidden">
          <LineChart
            data={lineData}
            interpolateMissingValues={false}
            width={chartInnerWidth}
            height={165}
            spacing={Math.max(
              32,
              Math.floor(chartInnerWidth / Math.max(1, lineData.length)),
            )}
            initialSpacing={14}
            color={primarySeries.color || "#007AFF"}
            thickness={2.8}
            areaChart
            curved
            startFillColor={
              primarySeries.color
                ? `${primarySeries.color}40`
                : "rgba(0, 122, 255, 0.24)"
            }
            endFillColor={
              primarySeries.color
                ? `${primarySeries.color}03`
                : "rgba(0, 122, 255, 0.01)"
            }
            dataPointsRadius={4}
            dataPointsColor={primarySeries.color || "#007AFF"}
            noOfSections={4}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={ruleColor}
            rulesColor={ruleColor}
            yAxisTextStyle={chartLabelStyle}
            formatYLabel={(lbl) => formatCompactMoney(Number(lbl) || 0, currency)}
            isAnimated
            animationDuration={350}
            pointerConfig={{
              pointerStripHeight: 140,
              pointerStripColor: ruleColor,
              pointerStripWidth: 1.5,
              pointerColor: primarySeries.color || "#007AFF",
              radius: 5,
              pointerLabelWidth: 110,
              pointerLabelHeight: 42,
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
                      {formatMoney(Number(pt.value ?? 0), currency, {
                        decimals: isWholeAmount(Number(pt.value ?? 0))
                          ? 0
                          : undefined,
                      })}
                    </Text>
                  </View>
                );
              },
            }}
          />
        </View>
      )}

      {widget.chartType === "donut" && donutItems.items.length > 0 && (
        <View className="gap-4">
          <View className="items-center py-1">
            <PieChart
              data={donutItems.items.map((i) => i.pieItem)}
              donut
              radius={78}
              innerRadius={50}
              innerCircleColor={cardBg}
              focusOnPress
              sectionAutoFocus
              centerLabelComponent={() => (
                <View className="items-center justify-center px-1">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[10px] font-jakarta-semibold uppercase tracking-[0.4px]"
                  >
                    Total
                  </Text>
                  <Text
                    selectable
                    numberOfLines={1}
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[13px] font-jakarta-bold mt-0.5"
                  >
                    {formatMoney(donutItems.total, currency, {
                      decimals: isWholeAmount(donutItems.total) ? 0 : undefined,
                    })}
                  </Text>
                </View>
              )}
            />
          </View>

          <View className="gap-2">
            {donutItems.items.map((item, idx) => (
              <View
                key={`${item.label}-${idx}`}
                className="flex-row items-center justify-between gap-2"
              >
                <View className="flex-row items-center gap-2 flex-1">
                  <View
                    style={{ backgroundColor: item.color }}
                    className="w-3 h-3 rounded-full"
                  />
                  <Text
                    numberOfLines={1}
                    style={{ color: textPrimary }}
                    className="text-[13px] font-jakarta-medium flex-1"
                  >
                    {item.label}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2.5">
                  <Text
                    style={{
                      color: textMuted,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[12px] font-jakarta-semibold"
                  >
                    {item.pct.toFixed(0)}%
                  </Text>
                  <Text
                    selectable
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[13px] font-jakarta-bold min-w-[74px] text-right"
                  >
                    {formatMoney(item.value, currency, {
                      decimals: isWholeAmount(item.value) ? 0 : undefined,
                    })}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {widget.chartType === "table" && (
        <View
          style={{
            borderColor: ruleColor,
            borderWidth: StyleSheet.hairlineWidth,
            borderCurve: "continuous",
          }}
          className="rounded-2xl overflow-hidden"
        >
          {(widget.tableRows && widget.tableRows.length > 0
            ? widget.tableRows
            : widget.labels.map((lbl, idx) => ({
                label: lbl,
                primary: formatMoney(Number(primarySeries.data[idx] ?? 0), currency, {
                  decimals: isWholeAmount(Number(primarySeries.data[idx] ?? 0))
                    ? 0
                    : undefined,
                }),
                secondary: secondarySeries
                  ? formatMoney(Number(secondarySeries.data[idx] ?? 0), currency, {
                      decimals: isWholeAmount(Number(secondarySeries.data[idx] ?? 0))
                        ? 0
                        : undefined,
                    })
                  : undefined,
                delta: undefined,
                color: undefined,
              }))
          ).map((row, idx, arr) => (
            <View
              key={`${row.label}-${idx}`}
              style={{
                borderBottomWidth:
                  idx < arr.length - 1 ? StyleSheet.hairlineWidth : 0,
                borderBottomColor: ruleColor,
              }}
              className="flex-row items-center justify-between px-3 py-2.5 gap-2"
            >
              <View className="flex-row items-center gap-2 flex-1">
                {row.color ? (
                  <View
                    style={{ backgroundColor: row.color }}
                    className="w-2.5 h-2.5 rounded-full"
                  />
                ) : null}
                <Text
                  numberOfLines={1}
                  style={{ color: textPrimary }}
                  className="text-[13px] font-jakarta-medium flex-1"
                >
                  {row.label}
                </Text>
              </View>

              <View className="flex-row items-center gap-2.5">
                {row.secondary ? (
                  <Text
                    selectable
                    style={{
                      color: textMuted,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[12px] font-jakarta-medium"
                  >
                    {row.secondary}
                  </Text>
                ) : null}
                <Text
                  selectable
                  style={{
                    color: textPrimary,
                    fontVariant: ["tabular-nums"],
                  }}
                  className="text-[13px] font-jakarta-bold"
                >
                  {row.primary}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
