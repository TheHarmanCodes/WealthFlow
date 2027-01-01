import React, { useMemo } from "react";
import { View } from "react-native";
import { Host } from "@expo/ui";
import { DatePicker, VStack } from "@expo/ui/swift-ui";
import {
  datePickerStyle,
  environment,
  frame,
  padding,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { startOfDay } from "@/utils/date-range";

export interface NativeDateRangePickerProps {
  syncKey: number;
  start: Date | null;
  end: Date | null;
  today: Date;
  isAllTime: boolean;
  colorScheme: "light" | "dark";
  onRangeChange: (start: Date | null, end: Date | null) => void;
}

export function NativeDateRangePicker({
  start,
  end,
  today,
  colorScheme,
  onRangeChange,
}: NativeDateRangePickerProps) {
  const effectiveStart = useMemo(
    () => startOfDay(start ?? today),
    [start, today],
  );
  const effectiveEnd = useMemo(() => {
    const raw = startOfDay(end ?? today);
    if (raw.getTime() < effectiveStart.getTime()) return effectiveStart;
    if (raw.getTime() > today.getTime()) return today;
    return raw;
  }, [effectiveStart, end, today]);

  const startRange = useMemo(() => ({ end: today }), [today]);
  const endRange = useMemo(
    () => ({ start: effectiveStart, end: today }),
    [effectiveStart, today],
  );

  const displayedComponents = useMemo<["date"]>(() => ["date"], []);

  const stackModifiers = useMemo(
    () => [
      environment({ key: "colorScheme", value: colorScheme }),
      tint("#007AFF"),
      padding({ vertical: 4 }),
      frame({ maxWidth: 10000, alignment: "leading" }),
    ],
    [colorScheme],
  );

  const pickerModifiers = useMemo(
    () => [
      datePickerStyle("compact"),
      frame({ maxWidth: 10000, alignment: "leading" }),
    ],
    [],
  );

  const handleStartChange = (picked: Date) => {
    const nextStart = startOfDay(picked);
    const clampedStart =
      nextStart.getTime() > today.getTime() ? today : nextStart;
    const nextEnd =
      effectiveEnd.getTime() < clampedStart.getTime()
        ? clampedStart
        : effectiveEnd;
    onRangeChange(clampedStart, nextEnd);
  };

  const handleEndChange = (picked: Date) => {
    const nextEnd = startOfDay(picked);
    const clampedMax = nextEnd.getTime() > today.getTime() ? today : nextEnd;
    const clampedMin =
      clampedMax.getTime() < effectiveStart.getTime()
        ? effectiveStart
        : clampedMax;
    onRangeChange(effectiveStart, clampedMin);
  };

  return (
    <View style={{ width: "100%", height: 108 }}>
      {/* Do NOT set matchContents here — collapses SwiftUI compact DatePicker rows. */}
      <Host
        colorScheme={colorScheme}
        seedColor="#007AFF"
        style={{ flex: 1, width: "100%" }}
      >
        <VStack spacing={10} alignment="leading" modifiers={stackModifiers}>
          <DatePicker
            title="Start Date"
            selection={effectiveStart}
            range={startRange}
            displayedComponents={displayedComponents}
            modifiers={pickerModifiers}
            onDateChange={handleStartChange}
          />
          <DatePicker
            title="End Date"
            selection={effectiveEnd}
            range={endRange}
            displayedComponents={displayedComponents}
            modifiers={pickerModifiers}
            onDateChange={handleEndChange}
          />
        </VStack>
      </Host>
    </View>
  );
}
