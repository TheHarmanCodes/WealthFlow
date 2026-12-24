import React, {
  type ComponentRef,
  createContext,
  forwardRef,
  useContext,
} from "react";
import {
  Platform,
  Text as RNText,
  StyleSheet,
  type TextProps as RNTextProps,
  type TextStyle,
  useColorScheme,
} from "react-native";
import { cn } from "@/lib/cn";
import { useTypography } from "@/lib/font-preference-context";
import {
  type FontWeightKey,
  type TypographyRole,
  type TypographyTokenName,
  computeFittedFontSize,
  parseTypographyClassName,
} from "@/theme/typography";
import { tones, type Tone } from "./tones";

const NestedTextContext = createContext(false);

function extractPlainText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    return node.map(extractPlainText).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractPlainText(node.props.children);
  }
  return "";
}

function mapStyleWeightToKey(
  weight?: TextStyle["fontWeight"],
): FontWeightKey | undefined {
  if (!weight) return undefined;
  switch (String(weight)) {
    case "700":
    case "800":
    case "900":
    case "bold":
      return "bold";
    case "600":
      return "semibold";
    case "500":
      return "medium";
    case "400":
    case "300":
    case "200":
    case "100":
    case "normal":
      return "regular";
    default:
      return undefined;
  }
}

export interface AppTextProps extends RNTextProps {
  variant?: TypographyTokenName;
  weight?: FontWeightKey;
  textRole?: TypographyRole;
  tone?: Tone;
  fit?: boolean;
  minFontSize?: number;
  fitContainerWidth?: number;
  tabularNums?: boolean;
  /** Allows controlled previews (e.g. FontPickerSheet) to render an explicit style.fontFamily. */
  preserveFontFamily?: boolean;
  className?: string;
}

