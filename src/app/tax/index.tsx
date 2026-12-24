import { BlurTargetView, BlurView } from "expo-blur";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useRouter } from "expo-router";
import {
  Briefcase,
  ChevronRight,
  Receipt,
  Sparkles,
  TrendingUp,
} from "lucide-react-native";
import React, { useMemo, useRef } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DeductionMeterCard } from "@/components/tax/DeductionMeterCard";
import { TaxGlassHeader } from "@/components/tax/TaxGlassHeader";
import { TaxScenarioRow } from "@/components/tax/TaxScenarioRow";
import type { TaxCalculationRecord } from "@/db/database";
import { formatCurrency } from "@/lib/currency";
import { useFinanceStore } from "@/lib/finance-store";
import {
  CURRENT_FINANCIAL_YEAR,
  CURRENT_FINANCIAL_YEAR_LABEL,
  compareSalaryTax,
  getFinancialYearBounds,
} from "@/lib/tax-engine";

export default function TaxStudioHubScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const {
    displayCurrency,
    taxCalculations,
    deleteTaxCalculation,
    getFinancialYearTaxPrefill,
  } = useFinanceStore();

  const fyBounds = useMemo(
    () => getFinancialYearBounds(CURRENT_FINANCIAL_YEAR),
    [],
  );

  const fyPrefill = useMemo(
    () => getFinancialYearTaxPrefill(fyBounds.startIso, fyBounds.endIso),
    [fyBounds.endIso, fyBounds.startIso, getFinancialYearTaxPrefill],
  );

  // Latest saved income-tax calculation (salary or freelance), if available
  const latestIncomeCalc = useMemo(
    () =>
      taxCalculations.find(
        (c) => c.calculatorType === "salary" || c.calculatorType === "freelance",
      ) ?? null,
    [taxCalculations],
  );

  // Compute live auto-estimate from recorded FY income if no saved simulation exists
  const liveAutoEstimate = useMemo(() => {
    const grossSalary = fyPrefill?.salaryIncome ?? 0;
    const otherIncome =
      (fyPrefill?.freelanceIncome ?? 0) +
      (fyPrefill?.businessIncome ?? 0) +
      (fyPrefill?.otherIncome ?? 0);

    return compareSalaryTax({
      grossSalary,
      otherIncome,
      ageGroup: "under60",
      isSalaried: grossSalary > 0 || otherIncome === 0,
      deductions: {
        section80C: fyPrefill?.section80CInvestments ?? 0,
        section80D: fyPrefill?.healthInsurance ?? 0,
        hraExemption: 0,
        homeLoanInterest24b: 0,
        nps80CCD1B: fyPrefill?.npsContribution ?? 0,
      },
      currency: displayCurrency,
    });
  }, [displayCurrency, fyPrefill]);

  const snapshot = useMemo(() => {
    if (latestIncomeCalc) {
      const rec = latestIncomeCalc.recommendedRegime;
      const estimatedTax =
        rec === "old"
          ? latestIncomeCalc.oldRegimeTax
          : latestIncomeCalc.newRegimeTax;
      const gross = latestIncomeCalc.grossAmount;
      const effectiveRate =
        gross > 0 ? Math.round((estimatedTax / gross) * 1000) / 10 : 0;
      const regimeLabel =
        rec === "old"
          ? "Old Regime Recommended"
          : rec === "custom"
            ? "Flat Rate Estimate"
            : "New Regime Recommended";

      return {
        isSaved: true,
        sourceTag: `Saved · ${latestIncomeCalc.title}`,
        estimatedTax,
        grossAmount: gross,
        effectiveRate,
        regimeLabel,
        monthlyTds: Math.round((estimatedTax / 12) * 100) / 100,
      };
    }

    const bestResult =
      !liveAutoEstimate.isInrMode && liveAutoEstimate.customRegime
        ? liveAutoEstimate.customRegime
        : liveAutoEstimate.recommendedRegime === "old"
          ? liveAutoEstimate.oldRegime
          : liveAutoEstimate.newRegime;

    const regimeLabel = !liveAutoEstimate.isInrMode
      ? "Custom Flat Rate"
      : liveAutoEstimate.recommendedRegime === "old"
        ? "Old Regime Recommended"
        : liveAutoEstimate.recommendedRegime === "tie"
          ? "New & Old Equal"
          : "New Regime Recommended";

    return {
      isSaved: false,
      sourceTag:
        (fyPrefill?.totalIncome ?? 0) > 0
          ? `Live ${CURRENT_FINANCIAL_YEAR_LABEL} Auto-Estimate`
          : `No ${CURRENT_FINANCIAL_YEAR_LABEL} Income Recorded Yet`,
      estimatedTax: bestResult.totalTax,
      grossAmount: liveAutoEstimate.grossTotalIncome,
      effectiveRate: bestResult.effectiveRatePct,
      regimeLabel,
      monthlyTds: bestResult.monthlyTds,
    };
  }, [fyPrefill?.totalIncome, latestIncomeCalc, liveAutoEstimate]);

  // Deduction meter values: prefer latest saved salary/freelance payload, fallback to synced FY records
  const meterValues = useMemo(() => {
    if (latestIncomeCalc) {
      try {
        const parsed = JSON.parse(latestIncomeCalc.payloadJson) as {
          deductions?: {
            section80C?: number;
            section80D?: number;
            nps80CCD1B?: number;
          };
          ageGroup?: string;
        };
        if (parsed?.deductions) {
          return {
            used80C: Number(parsed.deductions.section80C ?? 0) || 0,
            used80D: Number(parsed.deductions.section80D ?? 0) || 0,
            usedNps: Number(parsed.deductions.nps80CCD1B ?? 0) || 0,
            isSenior80D:
              parsed.ageGroup === "senior60to80" ||
              parsed.ageGroup === "super80plus",
            sourceLabel: `From "${latestIncomeCalc.title}"`,
          };
        }
      } catch {
        // Fallback to FY prefill
      }
    }

    return {
      used80C: fyPrefill?.section80CInvestments ?? 0,
      used80D: fyPrefill?.healthInsurance ?? 0,
      usedNps: fyPrefill?.npsContribution ?? 0,
      isSenior80D: false,
      sourceLabel:
        (fyPrefill?.transactionCount ?? 0) > 0
          ? `Auto-synced from ${fyPrefill?.transactionCount} FY records`
          : "Old Regime headroom across key sections",
    };
  }, [fyPrefill, latestIncomeCalc]);

  const handleOpenScenario = (scenario: TaxCalculationRecord) => {
    if (scenario.calculatorType === "gst") {
      router.push({
        pathname: "/tax/gst",
        params: { scenarioId: scenario.id },
      });
      return;
    }
    if (
      scenario.calculatorType === "freelance" ||
      scenario.calculatorType === "capital_gains"
    ) {
      router.push({
        pathname: "/tax/freelance-gains",
        params: { scenarioId: scenario.id },
      });
      return;
    }
    router.push({
      pathname: "/tax/salary",
      params: { scenarioId: scenario.id },
    });
  };

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : "rgba(0, 0, 0, 0.06)";
  const dividerColor = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(0, 0, 0, 0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const headerTop = Math.max(insets.top, 12) + 8;

  const calculators = [
    {
      id: "salary",
      title: "Salary & Income Tax",
      description: "Compare New vs. Old Regime with live charts & slabs",
      icon: Briefcase,
      color: "#007AFF",
      route: "/tax/salary" as const,
    },
    {
      id: "gst",
      title: "Smart GST Calculator",
      description: "Exclusive & reverse GST with CGST/SGST or IGST split",
      icon: Receipt,
      color: "#34C759",
      route: "/tax/gst" as const,
    },
    {
      id: "freelance-gains",
      title: "Freelance & Capital Gains",
      description: "Sec 44ADA 50% presumptive tax, STCG 20% & LTCG 12.5%",
      icon: TrendingUp,
      color: "#AF52DE",
      route: "/tax/freelance-gains" as const,
    },
  ];

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingTop: headerTop + 64,
              paddingHorizontal: 20,
              paddingBottom: Math.max(insets.bottom, 20) + 32,
              gap: 20,
            }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="automatic"
          >
            {/* 1. Estimated Tax Snapshot Hero Card */}
            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: StyleSheet.hairlineWidth,
                borderCurve: "continuous",
                boxShadow: isDark
                  ? "0 8px 24px rgba(0,0,0,0.35)"
                  : "0 8px 24px rgba(15,23,42,0.06)",
              }}
              className="rounded-[28px] p-6 gap-4"
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-1.5 flex-1">
                  <Sparkles size={14} color="#007AFF" strokeWidth={2.2} />
                  <Text
                    numberOfLines={1}
                    style={{ color: textSecondary }}
                    className="text-[12px] font-jakarta-semibold flex-1"
                  >
                    {snapshot.sourceTag}
                  </Text>
                </View>

                <View className="px-2.5 py-1 rounded-full bg-[#007AFF]/12">
                  <Text className="text-[11px] font-jakarta-bold text-[#007AFF]">
                    {snapshot.regimeLabel}
                  </Text>
                </View>
              </View>

              <View className="gap-1">
                <Text
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-medium"
                >
                  Estimated Annual Tax Liability
                </Text>
                <Text
                  selectable
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    color: textPrimary,
                    fontVariant: ["tabular-nums"],
                  }}
                  className="text-[36px] font-jakarta-bold tracking-[-1px]"
                >
                  {formatCurrency(snapshot.estimatedTax, displayCurrency, {
                    decimals: 0,
                  })}
                </Text>
              </View>

              <View
                style={{
                  borderTopColor: dividerColor,
                  borderTopWidth: StyleSheet.hairlineWidth,
                }}
                className="pt-3.5 flex-row items-center justify-between gap-3"
              >
                <View className="flex-1">
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[11px] font-jakarta-medium"
                  >
                    Gross FY Income
                  </Text>
                  <Text
                    selectable
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[14px] font-jakarta-bold mt-0.5"
                  >
                    {formatCurrency(snapshot.grossAmount, displayCurrency, {
                      decimals: 0,
                    })}
                  </Text>
                </View>

                <View className="items-center px-3">
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[11px] font-jakarta-medium"
                  >
                    Monthly TDS
                  </Text>
                  <Text
                    selectable
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[14px] font-jakarta-bold mt-0.5"
                  >
                    {formatCurrency(snapshot.monthlyTds, displayCurrency, {
                      decimals: 0,
                    })}
                  </Text>
                </View>

                <View className="items-end flex-1">
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[11px] font-jakarta-medium"
                  >
                    Effective Rate
                  </Text>
                  <Text
                    selectable
                    style={{
                      color: "#34C759",
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[14px] font-jakarta-bold mt-0.5"
                  >
                    {snapshot.effectiveRate.toFixed(1)}%
                  </Text>
                </View>
              </View>
            </View>

            {/* 2. 3 Dedicated Calculator Navigation Cards */}
            <View className="gap-2.5">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-bold uppercase tracking-[0.7px] px-1"
              >
                Calculators
              </Text>

              <View
                style={{
                  backgroundColor: cardBg,
                  borderColor,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderCurve: "continuous",
                }}
                className="rounded-[24px] overflow-hidden"
              >
                {calculators.map((calc, index) => {
                  const IconComp = calc.icon;
                  const isLast = index === calculators.length - 1;
                  return (
                    <Pressable
                      key={calc.id}
                      onPress={() => {
                        Haptics.impactAsync(
                          Haptics.ImpactFeedbackStyle.Light,
                        ).catch(() => {});
                        router.push(calc.route);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={calc.title}
                      style={
                        !isLast
                          ? {
                              borderBottomColor: dividerColor,
                              borderBottomWidth: StyleSheet.hairlineWidth,
                            }
                          : undefined
                      }
                      className="p-4 flex-row items-center gap-3.5 active:opacity-75"
                    >
                      <View
                        style={{
                          backgroundColor: `${calc.color}1C`,
                          borderCurve: "continuous",
                        }}
                        className="w-12 h-12 rounded-[16px] items-center justify-center"
                      >
                        <IconComp
                          size={22}
                          color={calc.color}
                          strokeWidth={2.1}
                        />
                      </View>

                      <View className="flex-1 min-w-0">
                        <Text
                          style={{ color: textPrimary }}
                          className="text-[15px] font-jakarta-bold tracking-[-0.2px]"
                        >
                          {calc.title}
                        </Text>
                        <Text
                          numberOfLines={2}
                          style={{ color: textSecondary }}
                          className="text-[12px] font-jakarta mt-0.5 leading-[17px]"
                        >
                          {calc.description}
                        </Text>
                      </View>

                      <ChevronRight
                        size={18}
                        color={textSecondary}
                        strokeWidth={2.2}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 3. Tax-Saver Deduction Meter Card */}
            <DeductionMeterCard
              used80C={meterValues.used80C}
              used80D={meterValues.used80D}
              usedNps={meterValues.usedNps}
              currency={displayCurrency}
              isSenior80D={meterValues.isSenior80D}
              sourceLabel={meterValues.sourceLabel}
            />

            {/* 4. Saved Scenarios Section */}
            <View className="gap-2.5">
              <View className="flex-row items-center justify-between px-1">
                <Text
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-bold uppercase tracking-[0.7px]"
                >
                  Saved Scenarios
                </Text>
                {taxCalculations.length > 0 && (
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[11px] font-jakarta-medium"
                  >
                    Swipe or long-press to delete
                  </Text>
                )}
              </View>

              {taxCalculations.length === 0 ? (
                <View
                  style={{
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderCurve: "continuous",
                  }}
                  className="rounded-[24px] p-6 items-center gap-1.5"
                >
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[14px] font-jakarta-bold"
                  >
                    No saved simulations yet
                  </Text>
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[12px] font-jakarta text-center leading-[18px] max-w-[260px]"
                  >
                    Run a Salary, GST, or Capital Gains calculation and tap Save
                    to revisit or compare it anytime.
                  </Text>
                </View>
              ) : (
                <View className="gap-2.5">
                  {taxCalculations.map((item) => (
                    <TaxScenarioRow
                      key={item.id}
                      scenario={item}
                      currency={displayCurrency}
                      onPress={handleOpenScenario}
                      onDelete={(id) => void deleteTaxCalculation(id)}
                    />
                  ))}
                </View>
              )}
            </View>
          </ScrollView>
        </BlurTargetView>

        {/* Floating BlurView Glass Top Header */}
        <TaxGlassHeader
          title="Tax Studio"
          onBack={() => router.back()}
          blurTarget={blurTargetRef}
          rightSlot={
            <View
              style={{
                borderColor: isDark
                  ? "rgba(255,255,255,0.14)"
                  : "rgba(0,0,0,0.08)",
                borderWidth: StyleSheet.hairlineWidth,
              }}
              className="h-9 px-3 rounded-full overflow-hidden items-center justify-center"
            >
              <BlurView
                intensity={75}
                tint={isDark ? "dark" : "light"}
                blurMethod={blurTargetRef ? "dimezisBlurView" : "none"}
                blurTarget={blurTargetRef}
                style={StyleSheet.absoluteFill}
              />
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: isDark
                      ? "rgba(28, 28, 30, 0.72)"
                      : "rgba(255, 255, 255, 0.76)",
                  },
                ]}
              />
              <Text
                style={{ fontVariant: ["tabular-nums"] }}
                className="text-[11px] font-jakarta-bold text-[#007AFF]"
              >
                {CURRENT_FINANCIAL_YEAR_LABEL}
              </Text>
            </View>
          }
        />
      </View>
    </GestureHandlerRootView>
  );
}
