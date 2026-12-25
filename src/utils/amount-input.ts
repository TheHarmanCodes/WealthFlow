import { CURRENCY_LOCALE_MAP, formatNumber } from "@/utils/currency";

export interface SanitizeAmountOptions {
  /** Maximum digits allowed before the decimal separator. Defaults to `11`. */
  maxIntegerDigits?: number;
  /** Maximum digits allowed after the decimal separator. Defaults to the currency's ISO 4217 minor units (e.g. 2 for INR/USD, 0 for JPY, 3 for KWD). */
  maxDecimals?: number;
  /** Whether a leading minus sign is permitted. Defaults to `false`. */
  allowNegative?: boolean;
  /** Previous canonical raw value (used to cleanly reject over-limit appends and preserve separator identity). */
  previousRaw?: string;
  /** Previous formatted display value (used to distinguish edits of generated grouping separators from pasted foreign decimals). */
  previousDisplay?: string;
}

export interface SanitizedAmountResult {
  /** Canonical unformatted string using `.` as decimal separator (safe for forms/Zod/SQLite). Empty string when cleared. */
  raw: string;
  /** Locale-grouped display string for `<TextInput value={...}>` (preserves active trailing `.`/`,` and decimal zeros). */
  display: string;
  /** Parsed finite number, or `null` if the input is empty or contains only a lone sign. */
  numericValue: number | null;
  /** `true` when input exceeded `maxIntegerDigits` and extra digits were blocked/clamped. */
  hitMaxLimit: boolean;
}

export const DEFAULT_MAX_INTEGER_DIGITS = 11;

const maxDecimalsCache = new Map<string, number>();
const separatorCache = new Map<string, { group: string; decimal: string }>();

function resolveCode(currencyCode?: string | null): string {
  const normalized = (currencyCode || "INR").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(normalized) ? normalized : "INR";
}

function resolveLocale(currencyCode?: string | null): string {
  return CURRENCY_LOCALE_MAP[resolveCode(currencyCode)] ?? "en-US";
}

/**
 * Returns the ISO 4217 default decimal digit count for a currency
 * (e.g. `2` for INR/USD/EUR/GBP, `0` for JPY/KRW/VND/CLP, `3` for KWD).
 */
export function getCurrencyMaxDecimals(currencyCode?: string | null): number {
  const code = resolveCode(currencyCode);
  const cached = maxDecimalsCache.get(code);
  if (cached !== undefined) return cached;

  let digits = code === "JPY" ? 0 : 2;
  try {
    const formatter = new Intl.NumberFormat(resolveLocale(code), {
      style: "currency",
      currency: code,
    });
    const resolved = formatter.resolvedOptions().maximumFractionDigits;
    if (typeof resolved === "number" && Number.isFinite(resolved)) {
      digits = Math.max(0, Math.min(4, resolved));
    }
  } catch {
    digits = code === "JPY" ? 0 : 2;
  }

  maxDecimalsCache.set(code, digits);
  return digits;
}

/**
 * Returns the locale's grouping and decimal separator characters for a currency code.
 */
