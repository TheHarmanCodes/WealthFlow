import { getCurrencyMeta } from "@/lib/currency";

export const CURRENT_FINANCIAL_YEAR = "2026-27";
export const CURRENT_FINANCIAL_YEAR_LABEL = "FY 2026–27";

export type AgeGroup = "under60" | "senior60to80" | "super80plus";
export type TaxRegimeChoice = "new" | "old";
export type RecommendedRegime = "new" | "old" | "tie" | "custom";

export interface OldRegimeDeductionsInput {
  section80C: number;
  section80D: number;
  hraExemption: number;
  homeLoanInterest24b: number;
  nps80CCD1B: number;
}

export interface SalaryTaxInput {
  grossSalary: number;
  otherIncome: number;
  ageGroup: AgeGroup;
  isSalaried?: boolean;
  deductions: OldRegimeDeductionsInput;
  currency?: string;
  customFlatRatePct?: number;
}

export interface SlabBreakdownRow {
  label: string;
  min: number;
  max: number | null;
  ratePct: number;
  taxableInSlab: number;
  tax: number;
}

export interface RegimeTaxResult {
  regime: "new" | "old" | "custom";
  grossTotalIncome: number;
  standardDeduction: number;
  chapter6ADeductions: number;
  totalDeductions: number;
  taxableIncome: number;
  slabTax: number;
  rebate87A: number;
  marginalRelief: number;
  taxAfterRebate: number;
  surcharge: number;
  surchargeRatePct: number;
  surchargeMarginalRelief: number;
  cess: number;
  totalTax: number;
  monthlyTds: number;
  effectiveRatePct: number;
  netTakeHome: number;
  slabs: SlabBreakdownRow[];
}

export interface SalaryComparisonResult {
  currency: string;
  isInrMode: boolean;
  grossTotalIncome: number;
  newRegime: RegimeTaxResult;
  oldRegime: RegimeTaxResult;
  customRegime?: RegimeTaxResult;
  recommendedRegime: RecommendedRegime;
  savingsAmount: number;
  monthlySavings: number;
  cappedDeductions: {
    section80C: number;
    section80D: number;
    section80DCap: number;
    hraExemption: number;
    homeLoanInterest24b: number;
    nps80CCD1B: number;
  };
}

export type GstMode = "exclusive" | "inclusive";
export type GstTaxType = "intra" | "inter";

export interface GstCalculationInput {
  mode: GstMode;
  amount: number;
  ratePct: number;
  taxType: GstTaxType;
}

export interface GstCalculationResult {
  mode: GstMode;
  taxType: GstTaxType;
  ratePct: number;
  halfRatePct: number;
  inputAmount: number;
  baseAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  grossAmount: number;
}

export type FreelanceExpenseMode = "44ada" | "actual";

export interface Freelance44AdaInput {
  grossReceipts: number;
  expenseRatePct?: number;
  expenseMode?: FreelanceExpenseMode;
  otherIncome?: number;
  ageGroup: AgeGroup;
  deductions: OldRegimeDeductionsInput;
  currency?: string;
  customFlatRatePct?: number;
}

export interface Freelance44AdaResult {
  grossReceipts: number;
  expenseMode: FreelanceExpenseMode;
  isPresumptive44Ada: boolean;
  expenseRatePct: number;
  presumptiveExpense: number;
  netTaxableProfit: number;
  comparison: SalaryComparisonResult;
}

export type CapitalGainAssetType = "equity_mf" | "other";
export type CapitalGainHoldingPeriod = "short" | "long";

export interface CapitalGainsInput {
  assetType: CapitalGainAssetType;
  holdingPeriod: CapitalGainHoldingPeriod;
  buyValue: number;
  sellValue: number;
  priorEquityLtcg?: number;
  otherStcgRatePct?: number;
  currency?: string;
}

export interface CapitalGainsResult {
  assetType: CapitalGainAssetType;
  holdingPeriod: CapitalGainHoldingPeriod;
  buyValue: number;
  sellValue: number;
  rawGain: number;
  isLoss: boolean;
  exemptionLimit: number;
  exemptionApplied: number;
  taxableGain: number;
  baseRatePct: number;
  baseTax: number;
  cess: number;
  totalTax: number;
  netProceeds: number;
  effectiveRateOnGainPct: number;
  ruleLabel: string;
}

