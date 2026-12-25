import {
  CURRENCIES,
  getCurrencyByCode,
  type CurrencyItem,
} from "@/constants/currencies";

export interface CurrencyMeta extends CurrencyItem {
  locale: string;
}

export type SignDisplayOption = "auto" | "always" | "never";

export interface FormatMoneyOptions {
  /** Exact fraction digits. Omit for the currency's ISO 4217 default (e.g. 2 for INR/USD, 0 for JPY, 3 for KWD). */
  decimals?: number;
  /** Compact shorthand (e.g. ₹15L, ₹1.25Cr, $1.2M) for chart Y-axes & tight badges. */
  compact?: boolean;
  /** Include the currency symbol. Defaults to `true`. */
  withSymbol?: boolean;
  /** Controls sign placement via `Intl.NumberFormat` `signDisplay`. Defaults to `"auto"`. */
  sign?: SignDisplayOption;
  /** Formats `Math.abs(amount)` when the caller renders sign/color separately. Defaults to `false`. */
  absolute?: boolean;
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

/**
 * Explicit ISO 4217 -> BCP 47 locale mapping for every currency supported in WealthFlow.
 * Prevents device OS locale from breaking regional grouping (e.g. Indian 2,2,3 lakh/crore
 * grouping on phones set to en-US). Unknown codes fall back to "en-US".
 */
export const CURRENCY_LOCALE_MAP: Record<string, string> = {
  USD: "en-US",
  INR: "en-IN",
  EUR: "de-DE",
  GBP: "en-GB",
  CAD: "en-CA",
  AUD: "en-AU",
  JPY: "ja-JP",
  AED: "en-AE",
  SGD: "en-SG",
  CHF: "de-CH",
  CNY: "zh-CN",
  HKD: "en-HK",
  NZD: "en-NZ",
  SAR: "en-SA",
  QAR: "en-QA",
  KWD: "en-KW",
  KRW: "ko-KR",
  MYR: "en-MY",
  IDR: "id-ID",
  THB: "th-TH",
  PHP: "en-PH",
  VND: "vi-VN",
  PKR: "en-PK",
  BDT: "en-BD",
  LKR: "en-LK",
  NPR: "en-NP",
  BRL: "pt-BR",
  MXN: "es-MX",
  ARS: "es-AR",
  CLP: "es-CL",
  COP: "es-CO",
  ZAR: "en-ZA",
  NGN: "en-NG",
  KES: "en-KE",
  EGP: "en-EG",
  TRY: "tr-TR",
  SEK: "sv-SE",
  NOK: "nb-NO",
  DKK: "da-DK",
  PLN: "pl-PL",
  CZK: "cs-CZ",
  HUF: "hu-HU",
  ILS: "he-IL",
  TWD: "zh-TW",
};

const FEATURED_PRIORITY_SET = new Set<string>(FEATURED_CODES);

const FALLBACK_SYMBOL_MAP = new Map<string, string>(
  CURRENCIES.map((c) => [c.code, c.symbol]),
);

const formatterCache = new Map<string, Intl.NumberFormat | null>();
const symbolCache = new Map<string, string>();
const separatorCache = new Map<string, { group: string; decimal: string }>();

/**
 * Supported currencies ordered with featured currencies first
 * (INR, USD, EUR, GBP, AED, CAD, AUD, SGD, JPY, CHF), followed by the catalog.
 */
export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  ...FEATURED_CODES.map((code) => getCurrencyByCode(code)).map((item) => ({
    ...item,
    locale: CURRENCY_LOCALE_MAP[item.code] ?? "en-US",
  })),
  ...CURRENCIES.filter((item) => !FEATURED_PRIORITY_SET.has(item.code)).map(
    (item) => ({
      ...item,
      locale: CURRENCY_LOCALE_MAP[item.code] ?? "en-US",
    }),
  ),
];

function resolveCurrencyCode(code?: string | null): string {
  const normalized = (code || "INR").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(normalized) ? normalized : "INR";
}

function resolveLocale(code: string): string {
  return CURRENCY_LOCALE_MAP[code] ?? "en-US";
}

export function getCurrencyMeta(code?: string | null): CurrencyMeta {
  const normalized = resolveCurrencyCode(code);
  const base = getCurrencyByCode(normalized);
  return {
    ...base,
    locale: resolveLocale(base.code),
  };
}

function normalizeNumber(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  if (Object.is(value, -0) || Math.abs(value) < 1e-9) return 0;
  return value;
}