export const AppText = forwardRef<ComponentRef<typeof RNText>, AppTextProps>(
  function AppText(
    {
      variant,
      weight,
      textRole,
      tone,
      fit = false,
      minFontSize,
      fitContainerWidth,
      tabularNums,
      preserveFontFamily = false,
      className,
      style,
      allowFontScaling,
      maxFontSizeMultiplier,
      adjustsFontSizeToFit,
      minimumFontScale,
      numberOfLines,
      ellipsizeMode,
      children,
      ...props
    },
    ref,
  ) {
    const isNested = useContext(NestedTextContext);
    const isDark = useColorScheme() === "dark";
    const {
      resolveTextStyle,
      viewportWidth,
      fontScale,
      isInterActive,
    } = useTypography();

    const parsed = parseTypographyClassName(className);
    const flatStyle = style ? StyleSheet.flatten(style) : undefined;

    const classSize =
      viewportWidth >= 640 && parsed.smSize !== undefined
        ? parsed.smSize
        : parsed.baseSize;

    const explicitSize =
      typeof flatStyle?.fontSize === "number" ? flatStyle.fontSize : classSize;

    const explicitWeight =
      weight ??
      parsed.weight ??
      mapStyleWeightToKey(flatStyle?.fontWeight);

    const explicitLineHeight =
      typeof flatStyle?.lineHeight === "number"
        ? flatStyle.lineHeight
        : parsed.lineHeightPx;

    const explicitLetterSpacing =
      typeof flatStyle?.letterSpacing === "number"
        ? flatStyle.letterSpacing
        : parsed.letterSpacing;

    const hasExplicitVariant = variant !== undefined;
    const hasExplicitSize = explicitSize !== undefined;
    const hasExplicitLineHeight =
      explicitLineHeight !== undefined || parsed.lineHeightRatio !== undefined;
    const hasExplicitLetterSpacing = explicitLetterSpacing !== undefined;
    const hasExplicitWeight = explicitWeight !== undefined;

    const effectiveVariant: TypographyTokenName = variant ?? "body";
    const resolved = resolveTextStyle({
      variant: effectiveVariant,
      size: explicitSize,
      weight: explicitWeight,
      lineHeight: explicitLineHeight,
      lineHeightRatio: parsed.lineHeightRatio,
      letterSpacing: explicitLetterSpacing,
      role: textRole,
      tabularNums,
    });

    const needsDefaultColor =
      !isNested && !tone && !parsed.hasExplicitTextColor && !flatStyle?.color;

    const finalClassName = cn(
      tone
        ? tones[tone]
        : needsDefaultColor
          ? isDark
            ? "text-white"
            : "text-ink"
          : undefined,
      parsed.cleanClassName || undefined,
    );

    const shouldFit = fit || Boolean(adjustsFontSizeToFit);
    const effectiveMaxMultiplier =
      maxFontSizeMultiplier ?? resolved.maxFontSizeMultiplier;

    const shouldApplySize = !isNested || hasExplicitVariant || hasExplicitSize;
    const shouldApplyLineHeight =
      !isNested ||
      hasExplicitVariant ||
      hasExplicitSize ||
      hasExplicitLineHeight;
    const shouldApplyLetterSpacing =
      !isNested || hasExplicitVariant || hasExplicitLetterSpacing;
    const shouldApplyFontFace =
      !preserveFontFamily &&
      (!isNested || hasExplicitVariant || hasExplicitWeight);

    // On Android (especially Oreo API 26-27 & constrained flex passes), native
    // `adjustsFontSizeToFit` can collapse short strings like "₹0" to microscopic sizes.
    // Compute a deterministic fitted font size with a readable floor instead.
    const isAndroidFit = Platform.OS === "android" && shouldFit;
    let fittedFontSize = resolved.fontSize;
    let fittedLineHeight = resolved.lineHeight;

    if (isAndroidFit) {
      const plainText = extractPlainText(children);
      const baseSize = resolved.fontSize;
      const defaultFloor =
        effectiveVariant === "heroAmount" || baseSize >= 32
          ? Math.max(20, Math.round(baseSize * 0.6))
          : baseSize >= 26
            ? Math.max(18, Math.round(baseSize * 0.62))
            : Math.max(10, Math.round(baseSize * (minimumFontScale ?? 0.68)));
      const floorSize =
        typeof minFontSize === "number"
          ? Math.min(baseSize, minFontSize)
          : defaultFloor;
      const availableWidth =
        typeof fitContainerWidth === "number" && fitContainerWidth > 0
          ? fitContainerWidth
          : Math.max(120, viewportWidth - 80);

      fittedFontSize = computeFittedFontSize({
        text: plainText,
        baseFontSize: baseSize,
        containerWidth: availableWidth,
        minFontSize: floorSize,
        weight: explicitWeight ?? "regular",
        isInter: isInterActive,
        fontScale:
          allowFontScaling === false
            ? 1
            : Math.min(fontScale, effectiveMaxMultiplier),
        letterSpacing: resolved.letterSpacing ?? 0,
      });

      if (fittedFontSize < baseSize && resolved.lineHeight) {
        const ratio = resolved.lineHeight / baseSize;
        fittedLineHeight = Math.round(fittedFontSize * Math.max(1.1, ratio));
      }
    }

    const typographyStyle: TextStyle = {
      ...(shouldApplySize ? { fontSize: fittedFontSize } : {}),
      ...(shouldApplyLineHeight ? { lineHeight: fittedLineHeight } : {}),
      ...(shouldApplyLetterSpacing && resolved.letterSpacing !== undefined
        ? { letterSpacing: resolved.letterSpacing }
        : {}),
      ...(resolved.fontVariant ? { fontVariant: resolved.fontVariant } : {}),
      ...(shouldFit && flatStyle?.flexShrink === undefined
        ? { flexShrink: 1 }
        : {}),
    };

    // Enforces platform font face & Android weight rule last so legacy inline fontWeight cannot override Inter.
    // Controlled preview text (`preserveFontFamily`) keeps its explicit style.fontFamily/fontWeight intact.
    const fontFaceOverride: TextStyle = preserveFontFamily
      ? {
          ...(resolved.includeFontPadding !== undefined
            ? { includeFontPadding: resolved.includeFontPadding }
            : {}),
          ...(isAndroidFit
            ? { fontSize: fittedFontSize, lineHeight: fittedLineHeight }
            : {}),
        }
      : {
          ...(shouldApplyFontFace
            ? {
                fontFamily: resolved.fontFamily,
                fontWeight: resolved.fontWeight,
              }
            : {}),
          ...(isAndroidFit
            ? { fontSize: fittedFontSize, lineHeight: fittedLineHeight }
            : {}),
          ...(resolved.includeFontPadding !== undefined
            ? { includeFontPadding: resolved.includeFontPadding }
            : {}),
        };

    const renderedChildren = isNested ? (
      children
    ) : (
      <NestedTextContext.Provider value={true}>
        {children}
      </NestedTextContext.Provider>
    );

    return (
      <RNText
        ref={ref}
        className={finalClassName || undefined}
        allowFontScaling={allowFontScaling ?? true}
        maxFontSizeMultiplier={effectiveMaxMultiplier}
        numberOfLines={shouldFit ? (numberOfLines ?? 1) : numberOfLines}
        ellipsizeMode={shouldFit ? (ellipsizeMode ?? "tail") : ellipsizeMode}
        adjustsFontSizeToFit={
          Platform.OS === "android" ? undefined : shouldFit || undefined
        }
        minimumFontScale={
          Platform.OS === "android"
            ? undefined
            : shouldFit
              ? (minimumFontScale ?? 0.7)
              : minimumFontScale
        }
        style={[typographyStyle, style, fontFaceOverride]}
        {...props}
      >
        {renderedChildren}
      </RNText>
    );
  },
);
