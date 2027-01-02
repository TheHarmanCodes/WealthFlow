import React, { useCallback, useMemo, useRef } from "react";
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { Host } from "@expo/ui";
import {
  DateRangePicker,
  type DatePickerElementColors,
  type DateRangeSelection,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth } from "@expo/ui/jetpack-compose/modifiers";
import {
  normalizeUtcDateToLocalDay,
  toCalendarUtcMidnightIso,
} from "@/utils/date-range";

export interface NativeDateRangePickerProps {
  /** Key bumped when presets or Reset programmatically replace the draft range. */
  syncKey: number;
  start: Date | null;
  end: Date | null;
  today: Date;
  isAllTime: boolean;
  colorScheme: "light" | "dark";
  onRangeChange: (start: Date | null, end: Date | null) => void;
}

export function NativeDateRangePicker({
  syncKey,
  start,
  end,
  today,
  isAllTime,
  colorScheme,
  onRangeChange,
}: NativeDateRangePickerProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isDark = colorScheme === "dark";
  const lastHandledSyncKeyRef = useRef<number | null>(null);

  const pickerHeight = useMemo(
    () => Math.min(370, Math.round(windowHeight * 0.45)),
    [windowHeight],
  );

  // @expo/ui's DatePickerView.kt converts selectableDates local millis via toUtcDayMillis(),
  // so passing local `today` keeps today's date selectable in IST (+05:30) and all offsets.
  const selectableDates = useMemo(() => ({ end: today }), [today]);

  const elementColors = useMemo<DatePickerElementColors>(() => {
    const accent = isDark ? "#0A84FF" : "#007AFF";
    const primaryText = isDark ? "#FFFFFF" : "#000000";
    const mutedText = isDark
      ? "rgba(255, 255, 255, 0.56)"
      : "rgba(0, 0, 0, 0.50)";
    const disabledText = isDark
      ? "rgba(255, 255, 255, 0.24)"
      : "rgba(0, 0, 0, 0.24)";
    const rangeFill = isDark
      ? "rgba(10, 132, 255, 0.20)"
      : "rgba(0, 122, 255, 0.14)";
    const rangeText = isDark ? "#FFFFFF" : "#003A75";
    const todayBorder = isDark
      ? "rgba(10, 132, 255, 0.65)"
      : "rgba(0, 122, 255, 0.55)";
    const divider = isDark
      ? "rgba(255, 255, 255, 0.10)"
      : "rgba(0, 0, 0, 0.08)";

    return {
      containerColor: "transparent",
      titleContentColor: primaryText,
      headlineContentColor: primaryText,
      weekdayContentColor: mutedText,
      subheadContentColor: primaryText,
      navigationContentColor: primaryText,
      yearContentColor: primaryText,
      disabledYearContentColor: disabledText,
      currentYearContentColor: accent,
      selectedYearContentColor: "#FFFFFF",
      selectedYearContainerColor: accent,
      dayContentColor: primaryText,
      disabledDayContentColor: disabledText,
      selectedDayContentColor: "#FFFFFF",
      selectedDayContainerColor: accent,
      todayContentColor: accent,
      todayDateBorderColor: todayBorder,
      dayInSelectionRangeContentColor: rangeText,
      dayInSelectionRangeContainerColor: rangeFill,
      dividerColor: divider,
    };
  }, [isDark]);

  // DateRangePickerView.kt passes initialStartDate/initialEndDate raw epoch millis directly
  // into Material 3's UTC DateRangePickerState, so serialize as exact YYYY-MM-DDT00:00:00.000Z.
  const initialStartDate = useMemo(
    () => (isAllTime || !start ? null : toCalendarUtcMidnightIso(start)),
    // Recomputed only when syncKey remounts DateRangePicker
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syncKey, isAllTime],
  );
  const initialEndDate = useMemo(
    () => (isAllTime || !end ? null : toCalendarUtcMidnightIso(end)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syncKey, isAllTime],
  );

  const modifiers = useMemo(() => [fillMaxWidth()], []);

  const handleRangeSelected = useCallback(
    (range: DateRangeSelection) => {
      // Compose fires once on mount with the initial range; ignore that first event
      // per syncKey/remount so preset / All Time / existing draft state is never overwritten.
      if (lastHandledSyncKeyRef.current !== syncKey) {
        lastHandledSyncKeyRef.current = syncKey;
        return;
      }

      const nextStart = range.start
        ? normalizeUtcDateToLocalDay(range.start)
        : null;
      const nextEnd = range.end ? normalizeUtcDateToLocalDay(range.end) : null;
      onRangeChange(nextStart, nextEnd);
    },
    [onRangeChange, syncKey],
  );

  const handleHostLayout = useCallback(
    (e: LayoutChangeEvent) => {
      if (__DEV__ && windowWidth < 360) {
        console.log(
          `[DateRangePicker] narrow screen windowWidth=${windowWidth} hostWidth=${Math.round(e.nativeEvent.layout.width)}`,
        );
      }
    },
    [windowWidth],
  );

  return (
    <View
      onLayout={handleHostLayout}
      style={[styles.wrapper, { height: pickerHeight }]}
    >
      {/* Do NOT set matchContents or fitContents on Host for DateRangePicker */}
      <Host
        colorScheme={colorScheme}
        seedColor={isDark ? "#0A84FF" : "#007AFF"}
        style={styles.host}
      >
        <DateRangePicker
          key={`compose-range-${syncKey}`}
          initialStartDate={initialStartDate}
          initialEndDate={initialEndDate}
          variant="picker"
          showVariantToggle={false}
          showTitle={false}
          showHeadline={false}
          selectableDates={selectableDates}
          elementColors={elementColors}
          modifiers={modifiers}
          onDateRangeSelected={handleRangeSelected}
        />
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
    alignSelf: "stretch",
    paddingHorizontal: 0,
    marginHorizontal: 0,
  },
  host: {
    flex: 1,
    width: "100%",
  },
});