/**
 * Returns `true` when the normalized numeric value has no meaningful fractional part.
 * Useful for hero balances / KPI tiles that intentionally omit `.00`.
 */
export function isWholeAmount(value: number | null | undefined): boolean {
  const safe = normalizeNumber(value);
  return Math.abs(safe - Math.round(safe)) < 1e-6;
}

function normalizeSpaces(output: string): string {
  // Normalize narrow no-break spaces (U+202F) to standard NBSP (U+00A0)
  // for consistent rendering and hero font-width estimation across iOS/Android.
  return output.replace(/\u202F/g, "\u00A0");
}

function getCachedFormatter(
  locale: string,
  code: string,
  decimals: number | undefined,
  compact: boolean,
  withSymbol: boolean,
  signDisplay: SignDisplayOption,
): Intl.NumberFormat | null {
  const cacheKey = `${locale}|${code}|${decimals ?? "auto"}|${compact}|${withSymbol}|${signDisplay}`;
  if (formatterCache.has(cacheKey)) {
    return formatterCache.get(cacheKey) ?? null;
  }

  const baseOptions: Intl.NumberFormatOptions = {
    useGrouping: "always" as Intl.NumberFormatOptions["useGrouping"],
    signDisplay,
  };

  if (withSymbol) {
    baseOptions.style = "currency";
    baseOptions.currency = code;
    baseOptions.currencyDisplay = "symbol";
  } else {
    baseOptions.style = "decimal";
  }

  if (compact) {
    baseOptions.notation = "compact";
    baseOptions.maximumFractionDigits = decimals ?? 2;
    if (decimals !== undefined) {
      baseOptions.minimumFractionDigits = decimals;
    }
  } else if (decimals !== undefined) {
    const safeDecimals = Math.max(0, Math.min(6, Math.trunc(decimals)));
    baseOptions.minimumFractionDigits = safeDecimals;
    baseOptions.maximumFractionDigits = safeDecimals;
  }

  let formatter: Intl.NumberFormat | null = null;
  try {
    formatter = new Intl.NumberFormat(locale, baseOptions);
  } catch {
    // Fallback for older Hermes / Android Oreo (API 26-27) ICU quirks where
    // `useGrouping: "always"`, `signDisplay`, or `notation: "compact"` may throw.
    try {
      const compatOptions: Intl.NumberFormatOptions = {
        useGrouping: true,
      };
      if (withSymbol) {
        compatOptions.style = "currency";
        compatOptions.currency = code;
        compatOptions.currencyDisplay = "symbol";
      } else {
        compatOptions.style = "decimal";
      }
      if (!compact && decimals !== undefined) {
        const safeDecimals = Math.max(0, Math.min(6, Math.trunc(decimals)));
        compatOptions.minimumFractionDigits = safeDecimals;
        compatOptions.maximumFractionDigits = safeDecimals;
      } else if (compact) {
        compatOptions.maximumFractionDigits = decimals ?? 2;
      }
      formatter = new Intl.NumberFormat(locale, compatOptions);
    } catch {
      formatter = null;
    }
  }

  formatterCache.set(cacheKey, formatter);
  return formatter;
}

/**
 * Cached currency symbol lookup via `Intl.NumberFormat#formatToParts`,
 * falling back to the app catalog map for unsupported codes or older ICU.
 */
export function getCurrencySymbol(currencyCode?: string | null): string {
  const code = resolveCurrencyCode(currencyCode);
  const cached = symbolCache.get(code);
  if (cached !== undefined) return cached;

  const locale = resolveLocale(code);
  const fallback = FALLBACK_SYMBOL_MAP.get(code) ?? code;

  let resolved = fallback;
  try {
    const formatter = getCachedFormatter(locale, code, 0, false, true, "auto");
    if (formatter && typeof formatter.formatToParts === "function") {
      const part = formatter
        .formatToParts(0)
        .find((p) => p.type === "currency");
      if (part?.value) {
        resolved = part.value;
      }
    }
  } catch {
    resolved = fallback;
  }

  symbolCache.set(code, resolved);
  return resolved;
}