export function getAmountLocaleSeparators(currencyCode?: string | null): {
  group: string;
  decimal: string;
} {
  const locale = resolveLocale(currencyCode);
  const cached = separatorCache.get(locale);
  if (cached) return cached;

  let group = ",";
  let decimal = ".";
  try {
    const formatter = new Intl.NumberFormat(locale, {
      style: "decimal",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: "always" as Intl.NumberFormatOptions["useGrouping"],
    });
    if (typeof formatter.formatToParts === "function") {
      const parts = formatter.formatToParts(1234567.89);
      const groupPart = parts.find((p) => p.type === "group");
      const decimalPart = parts.find((p) => p.type === "decimal");
      if (groupPart?.value) {
        group = groupPart.value.replace(/\u202F/g, "\u00A0");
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

function escapeRegExp(char: string): string {
  return char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isDigitChar(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function countDigits(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (isDigitChar(text[i])) count += 1;
  }
  return count;
}

/**
 * Formats a canonical raw numeric string (e.g. `"580000.5"` or `"0."`) into its
 * locale-grouped display string using `src/utils/currency.ts`.
 */
export function formatRawAmountDisplay(
  raw: string,
  currencyCode = "INR",
): string {
  if (!raw) return "";
  const isNegative = raw.startsWith("-");
  const unsigned = isNegative ? raw.slice(1) : raw;
  if (!unsigned) return isNegative ? "-" : "";

  const dotIdx = unsigned.indexOf(".");
  const hasDecimal = dotIdx !== -1;
  const intPart = hasDecimal ? unsigned.slice(0, dotIdx) : unsigned;
  const decPart = hasDecimal ? unsigned.slice(dotIdx + 1) : "";

  const { decimal } = getAmountLocaleSeparators(currencyCode);

  let formattedInt = intPart;
  if (intPart.length > 0) {
    const intNum = Number(intPart);
    if (Number.isFinite(intNum)) {
      formattedInt = formatNumber(intNum, currencyCode, 0);
    }
  } else if (hasDecimal) {
    formattedInt = "0";
  }

  const signPrefix = isNegative ? "-" : "";
  return hasDecimal
    ? `${signPrefix}${formattedInt}${decimal}${decPart}`
    : `${signPrefix}${formattedInt}`;
}

function isSubsequence(shorter: string, longer: string): boolean {
  let i = 0;
  for (let j = 0; j < longer.length && i < shorter.length; j += 1) {
    if (shorter[i] === longer[j]) i += 1;
  }
  return i === shorter.length;
}

/**
 * Returns `true` when `nextStripped` is a deletion/edit of a previous non-decimal
 * display string that already contained the given grouping separator.
 */
function isEditingGeneratedGroupingSeparator(
  previousRaw: string | undefined,
  previousDisplay: string | undefined,
  nextStripped: string,
  groupSep: string,
): boolean {
  if (!previousRaw || previousRaw.includes(".")) return false;
  if (!previousDisplay || !previousDisplay.includes(groupSep)) return false;
  const prevClean = previousDisplay.replace(/[^0-9.,]/g, "");
  if (!prevClean || nextStripped.length > prevClean.length) return false;
  return isSubsequence(nextStripped, prevClean);
}

/**
 * Pure sanitizer & live formatter for currency/amount `<TextInput>` fields.
 * Handles typed input, pasted formatted strings (`"₹ 1,25,000.50"`, `"1.234,56"` in EUR),
 * leading-zero collapsing (`"00000"` -> `"0"`, `"00045"` -> `"45"`), currency minor-unit
 * precision caps, and integer length overflow limits (`hitMaxLimit`).
 */
export function sanitizeAmountInput(
  rawInput: string,
  currencyCode = "INR",
  options?: SanitizeAmountOptions,
): SanitizedAmountResult {
  const code = resolveCode(currencyCode);
  const maxIntegerDigits = Math.max(
    1,
    Math.trunc(options?.maxIntegerDigits ?? DEFAULT_MAX_INTEGER_DIGITS),
  );
  const maxDecimals = Math.max(
    0,
    Math.trunc(options?.maxDecimals ?? getCurrencyMaxDecimals(code)),
  );
  const allowNegative = options?.allowNegative ?? false;
  const { decimal } = getAmountLocaleSeparators(code);

  if (typeof rawInput !== "string") {
    return { raw: "", display: "", numericValue: null, hitMaxLimit: false };
  }

  // Strip bidi marks and detect optional leading negative sign.
  let cleaned = rawInput.replace(/[\u200E\u200F\u202A-\u202E]/g, "").trim();
  if (!cleaned) {
    return { raw: "", display: "", numericValue: null, hitMaxLimit: false };
  }

  const isNegative =
    allowNegative && /^[-−\u2212]/.test(cleaned.replace(/^[^\d\-−\u2212]+/, ""));

  // Keep only digits and potential decimal/group separators (`.`, `,`).
  // Currency symbols, spaces, NBSP, Swiss apostrophes (`'`), and letters are stripped.
  const stripped = cleaned.replace(/[^0-9.,]/g, "");
  if (!stripped) {
    if (isNegative) {
      return { raw: "-", display: "-", numericValue: null, hitMaxLimit: false };
    }
    return { raw: "", display: "", numericValue: null, hitMaxLimit: false };
  }

  // Determine which characters in `stripped` represent the decimal separator vs grouping separators.
  const dotCount = (stripped.match(/\./g) ?? []).length;
  const commaCount = (stripped.match(/,/g) ?? []).length;
  const lastDot = stripped.lastIndexOf(".");
  const lastComma = stripped.lastIndexOf(",");

  let intRaw = "";
  let decRaw = "";
  let hasDecimal = false;

  if (maxDecimals === 0) {
    // Zero-decimal currencies (e.g. JPY, KRW): identify the decimal separator before
    // stripping grouping characters so pasted "1,234.50" becomes "1234", not "123450".
    if (dotCount > 0 && commaCount > 0) {
      const decimalIdx = Math.max(lastDot, lastComma);
      intRaw = stripped.slice(0, decimalIdx).replace(/\D/g, "");
    } else if (
      dotCount === 1 &&
      commaCount === 0 &&
      stripped.length - lastDot - 1 <= 2
    ) {
      intRaw = stripped.slice(0, lastDot).replace(/\D/g, "");
    } else if (
      commaCount === 1 &&
      dotCount === 0 &&
      stripped.length - lastComma - 1 <= 2
    ) {
      intRaw = stripped.slice(0, lastComma).replace(/\D/g, "");
    } else {
      intRaw = stripped.replace(/\D/g, "");
    }
  } else if (dotCount > 0 && commaCount > 0) {
    // Both separators present: whichever appears last is the decimal separator (handles pasted US/IN/EUR).
    hasDecimal = true;
    if (lastComma > lastDot) {
      intRaw = stripped.slice(0, lastComma).replace(/\D/g, "");
      decRaw = stripped.slice(lastComma + 1).replace(/\D/g, "");
    } else {
      intRaw = stripped.slice(0, lastDot).replace(/\D/g, "");
      decRaw = stripped.slice(lastDot + 1).replace(/\D/g, "");
    }
  } else if (decimal === ",") {
    if (commaCount > 0) {
      const firstComma = stripped.indexOf(",");
      hasDecimal = true;
      intRaw = stripped.slice(0, firstComma).replace(/\D/g, "");
      decRaw = stripped.slice(firstComma + 1).replace(/\D/g, "");
    } else if (dotCount > 0) {
      const afterDot = stripped.slice(lastDot + 1);
      const isEditingGroupedDots = isEditingGeneratedGroupingSeparator(
        options?.previousRaw,
        options?.previousDisplay,
        stripped,
        ".",
      );
      const isNewlyEnteredTrailingDot =
        stripped.endsWith(".") && !options?.previousDisplay?.endsWith(".");

      if (isNewlyEnteredTrailingDot) {
        // Recognize a newly typed trailing dot even when earlier dots are grouping separators (e.g. "1.000." -> "1000.").
        hasDecimal = true;
        intRaw = stripped.slice(0, lastDot).replace(/\D/g, "");
        decRaw = "";
      } else if (isEditingGroupedDots) {
        // Deleting digits from a grouped EUR integer like "1.234" -> "1.23" must remain an integer ("123"), not "1.23".
        intRaw = stripped.replace(/\D/g, "");
      } else if (
        dotCount === 1 &&
        afterDot.length !== 3 &&
        afterDot.length <= maxDecimals
      ) {
        hasDecimal = true;
        intRaw = stripped.slice(0, lastDot).replace(/\D/g, "");
        decRaw = afterDot.replace(/\D/g, "");
      } else {
        intRaw = stripped.replace(/\D/g, "");
      }
    } else {
      intRaw = stripped.replace(/\D/g, "");
    }
  } else {
    // Dot-decimal locales (en-IN, en-US, en-GB, de-CH, etc.).
    if (dotCount > 0) {
      const firstDot = stripped.indexOf(".");
      hasDecimal = true;
      intRaw = stripped.slice(0, firstDot).replace(/\D/g, "");
      decRaw = stripped.slice(firstDot + 1).replace(/\D/g, "");
    } else if (commaCount === 1 && stripped.length - lastComma - 1 !== 3) {
      const afterComma = stripped.slice(lastComma + 1);
      const isEditingGroupedComma = isEditingGeneratedGroupingSeparator(
        options?.previousRaw,
        options?.previousDisplay,
        stripped,
        ",",
      );
      // Only treat a lone comma as a pasted foreign decimal when it is NOT an edit
      // of an existing generated grouping separator (e.g. "1,234" -> "1,23" must stay "123").
      if (!isEditingGroupedComma && afterComma.length <= maxDecimals) {
        hasDecimal = true;
        intRaw = stripped.slice(0, lastComma).replace(/\D/g, "");
        decRaw = afterComma.replace(/\D/g, "");
      } else {
        intRaw = stripped.replace(/\D/g, "");
      }
    } else {
      intRaw = stripped.replace(/\D/g, "");
    }
  }

  // Flag overflow if user pasted/spammed more zeros or digits than maxIntegerDigits.
  const rawIntDigitsBeforeCollapse = intRaw.length;
  const allZerosSpam =
    rawIntDigitsBeforeCollapse > maxIntegerDigits && /^0+$/.test(intRaw);

  // Leading-zero normalization:
  // "00000" -> "0", "00045" -> "45", "05" -> "5", ".5" -> "0.5", "00.50" -> "0.50"
  let normalizedInt = intRaw.replace(/^0+/, "");
  if (normalizedInt.length === 0) {
    if (intRaw.length > 0 || hasDecimal) {
      normalizedInt = "0";
    }
  }

  let hitMaxLimit = allZerosSpam;

  if (normalizedInt.length > maxIntegerDigits) {
    hitMaxLimit = true;
    const prevRaw = options?.previousRaw;
    if (prevRaw) {
      const prevUnsigned = prevRaw.startsWith("-") ? prevRaw.slice(1) : prevRaw;
      const prevInt = prevUnsigned.includes(".")
        ? prevUnsigned.slice(0, prevUnsigned.indexOf("."))
        : prevUnsigned;
      // Preserve the previous valid integer part if user typed 1 extra digit at max capacity.
      if (
        prevInt.length === maxIntegerDigits &&
        normalizedInt.length === maxIntegerDigits + 1
      ) {
        normalizedInt = prevInt;
      } else {
        normalizedInt = normalizedInt.slice(0, maxIntegerDigits);
      }
    } else {
      normalizedInt = normalizedInt.slice(0, maxIntegerDigits);
    }
  }

  const normalizedDec = hasDecimal ? decRaw.slice(0, maxDecimals) : "";

  if (!normalizedInt && !hasDecimal) {
    return {
      raw: isNegative ? "-" : "",
      display: isNegative ? "-" : "",
      numericValue: null,
      hitMaxLimit,
    };
  }

  const signPrefix = isNegative ? "-" : "";
  const raw = hasDecimal
    ? `${signPrefix}${normalizedInt || "0"}.${normalizedDec}`
    : `${signPrefix}${normalizedInt}`;

  const display = formatRawAmountDisplay(raw, code);
  const parsed = Number.parseFloat(raw);
  const numericValue = Number.isFinite(parsed)
    ? Object.is(parsed, -0) || Math.abs(parsed) < 1e-9
      ? 0
      : parsed
    : null;

  return { raw, display, numericValue, hitMaxLimit };
}

/**
 * When pressing backspace immediately after a locale grouping separator
 * (e.g. `"5,80,000"` → deleting `,` produces `"5,80000"`), removes the digit
 * right before that separator so the cursor is never trapped behind a comma.
 */
export function applySeparatorAwareBackspace(
  prevDisplay: string,
  nextInput: string,
  currencyCode = "INR",
): string {
  if (!prevDisplay || nextInput.length !== prevDisplay.length - 1) {
    return nextInput;
  }

  const { group } = getAmountLocaleSeparators(currencyCode);
  const groupRegex = new RegExp(`[${escapeRegExp(group)}\\s\\u00A0\\u202F'’]`);

  let diffIdx = -1;
  for (let i = 0; i < prevDisplay.length; i += 1) {
    if (prevDisplay[i] !== nextInput[i]) {
      diffIdx = i;
      break;
    }
  }
  if (diffIdx === -1) return nextInput;

  const deletedChar = prevDisplay[diffIdx];
  if (
    !groupRegex.test(deletedChar) ||
    countDigits(prevDisplay) !== countDigits(nextInput)
  ) {
    return nextInput;
  }

  // Delete the digit immediately before the removed separator.
  for (let i = diffIdx - 1; i >= 0; i -= 1) {
    if (isDigitChar(nextInput[i])) {
      return nextInput.slice(0, i) + nextInput.slice(i + 1);
    }
  }

  return nextInput;
}

/**
 * Maps a caret position from `input` onto `formattedDisplay` by counting how many
 * logical digits/decimal separators appeared before the caret.
 */
export function computeCaretAfterFormat(
  editedInput: string,
  editedCaret: number,
  formattedDisplay: string,
  currencyCode = "INR",
): number {
  const { decimal } = getAmountLocaleSeparators(currencyCode);
  const clampedCaret = Math.max(0, Math.min(editedInput.length, editedCaret));
  const trailingDotIsDecimal =
    decimal === "," &&
    !editedInput.includes(",") &&
    editedInput.endsWith(".");

  let logicalBefore = 0;
  for (let i = 0; i < clampedCaret; i += 1) {
    const ch = editedInput[i];
    if (
      isDigitChar(ch) ||
      ch === decimal ||
      (trailingDotIsDecimal && i === editedInput.length - 1)
    ) {
      logicalBefore += 1;
    }
  }

  if (logicalBefore === 0) return 0;

  let seen = 0;
  for (let i = 0; i < formattedDisplay.length; i += 1) {
    const ch = formattedDisplay[i];
    if (isDigitChar(ch) || ch === decimal) {
      seen += 1;
      if (seen === logicalBefore) {
        return i + 1;
      }
    }
  }

  return formattedDisplay.length;
}

/**
 * Parses a canonical dot-decimal string (e.g. `"1.234"`, `"100."`, `"580000.5"`)
 * without locale inference. Returns `NaN` for empty or malformed strings.
 */
export function parseCanonicalAmount(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || !/^-?\d+(?:\.\d*)?$/.test(trimmed)) return NaN;
  const num = Number.parseFloat(trimmed);
  if (!Number.isFinite(num)) return NaN;
  return Object.is(num, -0) || Math.abs(num) < 1e-9 ? 0 : num;
}
