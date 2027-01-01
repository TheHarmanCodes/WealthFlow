import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { AppText as Text } from "@/components/ui/app-text";
import {
  MONTH_NAMES,
  isSameDay,
  startOfDay,
} from "@/utils/date-range";

export interface NativeDateRangePickerProps {
  syncKey: number;
  start: Date | null;
  end: Date | null;
  today: Date;
  isAllTime: boolean;
  colorScheme: "light" | "dark";
  onRangeChange: (start: Date | null, end: Date | null) => void;
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"] as const;

export function NativeDateRangePicker({
  syncKey,
  start,
  end,
  today,
  isAllTime,
  colorScheme,
  onRangeChange,
}: NativeDateRangePickerProps) {
  const isDark = colorScheme === "dark";
  const initialRef = end ?? today;
  const [viewYear, setViewYear] = useState(initialRef.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialRef.getMonth());
  const [lastSyncKey, setLastSyncKey] = useState(syncKey);

  if (lastSyncKey !== syncKey) {
    setLastSyncKey(syncKey);
    const ref = end ?? today;
    setViewYear(ref.getFullYear());
    setViewMonth(ref.getMonth());
  }

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(viewYear, viewMonth, d));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const canGoNextMonth =
    viewYear < today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth < today.getMonth());

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.45)";
  const chipBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)";

  function handleDayPress(day: Date) {
    const picked = startOfDay(day);
    if (picked.getTime() > today.getTime()) return;
    if (!start || (start && end) || isAllTime) {
      onRangeChange(picked, null);
      return;
    }
    if (picked.getTime() < start.getTime()) {
      onRangeChange(picked, null);
      return;
    }
    onRangeChange(start, picked);
  }

  return (
    <View style={styles.container}>
      <View style={styles.monthNav}>
        <Pressable
          onPress={() => {
            if (viewMonth === 0) {
              setViewYear((y) => y - 1);
              setViewMonth(11);
            } else {
              setViewMonth((m) => m - 1);
            }
          }}
          hitSlop={10}
          style={[styles.navBtn, { backgroundColor: chipBg }]}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          <ChevronLeft size={16} color={textPrimary} />
        </Pressable>
        <Text style={[styles.monthTitle, { color: textPrimary }]}>
          {MONTH_NAMES[viewMonth]} {viewYear}
        </Text>
        <Pressable
          onPress={() => {
            if (!canGoNextMonth) return;
            if (viewMonth === 11) {
              setViewYear((y) => y + 1);
              setViewMonth(0);
            } else {
              setViewMonth((m) => m + 1);
            }
          }}
          disabled={!canGoNextMonth}
          hitSlop={10}
          style={[
            styles.navBtn,
            { backgroundColor: chipBg, opacity: canGoNextMonth ? 1 : 0.35 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Next month"
        >
          <ChevronRight size={16} color={textPrimary} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((w, idx) => (
          <View key={idx} style={styles.dayCell}>
            <Text textRole="chrome" style={[styles.weekdayText, { color: textMuted }]}>
              {w}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {calendarCells.map((cell, idx) => {
          if (!cell) return <View key={`empty-${idx}`} style={styles.dayCell} />;
          const isFuture = cell.getTime() > today.getTime();
          const isStart = isSameDay(cell, start);
          const isEnd = isSameDay(cell, end);
          const isSelected = !isAllTime && (isStart || isEnd);
          const inRange =
            !isAllTime &&
            start !== null &&
            end !== null &&
            cell.getTime() > start.getTime() &&
            cell.getTime() < end.getTime();
          const isToday = isSameDay(cell, today);

          return (
            <Pressable
              key={cell.toISOString()}
              onPress={() => handleDayPress(cell)}
              disabled={isFuture}
              style={styles.dayCell}
              accessibilityRole="button"
              accessibilityLabel={`${MONTH_NAMES[cell.getMonth()]} ${cell.getDate()}`}
            >
              <View
                style={[
                  styles.dayInner,
                  inRange && {
                    backgroundColor: isDark
                      ? "rgba(10, 132, 255, 0.24)"
                      : "rgba(0, 122, 255, 0.14)",
                  },
                  isSelected && { backgroundColor: "#007AFF" },
                  !isSelected &&
                    isToday && { borderWidth: 1, borderColor: "#007AFF" },
                ]}
              >
                <Text
                  textRole="chrome"
                  tabularNums
                  style={[
                    styles.dayText,
                    {
                      color: isSelected
                        ? "#FFFFFF"
                        : isFuture
                          ? isDark
                            ? "rgba(255,255,255,0.22)"
                            : "rgba(0,0,0,0.22)"
                          : textPrimary,
                    },
                  ]}
                >
                  {cell.getDate()}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: "100%" },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  monthTitle: { fontSize: 15, fontWeight: "700" },
  weekRow: { flexDirection: "row", marginBottom: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    width: "14.2857%",
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  dayInner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayText: { fontSize: 11, fontWeight: "600" },
  dayText: { fontSize: 13, fontWeight: "600" },
});