export const SECTION_80C_CAP = 150_000;
export const SECTION_80D_CAP_UNDER_60 = 25_000;
export const SECTION_80D_CAP_SENIOR = 50_000;
export const SECTION_24B_CAP = 200_000;
export const SECTION_80CCD1B_CAP = 50_000;
export const NEW_REGIME_STANDARD_DEDUCTION = 75_000;
export const OLD_REGIME_STANDARD_DEDUCTION = 50_000;
export const LTCG_EQUITY_ANNUAL_EXEMPTION = 125_000;
export const HEALTH_AND_EDUCATION_CESS_RATE = 0.04;

export const GST_2026_SLABS = [
  { rate: 0, label: "0%", tag: "Exempt" },
  { rate: 3, label: "3%", tag: "Gold" },
  { rate: 5, label: "5%", tag: "Essentials" },
  { rate: 18, label: "18%", tag: "Standard" },
  { rate: 40, label: "40%", tag: "Luxury / Sin" },
] as const;

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function clampPositive(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value;
}

export function get80DCapForAge(ageGroup: AgeGroup): number {
  return ageGroup === "under60"
    ? SECTION_80D_CAP_UNDER_60
    : SECTION_80D_CAP_SENIOR;
}

/**
 * Returns ISO-8601 bounds for an Indian Financial Year (April 1 to March 31).
 */
export function getFinancialYearBounds(fy = CURRENT_FINANCIAL_YEAR): {
  financialYear: string;
  label: string;
  startIso: string;
  endIso: string;
} {
  const match = /^(\d{4})-(\d{2})$/.exec(fy.trim());
  const startYear = match ? Number(match[1]) : 2026;
  const endYearShort = String((startYear + 1) % 100).padStart(2, "0");
  const startIso = new Date(Date.UTC(startYear, 3, 1, 0, 0, 0, 0)).toISOString();
  const endIso = new Date(
    Date.UTC(startYear + 1, 2, 31, 23, 59, 59, 999),
  ).toISOString();

  return {
    financialYear: `${startYear}-${endYearShort}`,
    label: `FY ${startYear}–${endYearShort}`,
    startIso,
    endIso,
  };
}

/**
 * Formats integer / decimal user input with locale grouping commas while preserving typing.
 */
export function formatLiveNumericInput(
  raw: string,
  currencyCode = "INR",
): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return "";

  const dotIndex = cleaned.indexOf(".");
  const hasDot = dotIndex !== -1;
  const rawInt = hasDot ? cleaned.slice(0, dotIndex) : cleaned;
  const rawDec = hasDot
    ? cleaned
        .slice(dotIndex + 1)
        .replace(/\./g, "")
        .slice(0, 2)
    : "";

  const normalizedInt = rawInt.replace(/^0+(?=\d)/, "");
  const locale = getCurrencyMeta(currencyCode).locale;
  let formattedInt = normalizedInt;
  if (normalizedInt.length > 0) {
    const intNum = Number(normalizedInt);
    if (Number.isFinite(intNum)) {
      formattedInt = intNum.toLocaleString(locale);
    }
  } else if (hasDot) {
    formattedInt = "0";
  }

  return hasDot ? `${formattedInt}.${rawDec}` : formattedInt;
}

