import { Platform, type TextStyle } from "react-native";
import { colors } from "./colors";

export type FontWeightKey = "regular" | "medium" | "semibold" | "bold";
export type EffectiveFontMode = "inter" | "system";
export type TypographyRole = "chrome" | "body" | "amount";

export const INTER_FONT_FAMILIES: Record<FontWeightKey, string> = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
};

const NUMERIC_WEIGHTS: Record<FontWeightKey, TextStyle["fontWeight"]> = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
};

export const BASELINE_VIEWPORT_WIDTH = 390;
export const VIEWPORT_SCALE_DAMPING = 0.35;
export const MIN_VIEWPORT_SCALE = 0.9;
export const MAX_VIEWPORT_SCALE = 1.12;

export function computeViewportScale(windowWidth: number): number {
  if (!Number.isFinite(windowWidth) || windowWidth <= 0) {
    return 1;
  }
  const rawScale = windowWidth / BASELINE_VIEWPORT_WIDTH;
  const damped = 1 + (rawScale - 1) * VIEWPORT_SCALE_DAMPING;
  return Math.min(MAX_VIEWPORT_SCALE, Math.max(MIN_VIEWPORT_SCALE, damped));
}

export function scaleFontSize(
  baseSize: number,
  viewportScale: number,
  minSize?: number,
  maxSize?: number,
): number {
  const scaled = baseSize + (baseSize * viewportScale - baseSize);
  const low = minSize ?? baseSize * MIN_VIEWPORT_SCALE;
  const high = maxSize ?? baseSize * MAX_VIEWPORT_SCALE;
  const clamped = Math.min(high, Math.max(low, scaled));
  return Math.round(clamped * 2) / 2;
}

/**
 * Estimates rendered string width (in em units) for currency & KPI numbers so
 * Android never relies on native `adjustsFontSizeToFit`, which can collapse short
 * strings like "₹0" to microscopic sizes on Oreo / constrained flex passes.
 */
function estimateTextEmWidth(text: string, weight: FontWeightKey): number {
  let em = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "," || ch === "." || ch === "'" || ch === ":" || ch === ";") {
      em += 0.28;
    } else if (ch === " ") {
      em += 0.24;
    } else if (ch === "\u00A0") {
      em += 0.24;
    } else if (ch === "+" || ch === "-" || ch === "−" || ch === "–" || ch === "·") {
      em += 0.52;
    } else if (ch === "•") {
      em += 0.56;
    } else if (ch >= "0" && ch <= "9") {
      // Tabular digits are slightly wider than proportional '1'
      em += 0.62;
    } else if (
      ch === "₹" ||
      ch === "$" ||
      ch === "€" ||
      ch === "£" ||
      ch === "¥" ||
      ch === "₩" ||
      ch === "₽" ||
      ch === "฿" ||
      ch === "₫" ||
      ch === "₦"
    ) {
      em += 0.66;
    } else if (ch >= "A" && ch <= "Z") {
      em += ch === "W" || ch === "M" ? 0.86 : ch === "I" ? 0.34 : 0.68;
    } else if (ch >= "a" && ch <= "z") {
      em += ch === "w" || ch === "m" ? 0.78 : ch === "i" || ch === "l" ? 0.28 : 0.54;
    } else {
      em += 0.68;
    }
  }
  const weightBoost =
    weight === "bold" ? 1.05 : weight === "semibold" ? 1.03 : 1.0;
  return em * weightBoost;
}

export function computeFittedFontSize({
  text,
  baseFontSize,
  containerWidth,
  minFontSize,
  weight = "bold",
  isInter = true,
  fontScale = 1,
  letterSpacing = 0,
}: {
  text: string;
  baseFontSize: number;
  containerWidth: number;
  minFontSize: number;
  weight?: FontWeightKey;
  isInter?: boolean;
  fontScale?: number;
  letterSpacing?: number;
}): number {
  const safeBase = Math.max(minFontSize, baseFontSize);
  if (!text || !Number.isFinite(containerWidth) || containerWidth <= 0) {
    return safeBase;
  }

  const effectiveScale = Math.max(1, fontScale);
  const emWidth = estimateTextEmWidth(text, weight) * (isInter ? 1.05 : 1.0);
  const trackingPx =
    text.length > 1 ? letterSpacing * (text.length - 1) : 0;
  const requiredWidth =
    Math.max(0, emWidth * safeBase + trackingPx) * effectiveScale;

  // Keep full base size whenever the text comfortably fits (never shrinks "₹0"!)
  const usableWidth = containerWidth * 0.98;
  if (requiredWidth <= usableWidth || emWidth <= 0) {
    return safeBase;
  }

  const availableForGlyphs = Math.max(1, usableWidth - trackingPx * effectiveScale);
  const rawFitted = availableForGlyphs / (emWidth * effectiveScale);
  const clamped = Math.min(safeBase, Math.max(minFontSize, rawFitted));
  return Math.round(clamped * 2) / 2;
}

