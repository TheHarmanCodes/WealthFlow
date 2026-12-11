import { CURRENCIES, getCurrencyByCode, type CurrencyItem } from "@/constants/currencies";

export interface CurrencyMeta extends CurrencyItem {
  locale: string;
}

const FEATURED_CODES = [
  "INR",
  "USD",
  "EUR",
  "GBP",
  "AED",
  "CAD",
  "AUD",
  "SGD",
  "JPY",
  "CHF",
] as const;

const CURRENCY_LOCALE_MAP: Record<string, string> = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  AED: "en-AE",
  CAD: "en-CA",
  AUD: "en-AU",
  SGD: "en-SG",
  JPY: "ja-JP",
  CHF: "de-CH",
};

const FEATURED_PRIORITY_SET = new Set<string>(FEATURED_CODES);

/**
 * Supported currencies ordered with featured currencies first (INR, USD, EUR, GBP, AED, CAD, AUD, SGD, JPY, CHF),
 * followed by the rest of the catalog.
 */
export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  ...FEATURED_CODES.map((code) => getCurrencyByCode(code)).map((item) => ({
    ...item,
    locale: CURRENCY_LOCALE_MAP[item.code] ?? "en-US",
  })),
  ...CURRENCIES.filter((item) => !FEATURED_PRIORITY_SET.has(item.code)).map((item) => ({
    ...item,
    locale: CURRENCY_LOCALE_MAP[item.code] ?? "en-US",
  })),
];

export function getCurrencyMeta(code?: string | null): CurrencyMeta {
  const normalized = (code || "INR").trim().toUpperCase();
  const base = getCurrencyByCode(normalized);
  return {
    ...base,
    locale: CURRENCY_LOCALE_MAP[base.code] ?? "en-US",
  };
}

export function getCurrencySymbol(code?: string | null): string {
  return getCurrencyMeta(code).symbol;
}

export interface FormatCurrencyOptions {
  compact?: boolean;
  decimals?: number;
}

export function formatCurrency(
  amount: number,
  code = "INR",
  options?: FormatCurrencyOptions,
): string {
  const meta = getCurrencyMeta(code);
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safeAmount);
  const sign = safeAmount < 0 ? "-" : "";

  if (options?.compact) {
    if (meta.code === "INR") {
      if (abs >= 10_000_000) {
        return `${sign}${meta.symbol}${(abs / 10_000_000).toFixed(2)} Cr`;
      }
      if (abs >= 100_000) {
        return `${sign}${meta.symbol}${(abs / 100_000).toFixed(2)} L`;
      }
      if (abs >= 1_000) {
        return `${sign}${meta.symbol}${(abs / 1_000).toFixed(1)}k`;
      }
    } else {
      if (abs >= 1_000_000_000) {
        return `${sign}${meta.symbol}${(abs / 1_000_000_000).toFixed(2)}B`;
      }
      if (abs >= 1_000_000) {
        return `${sign}${meta.symbol}${(abs / 1_000_000).toFixed(2)}M`;
      }
      if (abs >= 1_000) {
        return `${sign}${meta.symbol}${(abs / 1_000).toFixed(1)}k`;
      }
    }
  }

  const defaultDecimals = meta.code === "JPY" ? 0 : 2;
  const decimals = options?.decimals ?? defaultDecimals;

  const formatted = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);

  return `${sign}${meta.symbol}${formatted}`;
}