export function parseLiveNumericInput(formatted: string): number {
  const cleaned = formatted.replace(/,/g, "").trim();
  if (!cleaned) return 0;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

interface SlabDef {
  label: string;
  min: number;
  max: number | null;
  ratePct: number;
}

const NEW_REGIME_SLABS_FY26_27: readonly SlabDef[] = [
  { label: "₹0 – ₹4L", min: 0, max: 400_000, ratePct: 0 },
  { label: "₹4L – ₹8L", min: 400_000, max: 800_000, ratePct: 5 },
  { label: "₹8L – ₹12L", min: 800_000, max: 1_200_000, ratePct: 10 },
  { label: "₹12L – ₹16L", min: 1_200_000, max: 1_600_000, ratePct: 15 },
  { label: "₹16L – ₹20L", min: 1_600_000, max: 2_000_000, ratePct: 20 },
  { label: "₹20L – ₹24L", min: 2_000_000, max: 2_400_000, ratePct: 25 },
  { label: "Above ₹24L", min: 2_400_000, max: null, ratePct: 30 },
] as const;

function getOldRegimeSlabs(ageGroup: AgeGroup): readonly SlabDef[] {
  if (ageGroup === "super80plus") {
    return [
      { label: "₹0 – ₹5L", min: 0, max: 500_000, ratePct: 0 },
      { label: "₹5L – ₹10L", min: 500_000, max: 1_000_000, ratePct: 20 },
      { label: "Above ₹10L", min: 1_000_000, max: null, ratePct: 30 },
    ];
  }
  if (ageGroup === "senior60to80") {
    return [
      { label: "₹0 – ₹3L", min: 0, max: 300_000, ratePct: 0 },
      { label: "₹3L – ₹5L", min: 300_000, max: 500_000, ratePct: 5 },
      { label: "₹5L – ₹10L", min: 500_000, max: 1_000_000, ratePct: 20 },
      { label: "Above ₹10L", min: 1_000_000, max: null, ratePct: 30 },
    ];
  }
  return [
    { label: "₹0 – ₹2.5L", min: 0, max: 250_000, ratePct: 0 },
    { label: "₹2.5L – ₹5L", min: 250_000, max: 500_000, ratePct: 5 },
    { label: "₹5L – ₹10L", min: 500_000, max: 1_000_000, ratePct: 20 },
    { label: "Above ₹10L", min: 1_000_000, max: null, ratePct: 30 },
  ];
}

function computeProgressiveSlabs(
  taxableIncome: number,
  defs: readonly SlabDef[],
): { slabTax: number; slabs: SlabBreakdownRow[] } {
  const cleanIncome = clampPositive(taxableIncome);
  let total = 0;

  const slabs: SlabBreakdownRow[] = defs.map((def) => {
    const upper = def.max ?? Infinity;
    const taxableInSlab = Math.max(
      0,
      Math.min(cleanIncome, upper) - def.min,
    );
    const tax = round2(taxableInSlab * (def.ratePct / 100));
    total += tax;
    return {
      label: def.label,
      min: def.min,
      max: def.max,
      ratePct: def.ratePct,
      taxableInSlab: round2(taxableInSlab),
      tax,
    };
  });

  return {
    slabTax: round2(total),
    slabs,
  };
}

function computeSurchargeWithRelief(
  taxableIncome: number,
  taxAfterRebate: number,
  slabDefs: readonly SlabDef[],
  isNewRegime: boolean,
): {
  surcharge: number;
  surchargeRatePct: number;
  surchargeMarginalRelief: number;
} {
  if (taxableIncome <= 5_000_000 || taxAfterRebate <= 0) {
    return {
      surcharge: 0,
      surchargeRatePct: 0,
      surchargeMarginalRelief: 0,
    };
  }

  let threshold = 5_000_000;
  let rate = 0.1;
  let prevRate = 0;

  if (taxableIncome > 50_000_000 && !isNewRegime) {
    threshold = 50_000_000;
    rate = 0.37;
    prevRate = 0.25;
  } else if (taxableIncome > 20_000_000) {
    threshold = 20_000_000;
    rate = 0.25;
    prevRate = 0.15;
  } else if (taxableIncome > 10_000_000) {
    threshold = 10_000_000;
    rate = 0.15;
    prevRate = 0.1;
  }

  const taxAtThreshold = computeProgressiveSlabs(threshold, slabDefs).slabTax;
  const taxPlusPrevSurchargeAtThreshold = taxAtThreshold * (1 + prevRate);
  const rawSurcharge = taxAfterRebate * rate;
  const rawTotalBeforeCess = taxAfterRebate + rawSurcharge;
  const maxAllowedTotalBeforeCess =
    taxPlusPrevSurchargeAtThreshold + (taxableIncome - threshold);

  let surcharge = round2(rawSurcharge);
  let surchargeMarginalRelief = 0;

  if (rawTotalBeforeCess > maxAllowedTotalBeforeCess) {
    surchargeMarginalRelief = round2(
      rawTotalBeforeCess - maxAllowedTotalBeforeCess,
    );
    surcharge = round2(Math.max(0, maxAllowedTotalBeforeCess - taxAfterRebate));
  }

  return {
    surcharge,
    surchargeRatePct: round2(rate * 100),
    surchargeMarginalRelief,
  };
}

export function capOldRegimeDeductions(
  deductions: OldRegimeDeductionsInput,
  ageGroup: AgeGroup,
) {
  const section80DCap = get80DCapForAge(ageGroup);
  const section80C = Math.min(clampPositive(deductions.section80C), SECTION_80C_CAP);
  const section80D = Math.min(clampPositive(deductions.section80D), section80DCap);
  const hraExemption = clampPositive(deductions.hraExemption);
  const homeLoanInterest24b = Math.min(
    clampPositive(deductions.homeLoanInterest24b),
    SECTION_24B_CAP,
  );
  const nps80CCD1B = Math.min(
    clampPositive(deductions.nps80CCD1B),
    SECTION_80CCD1B_CAP,
  );

  return {
    section80C: round2(section80C),
    section80D: round2(section80D),
    section80DCap,
    hraExemption: round2(hraExemption),
    homeLoanInterest24b: round2(homeLoanInterest24b),
    nps80CCD1B: round2(nps80CCD1B),
    totalChapter6A: round2(
      section80C + section80D + hraExemption + homeLoanInterest24b + nps80CCD1B,
    ),
  };
}

/**
 * FY 2026–27 New Regime (u/s 115BAC) computation.
 */
export function calculateNewRegimeTax(
  grossSalary: number,
  otherIncome: number,
  isSalaried = true,
): RegimeTaxResult {
  const cleanSalary = clampPositive(grossSalary);
  const cleanOther = clampPositive(otherIncome);
  const grossTotalIncome = round2(cleanSalary + cleanOther);

  const standardDeduction = isSalaried
    ? round2(Math.min(cleanSalary, NEW_REGIME_STANDARD_DEDUCTION))
    : 0;
  const totalDeductions = standardDeduction;
  const taxableIncome = round2(Math.max(0, grossTotalIncome - totalDeductions));

  const { slabTax, slabs } = computeProgressiveSlabs(
    taxableIncome,
    NEW_REGIME_SLABS_FY26_27,
  );

  let rebate87A = 0;
  let marginalRelief = 0;

  if (taxableIncome <= 1_200_000) {
    rebate87A = round2(Math.min(slabTax, 60_000));
  } else {
    const excessOverThreshold = round2(taxableIncome - 1_200_000);
    if (slabTax > excessOverThreshold) {
      marginalRelief = round2(slabTax - excessOverThreshold);
    }
  }

  const taxAfterRebate = round2(
    Math.max(0, slabTax - rebate87A - marginalRelief),
  );
  const { surcharge, surchargeRatePct, surchargeMarginalRelief } =
    computeSurchargeWithRelief(
      taxableIncome,
      taxAfterRebate,
      NEW_REGIME_SLABS_FY26_27,
      true,
    );
  const cess = round2(
    (taxAfterRebate + surcharge) * HEALTH_AND_EDUCATION_CESS_RATE,
  );
  const totalTax = round2(taxAfterRebate + surcharge + cess);
  const monthlyTds = round2(totalTax / 12);
  const effectiveRatePct =
    grossTotalIncome > 0
      ? round2((totalTax / grossTotalIncome) * 100)
      : 0;
  const netTakeHome = round2(Math.max(0, grossTotalIncome - totalTax));

  return {
    regime: "new",
    grossTotalIncome,
    standardDeduction,
    chapter6ADeductions: 0,
    totalDeductions,
    taxableIncome,
    slabTax,
    rebate87A,
    marginalRelief,
    taxAfterRebate,
    surcharge,
    surchargeRatePct,
    surchargeMarginalRelief,
    cess,
    totalTax,
    monthlyTds,
    effectiveRatePct,
    netTakeHome,
    slabs,
  };
}

/**
 * FY 2026–27 Old Regime computation.
 */
export function calculateOldRegimeTax(
  grossSalary: number,
  otherIncome: number,
  ageGroup: AgeGroup,
  deductions: OldRegimeDeductionsInput,
  isSalaried = true,
): RegimeTaxResult {
  const cleanSalary = clampPositive(grossSalary);
  const cleanOther = clampPositive(otherIncome);
  const grossTotalIncome = round2(cleanSalary + cleanOther);

  const standardDeduction = isSalaried
    ? round2(Math.min(cleanSalary, OLD_REGIME_STANDARD_DEDUCTION))
    : 0;
  const capped = capOldRegimeDeductions(deductions, ageGroup);
  const rawTotalDeductions = round2(standardDeduction + capped.totalChapter6A);
  const totalDeductions = round2(Math.min(grossTotalIncome, rawTotalDeductions));
  const taxableIncome = round2(Math.max(0, grossTotalIncome - totalDeductions));

  const oldSlabs = getOldRegimeSlabs(ageGroup);
  const { slabTax, slabs } = computeProgressiveSlabs(taxableIncome, oldSlabs);

  const rebate87A =
    taxableIncome <= 500_000 ? round2(Math.min(slabTax, 12_500)) : 0;

  const taxAfterRebate = round2(Math.max(0, slabTax - rebate87A));
  const { surcharge, surchargeRatePct, surchargeMarginalRelief } =
    computeSurchargeWithRelief(taxableIncome, taxAfterRebate, oldSlabs, false);
  const cess = round2(
    (taxAfterRebate + surcharge) * HEALTH_AND_EDUCATION_CESS_RATE,
  );
  const totalTax = round2(taxAfterRebate + surcharge + cess);
  const monthlyTds = round2(totalTax / 12);
  const effectiveRatePct =
    grossTotalIncome > 0
      ? round2((totalTax / grossTotalIncome) * 100)
      : 0;
  const netTakeHome = round2(Math.max(0, grossTotalIncome - totalTax));

  return {
    regime: "old",
    grossTotalIncome,
    standardDeduction,
    chapter6ADeductions: capped.totalChapter6A,
    totalDeductions,
    taxableIncome,
    slabTax,
    rebate87A,
    marginalRelief: 0,
    taxAfterRebate,
    surcharge,
    surchargeRatePct,
    surchargeMarginalRelief,
    cess,
    totalTax,
    monthlyTds,
    effectiveRatePct,
    netTakeHome,
    slabs,
  };
}

/**
 * Custom / Flat tax rate fallback when user's primary currency is not INR.
 */
export function calculateCustomFlatTax(
  grossIncome: number,
  allowances: number,
  flatRatePct: number,
): RegimeTaxResult {
  const grossTotalIncome = round2(clampPositive(grossIncome));
  const cleanAllowances = round2(
    Math.min(grossTotalIncome, clampPositive(allowances)),
  );
  const taxableIncome = round2(Math.max(0, grossTotalIncome - cleanAllowances));
  const safeRate = Math.min(60, Math.max(0, Number.isFinite(flatRatePct) ? flatRatePct : 20));
  const totalTax = round2(taxableIncome * (safeRate / 100));
  const monthlyTds = round2(totalTax / 12);
  const effectiveRatePct =
    grossTotalIncome > 0 ? round2((totalTax / grossTotalIncome) * 100) : 0;
  const netTakeHome = round2(Math.max(0, grossTotalIncome - totalTax));

  return {
    regime: "custom",
    grossTotalIncome,
    standardDeduction: 0,
    chapter6ADeductions: cleanAllowances,
    totalDeductions: cleanAllowances,
    taxableIncome,
    slabTax: totalTax,
    rebate87A: 0,
    marginalRelief: 0,
    taxAfterRebate: totalTax,
    surcharge: 0,
    surchargeRatePct: 0,
    surchargeMarginalRelief: 0,
    cess: 0,
    totalTax,
    monthlyTds,
    effectiveRatePct,
    netTakeHome,
    slabs: [
      {
        label: `Flat ${safeRate}% Rate`,
        min: 0,
        max: null,
        ratePct: safeRate,
        taxableInSlab: taxableIncome,
        tax: totalTax,
      },
    ],
  };
}

/**
 * Compares New vs Old Regime (for INR) or computes Custom Flat Rate mode (non-INR).
 */
export function compareSalaryTax(input: SalaryTaxInput): SalaryComparisonResult {
  const currency = (input.currency || "INR").trim().toUpperCase();
  const isInrMode = currency === "INR";
  const isSalaried = input.isSalaried !== false;

  const newRegime = calculateNewRegimeTax(
    input.grossSalary,
    input.otherIncome,
    isSalaried,
  );
  const oldRegime = calculateOldRegimeTax(
    input.grossSalary,
    input.otherIncome,
    input.ageGroup,
    input.deductions,
    isSalaried,
  );
  const cappedDeductions = capOldRegimeDeductions(
    input.deductions,
    input.ageGroup,
  );

  if (!isInrMode) {
    const allowances =
      input.deductions.section80C +
      input.deductions.section80D +
      input.deductions.hraExemption +
      input.deductions.homeLoanInterest24b +
      input.deductions.nps80CCD1B;
    const customRegime = calculateCustomFlatTax(
      clampPositive(input.grossSalary) + clampPositive(input.otherIncome),
      allowances,
      input.customFlatRatePct ?? 20,
    );

    return {
      currency,
      isInrMode: false,
      grossTotalIncome: customRegime.grossTotalIncome,
      newRegime,
      oldRegime,
      customRegime,
      recommendedRegime: "custom",
      savingsAmount: 0,
      monthlySavings: 0,
      cappedDeductions,
    };
  }

  let recommendedRegime: RecommendedRegime = "tie";
  let savingsAmount = 0;

  if (newRegime.totalTax < oldRegime.totalTax) {
    recommendedRegime = "new";
    savingsAmount = round2(oldRegime.totalTax - newRegime.totalTax);
  } else if (oldRegime.totalTax < newRegime.totalTax) {
    recommendedRegime = "old";
    savingsAmount = round2(newRegime.totalTax - oldRegime.totalTax);
  }

  return {
    currency,
    isInrMode: true,
    grossTotalIncome: newRegime.grossTotalIncome,
    newRegime,
    oldRegime,
    recommendedRegime,
    savingsAmount,
    monthlySavings: round2(savingsAmount / 12),
    cappedDeductions,
  };
}

/**
 * Smart GST 2.0 Calculator (Exclusive & Inclusive / Reverse, Intra-State & Inter-State).
 */
export function calculateGst(input: GstCalculationInput): GstCalculationResult {
  const amount = clampPositive(input.amount);
  const ratePct = Math.min(100, clampPositive(input.ratePct));
  const halfRatePct = round2(ratePct / 2);

  let baseAmount = 0;
  let totalTax = 0;
  let grossAmount = 0;

  if (input.mode === "exclusive") {
    baseAmount = round2(amount);
    totalTax = round2(baseAmount * (ratePct / 100));
    grossAmount = round2(baseAmount + totalTax);
  } else {
    grossAmount = round2(amount);
    baseAmount =
      ratePct > 0 ? round2(grossAmount / (1 + ratePct / 100)) : grossAmount;
    totalTax = round2(Math.max(0, grossAmount - baseAmount));
  }

  const cgst = input.taxType === "intra" ? round2(totalTax / 2) : 0;
  const sgst =
    input.taxType === "intra" ? round2(Math.max(0, totalTax - cgst)) : 0;
  const igst = input.taxType === "inter" ? totalTax : 0;

  return {
    mode: input.mode,
    taxType: input.taxType,
    ratePct,
    halfRatePct,
    inputAmount: round2(amount),
    baseAmount,
    cgst,
    sgst,
    igst,
    totalTax,
    grossAmount,
  };
}

/**
 * Freelance Sec 44ADA Presumptive Taxation (50% max/default under 44ADA) or
 * separate Actual Expense mode (up to 90%).
 */
export function calculateFreelance44Ada(
  input: Freelance44AdaInput,
): Freelance44AdaResult {
  const grossReceipts = round2(clampPositive(input.grossReceipts));
  const expenseMode: FreelanceExpenseMode =
    input.expenseMode === "actual" ? "actual" : "44ada";
  const isPresumptive44Ada = expenseMode === "44ada";
  const maxRate = isPresumptive44Ada ? 50 : 90;
  const expenseRatePct = Math.min(
    maxRate,
    Math.max(
      0,
      typeof input.expenseRatePct === "number" &&
        Number.isFinite(input.expenseRatePct)
        ? input.expenseRatePct
        : 50,
    ),
  );
  const presumptiveExpense = round2(grossReceipts * (expenseRatePct / 100));
  const netTaxableProfit = round2(Math.max(0, grossReceipts - presumptiveExpense));

  const comparison = compareSalaryTax({
    grossSalary: 0,
    otherIncome: netTaxableProfit + clampPositive(input.otherIncome ?? 0),
    ageGroup: input.ageGroup,
    isSalaried: false,
    deductions: input.deductions,
    currency: input.currency,
    customFlatRatePct: input.customFlatRatePct,
  });

  return {
    grossReceipts,
    expenseMode,
    isPresumptive44Ada,
    expenseRatePct,
    presumptiveExpense,
    netTaxableProfit,
    comparison,
  };
}

/**
 * Capital Gains Calculator (STCG 20% u/s 111A, LTCG 12.5% above ₹1,25,000 u/s 112A + 4% Cess).
 */
export function calculateCapitalGains(
  input: CapitalGainsInput,
): CapitalGainsResult {
  const currency = (input.currency || "INR").trim().toUpperCase();
  const isInr = currency === "INR";
  const buyValue = round2(clampPositive(input.buyValue));
  const sellValue = round2(clampPositive(input.sellValue));
  const rawGain = round2(sellValue - buyValue);
  const isLoss = rawGain <= 0;

  const isEquityLongTerm =
    input.assetType === "equity_mf" && input.holdingPeriod === "long";

  const priorUsed = clampPositive(input.priorEquityLtcg ?? 0);
  const exemptionLimit =
    isInr && isEquityLongTerm
      ? round2(Math.max(0, LTCG_EQUITY_ANNUAL_EXEMPTION - priorUsed))
      : 0;

  let baseRatePct = 20;
  let ruleLabel = "STCG u/s 111A (20% + 4% Cess)";

  if (input.holdingPeriod === "long") {
    baseRatePct = 12.5;
    ruleLabel =
      input.assetType === "equity_mf"
        ? isInr
          ? "LTCG u/s 112A (12.5% above ₹1.25L + 4% Cess)"
          : "Long-Term Capital Gains (12.5% + 4% Cess)"
        : "Long-Term Capital Gains (12.5% + 4% Cess)";
  } else if (input.assetType === "other") {
    baseRatePct =
      typeof input.otherStcgRatePct === "number" &&
      Number.isFinite(input.otherStcgRatePct)
        ? Math.min(60, Math.max(0, input.otherStcgRatePct))
        : 20;
    ruleLabel = `Other Asset STCG (${baseRatePct}% + 4% Cess)`;
  }

  if (isLoss) {
    return {
      assetType: input.assetType,
      holdingPeriod: input.holdingPeriod,
      buyValue,
      sellValue,
      rawGain,
      isLoss: true,
      exemptionLimit,
      exemptionApplied: 0,
      taxableGain: 0,
      baseRatePct,
      baseTax: 0,
      cess: 0,
      totalTax: 0,
      netProceeds: sellValue,
      effectiveRateOnGainPct: 0,
      ruleLabel,
    };
  }

  const exemptionApplied = round2(Math.min(rawGain, exemptionLimit));
  const taxableGain = round2(Math.max(0, rawGain - exemptionApplied));
  const baseTax = round2(taxableGain * (baseRatePct / 100));
  const cess = round2(baseTax * HEALTH_AND_EDUCATION_CESS_RATE);
  const totalTax = round2(baseTax + cess);
  const netProceeds = round2(Math.max(0, sellValue - totalTax));
  const effectiveRateOnGainPct =
    rawGain > 0 ? round2((totalTax / rawGain) * 100) : 0;

  return {
    assetType: input.assetType,
    holdingPeriod: input.holdingPeriod,
    buyValue,
    sellValue,
    rawGain,
    isLoss: false,
    exemptionLimit,
    exemptionApplied,
    taxableGain,
    baseRatePct,
    baseTax,
    cess,
    totalTax,
    netProceeds,
    effectiveRateOnGainPct,
    ruleLabel,
  };
}