export interface TypographyTokenSpec {
  baseSize: number;
  minSize: number;
  maxSize: number;
  lineHeightRatio: number;
  letterSpacingInter: number;
  letterSpacingSystem: number;
  weight: FontWeightKey;
  maxFontSizeMultiplier: number;
  role: TypographyRole;
  tabularNums?: boolean;
}

export const TYPOGRAPHY_TOKENS = {
  heroAmount: {
    baseSize: 40,
    minSize: 34,
    maxSize: 45,
    lineHeightRatio: 1.15,
    letterSpacingInter: -0.9,
    letterSpacingSystem: -0.8,
    weight: "bold",
    maxFontSizeMultiplier: 1.12,
    role: "amount",
    tabularNums: true,
  },
  kpiValue: {
    baseSize: 22,
    minSize: 19,
    maxSize: 25,
    lineHeightRatio: 1.2,
    letterSpacingInter: -0.4,
    letterSpacingSystem: -0.3,
    weight: "bold",
    maxFontSizeMultiplier: 1.12,
    role: "amount",
    tabularNums: true,
  },
  screenTitle: {
    baseSize: 28,
    minSize: 24,
    maxSize: 32,
    lineHeightRatio: 1.2,
    letterSpacingInter: -0.6,
    letterSpacingSystem: -0.45,
    weight: "bold",
    maxFontSizeMultiplier: 1.15,
    role: "chrome",
  },
  sectionTitle: {
    baseSize: 13,
    minSize: 11.5,
    maxSize: 14.5,
    lineHeightRatio: 1.3,
    letterSpacingInter: 0.45,
    letterSpacingSystem: 0.4,
    weight: "semibold",
    maxFontSizeMultiplier: 1.15,
    role: "chrome",
  },
  cardTitle: {
    baseSize: 16,
    minSize: 14.5,
    maxSize: 18,
    lineHeightRatio: 1.25,
    letterSpacingInter: -0.25,
    letterSpacingSystem: -0.15,
    weight: "bold",
    maxFontSizeMultiplier: 1.15,
    role: "chrome",
  },
  body: {
    baseSize: 15,
    minSize: 13.5,
    maxSize: 17,
    lineHeightRatio: 1.42,
    letterSpacingInter: -0.1,
    letterSpacingSystem: 0,
    weight: "regular",
    maxFontSizeMultiplier: 1.28,
    role: "body",
  },
  bodyMuted: {
    baseSize: 14,
    minSize: 12.5,
    maxSize: 16,
    lineHeightRatio: 1.4,
    letterSpacingInter: -0.05,
    letterSpacingSystem: 0,
    weight: "regular",
    maxFontSizeMultiplier: 1.28,
    role: "body",
  },
  label: {
    baseSize: 14,
    minSize: 12.5,
    maxSize: 16,
    lineHeightRatio: 1.32,
    letterSpacingInter: -0.1,
    letterSpacingSystem: 0,
    weight: "medium",
    maxFontSizeMultiplier: 1.2,
    role: "body",
  },
  caption: {
    baseSize: 12,
    minSize: 11,
    maxSize: 13.5,
    lineHeightRatio: 1.36,
    letterSpacingInter: 0,
    letterSpacingSystem: 0,
    weight: "regular",
    maxFontSizeMultiplier: 1.25,
    role: "body",
  },
  badge: {
    baseSize: 11,
    minSize: 10,
    maxSize: 12.5,
    lineHeightRatio: 1.25,
    letterSpacingInter: 0.05,
    letterSpacingSystem: 0.05,
    weight: "semibold",
    maxFontSizeMultiplier: 1.1,
    role: "chrome",
  },
  tabLabel: {
    baseSize: 10,
    minSize: 9.5,
    maxSize: 11.5,
    lineHeightRatio: 1.3,
    letterSpacingInter: 0,
    letterSpacingSystem: 0,
    weight: "medium",
    maxFontSizeMultiplier: 1.1,
    role: "chrome",
  },
  button: {
    baseSize: 15,
    minSize: 13.5,
    maxSize: 17,
    lineHeightRatio: 1.25,
    letterSpacingInter: -0.1,
    letterSpacingSystem: 0,
    weight: "semibold",
    maxFontSizeMultiplier: 1.15,
    role: "chrome",
  },
  monoAmount: {
    baseSize: 15,
    minSize: 13.5,
    maxSize: 17,
    lineHeightRatio: 1.25,
    letterSpacingInter: -0.15,
    letterSpacingSystem: -0.05,
    weight: "bold",
    maxFontSizeMultiplier: 1.15,
    role: "amount",
    tabularNums: true,
  },
  // Legacy / existing TextVariant aliases
  display: {
    baseSize: 42,
    minSize: 36,
    maxSize: 47,
    lineHeightRatio: 1.14,
    letterSpacingInter: -1.0,
    letterSpacingSystem: -0.85,
    weight: "bold",
    maxFontSizeMultiplier: 1.12,
    role: "amount",
  },
  heading: {
    baseSize: 24,
    minSize: 21,
    maxSize: 27,
    lineHeightRatio: 1.25,
    letterSpacingInter: -0.5,
    letterSpacingSystem: -0.35,
    weight: "semibold",
    maxFontSizeMultiplier: 1.15,
    role: "chrome",
  },
  title: {
    baseSize: 20,
    minSize: 18,
    maxSize: 23,
    lineHeightRatio: 1.3,
    letterSpacingInter: -0.3,
    letterSpacingSystem: -0.2,
    weight: "semibold",
    maxFontSizeMultiplier: 1.15,
    role: "chrome",
  },
  lead: {
    baseSize: 16,
    minSize: 14.5,
    maxSize: 18,
    lineHeightRatio: 1.28,
    letterSpacingInter: -0.15,
    letterSpacingSystem: -0.05,
    weight: "medium",
    maxFontSizeMultiplier: 1.25,
    role: "body",
  },
  subhead: {
    baseSize: 14,
    minSize: 12.5,
    maxSize: 16,
    lineHeightRatio: 1.4,
    letterSpacingInter: -0.1,
    letterSpacingSystem: 0,
    weight: "medium",
    maxFontSizeMultiplier: 1.25,
    role: "body",
  },
  footnote: {
    baseSize: 11,
    minSize: 10,
    maxSize: 12.5,
    lineHeightRatio: 1.28,
    letterSpacingInter: 0,
    letterSpacingSystem: 0,
    weight: "medium",
    maxFontSizeMultiplier: 1.12,
    role: "chrome",
  },
} as const satisfies Record<string, TypographyTokenSpec>;