function getLocaleSeparators(currencyCode?: string | null): {
  group: string;
  decimal: string;
} {
  const code = resolveCurrencyCode(currencyCode);
  const locale = resolveLocale(code);
  const cached = separatorCache.get(locale);
  if (cached) return cached;

  let group = ",";
  let decimal = ".";
  try {
    const formatter = getCachedFormatter(locale, code, 2, false, false, "auto");
    if (formatter && typeof formatter.formatToParts === "function") {
      const parts = formatter.formatToParts(1234567.89);
      const groupPart = parts.find((p) => p.type === "group");
      const decimalPart = parts.find((p) => p.type === "decimal");
      if (groupPart?.value) {
        group = normalizeSpaces(groupPart.value);
      }
      if (decimalPart?.value) {
        decimal = decimalPart.value;
      }
    }
  } catch {
    group = ",";
    decimal = ".";
  }

  const result = { group, decimal };
  separatorCache.set(locale, result);
  return result;
}

function formatCompactSuffixFallback(
  value: number,
  code: string,
  withSymbol: boolean,
  sign: SignDisplayOption,
): string {
  const locale = resolveLocale(code);
  const abs = Math.abs(value);
  let scaled = abs;
  let suffix = "";

  if (locale === "en-IN") {
    if (abs >= 10_000_000) {
      scaled = abs / 10_000_000;
      suffix = "Cr";
    } else if (abs >= 100_000) {
      scaled = abs / 100_000;
      suffix = "L";
    } else if (abs >= 1_000) {
      scaled = abs / 1_000;
      suffix = "K";
    }
  } else {
    if (abs >= 1_000_000_000) {
      scaled = abs / 1_000_000_000;
      suffix = "B";
    } else if (abs >= 1_000_000) {
      scaled = abs / 1_000_000;
      suffix = "M";
    } else if (abs >= 1_000) {
      scaled = abs / 1_000;
      suffix = "K";
    }
  }

  const isExact = Math.abs(scaled - Math.round(scaled)) < 0.05;
  const maxFrac = suffix === "" ? 0 : isExact ? 0 : scaled >= 100 ? 0 : 2;
  const numStr = formatNumber(scaled, code, maxFrac)
    .replace(/([.,]\d*?[1-9])0+$/, "$1")
    .replace(/[.,]0+$/, "");

  const prefixSign =
    sign === "never"
      ? ""
      : value < 0
        ? "-"
        : sign === "always" && value > 0
          ? "+"
          : "";
  const sym = withSymbol ? getCurrencySymbol(code) : "";
  return `${prefixSign}${sym}${numStr}${suffix}`;
}

function didCompactAbbreviate(formatted: string, abs: number): boolean {
  if (abs < 1_000) return true;
  // Compact strings contain a letter/unit suffix (K, L, Cr, M, B, Mio., 万, 만, etc.)
  // or are noticeably shorter than the uncompacted digit string.
  const digitCount = (formatted.match(/\d/g) ?? []).length;
  const rawIntDigits = Math.floor(Math.log10(abs)) + 1;
  return digitCount < rawIntDigits;
}

/**
 * Formats a monetary amount using a cached, locale-explicit `Intl.NumberFormat`.
 */
export function formatMoney(
  amount: number | null | undefined,
  currencyCode = "INR",
  options?: FormatMoneyOptions,
): string {
  const code = resolveCurrencyCode(currencyCode);
  const locale = resolveLocale(code);
  const raw = normalizeNumber(amount);
  const value = options?.absolute ? Math.abs(raw) : raw;
  const compact = options?.compact ?? false;
  const withSymbol = options?.withSymbol ?? true;
  const sign = options?.sign ?? "auto";
  const decimals = options?.decimals;

  // Compact shorthand for chart axes & tight badges.
  // For `en-IN` and `en-US`, native `notation: "compact"` produces crisp `₹15L`, `₹1.25Cr`, `$1.5M`.
  // For locales where ICU doesn't abbreviate tightly (e.g. `de-DE` on 123k) or throws on older Android Oreo,
  // fall back cleanly to the lightweight compact suffix formatter.
  if (compact) {
    const abs = Math.abs(value);
    const formatter = getCachedFormatter(
      locale,
      code,
      decimals,
      true,
      withSymbol,
      sign,
    );
    if (formatter) {
      try {
        const formatted = normalizeSpaces(formatter.format(value));
        if (didCompactAbbreviate(formatted, abs)) {
          // Ensure signDisplay worked even if a compat formatter dropped it.
          if (
            sign === "always" &&
            value > 0 &&
            !formatted.startsWith("+") &&
            !formatted.includes("+")
          ) {
            return `+${formatted}`;
          }
          if (sign === "never") {
            return formatted.replace(/^[-+\u2212]/, "");
          }
          return formatted;
        }
      } catch {
        // Fall through to lightweight compact suffix helper
      }
    }
    return formatCompactSuffixFallback(value, code, withSymbol, sign);
  }

  const formatter = getCachedFormatter(
    locale,
    code,
    decimals,
    false,
    withSymbol,
    sign,
  );

  if (formatter) {
    try {
      const formatted = normalizeSpaces(formatter.format(value));
      // Guard against older ICU engines silently ignoring `signDisplay`.
      if (
        sign === "always" &&
        value > 0 &&
        !formatted.startsWith("+") &&
        !formatted.includes("+")
      ) {
        return `+${formatted}`;
      }
      if (sign === "never") {
        return formatted.replace(/^[-+\u2212]/, "");
      }
      return formatted;
    } catch {
      // Fall through to minimal safe fallback
    }
  }

  const safeDigits =
    decimals !== undefined ? decimals : code === "JPY" ? 0 : 2;
  const fallbackNum = Math.abs(value).toFixed(Math.max(0, safeDigits));
  const prefixSign =
    sign === "never"
      ? ""
      : value < 0
        ? "-"
        : sign === "always" && value > 0
          ? "+"
          : "";
  const sym = withSymbol ? getCurrencySymbol(code) : "";
  return `${prefixSign}${sym}${fallbackNum}`;
}

