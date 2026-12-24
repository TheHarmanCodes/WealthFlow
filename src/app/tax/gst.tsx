import { BlurTargetView } from "expo-blur";
import * as Clipboard from "expo-clipboard";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  BookmarkCheck,
  Check,
  Copy,
  PlusCircle,
  Receipt,
  Save,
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
import { TaxAmountField } from "@/components/tax/TaxAmountField";
import { TaxGlassHeader } from "@/components/tax/TaxGlassHeader";
import { TaxSegmentedControl } from "@/components/tax/TaxSegmentedControl";
import { TransactionFormSheet } from "@/components/transactions/TransactionFormSheet";
import type { TaxCalculationRecord } from "@/db/database";
import { formatCurrency } from "@/lib/currency";
import { useFinanceStore } from "@/lib/finance-store";
import {
  CURRENT_FINANCIAL_YEAR,
  GST_2026_SLABS,
  calculateGst,
  formatLiveNumericInput,
  parseLiveNumericInput,
  type GstMode,
  type GstTaxType,
} from "@/lib/tax-engine";

interface GstPayload {
  mode?: GstMode;
  taxType?: GstTaxType;
  ratePct?: number;
  amount?: number;
}

function parseGstPayload(scenario: TaxCalculationRecord | null): GstPayload | null {
  if (!scenario || scenario.calculatorType !== "gst") return null;
  try {
    return JSON.parse(scenario.payloadJson) as GstPayload;
  } catch {
    return null;
  }
}

export default function SmartGstScreen() {
  const { scenarioId } = useLocalSearchParams<{ scenarioId?: string }>();
  const { taxCalculations } = useFinanceStore();

  const initialScenario = useMemo(
    () =>
      scenarioId
        ? taxCalculations.find(
            (c) => c.id === scenarioId && c.calculatorType === "gst",
          ) ?? null
        : null,
    [scenarioId, taxCalculations],
  );

  return (
    <SmartGstBody
      key={initialScenario?.id ?? "new_gst"}
      initialScenario={initialScenario}
    />
  );
}

