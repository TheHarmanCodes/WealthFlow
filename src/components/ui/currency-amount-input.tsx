import React, {
  type ComponentRef,
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Platform,
  Pressable,
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { useTypography } from "@/lib/font-preference-context";
import {
  DEFAULT_MAX_INTEGER_DIGITS,
  applySeparatorAwareBackspace,
  computeCaretAfterFormat,
  formatRawAmountDisplay,
  getCurrencyMaxDecimals,
  sanitizeAmountInput,
  type SanitizedAmountResult,
} from "@/utils/amount-input";
import { getCurrencySymbol } from "@/utils/currency";
import { hapticWarning } from "@/utils/haptics";

export interface CurrencyAmountInputProps {
  /** Canonical raw numeric string (e.g. `"580000.5"`, `"0."`, `""`). Formatted display values are also safely normalized. */
  value: string;
  /** Fires on every sanitized change with `{ raw, display, numericValue, hitMaxLimit }`. */
  onChangeValue: (result: SanitizedAmountResult) => void;
  /** ISO 4217 currency code (e.g. `"INR"`, `"USD"`, `"EUR"`, `"JPY"`). */
  currencyCode?: string;
  /** `"hero"` renders a full-width card input with inline atomic currency prefix; `"inline"` renders a compact row/table input. */
  variant?: "hero" | "inline";
  /** Maximum digits allowed before the decimal separator. Defaults to `11`. */
  maxIntegerDigits?: number;
  /** Maximum digits allowed after the decimal separator. Defaults to the currency's ISO 4217 default. */
  maxDecimals?: number;
  /** Allows a leading minus sign when explicitly enabled. Defaults to `false`. */
  allowNegative?: boolean;
  /** Optional uppercase caption displayed centered above the amount in `variant="hero"`. */
  label?: string;
  /** Helper element rendered underneath the hero row (e.g. available balance). */
  footer?: React.ReactNode;
  /** Placeholder text when empty. Defaults to `"0"`. */
  placeholder?: string;
  /** Overrides text color for both currency symbol and digits (e.g. `#30D158` for income). */
  accentColor?: string;
  /** Horizontal alignment inside the input. Defaults to `"center"` for `hero` and `"right"` for `inline`. */
  align?: "center" | "right" | "left";
  /** Show the currency prefix symbol. Defaults to `true`. */
  showSymbol?: boolean;
  /** Override prefix symbol (rarely needed, e.g. `"%"` when reusing inline styling). */
  symbolOverride?: string;
  /** Optional trailing suffix inside the inline pill (e.g. `"%"`, `"/yr"`). */
  suffix?: string;
  /** Base font size (defaults: `42` for `hero`, `15` for `inline`). */
  baseFontSize?: number;
  /** Minimum auto-shrunk font size (defaults: `22` for `hero`, `12.5` for `inline`). */
  minFontSize?: number;
  editable?: boolean;
  autoFocus?: boolean;
  selectTextOnFocus?: boolean;
  returnKeyType?: TextInputProps["returnKeyType"];
  onFocus?: TextInputProps["onFocus"];
  onBlur?: TextInputProps["onBlur"];
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  accessibilityLabel?: string;
  /** Optional container background/border style override (used by `hero` card or `inline` pill). */
  containerStyle?: StyleProp<ViewStyle>;
  /** Optional extra styles for the underlying `TextInput`. */
  inputStyle?: StyleProp<TextStyle>;
  className?: string;
  testID?: string;
}

const MAX_FONT_MULTIPLIER = 1.15;
const HERO_INPUT_PAD_H = 12;
const INLINE_INPUT_PAD_H = 6;
const HAPTIC_LIMIT_COOLDOWN_MS = 450;

/**
 * Estimates the rendered width (in em units) of a formatted amount string for
 * Inter Bold / SF Pro Bold with `tabular-nums`, with a small safety cushion
 * so font auto-shrinking happens before digits ever touch the box edge.
 */
function estimateAmountEmWidth(text: string): number {
  let em = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch >= "0" && ch <= "9") {
      em += 0.64;
    } else if (ch === "," || ch === "." || ch === "'") {
      em += 0.3;
    } else if (ch === " " || ch === "\u00A0" || ch === "\u202F") {
      em += 0.28;
    } else if (ch === "-" || ch === "+") {
      em += 0.56;
    } else if (
      ch === "₹" ||
      ch === "$" ||
      ch === "€" ||
      ch === "£" ||
      ch === "¥" ||
      ch === "￥"
    ) {
      em += 0.68;
    } else {
      em += 0.72;
    }
  }
  return Math.max(0.75, em * 1.05);
}