export type TypographyTokenName = keyof typeof TYPOGRAPHY_TOKENS;
export type TypographyVariant = TypographyTokenName;

export const ROLE_MAX_FONT_MULTIPLIER: Record<TypographyRole, number> = {
  chrome: 1.12,
  amount: 1.15,
  body: 1.28,
};

export interface ResolvedFontFaceStyle {
  fontFamily: string | undefined;
  fontWeight: TextStyle["fontWeight"];
  includeFontPadding?: boolean;
}

export function resolveFontFaceStyle(
  weight: FontWeightKey,
  effectiveFont: EffectiveFontMode,
): ResolvedFontFaceStyle {
  if (Platform.OS === "android") {
    if (effectiveFont === "inter") {
      return {
        fontFamily: INTER_FONT_FAMILIES[weight],
        // Critical Android rule: never pair custom fontFamily with numeric >400 fontWeight
        fontWeight: "400",
        includeFontPadding: false,
      };
    }
    return {
      fontFamily: undefined,
      fontWeight: NUMERIC_WEIGHTS[weight],
      includeFontPadding: false,
    };
  }

  // iOS always uses native SF Pro with real fontWeight
  return {
    fontFamily: undefined,
    fontWeight: NUMERIC_WEIGHTS[weight],
  };
}

export function resolveOpticalLetterSpacing(
  fontSize: number,
  weight: FontWeightKey,
  effectiveFont: EffectiveFontMode,
  explicitLetterSpacing?: number,
): number | undefined {
  if (typeof explicitLetterSpacing === "number") {
    if (
      Platform.OS === "android" &&
      effectiveFont === "inter" &&
      explicitLetterSpacing < 0
    ) {
      // Inter is marginally wider than SF Pro on display headings; keep tight optical parity
      return Math.round((explicitLetterSpacing - 0.08) * 100) / 100;
    }
    return explicitLetterSpacing;
  }

  if (Platform.OS === "android" && effectiveFont === "inter") {
    if (fontSize >= 28 && (weight === "bold" || weight === "semibold")) {
      return -0.6;
    }
    if (fontSize >= 18 && (weight === "bold" || weight === "semibold")) {
      return -0.25;
    }
  }
  return undefined;
}

