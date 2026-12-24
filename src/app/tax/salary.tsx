import { BlurTargetView, BlurView } from "expo-blur";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react-native";
import React, { useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SlabBreakdownCard } from "@/components/tax/SlabBreakdownCard";
import { TaxAmountField } from "@/components/tax/TaxAmountField";
import { TaxChartsSection } from "@/components/tax/TaxChartsSection";
import { TaxGlassHeader } from "@/components/tax/TaxGlassHeader";
import { TaxSegmentedControl } from "@/components/tax/TaxSegmentedControl";
import { TransactionFormSheet } from "@/components/transactions/TransactionFormSheet";
import type { TaxCalculationRecord } from "@/db/database";
import { formatCompactMoney, formatMoney } from "@/utils/currency";
import { useFinanceStore } from "@/lib/finance-store";
import {
  CURRENT_FINANCIAL_YEAR,
  CURRENT_FINANCIAL_YEAR_LABEL,
  SECTION_24B_CAP,
  SECTION_80CCD1B_CAP,
  SECTION_80C_CAP,
  compareSalaryTax,
  formatLiveNumericInput,
  get80DCapForAge,
  getFinancialYearBounds,
  parseLiveNumericInput,
  type AgeGroup,
} from "@/lib/tax-engine";

interface SalaryPayload {
  grossSalary?: number;
  otherIncome?: number;
  ageGroup?: AgeGroup;
  customFlatRatePct?: number;
  deductions?: {
    section80C?: number;
    section80D?: number;
    hraExemption?: number;
    homeLoanInterest24b?: number;
    nps80CCD1B?: number;
  };
}

function parseSalaryScenarioPayload(
  scenario: TaxCalculationRecord | null,
): SalaryPayload | null {
  if (!scenario) return null;
  try {
    return JSON.parse(scenario.payloadJson) as SalaryPayload;
  } catch {
    return null;
  }
}

export default function SalaryTaxScreen() {
  const { scenarioId } = useLocalSearchParams<{ scenarioId?: string }>();
  const { taxCalculations } = useFinanceStore();

  const initialScenario = useMemo(
    () =>
      scenarioId
        ? taxCalculations.find((c) => c.id === scenarioId) ?? null
        : null,
    [scenarioId, taxCalculations],
  );

  return (
    <SalaryTaxBody
      key={initialScenario?.id ?? "new_salary"}
      initialScenario={initialScenario}
    />
  );
}

