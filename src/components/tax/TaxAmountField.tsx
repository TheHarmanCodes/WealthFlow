import React from "react";
import {
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { getCurrencySymbol } from "@/lib/currency";
import { formatLiveNumericInput } from "@/lib/tax-engine";

export interface TaxAmountFieldProps {
  label: string;
  valueText: string;
  onChangeText: (formattedText: string) => void;
  currency: string;
  placeholder?: string;
  helperText?: string;
  capLabel?: string;
  showDivider?: boolean;
  suffix?: string;
  isPercentage?: boolean;
}

/**
 * Apple iOS inset grouped numeric input row with live comma formatting and tabular-nums alignment.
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
}: TaxAmountFieldProps) {
  const isDark = useColorScheme() === "dark";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const dividerColor = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(0, 0, 0, 0.06)";
  const inputBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const symbol = isPercentage ? "%" : getCurrencySymbol(currency);

  const handleChange = (raw: string) => {
    if (isPercentage) {
      const cleaned = raw.replace(/[^\d.]/g, "");
      const dotIdx = cleaned.indexOf(".");
      const normalized =
        dotIdx !== -1
          ? `${cleaned.slice(0, dotIdx)}.${cleaned.slice(dotIdx + 1).replace(/\./g, "").slice(0, 2)}`
          : cleaned;
      onChangeText(normalized);
      return;
    }
    onChangeText(formatLiveNumericInput(raw, currency));
  };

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

      <View
        style={{ backgroundColor: inputBg, borderCurve: "continuous" }}
        className="flex-row items-center px-3 h-10 rounded-[12px] min-w-[132px] max-w-[165px]"
      >
        {!isPercentage && (
          <Text
            style={{ color: textSecondary, fontVariant: ["tabular-nums"] }}
            className="text-[14px] font-jakarta-semibold mr-1"
          >
            {symbol}
          </Text>
        )}
        <TextInput
          value={valueText}
          onChangeText={handleChange}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          placeholderTextColor={textSecondary}
          textAlign="right"
          selectTextOnFocus
          style={{
            color: textPrimary,
            fontVariant: ["tabular-nums"],
          }}
          className="flex-1 text-[15px] font-jakarta-bold py-0"
        />
        {(isPercentage || suffix) && (
          <Text
            style={{ color: textSecondary, fontVariant: ["tabular-nums"] }}
            className="text-[13px] font-jakarta-semibold ml-1"
          >
            {isPercentage ? "%" : suffix}
          </Text>
        )}
      </View>
    </View>
  );
}
