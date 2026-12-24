import { HapticsController as Haptics } from "@/utils/haptics";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, StyleSheet, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { formatMoney } from "@/utils/currency";
import type { RegimeTaxResult } from "@/lib/tax-engine";

export interface SlabBreakdownCardProps {
  newRegime: RegimeTaxResult;
  oldRegime: RegimeTaxResult;
  customRegime?: RegimeTaxResult;
  isInrMode: boolean;
  currency: string;
  initialRegime?: "new" | "old";
}

/**
 * Collapsible Slab-by-Slab Breakdown Table showing exact taxable amount,
 * slab tax, Section 87A rebate, marginal relief, and 4% Health & Education Cess.
 */
export function SlabBreakdownCard({
  newRegime,
  oldRegime,
  customRegime,
  isInrMode,
  currency,
  initialRegime = "new",
}: SlabBreakdownCardProps) {
  const isDark = useColorScheme() === "dark";
  const [expanded, setExpanded] = useState(false);
  const [selectedTab, setSelectedTab] = useState<"new" | "old">(initialRegime);

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : "rgba(0, 0, 0, 0.06)";
  const dividerColor = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(0, 0, 0, 0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const segBg = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(118, 118, 128, 0.12)";
  const segActive = isDark ? "#2C2C2E" : "#FFFFFF";

  const activeResult =
    !isInrMode && customRegime
      ? customRegime
      : selectedTab === "new"
        ? newRegime
        : oldRegime;

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: StyleSheet.hairlineWidth,
        borderCurve: "continuous",
      }}
      className="rounded-[24px] overflow-hidden"
    >
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setExpanded((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityLabel="Toggle slab-by-slab breakdown"
        className="p-5 flex-row items-center justify-between gap-3 active:opacity-80"
      >
        <View className="flex-1">
          <Text
            style={{ color: textPrimary }}
            className="text-[16px] font-jakarta-bold tracking-[-0.2px]"
          >
            Slab-by-Slab Breakdown
          </Text>
          <Text
            style={{ color: textSecondary }}
            className="text-[12px] font-jakarta mt-0.5"
          >
            Taxable slabs, Sec 87A rebate & 4% Cess
          </Text>
        </View>
        <View className="w-8 h-8 rounded-full bg-black/[0.04] dark:bg-white/[0.08] items-center justify-center">
          {expanded ? (
            <ChevronUp size={17} color={textPrimary} />
          ) : (
            <ChevronDown size={17} color={textPrimary} />
          )}
        </View>
      </Pressable>

      {expanded && (
        <View
          style={{
            borderTopColor: dividerColor,
            borderTopWidth: StyleSheet.hairlineWidth,
          }}
          className="px-5 pb-5 pt-4 gap-4"
        >
          {isInrMode && (
            <View
              style={{ backgroundColor: segBg, borderCurve: "continuous" }}
              className="flex-row p-1 rounded-xl"
            >
              {(
                [
                  { key: "new" as const, label: "New Regime" },
                  { key: "old" as const, label: "Old Regime" },
                ] as const
              ).map((opt) => {
                const active = selectedTab === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSelectedTab(opt.key);
                    }}
                    style={
                      active
                        ? { backgroundColor: segActive, borderCurve: "continuous" }
                        : undefined
                    }
                    className="flex-1 py-1.5 rounded-[10px] items-center"
                  >
                    <Text
                      style={{ color: active ? textPrimary : textSecondary }}
                      className={`text-[12px] ${
                        active ? "font-jakarta-bold" : "font-jakarta-medium"
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Taxable Income Summary Row */}
          <View
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.04)"
                : "rgba(0,0,0,0.025)",
              borderCurve: "continuous",
            }}
            className="rounded-2xl p-3.5 gap-1.5"
          >
            <View className="flex-row items-center justify-between">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-medium"
              >
                Gross Total Income
              </Text>
              <Text
                selectable
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[13px] font-jakarta-semibold"
              >
                {formatMoney(activeResult.grossTotalIncome, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-medium"
              >
                Total Deductions Applied
              </Text>
              <Text
                selectable
                style={{ color: "#34C759", fontVariant: ["tabular-nums"] }}
                className="text-[13px] font-jakarta-semibold"
              >
                {formatMoney(-activeResult.totalDeductions, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>
            <View
              style={{
                borderTopColor: dividerColor,
                borderTopWidth: StyleSheet.hairlineWidth,
              }}
              className="flex-row items-center justify-between pt-1.5 mt-0.5"
            >
              <Text
                style={{ color: textPrimary }}
                className="text-[13px] font-jakarta-bold"
              >
                Net Taxable Income
              </Text>
              <Text
                selectable
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[14px] font-jakarta-bold"
              >
                {formatMoney(activeResult.taxableIncome, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>
          </View>

          {/* Slab Table Header */}
          <View className="gap-2">
            <View className="flex-row items-center px-1">
              <Text
                style={{ color: textSecondary }}
                className="flex-[1.3] text-[11px] font-jakarta-bold uppercase tracking-[0.4px]"
              >
                Slab
              </Text>
              <Text
                style={{ color: textSecondary }}
                className="w-12 text-right text-[11px] font-jakarta-bold uppercase tracking-[0.4px]"
              >
                Rate
              </Text>
              <Text
                style={{ color: textSecondary }}
                className="flex-1 text-right text-[11px] font-jakarta-bold uppercase tracking-[0.4px]"
              >
                Taxable
              </Text>
              <Text
                style={{ color: textSecondary }}
                className="flex-1 text-right text-[11px] font-jakarta-bold uppercase tracking-[0.4px]"
              >
                Tax
              </Text>
            </View>

            {activeResult.slabs.map((slab) => (
              <View
                key={slab.label}
                style={{
                  borderTopColor: dividerColor,
                  borderTopWidth: StyleSheet.hairlineWidth,
                }}
                className="flex-row items-center py-2.5 px-1"
              >
                <Text
                  numberOfLines={1}
                  style={{ color: textPrimary }}
                  className="flex-[1.3] text-[12px] font-jakarta-semibold"
                >
                  {slab.label}
                </Text>
                <Text
                  style={{ color: textSecondary, fontVariant: ["tabular-nums"] }}
                  className="w-12 text-right text-[12px] font-jakarta-medium"
                >
                  {slab.ratePct}%
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ color: textSecondary, fontVariant: ["tabular-nums"] }}
                  className="flex-1 text-right text-[12px] font-jakarta-medium"
                >
                  {formatMoney(slab.taxableInSlab, currency, {
                    decimals: 0,
                  })}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    color: slab.tax > 0 ? textPrimary : textSecondary,
                    fontVariant: ["tabular-nums"],
                  }}
                  className="flex-1 text-right text-[12px] font-jakarta-bold"
                >
                  {formatMoney(slab.tax, currency, { decimals: 0 })}
                </Text>
              </View>
            ))}
          </View>

          {/* Rebate, Marginal Relief & Cess Footer */}
          <View
            style={{
              borderTopColor: dividerColor,
              borderTopWidth: StyleSheet.hairlineWidth,
            }}
            className="pt-3 gap-2"
          >
            <View className="flex-row items-center justify-between">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-medium"
              >
                Slab Tax Before Rebate
              </Text>
              <Text
                selectable
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[13px] font-jakarta-semibold"
              >
                {formatMoney(activeResult.slabTax, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>

            <View className="flex-row items-center justify-between">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-medium"
              >
                Section 87A Rebate
              </Text>
              <Text
                selectable
                style={{
                  color: activeResult.rebate87A > 0 ? "#34C759" : textSecondary,
                  fontVariant: ["tabular-nums"],
                }}
                className="text-[13px] font-jakarta-bold"
              >
                {formatMoney(
                  activeResult.rebate87A > 0 ? -activeResult.rebate87A : 0,
                  currency,
                  { decimals: 0 },
                )}
              </Text>
            </View>

            {activeResult.marginalRelief > 0 && (
              <View className="flex-row items-center justify-between">
                <Text
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-medium"
                >
                  87A Marginal Relief
                </Text>
                <Text
                  selectable
                  style={{ color: "#34C759", fontVariant: ["tabular-nums"] }}
                  className="text-[13px] font-jakarta-bold"
                >
                  {formatMoney(-activeResult.marginalRelief, currency, {
                    decimals: 0,
                  })}
                </Text>
              </View>
            )}

            {activeResult.surcharge > 0 && (
              <View className="flex-row items-center justify-between">
                <Text
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-medium"
                >
                  Surcharge ({activeResult.surchargeRatePct}%
                  {activeResult.surchargeMarginalRelief > 0
                    ? " · net of relief"
                    : ""}
                  )
                </Text>
                <Text
                  selectable
                  style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                  className="text-[13px] font-jakarta-semibold"
                >
                  {formatMoney(activeResult.surcharge, currency, {
                    decimals: 0,
                    sign: "always",
                  })}
                </Text>
              </View>
            )}

            <View className="flex-row items-center justify-between">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-medium"
              >
                Health & Education Cess (4%)
              </Text>
              <Text
                selectable
                style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                className="text-[13px] font-jakarta-semibold"
              >
                {formatMoney(activeResult.cess, currency, {
                  decimals: 0,
                  sign: activeResult.cess > 0 ? "always" : "auto",
                })}
              </Text>
            </View>

            <View
              style={{
                borderTopColor: dividerColor,
                borderTopWidth: StyleSheet.hairlineWidth,
              }}
              className="flex-row items-center justify-between pt-2.5 mt-0.5"
            >
              <Text
                style={{ color: textPrimary }}
                className="text-[14px] font-jakarta-bold"
              >
                Total Tax Liability
              </Text>
              <Text
                selectable
                style={{ color: "#007AFF", fontVariant: ["tabular-nums"] }}
                className="text-[16px] font-jakarta-bold"
              >
                {formatMoney(activeResult.totalTax, currency, {
                  decimals: 0,
                })}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