function SalaryTaxBody({
  initialScenario,
}: {
  initialScenario: TaxCalculationRecord | null;
}) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const [summaryRowWidth, setSummaryRowWidth] = useState(0);
  const summaryColWidth = summaryRowWidth > 0 ? Math.max(40, (summaryRowWidth - 16) / 3) : undefined;

  const { displayCurrency, saveTaxCalculation, getFinancialYearTaxPrefill } =
    useFinanceStore();

  const isInr = displayCurrency.toUpperCase() === "INR";
  const initialPayload = useMemo(
    () => parseSalaryScenarioPayload(initialScenario),
    [initialScenario],
  );

  // Inputs (all freely editable for live "What-If" simulations)
  const [grossSalaryText, setGrossSalaryText] = useState<string>(() => {
    if (initialPayload && typeof initialPayload.grossSalary === "number") {
      return initialPayload.grossSalary > 0
        ? formatLiveNumericInput(
            String(initialPayload.grossSalary),
            displayCurrency,
          )
        : "";
    }
    return formatLiveNumericInput("1500000", displayCurrency);
  });
  const [otherIncomeText, setOtherIncomeText] = useState<string>(() =>
    initialPayload?.otherIncome && initialPayload.otherIncome > 0
      ? formatLiveNumericInput(
          String(initialPayload.otherIncome),
          displayCurrency,
        )
      : "",
  );
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(() => {
    const g = initialPayload?.ageGroup;
    return g === "senior60to80" || g === "super80plus" ? g : "under60";
  });
  const [customFlatRateText, setCustomFlatRateText] = useState<string>(() =>
    typeof initialPayload?.customFlatRatePct === "number"
      ? String(initialPayload.customFlatRatePct)
      : "20",
  );

  // Old Regime Deductions (collapsible)
  const [deductionsOpen, setDeductionsOpen] = useState<boolean>(true);
  const [sec80CText, setSec80CText] = useState<string>(() =>
    initialPayload?.deductions?.section80C &&
    initialPayload.deductions.section80C > 0
      ? formatLiveNumericInput(
          String(initialPayload.deductions.section80C),
          displayCurrency,
        )
      : "",
  );
  const [sec80DText, setSec80DText] = useState<string>(() =>
    initialPayload?.deductions?.section80D &&
    initialPayload.deductions.section80D > 0
      ? formatLiveNumericInput(
          String(initialPayload.deductions.section80D),
          displayCurrency,
        )
      : "",
  );
  const [hraText, setHraText] = useState<string>(() =>
    initialPayload?.deductions?.hraExemption &&
    initialPayload.deductions.hraExemption > 0
      ? formatLiveNumericInput(
          String(initialPayload.deductions.hraExemption),
          displayCurrency,
        )
      : "",
  );
  const [sec24bText, setSec24bText] = useState<string>(() =>
    initialPayload?.deductions?.homeLoanInterest24b &&
    initialPayload.deductions.homeLoanInterest24b > 0
      ? formatLiveNumericInput(
          String(initialPayload.deductions.homeLoanInterest24b),
          displayCurrency,
        )
      : "",
  );
  const [npsText, setNpsText] = useState<string>(() =>
    initialPayload?.deductions?.nps80CCD1B &&
    initialPayload.deductions.nps80CCD1B > 0
      ? formatLiveNumericInput(
          String(initialPayload.deductions.nps80CCD1B),
          displayCurrency,
        )
      : "",
  );

  const [syncNotice, setSyncNotice] = useState<string | null>(() =>
    initialScenario ? `Loaded saved scenario: ${initialScenario.title}` : null,
  );
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [txSheetOpen, setTxSheetOpen] = useState<boolean>(false);

  const grossSalary = parseLiveNumericInput(grossSalaryText, displayCurrency);
  const otherIncome = parseLiveNumericInput(otherIncomeText, displayCurrency);
  const section80C = parseLiveNumericInput(sec80CText, displayCurrency);
  const section80D = parseLiveNumericInput(sec80DText, displayCurrency);
  const hraExemption = parseLiveNumericInput(hraText, displayCurrency);
  const homeLoanInterest24b = parseLiveNumericInput(sec24bText, displayCurrency);
  const nps80CCD1B = parseLiveNumericInput(npsText, displayCurrency);
  const customFlatRatePct =
    customFlatRateText.trim() === ""
      ? 20
      : parseLiveNumericInput(customFlatRateText);

  const comparison = useMemo(
    () =>
      compareSalaryTax({
        grossSalary,
        otherIncome,
        ageGroup,
        isSalaried: true,
        deductions: {
          section80C,
          section80D,
          hraExemption,
          homeLoanInterest24b,
          nps80CCD1B,
        },
        currency: displayCurrency,
        customFlatRatePct,
      }),
    [
      ageGroup,
      customFlatRatePct,
      displayCurrency,
      grossSalary,
      homeLoanInterest24b,
      hraExemption,
      nps80CCD1B,
      otherIncome,
      section80C,
      section80D,
    ],
  );

  const activeResult = useMemo(() => {
    if (!comparison.isInrMode && comparison.customRegime) {
      return comparison.customRegime;
    }
    return comparison.recommendedRegime === "old"
      ? comparison.oldRegime
      : comparison.newRegime;
  }, [comparison]);

  const handleSyncRecords = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const bounds = getFinancialYearBounds(CURRENT_FINANCIAL_YEAR);
    const prefill = getFinancialYearTaxPrefill(bounds.startIso, bounds.endIso);

    if (!prefill || prefill.transactionCount === 0) {
      setSyncNotice(
        `No ${CURRENT_FINANCIAL_YEAR_LABEL} transactions found yet. Inputs remain editable.`,
      );
      return;
    }

    const totalOther =
      prefill.freelanceIncome + prefill.businessIncome + prefill.otherIncome;
    const eightyCCombined =
      prefill.section80CInvestments + prefill.eligibleTuitionExpenses;

    setGrossSalaryText(
      prefill.salaryIncome > 0
        ? formatLiveNumericInput(String(prefill.salaryIncome), displayCurrency)
        : "",
    );
    setOtherIncomeText(
      totalOther > 0
        ? formatLiveNumericInput(String(totalOther), displayCurrency)
        : "",
    );
    setSec80CText(
      eightyCCombined > 0
        ? formatLiveNumericInput(String(eightyCCombined), displayCurrency)
        : "",
    );
    setSec80DText(
      prefill.healthInsurance > 0
        ? formatLiveNumericInput(String(prefill.healthInsurance), displayCurrency)
        : "",
    );
    setHraText("");
    setNpsText(
      prefill.npsContribution > 0
        ? formatLiveNumericInput(String(prefill.npsContribution), displayCurrency)
        : "",
    );
    setSavedNotice(false);
    const rentNote =
      prefill.rentPaid > 0
        ? ` Recorded rent: ${formatMoney(prefill.rentPaid, displayCurrency, { decimals: 0 })} (enter eligible HRA exemption separately).`
        : "";
    setSyncNotice(
      `Synced from ${prefill.transactionCount} ${CURRENT_FINANCIAL_YEAR_LABEL} ${
        prefill.transactionCount === 1 ? "record" : "records"
      }.${rentNote} Edit any field for What-If simulation.`,
    );
  };

  const handleSaveScenario = async () => {
    if (saving || comparison.grossTotalIncome <= 0) return;
    setSaving(true);
    try {
      const compactGross = formatCompactMoney(
        comparison.grossTotalIncome,
        displayCurrency,
      );
      await saveTaxCalculation({
        title: `Salary · ${compactGross}`,
        calculatorType: "salary",
        financialYear: CURRENT_FINANCIAL_YEAR,
        grossAmount: comparison.grossTotalIncome,
        deductionsTotal: comparison.oldRegime.totalDeductions,
        newRegimeTax: comparison.isInrMode
          ? comparison.newRegime.totalTax
          : activeResult.totalTax,
        oldRegimeTax: comparison.isInrMode
          ? comparison.oldRegime.totalTax
          : activeResult.totalTax,
        recommendedRegime: comparison.recommendedRegime,
        payload: {
          grossSalary,
          otherIncome,
          ageGroup,
          customFlatRatePct,
          deductions: {
            section80C,
            section80D,
            hraExemption,
            homeLoanInterest24b,
            nps80CCD1B,
          },
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2600);
    } finally {
      setSaving(false);
    }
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
  const cap80D = get80DCapForAge(ageGroup);

  const winnerTitle = !comparison.isInrMode
    ? `Estimated Flat Tax (${customFlatRatePct}%)`
    : comparison.recommendedRegime === "new"
      ? `New Regime Saves ${formatMoney(comparison.savingsAmount, displayCurrency, { decimals: 0 })}`
      : comparison.recommendedRegime === "old"
        ? `Old Regime Saves ${formatMoney(comparison.savingsAmount, displayCurrency, { decimals: 0 })}`
        : "Both Regimes Result in Equal Tax";

  const winnerAccent =
    comparison.recommendedRegime === "old" ? "#AF52DE" : "#007AFF";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: bgColor }}
    >
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingTop: headerTop + 62,
              paddingHorizontal: 20,
              paddingBottom: Math.max(insets.bottom, 20) + 116,
              gap: 20,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="automatic"
          >
            {/* Top Utility Bar: Sync from My Records + Save */}
            <View className="gap-2">
              <View className="flex-row items-center justify-between gap-2.5">
                <Pressable
                  onPress={handleSyncRecords}
                  accessibilityRole="button"
                  accessibilityLabel="Sync from My Records"
                  style={{
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderCurve: "continuous",
                  }}
                  className="flex-1 flex-row items-center justify-center gap-2 h-11 px-3.5 rounded-full active:opacity-80"
                >
                  <RefreshCw size={15} color="#007AFF" strokeWidth={2.2} />
                  <Text
                    numberOfLines={1}
                    style={{ color: textPrimary }}
                    className="text-[13px] font-jakarta-semibold"
                  >
                    Sync from My Records
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handleSaveScenario()}
                  disabled={saving || comparison.grossTotalIncome <= 0}
                  accessibilityRole="button"
                  accessibilityLabel="Save tax scenario"
                  style={{
                    backgroundColor: savedNotice ? "#34C759" : "#007AFF",
                    opacity: comparison.grossTotalIncome <= 0 ? 0.45 : 1,
                    borderCurve: "continuous",
                  }}
                  className="flex-row items-center justify-center gap-1.5 h-11 px-4 rounded-full active:opacity-85"
                >
                  {savedNotice ? (
                    <BookmarkCheck
                      size={15}
                      color="#FFFFFF"
                      strokeWidth={2.3}
                    />
                  ) : (
                    <Save size={15} color="#FFFFFF" strokeWidth={2.2} />
                  )}
                  <Text className="text-[13px] font-jakarta-bold text-white">
                    {savedNotice ? "Saved" : saving ? "Saving..." : "Save"}
                  </Text>
                </Pressable>
              </View>

              {syncNotice ? (
                <View className="px-3.5 py-2 rounded-2xl bg-[#007AFF]/10 flex-row items-center gap-2">
                  <Check size={13} color="#007AFF" strokeWidth={2.5} />
                  <Text
                    style={{ color: isDark ? "#64D2FF" : "#0066CC" }}
                    className="text-[12px] font-jakarta-medium flex-1"
                  >
                    {syncNotice}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* 1. Income Inputs (Apple Inset Grouped Section) */}
            <View className="gap-2">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-bold uppercase tracking-[0.7px] px-1"
              >
                Income Inputs
              </Text>

              <View
                style={{
                  backgroundColor: cardBg,
                  borderColor,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderCurve: "continuous",
                }}
                className="rounded-[22px] overflow-hidden"
              >
                <TaxAmountField
                  label="Gross Annual Salary"
                  helperText={
                    isInr
                      ? "Includes ₹75k New / ₹50k Old Std. Deduction"
                      : "Annual salary or primary compensation"
                  }
                  valueText={grossSalaryText}
                  onChangeText={setGrossSalaryText}
                  currency={displayCurrency}
                  showDivider
                />

                <TaxAmountField
                  label="Other Income"
                  helperText="Interest, bonus, dividends, or side income"
                  valueText={otherIncomeText}
                  onChangeText={setOtherIncomeText}
                  currency={displayCurrency}
                  showDivider
                />

                {isInr ? (
                  <View className="p-4 gap-2.5">
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold"
                    >
                      Age Group
                    </Text>
                    <TaxSegmentedControl<AgeGroup>
                      compact
                      value={ageGroup}
                      onChange={setAgeGroup}
                      options={[
                        { value: "under60", label: "< 60" },
                        { value: "senior60to80", label: "60–80" },
                        { value: "super80plus", label: "80+" },
                      ]}
                    />
                  </View>
                ) : (
                  <TaxAmountField
                    label="Custom Tax Rate"
                    helperText={`Flat rate applied for ${displayCurrency}`}
                    valueText={customFlatRateText}
                    onChangeText={setCustomFlatRateText}
                    currency={displayCurrency}
                    isPercentage
                  />
                )}
              </View>
            </View>

            {/* 2. Collapsible Deductions Section */}
            <View className="gap-2">
              <View
                style={{
                  backgroundColor: cardBg,
                  borderColor,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderCurve: "continuous",
                }}
                className="rounded-[22px] overflow-hidden"
              >
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setDeductionsOpen((v) => !v);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Toggle Old Regime Deductions"
                  className="p-4 flex-row items-center justify-between gap-3 active:opacity-80"
                >
                  <View className="flex-1">
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[15px] font-jakarta-bold"
                    >
                      {isInr
                        ? "Deductions (For Old Regime)"
                        : "Tax-Deductible Allowances"}
                    </Text>
                    <Text
                      style={{
                        color: textSecondary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[12px] font-jakarta mt-0.5"
                    >
                      Total claimed:{" "}
                      {formatMoney(
                        comparison.oldRegime.chapter6ADeductions,
                        displayCurrency,
                        { decimals: 0 },
                      )}
                    </Text>
                  </View>

                  <View className="w-8 h-8 rounded-full bg-black/[0.04] dark:bg-white/[0.08] items-center justify-center">
                    {deductionsOpen ? (
                      <ChevronUp size={16} color={textPrimary} />
                    ) : (
                      <ChevronDown size={16} color={textPrimary} />
                    )}
                  </View>
                </Pressable>

                {deductionsOpen && (
                  <View
                    style={{
                      borderTopColor: dividerColor,
                      borderTopWidth: StyleSheet.hairlineWidth,
                    }}
                  >
                    <TaxAmountField
                      label="Section 80C"
                      capLabel={
                        isInr
                          ? `Max ${formatCompactMoney(SECTION_80C_CAP, displayCurrency)}`
                          : undefined
                      }
                      helperText="EPF, PPF, ELSS, LIC, Tuition"
                      valueText={sec80CText}
                      onChangeText={setSec80CText}
                      currency={displayCurrency}
                      showDivider
                    />
                    <TaxAmountField
                      label="Section 80D Health"
                      capLabel={
                        isInr
                          ? `Max ${formatCompactMoney(cap80D, displayCurrency)}`
                          : undefined
                      }
                      helperText="Health insurance & preventive checkup"
                      valueText={sec80DText}
                      onChangeText={setSec80DText}
                      currency={displayCurrency}
                      showDivider
                    />
                    <TaxAmountField
                      label="HRA Exemption"
                      helperText="Rent exemption u/s 10(13A)"
                      valueText={hraText}
                      onChangeText={setHraText}
                      currency={displayCurrency}
                      showDivider
                    />
                    <TaxAmountField
                      label="Home Loan Interest 24(b)"
                      capLabel={
                        isInr
                          ? `Max ${formatCompactMoney(SECTION_24B_CAP, displayCurrency)}`
                          : undefined
                      }
                      helperText="Self-occupied housing loan interest"
                      valueText={sec24bText}
                      onChangeText={setSec24bText}
                      currency={displayCurrency}
                      showDivider
                    />
                    <TaxAmountField
                      label="NPS 80CCD(1B)"
                      capLabel={
                        isInr
                          ? `Max ${formatCompactMoney(SECTION_80CCD1B_CAP, displayCurrency)}`
                          : undefined
                      }
                      helperText="Additional Tier-I pension contribution"
                      valueText={npsText}
                      onChangeText={setNpsText}
                      currency={displayCurrency}
                    />
                  </View>
                )}
              </View>
            </View>

            {/* 3. Winner Banner & Live Key Metrics */}
            <View
              style={{
                backgroundColor: cardBg,
                borderColor: `${winnerAccent}40`,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-[24px] p-5 gap-4"
            >
              <View
                style={{
                  backgroundColor: `${winnerAccent}18`,
                  borderCurve: "continuous",
                }}
                className="px-3.5 py-2.5 rounded-2xl flex-row items-center gap-2"
              >
                <Sparkles size={16} color={winnerAccent} strokeWidth={2.2} />
                <Text
                  selectable
                  style={{
                    color: winnerAccent,
                    fontVariant: ["tabular-nums"],
                  }}
                  className="text-[14px] font-jakarta-bold flex-1"
                >
                  {winnerTitle}
                </Text>
              </View>

              <View
                onLayout={(e) => {
                  const w = Math.round(e.nativeEvent.layout.width);
                  if (w > 0 && Math.abs(w - summaryRowWidth) >= 2) {
                    setSummaryRowWidth(w);
                  }
                }}
                className="flex-row items-center justify-between gap-2"
              >
                <View className="flex-1">
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[11px] font-jakarta-medium"
                  >
                    Annual Tax
                  </Text>
                  <Text
                    selectable
                    numberOfLines={1}
                    fit
                    fitContainerWidth={summaryColWidth}
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[20px] font-jakarta-bold mt-0.5"
                  >
                    {formatMoney(activeResult.totalTax, displayCurrency, {
                      decimals: 0,
                    })}
                  </Text>
                </View>

                <View className="flex-1 items-center">
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[11px] font-jakarta-medium"
                  >
                    Monthly TDS
                  </Text>
                  <Text
                    selectable
                    numberOfLines={1}
                    fit
                    fitContainerWidth={summaryColWidth}
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[20px] font-jakarta-bold mt-0.5"
                  >
                    {formatMoney(activeResult.monthlyTds, displayCurrency, {
                      decimals: 0,
                    })}
                  </Text>
                </View>

                <View className="flex-1 items-end">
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
                    className="text-[20px] font-jakarta-bold mt-0.5"
                  >
                    {activeResult.effectiveRatePct.toFixed(1)}%
                  </Text>
                </View>
              </View>

              {isInr && (
                <View
                  style={{
                    borderTopColor: dividerColor,
                    borderTopWidth: StyleSheet.hairlineWidth,
                  }}
                  className="pt-3 flex-row items-center justify-between gap-3"
                >
                  <View className="flex-1">
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[11px] font-jakarta-medium"
                    >
                      New Regime Tax
                    </Text>
                    <Text
                      selectable
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[14px] font-jakarta-bold mt-0.5"
                    >
                      {formatMoney(
                        comparison.newRegime.totalTax,
                        displayCurrency,
                        { decimals: 0 },
                      )}
                    </Text>
                  </View>

                  <View className="flex-1 items-end">
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[11px] font-jakarta-medium"
                    >
                      Old Regime Tax
                    </Text>
                    <Text
                      selectable
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[14px] font-jakarta-bold mt-0.5"
                    >
                      {formatMoney(
                        comparison.oldRegime.totalTax,
                        displayCurrency,
                        { decimals: 0 },
                      )}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* 4. Visual Charts (Bar + Donut) */}
            <TaxChartsSection
              comparison={comparison}
              activeRegimeResult={activeResult}
            />

            {/* 5. Collapsible Slab-by-Slab Breakdown Table */}
            <SlabBreakdownCard
              newRegime={comparison.newRegime}
              oldRegime={comparison.oldRegime}
              customRegime={comparison.customRegime}
              isInrMode={comparison.isInrMode}
              currency={displayCurrency}
              initialRegime={
                comparison.recommendedRegime === "old" ? "old" : "new"
              }
            />
          </ScrollView>
        </BlurTargetView>

        {/* Floating BlurView Glass Top Header */}
        <TaxGlassHeader
          title="Salary & Tax"
          subtitle={CURRENT_FINANCIAL_YEAR_LABEL}
          onBack={() => router.back()}
          blurTarget={blurTargetRef}
        />

        {/* Sticky Bottom BlurView Glass Action Bar */}
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 90,
          }}
        >
          <View
            style={{
              borderTopColor: borderColor,
              borderTopWidth: StyleSheet.hairlineWidth,
              paddingBottom: Math.max(insets.bottom, 14),
            }}
            className="overflow-hidden px-5 pt-3"
          >
            <BlurView
              intensity={80}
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
                    ? "rgba(22, 22, 24, 0.78)"
                    : "rgba(248, 248, 250, 0.84)",
                },
              ]}
            />

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                setTxSheetOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Log Monthly TDS as Expense"
              style={{ borderCurve: "continuous" }}
              className="h-12 rounded-2xl bg-[#007AFF] flex-row items-center justify-center gap-2 active:opacity-85"
            >
              <PlusCircle size={18} color="#FFFFFF" strokeWidth={2.2} />
              <Text className="text-[15px] font-jakarta-bold text-white">
                Log Monthly TDS as Expense
              </Text>
              {activeResult.monthlyTds > 0 && (
                <Text
                  style={{ fontVariant: ["tabular-nums"] }}
                  className="text-[13px] font-jakarta-semibold text-white/85"
                >
                  (
                  {formatMoney(activeResult.monthlyTds, displayCurrency, {
                    decimals: 0,
                  })}
                  )
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        {/* Pre-filled Transaction Sheet for Monthly TDS */}
        <TransactionFormSheet
          visible={txSheetOpen}
          initialType="expense"
          initialDraft={{
            type: "expense",
            amount: Math.round(activeResult.monthlyTds * 100) / 100,
            title: "Monthly Income Tax / TDS",
            categoryId: "bills_utilities",
            notes: "Monthly Income Tax / TDS",
          }}
          onClose={() => setTxSheetOpen(false)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