function computeScaledFontSize({
  text,
  symbol,
  showSymbol,
  symbolRatio,
  availableWidth,
  baseFontSize,
  minFontSize,
  extraWidthPx,
  fontScale,
}: {
  text: string;
  symbol: string;
  showSymbol: boolean;
  symbolRatio: number;
  availableWidth: number;
  baseFontSize: number;
  minFontSize: number;
  extraWidthPx: number;
  fontScale: number;
}): { fontSize: number; requiredAtMinWidth: number } {
  const safeBase = Math.max(minFontSize, baseFontSize);
  const effectiveScale = Math.min(MAX_FONT_MULTIPLIER, Math.max(1, fontScale));
  const textEm = estimateAmountEmWidth(text);
  const symbolEm = showSymbol
    ? estimateAmountEmWidth(symbol) * symbolRatio
    : 0;
  const totalEm = textEm + symbolEm;

  const usable = Math.max(24, availableWidth - extraWidthPx);
  const requiredAtBase = totalEm * safeBase * effectiveScale;
  const requiredAtMin = totalEm * minFontSize * effectiveScale;

  if (requiredAtBase <= usable || totalEm <= 0) {
    return { fontSize: safeBase, requiredAtMinWidth: requiredAtMin };
  }

  const fitted = usable / (totalEm * effectiveScale);
  const clamped = Math.min(safeBase, Math.max(minFontSize, fitted));
  return {
    fontSize: Math.round(clamped * 2) / 2,
    requiredAtMinWidth: requiredAtMin,
  };
}

/**
 * Strips the leading hero prefix (e.g. `"₹"` or `"AED\u00A0"`) from an edit string
 * without breaking pastes or select-all replacements.
 */
function stripHeroPrefix(text: string, prefix: string): string {
  if (!prefix) return text;
  if (text.startsWith(prefix)) {
    return text.slice(prefix.length);
  }
  const trimmedPrefix = prefix.trim();
  if (trimmedPrefix && text.startsWith(trimmedPrefix)) {
    return text.slice(trimmedPrefix.length);
  }
  // If user pressed backspace inside a multi-char prefix, strip the remaining prefix fragment.
  if (text.length < prefix.length && prefix.startsWith(text)) {
    return "";
  }
  return text;
}

export const CurrencyAmountInput = forwardRef<
  ComponentRef<typeof RNTextInput>,
  CurrencyAmountInputProps