function SmartGstBody({
  initialScenario,
}: {
  initialScenario: TaxCalculationRecord | null;
}) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const { displayCurrency, saveTaxCalculation } = useFinanceStore();
  const initialPayload = useMemo(
    () => parseGstPayload(initialScenario),
    [initialScenario],
  );

  const [mode, setMode] = useState<GstMode>(() =>
    initialPayload?.mode === "inclusive" ? "inclusive" : "exclusive",
  );
  const [taxType, setTaxType] = useState<GstTaxType>(() =>
    initialPayload?.taxType === "inter" ? "inter" : "intra",
  );
  const [ratePct, setRatePct] = useState<number>(() =>
    typeof initialPayload?.ratePct === "number" ? initialPayload.ratePct : 18,
  );
  const [amountText, setAmountText] = useState<string>(() => {
    if (typeof initialPayload?.amount === "number") {
      return initialPayload.amount > 0
        ? formatLiveNumericInput(String(initialPayload.amount), displayCurrency)
        : "";
    }
    return formatLiveNumericInput("10000", displayCurrency);
  });
  const [copied, setCopied] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [txSheetOpen, setTxSheetOpen] = useState<boolean>(false);

  const numericAmount = parseLiveNumericInput(amountText);

  const result = useMemo(
    () =>
      calculateGst({
        mode,
        amount: numericAmount,
        ratePct,
        taxType,
      }),
    [mode, numericAmount, ratePct, taxType],
  );

  const handleCopyBreakdown = async () => {
    const lines = [
      `Smart GST 2.0 Breakdown (${ratePct}% · ${mode === "exclusive" ? "Add GST" : "Reverse GST"})`,
      `Base Amount: ${formatCurrency(result.baseAmount, displayCurrency)}`,
      ...(taxType === "intra"
        ? [
            `CGST (${result.halfRatePct}%): ${formatCurrency(result.cgst, displayCurrency)}`,
            `SGST (${result.halfRatePct}%): ${formatCurrency(result.sgst, displayCurrency)}`,
          ]
        : [
            `IGST (${result.ratePct}%): ${formatCurrency(result.igst, displayCurrency)}`,
          ]),
      `Total GST: ${formatCurrency(result.totalTax, displayCurrency)}`,
      `Final Gross Amount: ${formatCurrency(result.grossAmount, displayCurrency)}`,
    ];
    await Clipboard.setStringAsync(lines.join("\n"));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleSaveScenario = async () => {
    if (saving || numericAmount <= 0) return;
    setSaving(true);
    try {
      await saveTaxCalculation({
        title: `GST ${ratePct}% · ${formatCurrency(result.grossAmount, displayCurrency, { compact: true })}`,
        calculatorType: "gst",
        financialYear: CURRENT_FINANCIAL_YEAR,
        grossAmount: result.grossAmount,
        deductionsTotal: 0,
        newRegimeTax: result.totalTax,
        oldRegimeTax: result.totalTax,
        recommendedRegime: taxType === "intra" ? "CGST+SGST" : "IGST",
        payload: {
          mode,
          taxType,
          ratePct,
          amount: numericAmount,
        },
      });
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
            {/* 1. Segmented Mode Toggle */}
            <View className="gap-2">
              <TaxSegmentedControl<GstMode>
                value={mode}
                onChange={setMode}
                options={[
                  { value: "exclusive", label: "Add GST (Exclusive)" },
                  { value: "inclusive", label: "Remove GST (Reverse)" },
                ]}
              />
            </View>

            {/* 2. Amount & Tax Type Input Card */}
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
                label={
                  mode === "exclusive"
                    ? "Net Base Amount"
                    : "Gross Invoice Amount"
                }
                helperText={
                  mode === "exclusive"
                    ? "Amount before GST is added"
                    : "Total amount inclusive of GST"
                }
                valueText={amountText}
                onChangeText={setAmountText}
                currency={displayCurrency}
                showDivider
              />

              <View className="p-4 gap-2.5">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  Supply Type
                </Text>
                <TaxSegmentedControl<GstTaxType>
                  compact
                  value={taxType}
                  onChange={setTaxType}
                  options={[
                    { value: "intra", label: "Intra-State (CGST + SGST)" },
                    { value: "inter", label: "Inter-State (IGST)" },
                  ]}
                />
              </View>
            </View>

            {/* 3. Interactive 2026 GST Slab Pills */}
            <View className="gap-2.5">
              <Text
                style={{ color: textSecondary }}
                className="text-[12px] font-jakarta-bold uppercase tracking-[0.7px] px-1"
              >
                2026 GST Slab Rate
              </Text>

              <View className="flex-row flex-wrap gap-2.5">
                {GST_2026_SLABS.map((slab) => {
                  const selected = ratePct === slab.rate;
                  return (
                    <Pressable
                      key={slab.rate}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setRatePct(slab.rate);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${slab.label} ${slab.tag}`}
                      style={{
                        backgroundColor: selected ? "#34C759" : cardBg,
                        borderColor: selected ? "#34C759" : borderColor,
                        borderWidth: StyleSheet.hairlineWidth,
                        borderCurve: "continuous",
                      }}
                      className="px-3.5 py-2.5 rounded-2xl flex-row items-center gap-1.5 active:opacity-80"
                    >
                      <Text
                        style={{
                          color: selected ? "#FFFFFF" : textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[14px] font-jakarta-bold"
                      >
                        {slab.label}
                      </Text>
                      <Text
                        style={{
                          color: selected
                            ? "rgba(255,255,255,0.88)"
                            : textSecondary,
                        }}
                        className="text-[11px] font-jakarta-medium"
                      >
                        ({slab.tag})
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4. Elevated iOS Receipt Breakdown Card */}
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
                <View className="flex-row items-center gap-2.5">
                  <View
                    style={{ borderCurve: "continuous" }}
                    className="w-10 h-10 rounded-[14px] bg-[#34C759]/15 items-center justify-center"
                  >
                    <Receipt size={19} color="#34C759" strokeWidth={2.2} />
                  </View>
                  <View>
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[16px] font-jakarta-bold"
                    >
                      GST Receipt Breakdown
                    </Text>
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[12px] font-jakarta"
                    >
                      {ratePct}% ·{" "}
                      {taxType === "intra" ? "Intra-State" : "Inter-State"}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => void handleSaveScenario()}
                  disabled={saving || numericAmount <= 0}
                  accessibilityRole="button"
                  accessibilityLabel="Save GST calculation"
                  style={{
                    backgroundColor: savedNotice
                      ? "#34C759"
                      : isDark
                        ? "#2C2C2E"
                        : "#F2F2F7",
                    opacity: numericAmount <= 0 ? 0.45 : 1,
                  }}
                  className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full active:opacity-80"
                >
                  {savedNotice ? (
                    <BookmarkCheck size={13} color="#FFFFFF" />
                  ) : (
                    <Save size={13} color={textPrimary} />
                  )}
                  <Text
                    style={{ color: savedNotice ? "#FFFFFF" : textPrimary }}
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
                    Base Amount
                  </Text>
                  <Text
                    selectable
                    style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                    className="text-[15px] font-jakarta-bold"
                  >
                    {formatCurrency(result.baseAmount, displayCurrency)}
                  </Text>
                </View>

                {taxType === "intra" ? (
                  <>
                    <View className="flex-row items-center justify-between">
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[14px] font-jakarta-medium"
                      >
                        CGST ({result.halfRatePct}%)
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[15px] font-jakarta-semibold"
                      >
                        {formatCurrency(result.cgst, displayCurrency)}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between">
                      <Text
                        style={{ color: textSecondary }}
                        className="text-[14px] font-jakarta-medium"
                      >
                        SGST ({result.halfRatePct}%)
                      </Text>
                      <Text
                        selectable
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[15px] font-jakarta-semibold"
                      >
                        {formatCurrency(result.sgst, displayCurrency)}
                      </Text>
                    </View>
                  </>
                ) : (
                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{ color: textSecondary }}
                      className="text-[14px] font-jakarta-medium"
                    >
                      IGST ({result.ratePct}%)
                    </Text>
                    <Text
                      selectable
                      style={{
                        color: textPrimary,
                        fontVariant: ["tabular-nums"],
                      }}
                      className="text-[15px] font-jakarta-semibold"
                    >
                      {formatCurrency(result.igst, displayCurrency)}
                    </Text>
                  </View>
                )}

                <View className="flex-row items-center justify-between">
                  <Text
                    style={{ color: textSecondary }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    Total Tax ({result.ratePct}%)
                  </Text>
                  <Text
                    selectable
                    style={{ color: "#34C759", fontVariant: ["tabular-nums"] }}
                    className="text-[15px] font-jakarta-bold"
                  >
                    {formatCurrency(result.totalTax, displayCurrency)}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-bold"
                >
                  Final Gross Amount
                </Text>
                <Text
                  selectable
                  style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                  className="text-[24px] font-jakarta-bold tracking-[-0.5px]"
                >
                  {formatCurrency(result.grossAmount, displayCurrency)}
                </Text>
              </View>

              {/* Action Buttons: Copy Breakdown & Log GST as Expense */}
              <View className="flex-row items-center gap-2.5 pt-1">
                <Pressable
                  onPress={() => void handleCopyBreakdown()}
                  accessibilityRole="button"
                  accessibilityLabel="Copy GST breakdown"
                  style={{
                    backgroundColor: isDark ? "#2C2C2E" : "#F2F2F7",
                    borderCurve: "continuous",
                  }}
                  className="flex-1 h-12 rounded-2xl flex-row items-center justify-center gap-2 active:opacity-80"
                >
                  {copied ? (
                    <Check size={16} color="#34C759" strokeWidth={2.4} />
                  ) : (
                    <Copy size={16} color={textPrimary} strokeWidth={2.1} />
                  )}
                  <Text
                    style={{ color: copied ? "#34C759" : textPrimary }}
                    className="text-[13px] font-jakarta-bold"
                  >
                    {copied ? "Copied" : "Copy Breakdown"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    if (result.totalTax <= 0) return;
                    Haptics.impactAsync(
                      Haptics.ImpactFeedbackStyle.Light,
                    ).catch(() => {});
                    setTxSheetOpen(true);
                  }}
                  disabled={result.totalTax <= 0}
                  accessibilityRole="button"
                  accessibilityLabel="Log GST as Expense"
                  accessibilityState={{ disabled: result.totalTax <= 0 }}
                  style={{
                    borderCurve: "continuous",
                    opacity: result.totalTax <= 0 ? 0.45 : 1,
                  }}
                  className="flex-1 h-12 rounded-2xl bg-[#34C759] flex-row items-center justify-center gap-2 active:opacity-85"
                >
                  <PlusCircle size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text className="text-[13px] font-jakarta-bold text-white">
                    Log GST as Expense
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </BlurTargetView>

        <TaxGlassHeader
          title="Smart GST 2.0"
          subtitle="Exclusive & Reverse"
          onBack={() => router.back()}
          blurTarget={blurTargetRef}
        />

        <TransactionFormSheet
          visible={txSheetOpen}
          initialType="expense"
          initialDraft={{
            type: "expense",
            amount: result.totalTax,
            subTotal: result.baseAmount,
            taxAmount: result.totalTax,
            title: `GST (${ratePct}%) Payment`,
            categoryId: "bills_utilities",
            notes: `GST (${ratePct}% ${taxType === "intra" ? "CGST+SGST" : "IGST"}) · Base ${formatCurrency(result.baseAmount, displayCurrency)} · Gross ${formatCurrency(result.grossAmount, displayCurrency)}`,
          }}
          onClose={() => setTxSheetOpen(false)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