export interface ParsedClassTypography {
  cleanClassName: string;
  baseSize?: number;
  smSize?: number;
  weight?: FontWeightKey;
  lineHeightPx?: number;
  lineHeightRatio?: number;
  letterSpacing?: number;
  hasExplicitTextColor: boolean;
}

const NAMED_TEXT_SIZES: Record<string, number> = {
  "text-xs": 12,
  "text-sm": 14,
  "text-base": 16,
  "text-lg": 18,
  "text-xl": 20,
  "text-2xl": 24,
  "text-3xl": 30,
  "text-4xl": 36,
  "text-display": 42,
  "text-heading": 24,
  "text-title": 20,
  "text-body": 16,
  "text-lead": 16,
  "text-subhead": 14,
  "text-button": 16,
  "text-caption": 12,
  "text-footnote": 11,
};

const NAMED_WEIGHTS: Record<string, FontWeightKey> = {
  "font-jakarta": "regular",
  "font-jakarta-regular": "regular",
  "font-jakarta-medium": "medium",
  "font-jakarta-semibold": "semibold",
  "font-jakarta-bold": "bold",
  "font-normal": "regular",
  "font-medium": "medium",
  "font-semibold": "semibold",
  "font-bold": "bold",
};

const NAMED_LEADING_RATIOS: Record<string, number> = {
  "leading-none": 1.0,
  "leading-tight": 1.25,
  "leading-snug": 1.375,
  "leading-normal": 1.5,
  "leading-relaxed": 1.625,
  "leading-loose": 2.0,
};

const NAMED_TRACKING: Record<string, number> = {
  "tracking-tighter": -0.8,
  "tracking-tight": -0.4,
  "tracking-normal": 0,
  "tracking-wide": 0.4,
  "tracking-wider": 0.8,
  "tracking-widest": 1.6,
};

const TEXT_ALIGN_OR_NON_COLOR = new Set([
  "text-left",
  "text-center",
  "text-right",
  "text-justify",
  "text-auto",
  "text-wrap",
  "text-nowrap",
  "text-balance",
  "text-pretty",
  "text-ellipsis",
  "text-clip",
]);

const classParseCache = new Map<string, ParsedClassTypography>();