>(function CurrencyAmountInput(
  {
    value,
    onChangeValue,
    currencyCode = "INR",
    variant = "inline",
    maxIntegerDigits = DEFAULT_MAX_INTEGER_DIGITS,
    maxDecimals,
    allowNegative = false,
    label,
    footer,
    placeholder = "0",
    accentColor,
    align,
    showSymbol = true,
    symbolOverride,
    suffix,
    baseFontSize,
    minFontSize,
    editable = true,
    autoFocus = false,
    selectTextOnFocus = false,
    returnKeyType = "done",
    onFocus,
    onBlur,
    onSubmitEditing,
    accessibilityLabel,
    containerStyle,
    inputStyle,
    className,
    testID,
  },
  ref,
) {
  const isDark = useColorScheme() === "dark";
  const { fontScale, width: windowWidth } = useWindowDimensions();
  const { resolveTextStyle } = useTypography();

  const innerInputRef = useRef<ComponentRef<typeof RNTextInput> | null>(null);
  useImperativeHandle(
    ref,
    () => innerInputRef.current as ComponentRef<typeof RNTextInput>,
  );

  const isHero = variant === "hero";
  const resolvedAlign = align ?? (isHero ? "center" : "right");
  const resolvedBaseSize = baseFontSize ?? (isHero ? 42 : 15);
  const resolvedMinSize = minFontSize ?? (isHero ? 22 : 12.5);
  const effectiveMaxDecimals =
    maxDecimals ?? getCurrencyMaxDecimals(currencyCode);

  const symbol = symbolOverride ?? getCurrencySymbol(currencyCode);
  const heroPrefix =
    isHero && showSymbol
      ? symbol.length > 1
        ? `${symbol}\u00A0`
        : symbol
      : "";

  // Normalize incoming value cleanly (handles raw `"580000.5"` or formatted `"5,80,000.5"`).
  const displayValue = useMemo(() => {
    if (!value) return "";
    if (/^-?\d*(?:\.\d*)?$/.test(value)) {
      return formatRawAmountDisplay(value, currencyCode);
    }
    return sanitizeAmountInput(value, currencyCode, {
      maxIntegerDigits,
      maxDecimals: effectiveMaxDecimals,
      allowNegative,
    }).display;
  }, [
    allowNegative,
    currencyCode,
    effectiveMaxDecimals,
    maxIntegerDigits,
    value,
  ]);

  const canonicalRaw = useMemo(() => {
    if (!value) return "";
    if (/^-?\d*(?:\.\d*)?$/.test(value)) return value;
    return sanitizeAmountInput(value, currencyCode, {
      maxIntegerDigits,
      maxDecimals: effectiveMaxDecimals,
      allowNegative,
    }).raw;
  }, [
    allowNegative,
    currencyCode,
    effectiveMaxDecimals,
    maxIntegerDigits,
    value,
  ]);

  // For `variant="hero"`, embed the currency prefix directly inside the single
  // full-width native `EditText` value so fast typing NEVER causes width lag,
  // left-edge digit clipping, or `₹`-to-digit overlap.
  const heroInputValue = displayValue ? `${heroPrefix}${displayValue}` : "";
  const heroPlaceholder = `${heroPrefix}${placeholder}`;

  const [measuredContainerWidth, setMeasuredContainerWidth] =
    useState<number>(0);
  const [selectionOverride, setSelectionOverride] = useState<
    { start: number; end: number } | undefined
  >(undefined);

  const lastSelectionRef = useRef<{ start: number; end: number }>({
    start: (isHero ? heroInputValue : displayValue).length,
    end: (isHero ? heroInputValue : displayValue).length,
  });
  const limitHapticLatchRef = useRef<number>(0);

  const fallbackContainerWidth = isHero
    ? Math.max(220, windowWidth - 64)
    : 132;
  const effectiveContainerWidth =
    measuredContainerWidth > 0
      ? measuredContainerWidth
      : fallbackContainerWidth;

  const sampleText = isHero
    ? heroInputValue || heroPlaceholder
    : displayValue || placeholder;
  const symbolRatio = isHero ? 1.0 : 0.92;
  const extraWidthPx = isHero
    ? HERO_INPUT_PAD_H * 2 + 8 // left-bearing + trailing caret cushion
    : INLINE_INPUT_PAD_H * 2 + (suffix ? 22 : 6);

  const { fontSize: activeFontSize, requiredAtMinWidth } = useMemo(
    () =>
      computeScaledFontSize({
        text: sampleText,
        symbol,
        // Prefix is already included in `sampleText` for `variant="hero"`.
        showSymbol: !isHero && showSymbol,
        symbolRatio,
        availableWidth: effectiveContainerWidth,
        baseFontSize: resolvedBaseSize,
        minFontSize: resolvedMinSize,
        extraWidthPx,
        fontScale,
      }),
    [
      effectiveContainerWidth,
      extraWidthPx,
      fontScale,
      isHero,
      resolvedBaseSize,
      resolvedMinSize,
      sampleText,
      showSymbol,
      symbol,
      symbolRatio,
    ],
  );

  const symbolFontSize = Math.round(activeFontSize * symbolRatio);

  // Resolve exact platform font face via WealthFlow's typography engine,
  // explicitly enforcing `letterSpacing: 0` and Android `includeFontPadding: true`
  // so bold leading digits (e.g. `5` in `5,80,000`, `2` in `2,506`) never clip.
  const resolvedFont = useMemo(
    () =>
      resolveTextStyle({
        size: activeFontSize,
        weight: "bold",
        letterSpacing: 0,
        role: "amount",
        tabularNums: true,
      }),
    [activeFontSize, resolveTextStyle],
  );

  const sharedFontStyle = useMemo<TextStyle>(
    () => ({
      fontFamily: resolvedFont.fontFamily,
      fontWeight: resolvedFont.fontWeight,
      fontSize: activeFontSize,
      letterSpacing: 0,
      fontVariant: ["tabular-nums"],
      ...(Platform.OS === "android" ? { includeFontPadding: true } : {}),
    }),
    [activeFontSize, resolvedFont.fontFamily, resolvedFont.fontWeight],
  );

  const needsHorizontalScroll =
    requiredAtMinWidth > effectiveContainerWidth - extraWidthPx + 4;

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";
  const resolvedColor = accentColor ?? textPrimary;
  const resolvedSymbolColor = accentColor ?? textMuted;

  const handleContainerLayout = useCallback((e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0) {
      setMeasuredContainerWidth((prev) =>
        Math.abs(prev - width) > 0.5 ? width : prev,
      );
    }
  }, []);

  const handleChangeText = useCallback(
    (nextRawText: string) => {
      const prefixLen = heroPrefix.length;
      const prevBody = displayValue;
      const nextBodyRaw = isHero
        ? stripHeroPrefix(nextRawText, heroPrefix)
        : nextRawText;

      // Handle backspace immediately after a locale comma/grouping separator
      // so the cursor never gets trapped behind a separator.
      const preprocessed = applySeparatorAwareBackspace(
        prevBody,
        nextBodyRaw,
        currencyCode,
      );

      const prevCursorInBody = Math.max(
        0,
        lastSelectionRef.current.start - (isHero ? prefixLen : 0),
      );
      const wasMidString =
        prevCursorInBody < prevBody.length &&
        lastSelectionRef.current.end === lastSelectionRef.current.start;
      const estimatedEditedCaret =
        preprocessed.length < prevBody.length
          ? Math.max(0, prevCursorInBody - (prevBody.length - preprocessed.length))
          : prevCursorInBody + Math.max(0, preprocessed.length - prevBody.length);

      const result = sanitizeAmountInput(preprocessed, currencyCode, {
        maxIntegerDigits,
        maxDecimals: effectiveMaxDecimals,
        allowNegative,
        previousRaw: canonicalRaw,
        previousDisplay: prevBody,
      });

      if (result.hitMaxLimit) {
        const now = Date.now();
        if (now - limitHapticLatchRef.current > HAPTIC_LIMIT_COOLDOWN_MS) {
          limitHapticLatchRef.current = now;
          hapticWarning();
        }
      }

      if (wasMidString || preprocessed !== nextBodyRaw) {
        const nextCaretInBody = computeCaretAfterFormat(
          preprocessed,
          estimatedEditedCaret,
          result.display,
          currencyCode,
        );
        const offset = isHero && result.display ? prefixLen : 0;
        const nextCaret = nextCaretInBody + offset;
        setSelectionOverride({ start: nextCaret, end: nextCaret });
        requestAnimationFrame(() => setSelectionOverride(undefined));
      } else if (selectionOverride !== undefined) {
        setSelectionOverride(undefined);
      }

      onChangeValue(result);
    },
    [
      allowNegative,
      canonicalRaw,
      currencyCode,
      displayValue,
      effectiveMaxDecimals,
      heroPrefix,
      isHero,
      maxIntegerDigits,
      onChangeValue,
      selectionOverride,
    ],
  );

  const handleSelectionChange = useCallback(
    (e: { nativeEvent: { selection: { start: number; end: number } } }) => {
      const sel = e.nativeEvent.selection;
      lastSelectionRef.current = sel;

      // In hero mode, prevent collapsing the caret before the currency prefix (e.g. before `₹`),
      // while still allowing full range selection (Select All -> Replace/Delete).
      if (
        isHero &&
        heroInputValue.length > 0 &&
        heroPrefix.length > 0 &&
        sel.start === sel.end &&
        sel.start < heroPrefix.length
      ) {
        const clamped = heroPrefix.length;
        setSelectionOverride({ start: clamped, end: clamped });
        requestAnimationFrame(() => setSelectionOverride(undefined));
      }
    },
    [heroInputValue.length, heroPrefix.length, isHero],
  );

  const handleCardPress = useCallback(() => {
    if (!editable) return;
    innerInputRef.current?.focus();
  }, [editable]);

  if (isHero) {
    return (
      <Pressable
        onPress={handleCardPress}
        accessible={false}
        style={[styles.heroCard, containerStyle]}
        className={className}
      >
        {/* Label always stays centered above the hero amount */}
        {label ? (
          <Text
            style={[styles.heroLabel, { color: textMuted }]}
            maxFontSizeMultiplier={1.15}
          >
            {label}
          </Text>
        ) : null}

        <View onLayout={handleContainerLayout} style={styles.heroRow}>
          <RNTextInput
            ref={innerInputRef}
            testID={testID}
            value={heroInputValue}
            onChangeText={handleChangeText}
            onSelectionChange={handleSelectionChange}
            selection={selectionOverride}
            placeholder={heroPlaceholder}
            placeholderTextColor={textMuted}
            editable={editable}
            autoFocus={autoFocus}
            selectTextOnFocus={selectTextOnFocus}
            keyboardType={
              effectiveMaxDecimals === 0 ? "number-pad" : "decimal-pad"
            }
            returnKeyType={returnKeyType}
            scrollEnabled={needsHorizontalScroll}
            multiline={false}
            allowFontScaling
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            selectionColor="#007AFF"
            cursorColor="#007AFF"
            onFocus={onFocus}
            onBlur={onBlur}
            onSubmitEditing={onSubmitEditing}
            accessibilityLabel={accessibilityLabel ?? label ?? "Amount"}
            underlineColorAndroid="transparent"
            style={[
              sharedFontStyle,
              styles.heroInput,
              {
                color: resolvedColor,
                textAlign: resolvedAlign,
              },
              inputStyle,
            ]}
          />
        </View>

        {footer}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handleCardPress}
      accessible={false}
      onLayout={handleContainerLayout}
      style={[styles.inlineContainer, containerStyle]}
      className={className}
    >
      {showSymbol ? (
        <RNText
          allowFontScaling
          maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
          style={[
            sharedFontStyle,
            {
              fontSize: symbolFontSize,
              color: resolvedSymbolColor,
              marginRight: 2,
            },
          ]}
        >
          {symbol}
        </RNText>
      ) : null}

      <RNTextInput
        ref={innerInputRef}
        testID={testID}
        value={displayValue}
        onChangeText={handleChangeText}
        onSelectionChange={handleSelectionChange}
        selection={selectionOverride}
        placeholder={placeholder}
        placeholderTextColor={textMuted}
        editable={editable}
        autoFocus={autoFocus}
        selectTextOnFocus={selectTextOnFocus}
        keyboardType={
          effectiveMaxDecimals === 0 ? "number-pad" : "decimal-pad"
        }
        returnKeyType={returnKeyType}
        scrollEnabled={needsHorizontalScroll}
        multiline={false}
        allowFontScaling
        maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
        selectionColor="#007AFF"
        cursorColor="#007AFF"
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel ?? label ?? "Amount"}
        underlineColorAndroid="transparent"
        style={[
          sharedFontStyle,
          styles.inlineInput,
          {
            color: resolvedColor,
            textAlign: resolvedAlign,
          },
          inputStyle,
        ]}
      />

      {suffix ? (
        <RNText
          allowFontScaling
          maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
          style={[
            sharedFontStyle,
            {
              fontSize: Math.max(11, Math.round(activeFontSize * 0.86)),
              color: textMuted,
              marginLeft: 2,
            },
          ]}
        >
          {suffix}
        </RNText>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  heroCard: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.7,
    textAlign: "center",
    alignSelf: "center",
    marginBottom: 4,
  },
  heroRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    overflow: "visible",
    minHeight: 58,
  },
  heroInput: {
    flex: 1,
    width: "100%",
    paddingHorizontal: HERO_INPUT_PAD_H,
    paddingVertical: 4,
    backgroundColor: "transparent",
  },
  inlineContainer: {
    flexDirection: "row",
    alignItems: "center",
    overflow: "visible",
  },
  inlineInput: {
    flex: 1,
    minWidth: 44,
    paddingHorizontal: INLINE_INPUT_PAD_H,
    paddingVertical: 4,
    backgroundColor: "transparent",
  },
});