/**
 * Decimal-only locale grouping (no currency symbol) using the active currency's locale.
 */
export function formatNumber(
  value: number | null | undefined,
  currencyCode = "INR",
  decimals?: number,
): string {
  return formatMoney(value, currencyCode, {
    withSymbol: false,
    decimals,
  });
}

/**
 * Compact monetary shorthand for chart Y-axis ticks and tight badges (e.g. `₹15L`, `₹1.25Cr`, `$1.2M`).
 */
export function formatCompactMoney(
  amount: number | null | undefined,
  currencyCode = "INR",
): string {
  return formatMoney(amount, currencyCode, { compact: true });
}

/**
 * Formats live `<TextInput>` numeric entry with locale-specific grouping separators
 * while preserving partial decimals during typing (e.g. `"163400."` -> `"1,63,400."` for INR).
 */
export function formatLiveAmountInput(
  raw: string,
  currencyCode = "INR",
): string {
  if (!raw) return "";
  const { decimal } = getLocaleSeparators(currencyCode);

  // Allow digits plus `.` or `,` (users on mobile decimal-pad always emit `.` or `,`).
  const sanitized = raw.replace(/[^\d.,]/g, "");
  if (!sanitized) return "";

  let intRaw = sanitized;
  let decRaw = "";
  let hasDecimal = false;

  if (decimal === ",") {
    const commaIdx = sanitized.indexOf(",");
    const dotIdx = sanitized.lastIndexOf(".");
    if (commaIdx !== -1) {
      hasDecimal = true;
      intRaw = sanitized.slice(0, commaIdx).replace(/[.,]/g, "");
      decRaw = sanitized
        .slice(commaIdx + 1)
        .replace(/[.,]/g, "")
        .slice(0, 2);
    } else if (dotIdx !== -1) {
      const afterDot = sanitized.slice(dotIdx + 1);
      // Treat a trailing dot or 1-2 digit fraction from the OS decimal-pad as decimal;
      // treat `.000` / multiple dots as group separators.
      const dotCount = (sanitized.match(/\./g) ?? []).length;
      if (dotCount === 1 && afterDot.length <= 2) {
        hasDecimal = true;
        intRaw = sanitized.slice(0, dotIdx).replace(/\./g, "");
        decRaw = afterDot;
      } else {
        intRaw = sanitized.replace(/\./g, "");
      }
    }
  } else {
    const dotIdx = sanitized.indexOf(".");
    if (dotIdx !== -1) {
      hasDecimal = true;
      intRaw = sanitized.slice(0, dotIdx).replace(/[.,]/g, "");
      decRaw = sanitized
        .slice(dotIdx + 1)
        .replace(/[.,]/g, "")
        .slice(0, 2);
    } else {
      intRaw = sanitized.replace(/,/g, "");
    }
  }

  const normalizedInt = intRaw.replace(/^0+(?=\d)/, "");
  let formattedInt = normalizedInt;
  if (normalizedInt.length > 0) {
    const intNum = Number(normalizedInt);
    if (Number.isFinite(intNum)) {
      formattedInt = formatNumber(intNum, currencyCode, 0);
    }
  } else if (hasDecimal) {
    formattedInt = "0";
  }

  return hasDecimal ? `${formattedInt}${decimal}${decRaw}` : formattedInt;
}

