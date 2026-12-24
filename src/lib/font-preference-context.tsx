import React, { createContext, useCallback, useContext, useMemo } from "react";
import { Platform, type TextStyle, useWindowDimensions } from "react-native";
import { type AndroidFontPreference, usePreferences } from "@/lib/preferences";
import {
  type ComputedTokenStyle,
  type EffectiveFontMode,
  type FontWeightKey,
  INTER_FONT_FAMILIES,
  ROLE_MAX_FONT_MULTIPLIER,
  TYPOGRAPHY_TOKENS,
  type TypographyRole,
  type TypographyTokenName,
  buildTokenStyleMap,
  computeViewportScale,
  resolveFontFaceStyle,
  resolveOpticalLetterSpacing,
  scaleFontSize,
} from "@/theme/typography";

export interface ResolveTextStyleOptions {
  variant?: TypographyTokenName;
  size?: number;
  minSize?: number;
  maxSize?: number;
  weight?: FontWeightKey;
  lineHeight?: number;
  lineHeightRatio?: number;
  letterSpacing?: number;
  role?: TypographyRole;
  tabularNums?: boolean;
}

export interface TypographyContextValue {
  fontPreference: AndroidFontPreference;
  effectiveFont: EffectiveFontMode;
  isInterActive: boolean;
  interLoaded: boolean;
  viewportWidth: number;
  viewportScale: number;
  fontScale: number;
  tokens: Record<TypographyTokenName, ComputedTokenStyle>;
  setAndroidFont: (mode: AndroidFontPreference) => Promise<void>;
  getFontFamily: (weight?: FontWeightKey) => string | undefined;
  resolveTextStyle: (options?: ResolveTextStyleOptions) => ComputedTokenStyle;
  getChartLabelStyle: (options?: {
    size?: number;
    weight?: FontWeightKey;
    color?: string;
  }) => TextStyle;
}

function createTypographyValue(
  fontPreference: AndroidFontPreference,
  interLoaded: boolean,
  viewportWidth: number,
  fontScale: number,
  setAndroidFont: (mode: AndroidFontPreference) => Promise<void>,
): TypographyContextValue {
  const effectiveFont: EffectiveFontMode =
    Platform.OS === "android" && fontPreference === "inter" && interLoaded
      ? "inter"
      : "system";
  const isInterActive = Platform.OS === "android" && effectiveFont === "inter";
  const viewportScale = computeViewportScale(viewportWidth);
  const tokens = buildTokenStyleMap(effectiveFont, viewportWidth);

  const getFontFamily = (weight: FontWeightKey = "regular") =>
    isInterActive ? INTER_FONT_FAMILIES[weight] : undefined;

  const resolveTextStyle = (
    options: ResolveTextStyleOptions = {},
  ): ComputedTokenStyle => {
    const tokenKey = options.variant ?? "body";
    const tokenSpec = TYPOGRAPHY_TOKENS[tokenKey];
    const tokenStyle = tokens[tokenKey];

    const weight = options.weight ?? tokenSpec.weight;
    const face = resolveFontFaceStyle(weight, effectiveFont);

    const fontSize =
      typeof options.size === "number"
        ? scaleFontSize(
            options.size,
            viewportScale,
            options.minSize ?? options.size * 0.9,
            options.maxSize ?? options.size * 1.12,
          )
        : tokenStyle.fontSize;

    const lineHeight =
      typeof options.lineHeight === "number"
        ? Math.round(
            scaleFontSize(
              options.lineHeight,
              viewportScale,
              options.lineHeight * 0.9,
              options.lineHeight * 1.12,
            ),
          )
        : typeof options.lineHeightRatio === "number"
          ? Math.round(fontSize * options.lineHeightRatio)
          : typeof options.size === "number"
            ? Math.round(fontSize * tokenSpec.lineHeightRatio)
            : tokenStyle.lineHeight;

    const letterSpacing = resolveOpticalLetterSpacing(
      fontSize,
      weight,
      effectiveFont,
      options.letterSpacing ?? tokenStyle.letterSpacing,
    );

    const role = options.role ?? tokenSpec.role;
    const maxFontSizeMultiplier = options.role
      ? ROLE_MAX_FONT_MULTIPLIER[options.role]
      : tokenSpec.maxFontSizeMultiplier;

    const useTabular =
      options.tabularNums ??
      ("tabularNums" in tokenSpec ? Boolean(tokenSpec.tabularNums) : false);

    return {
      ...face,
      fontSize,
      lineHeight,
      letterSpacing,
      fontVariant: useTabular ? ["tabular-nums"] : undefined,
      maxFontSizeMultiplier,
      role,
    };
  };

  const getChartLabelStyle = (
    options: {
      size?: number;
      weight?: FontWeightKey;
      color?: string;
    } = {},
  ): TextStyle => {
    const base = options.size ?? 10;
    const weight = options.weight ?? "medium";
    const face = resolveFontFaceStyle(weight, effectiveFont);
    const fontSize = scaleFontSize(base, viewportScale, base * 0.9, base * 1.1);
    return {
      ...face,
      fontSize,
      ...(options.color ? { color: options.color } : {}),
    };
  };

  return {
    fontPreference,
    effectiveFont,
    isInterActive,
    interLoaded,
    viewportWidth,
    viewportScale,
    fontScale,
    tokens,
    setAndroidFont,
    getFontFamily,
    resolveTextStyle,
    getChartLabelStyle,
  };
}

const noopSetAndroidFont = async () => {};
const fallbackTypography = createTypographyValue(
  "inter",
  false,
  390,
  1,
  noopSetAndroidFont,
);

const FontPreferenceContext =
  createContext<TypographyContextValue>(fallbackTypography);

export function FontPreferenceProvider({
  interLoaded,
  children,
}: {
  interLoaded: boolean;
  children: React.ReactNode;
}) {
  const { prefs, update } = usePreferences();
  const { width, fontScale } = useWindowDimensions();

  const setAndroidFont = useCallback(
    async (mode: AndroidFontPreference) => {
      if (Platform.OS !== "android") return;
      await update({ androidFont: mode });
    },
    [update],
  );

  const effectivePref: AndroidFontPreference =
    Platform.OS === "android" ? prefs.androidFont : "system";

  const value = useMemo(
    () =>
      createTypographyValue(
        effectivePref,
        interLoaded,
        width,
        fontScale,
        setAndroidFont,
      ),
    [effectivePref, interLoaded, width, fontScale, setAndroidFont],
  );

  return (
    <FontPreferenceContext.Provider value={value}>
      {children}
    </FontPreferenceContext.Provider>
  );
}

export function useTypography(): TypographyContextValue {
  return useContext(FontPreferenceContext);
}

export function useFontPreference() {
  const { fontPreference, effectiveFont, isInterActive, setAndroidFont } =
    useTypography();
  return { fontPreference, effectiveFont, isInterActive, setAndroidFont };
}
