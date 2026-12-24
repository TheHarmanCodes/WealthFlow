import { HapticsController as Haptics } from "@/utils/haptics";
import React, { useState } from "react";
import { Pressable, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";

export interface TaxSegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface TaxSegmentedControlProps<T extends string> {
  options: readonly TaxSegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  compact?: boolean;
}

/**
 * Apple iOS inset segmented pill control with light haptic feedback.
 */
export function TaxSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: TaxSegmentedControlProps<T>) {
  const isDark = useColorScheme() === "dark";
  const [trackWidth, setTrackWidth] = useState(0);
  const trackBg = isDark
    ? "rgba(255, 255, 255, 0.08)"
    : "rgba(118, 118, 128, 0.12)";
  const activeBg = isDark ? "#2C2C2E" : "#FFFFFF";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const horizOptionPad = compact ? 16 : 20; // px-2 = 8*2, px-2.5 = 10*2
  const optionInnerWidth =
    trackWidth > 0 && options.length > 0
      ? Math.max(40, (trackWidth - 8) / options.length - horizOptionPad)
      : undefined;

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w > 0 && Math.abs(w - trackWidth) >= 2) {
          setTrackWidth(w);
        }
      }}
      style={{ backgroundColor: trackBg, borderCurve: "continuous" }}
      className={`flex-row items-center p-1 ${compact ? "rounded-xl" : "rounded-2xl"}`}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (opt.value === value) return;
              Haptics.selectionAsync().catch(() => {});
              onChange(opt.value);
            }}
            style={
              selected
                ? {
                    backgroundColor: activeBg,
                    borderCurve: "continuous",
                    boxShadow: isDark
                      ? "0 1px 4px rgba(0,0,0,0.45)"
                      : "0 1px 4px rgba(0,0,0,0.08)",
                  }
                : undefined
            }
            className={`flex-1 items-center justify-center ${
              compact ? "py-1.5 px-2 rounded-[10px]" : "py-2 px-2.5 rounded-[12px]"
            }`}
          >
            <Text
              numberOfLines={1}
              fit
              fitContainerWidth={optionInnerWidth}
              style={{ color: selected ? textPrimary : textMuted }}
              className={`${compact ? "text-[12px]" : "text-[13px]"} ${
                selected ? "font-jakarta-bold" : "font-jakarta-medium"
              }`}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