/**
 * Parses a localized currency/amount string into a finite number (`NaN` if empty or invalid).
 * Handles currency symbols, whitespace/NBSP, Indian `1,25,000.50`, US `125,000.50`,
 * Swiss `1'234.50`, and European `1.234,56` inputs cleanly.
 */
export function parseLocalizedAmount(
  input: string | number | null | undefined,
  currencyCode = "INR",
): number {
  if (typeof input === "number") {
    return Number.isFinite(input) ? normalizeNumber(input) : NaN;
  }
  if (typeof input !== "string") return NaN;

  // Strip bidi marks and trim
  let cleaned = input.replace(/[\u200E\u200F\u202A-\u202E]/g, "").trim();
  if (!cleaned) return NaN;

  // Detect sign before stripping symbols
  const isNegative = /^[-−\u2212]/.test(cleaned) || /[-−\u2212]\s*$/.test(cleaned);
  cleaned = cleaned.replace(/[+−\u2212-]/g, "");

  // Remove known currency symbol & ISO code (prevents e.g. "CA$", "CHF", "Rs.", "kr.")
  const code = resolveCurrencyCode(currencyCode);
  const symbol = getCurrencySymbol(code);
  const catalogSymbol = FALLBACK_SYMBOL_MAP.get(code);

  for (const token of [symbol, catalogSymbol, code]) {
    if (token) {
      cleaned = cleaned.split(token).join("");
    }
  }

  // Strip remaining currency letters, apostrophes (Swiss grouping), and all spaces/NBSP
  cleaned = cleaned
    .replace(/[\s\u00A0\u202F'’]/g, "")
    .replace(/[^0-9.,]/g, "");

  if (!cleaned || !/\d/.test(cleaned)) return NaN;

  const { decimal } = getLocaleSeparators(code);
  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");
  const dotCount = (cleaned.match(/\./g) ?? []).length;
  const commaCount = (cleaned.match(/,/g) ?? []).length;

  let canonical = cleaned;

  if (dotCount > 0 && commaCount > 0) {
    // Whichever separator appears last is the decimal separator.
    if (lastComma > lastDot) {
      // European: "1.234,56" -> "1234.56"
      canonical = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      // US/IN: "1,25,000.50" -> "125000.50"
      canonical = cleaned.replace(/,/g, "");
    }
  } else if (commaCount > 0) {
    if (decimal === ",") {
      // Locale uses comma as decimal separator: "123,45" -> "123.45"
      if (commaCount > 1) return NaN;
      canonical = cleaned.replace(",", ".");
    } else if (commaCount === 1 && cleaned.length - lastComma - 1 === 2 && cleaned.length <= 6) {
      // Ambiguous single comma with 2 trailing digits (e.g. pasted "123,45" in en-US)
      // Wait: "1,25" is never valid thousands grouping, treat as decimal.
      canonical = cleaned.replace(",", ".");
    } else if (commaCount === 1 && cleaned.length - lastComma - 1 !== 3) {
      // Reject malformed single comma like "12,3456" unless it's 1-2 decimal digits
      if (cleaned.length - lastComma - 1 <= 2) {
        canonical = cleaned.replace(",", ".");
      } else {
        return NaN;
      }
    } else {
      // Standard thousands grouping: "1,234" or "1,25,000"
      canonical = cleaned.replace(/,/g, "");
    }
  } else if (dotCount > 0) {
    if (decimal === ",") {
      // In comma-decimal locales (de-DE, pt-BR, etc.), multiple dots or a single dot
      // with exactly 3 trailing digits represent thousands separators ("1.234" -> 1234).
      if (dotCount > 1 || cleaned.length - lastDot - 1 === 3) {
        canonical = cleaned.replace(/\./g, "");
      } else {
        canonical = cleaned;
      }
    } else if (dotCount > 1) {
      // Reject invalid inputs like "12..34" or "1.2.3" in dot-decimal locales
      return NaN;
    }
  }

  // Accept optional trailing decimal after integer digits (e.g. "100." -> 100),
  // while still rejecting empty input and a lone separator (".").
  if (!/^\d+(?:\.\d*)?$/.test(canonical)) return NaN;
  const parsed = Number.parseFloat(canonical);
  if (!Number.isFinite(parsed)) return NaN;
  const signed = isNegative ? -parsed : parsed;
  return normalizeNumber(signed);
}