export function parseTypographyClassName(
  className?: string,
): ParsedClassTypography {
  if (!className || !className.trim()) {
    return { cleanClassName: "", hasExplicitTextColor: false };
  }

  const cached = classParseCache.get(className);
  if (cached) {
    return cached;
  }

  const tokens = className.trim().split(/\s+/);
  const kept: string[] = [];

  let baseSize: number | undefined;
  let smSize: number | undefined;
  let weight: FontWeightKey | undefined;
  let lineHeightPx: number | undefined;
  let lineHeightRatio: number | undefined;
  let letterSpacing: number | undefined;
  let hasExplicitTextColor = false;

  for (const token of tokens) {
    if (token in NAMED_WEIGHTS) {
      weight = NAMED_WEIGHTS[token];
      continue;
    }

    if (token in NAMED_TEXT_SIZES) {
      baseSize = NAMED_TEXT_SIZES[token];
      continue;
    }

    if (token.startsWith("sm:")) {
      const inner = token.slice(3);
      if (inner in NAMED_TEXT_SIZES) {
        smSize = NAMED_TEXT_SIZES[inner];
        continue;
      }
      const smArbitrary = inner.match(/^text-\[([0-9.]+)px\]$/);
      if (smArbitrary) {
        smSize = Number(smArbitrary[1]);
        continue;
      }
    }

    const arbitraryTextSize = token.match(/^text-\[([0-9.]+)px\]$/);
    if (arbitraryTextSize) {
      baseSize = Number(arbitraryTextSize[1]);
      continue;
    }

    if (token in NAMED_LEADING_RATIOS) {
      lineHeightRatio = NAMED_LEADING_RATIOS[token];
      continue;
    }

    const arbitraryLeading = token.match(/^leading-\[([0-9.]+)px\]$/);
    if (arbitraryLeading) {
      lineHeightPx = Number(arbitraryLeading[1]);
      continue;
    }

    if (token in NAMED_TRACKING) {
      letterSpacing = NAMED_TRACKING[token];
      continue;
    }

    const arbitraryTracking = token.match(/^tracking-\[(-?[0-9.]+)px\]$/);
    if (arbitraryTracking) {
      letterSpacing = Number(arbitraryTracking[1]);
      continue;
    }

    // Detect text-* color utility classes (including dark:text-* / !text-*)
    const bare = token.replace(/^!/, "").replace(/^(?:dark|sm|md|lg|active):/, "");
    if (bare.startsWith("text-") && !TEXT_ALIGN_OR_NON_COLOR.has(bare)) {
      hasExplicitTextColor = true;
    }

    kept.push(token);
  }

  const parsed: ParsedClassTypography = {
    cleanClassName: kept.join(" "),
    baseSize,
    smSize,
    weight,
    lineHeightPx,
    lineHeightRatio,
    letterSpacing,
    hasExplicitTextColor,
  };

  if (classParseCache.size > 600) {
    classParseCache.clear();
  }
  classParseCache.set(className, parsed);

  return parsed;
}

export interface ComputedTokenStyle {
  fontFamily: string | undefined;
  fontWeight: TextStyle["fontWeight"];
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  includeFontPadding?: boolean;
  fontVariant?: TextStyle["fontVariant"];
  maxFontSizeMultiplier: number;
  role: TypographyRole;
}

export function buildTokenStyleMap(
  effectiveFont: EffectiveFontMode,
  windowWidth: number,
): Record<TypographyTokenName, ComputedTokenStyle> {
  const viewportScale = computeViewportScale(windowWidth);
  const result = {} as Record<TypographyTokenName, ComputedTokenStyle>;

  (Object.keys(TYPOGRAPHY_TOKENS) as TypographyTokenName[]).forEach((key) => {
    const spec = TYPOGRAPHY_TOKENS[key];
    const fontSize = scaleFontSize(
      spec.baseSize,
      viewportScale,
      spec.minSize,
      spec.maxSize,
    );
    const lineHeight = Math.round(fontSize * spec.lineHeightRatio);
    const face = resolveFontFaceStyle(spec.weight, effectiveFont);
    const letterSpacing =
      effectiveFont === "inter" && Platform.OS === "android"
        ? spec.letterSpacingInter
        : spec.letterSpacingSystem;

    result[key] = {
      ...face,
      fontSize,
      lineHeight,
      letterSpacing: letterSpacing !== 0 ? letterSpacing : undefined,
      fontVariant:
        "tabularNums" in spec && spec.tabularNums ? ["tabular-nums"] : undefined,
      maxFontSizeMultiplier: spec.maxFontSizeMultiplier,
      role: spec.role,
    };
  });

  return result;
}

// Legacy compatibility exports
export const fontFamilies = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semiBold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;

export const typography = {
  display: {
    fontSize: 42,
    lineHeight: 48,
    fontWeight: "700",
    color: colors.text,
  },
  heading: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "600",
    color: colors.text,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "600",
    color: colors.text,
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "400",
    color: colors.text,
  },
  subhead: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    color: colors.textSecondary,
  },
  button: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "600",
  },
} as const satisfies Record<string, TextStyle>;
