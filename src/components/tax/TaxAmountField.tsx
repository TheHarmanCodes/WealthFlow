import React from "react";
import { StyleSheet, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { CurrencyAmountInput } from "@/components/ui/currency-amount-input";

export interface TaxAmountFieldProps {
  label: string;
  valueText: string;
  onChangeText: (canonicalText: string) => void;
  currency: string;
  placeholder?: string;
  helperText?: string;
  capLabel?: string;
  showDivider?: boolean;
  suffix?: string;
  isPercentage?: boolean;
  maxIntegerDigits?: number;
}

/**
 * Apple iOS inset grouped numeric input row backed by the shared clip-proof
 * `<CurrencyAmountInput variant="inline" />` component.
 */
export function TaxAmountField({
  label,
  valueText,
  onChangeText,
  currency,
  placeholder = "0",
  helperText,
  capLabel,
  showDivider = false,
  suffix,
  isPercentage = false,
  maxIntegerDigits,
}: TaxAmountFieldProps) {
  const isDark = useColorScheme() === "dark";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const dividerColor = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(0, 0, 0, 0.06)";
  const inputBg = isDark ? "#2C2C2E" : "#F2F2F7";

  return (
    <View
      style={
        showDivider
          ? {
              borderBottomColor: dividerColor,
              borderBottomWidth: StyleSheet.hairlineWidth,
            }
          : undefined
      }
      className="py-3.5 px-4 flex-row items-center justify-between gap-3"
    >
      <View className="flex-1 pr-1">
        <View className="flex-row items-center gap-1.5 flex-wrap">
          <Text
            style={{ color: textPrimary }}
            className="text-[14px] font-jakarta-semibold"
          >
            {label}
          </Text>
          {capLabel ? (
            <View className="px-2 py-0.5 rounded-full bg-[#007AFF]/12">
              <Text className="text-[10px] font-jakarta-bold text-[#007AFF]">
                {capLabel}
              </Text>
            </View>
          ) : null}
        </View>
        {helperText ? (
          <Text
            style={{ color: textSecondary }}
            className="text-[11px] font-jakarta mt-0.5"
          >
            {helperText}
          </Text>
        ) : null}
      </View>

      <CurrencyAmountInput
        variant="inline"
        value={valueText}
        onChangeValue={(result) => onChangeText(result.raw)}
        currencyCode={isPercentage ? "USD" : currency}
        showSymbol={!isPercentage}
        suffix={isPercentage ? "%" : suffix}
        maxIntegerDigits={maxIntegerDigits ?? (isPercentage ? 3 : 11)}
        maxDecimals={isPercentage ? 2 : undefined}
        placeholder={placeholder}
        selectTextOnFocus
        baseFontSize={15}
        minFontSize={12}
        accessibilityLabel={label}
        containerStyle={{
          backgroundColor: inputBg,
          borderCurve: "continuous",
          minWidth: 132,
          maxWidth: 172,
          height: 40,
          paddingHorizontal: 10,
          borderRadius: 12,
        }}
      />
    </View>
  );
}
