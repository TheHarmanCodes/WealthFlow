import { BlurTargetView } from "expo-blur";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  BookmarkCheck,
  Check,
  PlusCircle,
  RefreshCw,
  Save,
  TrendingUp,
} from "lucide-react-native";
import React, { useMemo, useRef, useState } from "react";
import {
  Alert,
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
import { formatCurrency } from "@/lib/currency";
import { useFinanceStore } from "@/lib/finance-store";
import {
  CURRENT_FINANCIAL_YEAR,
  CURRENT_FINANCIAL_YEAR_LABEL,
  LTCG_EQUITY_ANNUAL_EXEMPTION,
  calculateCapitalGains,
  calculateFreelance44Ada,
  formatLiveNumericInput,
  getFinancialYearBounds,
  parseLiveNumericInput,
  type AgeGroup,
  type CapitalGainAssetType,
  type CapitalGainHoldingPeriod,
  type FreelanceExpenseMode,
} from "@/lib/tax-engine";

type FreelanceGainsMode = "freelance" | "capital_gains";

interface FreelanceGainsPayload {
  grossReceipts?: number;
  expenseRatePct?: number;
  expenseMode?: FreelanceExpenseMode;
  ageGroup?: AgeGroup;
  assetType?: CapitalGainAssetType;
  holdingPeriod?: CapitalGainHoldingPeriod;
  buyValue?: number;
  sellValue?: number;
  priorEquityLtcg?: number;
  otherStcgRatePct?: number;
}

function parseFreelanceGainsPayload(
  scenario: TaxCalculationRecord | null,
): FreelanceGainsPayload | null {
  if (!scenario) return null;
  try {
    return JSON.parse(scenario.payloadJson) as FreelanceGainsPayload;
  } catch {
    return null;
  }
}

export default function FreelanceAndCapitalGainsScreen() {
  const { scenarioId } = useLocalSearchParams<{ scenarioId?: string }>();
  const { taxCalculations } = useFinanceStore();

  const initialScenario = useMemo(
    () =>
      scenarioId
        ? taxCalculations.find(
            (c) =>
              c.id === scenarioId &&
              (c.calculatorType === "freelance" ||
                c.calculatorType === "capital_gains"),
          ) ?? null
        : null,
    [scenarioId, taxCalculations],
  );

  return (
    <FreelanceAndCapitalGainsBody
      key={initialScenario?.id ?? "new_fg"}
      initialScenario={initialScenario}
    />
  );
}

function FreelanceAndCapitalGainsBody({
  initialScenario,
}: {
  initialScenario: TaxCalculationRecord | null;
}) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const { displayCurrency, saveTaxCalculation, getFinancialYearTaxPrefill } =
    useFinanceStore();

  const isInr = displayCurrency.toUpperCase() === "INR";
  const initialPayload = useMemo(
    () => parseFreelanceGainsPayload(initialScenario),
    [initialScenario],
  );

  const [mode, setMode] = useState<FreelanceGainsMode>(() =>
    initialScenario?.calculatorType === "capital_gains"
      ? "capital_gains"
      : "freelance",
  );

  // Freelance 44ADA State
  const [grossReceiptsText, setGrossReceiptsText] = useState<string>(() => {
    if (
      initialScenario?.calculatorType === "freelance" &&
      typeof initialPayload?.grossReceipts === "number"
    ) {
      return initialPayload.grossReceipts > 0
        ? formatLiveNumericInput(
            String(initialPayload.grossReceipts),
            displayCurrency,
          )
        : "";
    }
    return formatLiveNumericInput("1800000", displayCurrency);
  });
  const [expensePctText, setExpensePctText] = useState<string>(() =>
    initialScenario?.calculatorType === "freelance" &&
    typeof initialPayload?.expenseRatePct === "number"
      ? String(initialPayload.expenseRatePct)
      : "50",
  );
  const [expenseMode, setExpenseMode] = useState<FreelanceExpenseMode>(() =>
    initialPayload?.expenseMode === "actual" ? "actual" : "44ada",
  );
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(() => {
    const g = initialPayload?.ageGroup;
    return g === "senior60to80" || g === "super80plus" ? g : "under60";
  });

  // Capital Gains State
  const [assetType, setAssetType] = useState<CapitalGainAssetType>(() =>
    initialPayload?.assetType === "other" ? "other" : "equity_mf",
  );
  const [holdingPeriod, setHoldingPeriod] = useState<CapitalGainHoldingPeriod>(
    () => (initialPayload?.holdingPeriod === "short" ? "short" : "long"),
  );
  const [buyValueText, setBuyValueText] = useState<string>(() => {
    if (
      initialScenario?.calculatorType === "capital_gains" &&
      typeof initialPayload?.buyValue === "number"
    ) {
      return initialPayload.buyValue > 0
        ? formatLiveNumericInput(
            String(initialPayload.buyValue),
            displayCurrency,
          )
        : "";
    }
    return formatLiveNumericInput("500000", displayCurrency);
  });
  const [sellValueText, setSellValueText] = useState<string>(() => {
    if (
      initialScenario?.calculatorType === "capital_gains" &&
      typeof initialPayload?.sellValue === "number"
    ) {
      return initialPayload.sellValue > 0
        ? formatLiveNumericInput(
            String(initialPayload.sellValue),
            displayCurrency,
          )
        : "";
    }
    return formatLiveNumericInput("825000", displayCurrency);
  });
  const [priorEquityLtcgText, setPriorEquityLtcgText] = useState<string>(() =>
    initialScenario?.calculatorType === "capital_gains" &&
    typeof initialPayload?.priorEquityLtcg === "number" &&
    initialPayload.priorEquityLtcg > 0
      ? formatLiveNumericInput(
          String(initialPayload.priorEquityLtcg),
          displayCurrency,
        )
      : "",
  );
  const [otherStcgRateText, setOtherStcgRateText] = useState<string>(() =>
    initialScenario?.calculatorType === "capital_gains" &&
    typeof initialPayload?.otherStcgRatePct === "number"
      ? String(initialPayload.otherStcgRatePct)
      : "20",
  );

  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [txSheetOpen, setTxSheetOpen] = useState<boolean>(false);

  const grossReceipts = parseLiveNumericInput(grossReceiptsText);
  const maxAllowedExpenseRate = expenseMode === "44ada" ? 50 : 90;
  const expenseRatePct = Math.min(
    maxAllowedExpenseRate,
    Math.max(0, parseLiveNumericInput(expensePctText)),
  );

  const freelanceResult = useMemo(
    () =>
      calculateFreelance44Ada({
        grossReceipts,
        expenseRatePct: expensePctText.trim() === "" ? 50 : expenseRatePct,
        expenseMode,
        ageGroup,
        deductions: {
          section80C: 0,
          section80D: 0,
          hraExemption: 0,
          homeLoanInterest24b: 0,
          nps80CCD1B: 0,
        },
        currency: displayCurrency,
      }),
    [
      ageGroup,
      displayCurrency,
      expenseMode,
      expensePctText,
      expenseRatePct,
      grossReceipts,
    ],
  );

  const freelanceBestResult = useMemo(() => {
    const c = freelanceResult.comparison;
    if (!c.isInrMode && c.customRegime) return c.customRegime;
    return c.recommendedRegime === "old" ? c.oldRegime : c.newRegime;
  }, [freelanceResult]);

  const buyValue = parseLiveNumericInput(buyValueText);
  const sellValue = parseLiveNumericInput(sellValueText);
  const priorEquityLtcg = parseLiveNumericInput(priorEquityLtcgText);
  const otherStcgRatePct =
    otherStcgRateText.trim() === ""
      ? 20
      : parseLiveNumericInput(otherStcgRateText);

  const capGainsResult = useMemo(
    () =>
      calculateCapitalGains({
        assetType,
        holdingPeriod,
        buyValue,
        sellValue,
        priorEquityLtcg,
        otherStcgRatePct,
        currency: displayCurrency,
      }),
    [
      assetType,
      buyValue,
      displayCurrency,
      holdingPeriod,
      otherStcgRatePct,
      priorEquityLtcg,
      sellValue,
    ],
  );

  const handleSyncFreelanceRecords = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const bounds = getFinancialYearBounds(CURRENT_FINANCIAL_YEAR);
    const prefill = getFinancialYearTaxPrefill(bounds.startIso, bounds.endIso);
    const freelanceTotal = prefill?.freelanceIncome ?? 0;
    const businessTotal = prefill?.businessIncome ?? 0;

    if (!prefill || (freelanceTotal <= 0 && businessTotal <= 0)) {
      setSyncNotice(
        `No Freelance or Business income found in ${CURRENT_FINANCIAL_YEAR_LABEL}.`,
      );
      return;
    }

    if (businessTotal <= 0) {
      setGrossReceiptsText(
        formatLiveNumericInput(String(freelanceTotal), displayCurrency),
      );
      setSyncNotice(
        `Synced ${formatCurrency(freelanceTotal, displayCurrency, { decimals: 0 })} from Freelance records (Sec 44ADA eligible).`,
      );
      return;
    }

    const formattedBusiness = formatCurrency(businessTotal, displayCurrency, {
      decimals: 0,
    });
    const formattedFreelance = formatCurrency(freelanceTotal, displayCurrency, {
      decimals: 0,
    });

    if (freelanceTotal > 0) {
      Alert.alert(
        "Confirm Sec 44ADA Eligibility",
        `Found ${formattedFreelance} in Freelance income and ${formattedBusiness} in general Business income. Only specified professional receipts qualify for Sec 44ADA; general business receipts are separate.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Freelance Only",
            onPress: () => {
              setGrossReceiptsText(
                formatLiveNumericInput(String(freelanceTotal), displayCurrency),
              );
              setSyncNotice(
                `Synced ${formattedFreelance} from Freelance records (${formattedBusiness} Business kept separate).`,
              );
            },
          },
          {
            text: "Include Business",
            onPress: () => {
              const combined = freelanceTotal + businessTotal;
              setGrossReceiptsText(
                formatLiveNumericInput(String(combined), displayCurrency),
              );
              setSyncNotice(
                `Synced ${formatCurrency(combined, displayCurrency, { decimals: 0 })} (Freelance + confirmed Business receipts) for Sec 44ADA.`,
              );
            },
          },
        ],
      );
      return;
    }

    Alert.alert(
      "Confirm Sec 44ADA Eligibility",
      `Found ${formattedBusiness} in general Business records, which do not establish Sec 44ADA professional eligibility. Confirm to sync these receipts as 44ADA gross receipts.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm & Sync",
          onPress: () => {
            setGrossReceiptsText(
              formatLiveNumericInput(String(businessTotal), displayCurrency),
            );
            setSyncNotice(
              `Synced ${formattedBusiness} from Business records (confirmed eligible for Sec 44ADA).`,
            );
          },
        },
      ],
    );
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (mode === "freelance") {
        if (grossReceipts <= 0) return;
        const c = freelanceResult.comparison;
        await saveTaxCalculation({
          title: `${expenseMode === "44ada" ? "44ADA" : "Freelance"} · ${formatCurrency(grossReceipts, displayCurrency, { compact: true })}`,
          calculatorType: "freelance",
          financialYear: CURRENT_FINANCIAL_YEAR,
          grossAmount: grossReceipts,
          deductionsTotal: freelanceResult.presumptiveExpense,
          newRegimeTax: c.isInrMode
            ? c.newRegime.totalTax
            : freelanceBestResult.totalTax,
          oldRegimeTax: c.isInrMode
            ? c.oldRegime.totalTax
            : freelanceBestResult.totalTax,
          recommendedRegime: c.recommendedRegime,
          payload: {
            grossReceipts,
            expenseRatePct: expensePctText.trim() === "" ? 50 : expenseRatePct,
            expenseMode,
            ageGroup,
          },
        });
      } else {
        if (sellValue <= 0 && buyValue <= 0) return;
        await saveTaxCalculation({
          title: `${holdingPeriod === "long" ? "LTCG" : "STCG"} · ${formatCurrency(Math.max(0, capGainsResult.rawGain), displayCurrency, { compact: true })}`,
          calculatorType: "capital_gains",
          financialYear: CURRENT_FINANCIAL_YEAR,
          grossAmount: Math.max(0, capGainsResult.rawGain),
          deductionsTotal: capGainsResult.exemptionApplied,
          newRegimeTax: capGainsResult.totalTax,
          oldRegimeTax: capGainsResult.totalTax,
          recommendedRegime: holdingPeriod === "long" ? "LTCG 12.5%" : "STCG 20%",
          payload: {
            assetType,
            holdingPeriod,
            buyValue,
            sellValue,
            priorEquityLtcg,
            otherStcgRatePct,
          },
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2400);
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

  const canSave =
    mode === "freelance" ? grossReceipts > 0 : sellValue > 0 || buyValue > 0;
  const activeTaxForTx =
    mode === "freelance"
      ? freelanceBestResult.totalTax
      : capGainsResult.totalTax;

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
              paddingBottom: Math.max(insets.bottom, 20) + 32,
              gap: 20,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="automatic"
          >
            {/* Segmented Mode Switcher */}
            <TaxSegmentedControl<FreelanceGainsMode>
              value={mode}
              onChange={(next) => {
                setMode(next);
                setSyncNotice(null);
                setSavedNotice(false);
              }}
              options={[
                { value: "freelance", label: "Freelance (44ADA)" },
                { value: "capital_gains", label: "Capital Gains" },
              ]}
            />

            {mode === "freelance" ? (
              <>
                {/* Utility Row: Sync + Save */}
                <View className="gap-2">
                  <View className="flex-row items-center justify-between gap-2.5">
                    <Pressable
                      onPress={handleSyncFreelanceRecords}
                      accessibilityRole="button"
                      style={{
                        backgroundColor: cardBg,
                        borderColor,
                        borderWidth: StyleSheet.hairlineWidth,
                        borderCurve: "continuous",
                      }}
                      className="flex-1 flex-row items-center justify-center gap-2 h-11 px-3.5 rounded-full active:opacity-80"
                    >
                      <RefreshCw size={15} color="#AF52DE" strokeWidth={2.2} />
                      <Text
                        numberOfLines={1}
                        style={{ color: textPrimary }}
                        className="text-[13px] font-jakarta-semibold"
                      >
                        Sync Freelance Records
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => void handleSave()}
                      disabled={saving || !canSave}
                      accessibilityRole="button"
                      style={{
                        backgroundColor: savedNotice ? "#34C759" : "#AF52DE",
                        opacity: !canSave ? 0.45 : 1,
                        borderCurve: "continuous",
                      }}
                      className="flex-row items-center justify-center gap-1.5 h-11 px-4 rounded-full active:opacity-85"
                    >
                      {savedNotice ? (
                        <BookmarkCheck size={15} color="#FFFFFF" />
                      ) : (
                        <Save size={15} color="#FFFFFF" />
                      )}
                      <Text className="text-[13px] font-jakarta-bold text-white">
                        {savedNotice ? "Saved" : "Save"}
                      </Text>
                    </Pressable>
                  </View>

                  {syncNotice ? (
                    <View className="px-3.5 py-2 rounded-2xl bg-[#AF52DE]/10 flex-row items-center gap-2">
                      <Check size={13} color="#AF52DE" strokeWidth={2.5} />
                      <Text
                        style={{ color: isDark ? "#DA8FFF" : "#8944AB" }}
                        className="text-[12px] font-jakarta-medium flex-1"
                      >
                        {syncNotice}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Freelance Inputs */}
                <View
                  style={{
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderCurve: "continuous",
                  }}
                  className="rounded-[22px] overflow-hidden"
                >
                  <View
                    style={{
                      borderBottomColor: dividerColor,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                    }}
                    className="p-4 gap-2.5"
                  >
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold"
                    >
                      Deduction Mode
                    </Text>
                    <TaxSegmentedControl<FreelanceExpenseMode>
                      compact
                      value={expenseMode}
                      onChange={setExpenseMode}
                      options={[
                        { value: "44ada", label: "Sec 44ADA (Max 50%)" },
                        { value: "actual", label: "Actual Expenses" },
                      ]}
                    />
                  </View>
                  <TaxAmountField
                    label="Gross Receipts"
                    helperText="Annual freelance / professional billing"
                    valueText={grossReceiptsText}
                    onChangeText={setGrossReceiptsText}
                    currency={displayCurrency}
                    showDivider
                  />
                  <TaxAmountField
                    label={
                      expenseMode === "44ada"
                        ? "Presumptive Expense %"
                        : "Actual Expense %"
                    }
                    capLabel={
                      expenseMode === "44ada" ? "44ADA Max 50%" : "Max 90%"
                    }
                    helperText={
                      expenseMode === "44ada"
                        ? "Sec 44ADA presumptive deduction is capped at 50%"
                        : "Actual business expense estimate (books u/s 44AA)"
                    }
                    valueText={expensePctText}
                    onChangeText={setExpensePctText}
                    currency={displayCurrency}
                    isPercentage
                    showDivider={isInr}
                  />
                  {isInr && (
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
                  )}
                </View>

                {/* Freelance 44ADA Summary Card */}
                <View
                  style={{
                    backgroundColor: cardBg,
                    borderColor: "rgba(175, 82, 222, 0.3)",
                    borderWidth: 1,
                    borderCurve: "continuous",
                  }}
                  className="rounded-[24px] p-5 gap-3.5"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <View className="w-9 h-9 rounded-[12px] bg-[#AF52DE]/15 items-center justify-center">
                        <TrendingUp size={18} color="#AF52DE" />
                      </View>
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[16px] font-jakarta-bold"
                      >
                        {freelanceResult.isPresumptive44Ada
                          ? "Sec 44ADA Profit Summary"
                          : "Actual Expense Profit Summary"}
                      </Text>
                    </View>

                    <View className="px-2.5 py-1 rounded-full bg-[#AF52DE]/14">
                      <Text className="text-[11px] font-jakarta-bold text-[#AF52DE]">
                        {freelanceResult.expenseRatePct}% Deducted
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[13px] font-jakarta-medium"
                    >
                      {freelanceResult.isPresumptive44Ada
                        ? "Presumptive Expense Deduction"
                        : "Actual Expense Deduction"}
                    </Text>
                    <Text
                      selectable
                      style={{
                        color: "#34C759",
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[14px] font-jakarta-bold"
                    >
                      -
                      {formatCurrency(
                        freelanceResult.presumptiveExpense,
                        displayCurrency,
                        { decimals: 0 },
                      )}
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[13px] font-jakarta-medium"
                    >
                      Net Taxable Profit
                    </Text>
                    <Text
                      selectable
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[18px] font-jakarta-bold"
                    >
                      {formatCurrency(
                        freelanceResult.netTaxableProfit,
                        displayCurrency,
                        { decimals: 0 },
                      )}
                    </Text>
                  </View>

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
                        Best Regime Tax
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: "#AF52DE",
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[16px] font-jakarta-bold mt-0.5"
                      >
                        {formatCurrency(
                          freelanceBestResult.totalTax,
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
                        Quarterly Advance Avg
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[15px] font-jakarta-bold mt-0.5"
                      >
                        {formatCurrency(
                          freelanceBestResult.totalTax / 4,
                          displayCurrency,
                          { decimals: 0 },
                        )}
                      </Text>
                    </View>
                  </View>
                </View>

                <TaxChartsSection
                  comparison={freelanceResult.comparison}
                  activeRegimeResult={freelanceBestResult}
                />

                <SlabBreakdownCard
                  newRegime={freelanceResult.comparison.newRegime}
                  oldRegime={freelanceResult.comparison.oldRegime}
                  customRegime={freelanceResult.comparison.customRegime}
                  isInrMode={freelanceResult.comparison.isInrMode}
                  currency={displayCurrency}
                />
              </>
            ) : (
              <>
                {/* Capital Gains Inputs */}
                <View
                  style={{
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderCurve: "continuous",
                  }}
                  className="rounded-[22px] overflow-hidden"
                >
                  <View
                    style={{
                      borderBottomColor: dividerColor,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                    }}
                    className="p-4 gap-3"
                  >
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold"
                    >
                      Asset Type
                    </Text>
                    <TaxSegmentedControl<CapitalGainAssetType>
                      compact
                      value={assetType}
                      onChange={setAssetType}
                      options={[
                        { value: "equity_mf", label: "Listed Equity / MF" },
                        { value: "other", label: "Other Assets" },
                      ]}
                    />

                    <Text
                      style={{ color: textPrimary }}
                      className="text-[14px] font-jakarta-semibold mt-1"
                    >
                      Holding Period
                    </Text>
                    <TaxSegmentedControl<CapitalGainHoldingPeriod>
                      compact
                      value={holdingPeriod}
                      onChange={setHoldingPeriod}
                      options={[
                        { value: "short", label: "Short-Term (STCG)" },
                        { value: "long", label: "Long-Term (LTCG)" },
                      ]}
                    />
                  </View>

                  <TaxAmountField
                    label="Buy Value (Cost)"
                    helperText="Purchase price + acquisition charges"
                    valueText={buyValueText}
                    onChangeText={setBuyValueText}
                    currency={displayCurrency}
                    showDivider
                  />
                  <TaxAmountField
                    label="Sell Value"
                    helperText="Total realization value"
                    valueText={sellValueText}
                    onChangeText={setSellValueText}
                    currency={displayCurrency}
                    showDivider={
                      (assetType === "other" && holdingPeriod === "short") ||
                      (isInr &&
                        assetType === "equity_mf" &&
                        holdingPeriod === "long")
                    }
                  />
                  {isInr &&
                    assetType === "equity_mf" &&
                    holdingPeriod === "long" && (
                      <TaxAmountField
                        label="Prior Equity LTCG (This FY)"
                        capLabel={`${formatCurrency(LTCG_EQUITY_ANNUAL_EXEMPTION, displayCurrency, { compact: true })} Limit`}
                        helperText="Earlier eligible LTCG realized this year"
                        valueText={priorEquityLtcgText}
                        onChangeText={setPriorEquityLtcgText}
                        currency={displayCurrency}
                      />
                    )}
                  {assetType === "other" && holdingPeriod === "short" && (
                    <TaxAmountField
                      label="STCG Tax Rate"
                      helperText="Default 20% or your marginal slab rate"
                      valueText={otherStcgRateText}
                      onChangeText={setOtherStcgRateText}
                      currency={displayCurrency}
                      isPercentage
                    />
                  )}
                </View>

                {/* Capital Gains Result Card */}
                <View
                  style={{
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderCurve: "continuous",
                    boxShadow: isDark
                      ? "0 10px 28px rgba(0,0,0,0.42)"
                      : "0 10px 28px rgba(15,23,42,0.08)",
                  }}
                  className="rounded-[24px] p-5 gap-4"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-1">
                      <Text
                        style={{ color: textPrimary }}
                        className="text-[16px] font-jakarta-bold"
                      >
                        Capital Gains Tax
                      </Text>
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[12px] font-jakarta mt-0.5"
                      >
                        {capGainsResult.ruleLabel}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => void handleSave()}
                      disabled={saving || !canSave}
                      accessibilityRole="button"
                      style={{
                        backgroundColor: savedNotice
                          ? "#34C759"
                          : isDark
                            ? "#2C2C2E"
                            : "#F2F2F7",
                        opacity: !canSave ? 0.45 : 1,
                      }}
                      className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full active:opacity-80"
                    >
                      {savedNotice ? (
                        <BookmarkCheck size={13} color="#FFFFFF" />
                      ) : (
                        <Save size={13} color={textPrimary} />
                      )}
                      <Text
                        style={{
                          color: savedNotice ? "#FFFFFF" : textPrimary,
                        }}
                        className="text-[12px] font-jakarta-bold"
                      >
                        {savedNotice ? "Saved" : "Save"}
                      </Text>
                    </Pressable>
                  </View>

                  <View
                    style={{
                      borderTopColor: dividerColor,
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: dividerColor,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                    }}
                    className="py-4 gap-3"
                  >
                    <View className="flex-row items-center justify-between">
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[14px] font-jakarta-medium"
                      >
                        {capGainsResult.isLoss ? "Capital Loss" : "Total Gain"}
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: capGainsResult.isLoss ? "#FF3B30" : "#34C759",
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[15px] font-jakarta-bold"
                      >
                        {formatCurrency(capGainsResult.rawGain, displayCurrency)}
                      </Text>
                    </View>

                    {isInr &&
                      assetType === "equity_mf" &&
                      holdingPeriod === "long" && (
                        <View className="flex-row items-center justify-between">
                          <Text
                            style={{ color: textSecondary }}
                            className="text-[14px] font-jakarta-medium"
                          >
                            Remaining LTCG Exemption (
                            {formatCurrency(
                              capGainsResult.exemptionLimit,
                              displayCurrency,
                              { compact: true },
                            )}
                            )
                          </Text>
                          <Text
                            selectable
                            style={{
                              color: "#34C759",
                              fontVariant: ["tabular-nums"],
                            }}
                            className="text-[15px] font-jakarta-semibold"
                          >
                            -
                            {formatCurrency(
                              capGainsResult.exemptionApplied,
                              displayCurrency,
                            )}
                          </Text>
                        </View>
                      )}

                    <View className="flex-row items-center justify-between">
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[14px] font-jakarta-medium"
                      >
                        Taxable Gain
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[15px] font-jakarta-semibold"
                      >
                        {formatCurrency(
                          capGainsResult.taxableGain,
                          displayCurrency,
                        )}
                      </Text>
                    </View>

                    <View className="flex-row items-center justify-between">
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[14px] font-jakarta-medium"
                      >
                        Base Tax ({capGainsResult.baseRatePct}%)
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[15px] font-jakarta-semibold"
                      >
                        {formatCurrency(
                          capGainsResult.baseTax,
                          displayCurrency,
                        )}
                      </Text>
                    </View>

                    <View className="flex-row items-center justify-between">
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[14px] font-jakarta-medium"
                      >
                        Health & Education Cess (4%)
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[15px] font-jakarta-semibold"
                      >
                        +{formatCurrency(capGainsResult.cess, displayCurrency)}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <View>
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[12px] font-jakarta-medium"
                      >
                        Total Tax Payable
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: "#AF52DE",
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[24px] font-jakarta-bold tracking-[-0.5px] mt-0.5"
                      >
                        {formatCurrency(
                          capGainsResult.totalTax,
                          displayCurrency,
                        )}
                      </Text>
                    </View>

                    <View className="items-end">
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[12px] font-jakarta-medium"
                      >
                        Net Proceeds
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[18px] font-jakarta-bold mt-0.5"
                      >
                        {formatCurrency(
                          capGainsResult.netProceeds,
                          displayCurrency,
                          { decimals: 0 },
                        )}
                      </Text>
                    </View>
                  </View>
                </View>
              </>
            )}

            {/* Quick Expense Logging Card */}
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                setTxSheetOpen(true);
              }}
              accessibilityRole="button"
              style={{ borderCurve: "continuous" }}
              className="h-12 rounded-2xl bg-[#AF52DE] flex-row items-center justify-center gap-2 active:opacity-85"
            >
              <PlusCircle size={18} color="#FFFFFF" strokeWidth={2.2} />
              <Text className="text-[14px] font-jakarta-bold text-white">
                {mode === "freelance"
                  ? "Log Advance Tax as Expense"
                  : "Log Capital Gains Tax as Expense"}
              </Text>
            </Pressable>
          </ScrollView>
        </BlurTargetView>

        <TaxGlassHeader
          title="Freelance & Gains"
          subtitle={CURRENT_FINANCIAL_YEAR_LABEL}
          onBack={() => router.back()}
          blurTarget={blurTargetRef}
        />

        <TransactionFormSheet
          visible={txSheetOpen}
          initialType="expense"
          initialDraft={{
            type: "expense",
            amount: Math.round(activeTaxForTx * 100) / 100,
            title:
              mode === "freelance"
                ? "Sec 44ADA Advance Tax"
                : `${holdingPeriod === "long" ? "LTCG" : "STCG"} Capital Gains Tax`,
            categoryId: "bills_utilities",
            notes:
              mode === "freelance"
                ? `Sec 44ADA Tax on ${formatCurrency(freelanceResult.netTaxableProfit, displayCurrency, { decimals: 0 })} profit`
                : `${capGainsResult.ruleLabel} on ${formatCurrency(capGainsResult.rawGain, displayCurrency, { decimals: 0 })} gain`,
          }}
          onClose={() => setTxSheetOpen(false)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
