import React, { type ComponentRef, forwardRef } from "react";
import {
  TextInput as RNTextInput,
  StyleSheet,
  type TextInputProps as RNTextInputProps,
  type TextStyle,
} from "react-native";
import { useTypography } from "@/lib/font-preference-context";
import {
  type FontWeightKey,
  type TypographyTokenName,
  parseTypographyClassName,
} from "@/theme/typography";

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

export interface AppTextInputProps extends RNTextInputProps {
  variant?: TypographyTokenName;
  weight?: FontWeightKey;
  tabularNums?: boolean;
  className?: string;
}

export const AppTextInput = forwardRef<
  ComponentRef<typeof RNTextInput>,
  AppTextInputProps
>(function AppTextInput(
  {
    variant = "body",
    weight,
    tabularNums,
    className,
    style,
    allowFontScaling,
    maxFontSizeMultiplier,
    multiline,
    ...props
  },
  ref,
) {
  const { resolveTextStyle, viewportWidth } = useTypography();

  const parsed = parseTypographyClassName(className);
  const flatStyle = style ? StyleSheet.flatten(style) : undefined;

  const classSize =
    viewportWidth >= 640 && parsed.smSize !== undefined
      ? parsed.smSize
      : parsed.baseSize;

  const explicitSize =
    typeof flatStyle?.fontSize === "number" ? flatStyle.fontSize : classSize;

  const resolvedWeight =
    weight ?? parsed.weight ?? mapStyleWeightToKey(flatStyle?.fontWeight);

  const explicitLineHeight =
    typeof flatStyle?.lineHeight === "number"
      ? flatStyle.lineHeight
      : parsed.lineHeightPx;

  const explicitLetterSpacing =
    typeof flatStyle?.letterSpacing === "number"
      ? flatStyle.letterSpacing
      : parsed.letterSpacing;

  const resolved = resolveTextStyle({
    variant,
    size: explicitSize,
    weight: resolvedWeight,
    lineHeight: explicitLineHeight,
    lineHeightRatio: parsed.lineHeightRatio,
    letterSpacing: explicitLetterSpacing,
    role: "body",
    tabularNums,
  });

  // Avoid forcing lineHeight on single-line inputs so Android centers text vertically cleanly
  const includeLineHeight = Boolean(
    multiline || explicitLineHeight !== undefined || parsed.lineHeightRatio !== undefined,
  );

  const typographyStyle: TextStyle = {
    fontSize: resolved.fontSize,
    ...(includeLineHeight ? { lineHeight: resolved.lineHeight } : {}),
    ...(resolved.letterSpacing !== undefined
      ? { letterSpacing: resolved.letterSpacing }
      : {}),
    ...(resolved.fontVariant ? { fontVariant: resolved.fontVariant } : {}),
  };

  const fontFaceOverride: TextStyle = {
    fontFamily: resolved.fontFamily,
    fontWeight: resolved.fontWeight,
    ...(resolved.includeFontPadding !== undefined
      ? { includeFontPadding: resolved.includeFontPadding }
      : {}),
  };

  return (
    <RNTextInput
      ref={ref}
      multiline={multiline}
      className={parsed.cleanClassName || undefined}
      allowFontScaling={allowFontScaling ?? true}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? 1.25}
      style={[typographyStyle, style, fontFaceOverride]}
      {...props}
    />
  );
});
