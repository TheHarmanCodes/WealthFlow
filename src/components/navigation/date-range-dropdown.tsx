import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AlertCircle, ChevronLeft, ChevronRight } from "lucide-react-native";
import { getCalendarDayIndicators, getLocalDateKey } from "@/db/database";
import { useFinanceStore } from "@/lib/finance-store";
import { LiquidGlassSurface } from "./liquid-glass-circle-button";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export interface DateRange {
  start: Date;
  end: Date;
  isAllTime?: boolean;
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"] as const;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MAX_RANGE_DAYS = 365;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatShortDate(d: Date): string {
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function formatDateRangeLabel(range: DateRange): string {
  if (range.isAllTime) {
    return "All Time";
  }
  const s = startOfDay(range.start);
  const e = startOfDay(range.end);
  const firstOfMonth = new Date(s.getFullYear(), s.getMonth(), 1);
  const lastOfMonth = new Date(s.getFullYear(), s.getMonth() + 1, 0);
  const today = startOfDay(new Date());

  if (
    isSameDay(s, firstOfMonth) &&
    (isSameDay(e, lastOfMonth) ||
      (s.getMonth() === today.getMonth() &&
        s.getFullYear() === today.getFullYear() &&
        isSameDay(e, today)))
  ) {
    return MONTH_NAMES[s.getMonth()];
  }

  if (isSameDay(s, e)) {
    return formatShortDate(s);
  }

  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
    return `${SHORT_MONTHS[s.getMonth()]} ${s.getDate()}–${e.getDate()}`;
  }

  return `${formatShortDate(s)} – ${formatShortDate(e)}`;
}

export function validateDateRange(
  start: Date | null,
  end: Date | null,
): string | null {
  if (!start || !end) {
    return "Select both a start and end date.";
  }
  const s = startOfDay(start);
  const e = startOfDay(end);
  const today = startOfDay(new Date());

  if (s.getTime() > today.getTime() || e.getTime() > today.getTime()) {
    return "Future dates cannot be selected.";
  }
  if (e.getTime() < s.getTime()) {
    return "End date cannot be earlier than start date.";
  }
  const diffDays = Math.round((e.getTime() - s.getTime()) / MS_PER_DAY) + 1;
  if (diffDays > MAX_RANGE_DAYS) {
    return `Date range cannot exceed ${MAX_RANGE_DAYS} days.`;
  }
  return null;
}

export interface DateRangeDropdownProps {
  visible: boolean;
  value: DateRange;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  topOffset: number;
  onApply: (range: DateRange) => void;
  onClose: () => void;
}

export function DateRangeDropdown({
  visible,
  value,
  blurTarget,
  topOffset,
  onApply,
  onClose,
}: DateRangeDropdownProps) {
  if (!visible) return null;

  return (
    <DateRangeDropdownBody
      value={value}
      blurTarget={blurTarget}
      topOffset={topOffset}
      onApply={onApply}
      onClose={onClose}
    />
  );
}

function DateRangeDropdownBody({
  value,
  blurTarget,
  topOffset,
  onApply,
  onClose,
}: Omit<DateRangeDropdownProps, "visible">) {
  const isDark = useColorScheme() === "dark";
  const { userId, transactions } = useFinanceStore();
  const today = useMemo(() => startOfDay(new Date()), []);

  const [viewYear, setViewYear] = useState(value.end.getFullYear());
  const [viewMonth, setViewMonth] = useState(value.end.getMonth());
  const [draftStart, setDraftStart] = useState<Date | null>(
    startOfDay(value.start),
  );
  const [draftEnd, setDraftEnd] = useState<Date | null>(startOfDay(value.end));
  const [draftAllTime, setDraftAllTime] = useState<boolean>(
    Boolean(value.isAllTime),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const isClosing = useRef(false);
  const scale = useSharedValue(0.92);
  const opacity = useSharedValue(0);

  useEffect(() => {
    isClosing.current = false;
    scale.set(0.92);
    opacity.set(0);
    scale.set(
      withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }),
    );
    opacity.set(
      withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }),
    );
  }, [scale, opacity]);

  const finishClose = useCallback(() => {
    isClosing.current = false;
    onClose();
  }, [onClose]);

  const closeDropdown = useCallback(() => {
    if (isClosing.current) return;
    isClosing.current = true;
    opacity.set(
      withTiming(0, { duration: 130, easing: Easing.in(Easing.quad) }),
    );
    scale.set(
      withTiming(
        0.92,
        { duration: 150, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(finishClose)();
        },
      ),
    );
  }, [finishClose, opacity, scale]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeDropdown();
      return true;
    });
    return () => sub.remove();
  }, [closeDropdown]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }],
  }));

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

  const dayIndicators = useMemo(() => {
    if (!userId) return {};
    const monthStart = new Date(viewYear, viewMonth, 1);
    const monthEnd = new Date(viewYear, viewMonth + 1, 0);
    return getCalendarDayIndicators(userId, monthStart, monthEnd);
    // Recompute whenever transactions change or visible month changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, viewYear, viewMonth, transactions]);

  const canGoNextMonth =
    viewYear < today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth < today.getMonth());

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (!canGoNextMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleDayPress(day: Date) {
    const picked = startOfDay(day);
    setDraftAllTime(false);

    // Reject future dates immediately with validation feedback
    if (picked.getTime() > today.getTime()) {
      setValidationError("Future dates cannot be selected.");
      return;
    }

    // Starting a fresh selection if none or both already selected
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(picked);
      setDraftEnd(null);
      setValidationError(null);
      return;
    }

    // Second tap: validate end >= start and max range
    if (picked.getTime() < draftStart.getTime()) {
      setValidationError("End date cannot be earlier than start date.");
      return;
    }

    const diffDays =
      Math.round((picked.getTime() - draftStart.getTime()) / MS_PER_DAY) + 1;
    if (diffDays > MAX_RANGE_DAYS) {
      setValidationError(`Date range cannot exceed ${MAX_RANGE_DAYS} days.`);
      return;
    }

    setDraftEnd(picked);
    setValidationError(null);
  }

  function applyPreset(preset: "week" | "month" | "30d" | "6m" | "all") {
    const end = today;
    if (preset === "all") {
      setDraftAllTime(true);
      setDraftStart(new Date(2000, 0, 1));
      setDraftEnd(end);
      setViewYear(end.getFullYear());
      setViewMonth(end.getMonth());
      setValidationError(null);
      return;
    }

    setDraftAllTime(false);
    let start: Date;
    if (preset === "week") {
      const dayOfWeek = today.getDay(); // 0 (Sun) .. 6 (Sat)
      start = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - dayOfWeek,
      );
    } else if (preset === "month") {
      start = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (preset === "6m") {
      start = new Date(today.getFullYear(), today.getMonth() - 5, 1);
    } else {
      start = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - 29,
      );
    }
    setDraftStart(start);
    setDraftEnd(end);
    setViewYear(end.getFullYear());
    setViewMonth(end.getMonth());
    setValidationError(null);
  }

  function handleApply() {
    if (draftAllTime) {
      onApply({
        start: new Date(2000, 0, 1),
        end: today,
        isAllTime: true,
      });
      closeDropdown();
      return;
    }
    const err = validateDateRange(draftStart, draftEnd);
    if (err) {
      setValidationError(err);
      return;
    }
    if (draftStart && draftEnd) {
      onApply({ start: draftStart, end: draftEnd, isAllTime: false });
      closeDropdown();
    }
  }

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.45)";
  const chipBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)";
  const borderCol = isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.08)";
  const isRangeReady =
    draftAllTime || validateDateRange(draftStart, draftEnd) === null;

  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 1100 }]}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={closeDropdown}
        accessible={false}
      />
      <Animated.View
        style={[styles.dropdownWrap, { top: topOffset }, animStyle]}
      >
        <View className="rounded-[24px]">
          {/* Clipped Liquid Glass surface */}
          <View className="rounded-[24px] overflow-hidden p-4">
              <LiquidGlassSurface
                blurTarget={blurTarget}
                tintAlphaLight={0.78}
                tintAlphaDark={0.72}
              />

              {/* Quick Presets */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presetRow}
                className="mb-3"
              >
                {(
                  [
                    { key: "week", label: "This Week" },
                    { key: "month", label: "This Month" },
                    { key: "30d", label: "Last 30D" },
                    { key: "6m", label: "Last 6M" },
                    { key: "all", label: "All Time" },
                  ] as const
                ).map((p) => {
                  const isActivePreset = p.key === "all" && draftAllTime;
                  return (
                    <Pressable
                      key={p.key}
                      onPress={() => applyPreset(p.key)}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: isActivePreset
                            ? "#007AFF"
                            : chipBg,
                        },
                      ]}
                      accessibilityRole="button"
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.presetText,
                          { color: isActivePreset ? "#FFFFFF" : textPrimary },
                        ]}
                      >
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Selected Start / End Summary */}
              <View style={styles.summaryRow}>
                <View style={[styles.summaryBox, { backgroundColor: chipBg }]}>
                  <Text style={[styles.summaryLabel, { color: textMuted }]}>
                    Start
                  </Text>
                  <Text style={[styles.summaryVal, { color: textPrimary }]}>
                    {draftAllTime
                      ? "Beginning"
                      : draftStart
                        ? formatShortDate(draftStart)
                        : "Pick date"}
                  </Text>
                </View>
                <View style={[styles.summaryBox, { backgroundColor: chipBg }]}>
                  <Text style={[styles.summaryLabel, { color: textMuted }]}>
                    End
                  </Text>
                  <Text style={[styles.summaryVal, { color: textPrimary }]}>
                    {draftAllTime
                      ? "Today"
                      : draftEnd
                        ? formatShortDate(draftEnd)
                        : "Pick date"}
                  </Text>
                </View>
              </View>

              {/* Month Navigator */}
              <View style={styles.monthNav}>
                <Pressable
                  onPress={handlePrevMonth}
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
                  onPress={handleNextMonth}
                  disabled={!canGoNextMonth}
                  hitSlop={10}
                  style={[
                    styles.navBtn,
                    {
                      backgroundColor: chipBg,
                      opacity: canGoNextMonth ? 1 : 0.35,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                >
                  <ChevronRight size={16} color={textPrimary} />
                </Pressable>
              </View>

              {/* Weekday Headers */}
              <View style={styles.weekRow}>
                {WEEKDAYS.map((w, idx) => (
                  <View key={idx} style={styles.dayCell}>
                    <Text textRole="chrome" style={[styles.weekdayText, { color: textMuted }]}>
                      {w}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Calendar Grid */}
              <View style={styles.grid}>
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <View key={`empty-${idx}`} style={styles.dayCell} />;
                  }

                  const isFuture = cell.getTime() > today.getTime();
                  const isStart = isSameDay(cell, draftStart);
                  const isEnd = isSameDay(cell, draftEnd);
                  const isSelected = !draftAllTime && (isStart || isEnd);
                  const inRange =
                    !draftAllTime &&
                    draftStart !== null &&
                    draftEnd !== null &&
                    cell.getTime() > draftStart.getTime() &&
                    cell.getTime() < draftEnd.getTime();
                  const isToday = isSameDay(cell, today);
                  const dayKey = getLocalDateKey(cell);
                  const indicator = dayIndicators[dayKey];
                  const hasExp = Boolean(indicator?.hasExpense);
                  const hasInc = Boolean(indicator?.hasIncome);
                  const baseLabel = `${MONTH_NAMES[cell.getMonth()]} ${cell.getDate()}`;
                  const activityLabels: string[] = [];
                  if (hasExp) activityLabels.push("has expenses");
                  if (hasInc) activityLabels.push("has income");
                  const dayAccessibilityLabel =
                    activityLabels.length > 0
                      ? `${baseLabel}, ${activityLabels.join(" and ")}`
                      : baseLabel;

                  return (
                    <Pressable
                      key={cell.toISOString()}
                      onPress={() => handleDayPress(cell)}
                      style={styles.dayCell}
                      accessibilityRole="button"
                      accessibilityLabel={dayAccessibilityLabel}
                    >
                      <View
                        style={[
                          styles.dayInner,
                          inRange && {
                            backgroundColor: isDark
                              ? "rgba(10, 132, 255, 0.24)"
                              : "rgba(0, 122, 255, 0.14)",
                          },
                          isSelected && {
                            backgroundColor: "#007AFF",
                          },
                          !isSelected &&
                            isToday && {
                              borderWidth: 1,
                              borderColor: "#007AFF",
                            },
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
                        <View className="h-[6px] flex-row items-center justify-center gap-1 mt-[1px]">
                          {hasExp && (
                            <View
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? "bg-white" : "bg-[#007AFF]"
                              }`}
                            />
                          )}
                          {hasInc && (
                            <View
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected
                                  ? "bg-[#4ADE80] border border-white/80"
                                  : "bg-[#34C759]"
                              }`}
                            />
                          )}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* Inline Validation Error */}
              {validationError && (
                <View style={styles.errorBanner}>
                  <AlertCircle size={14} color="#FF453A" />
                  <Text style={styles.errorText}>{validationError}</Text>
                </View>
              )}

              {/* Footer Actions */}
              <View style={styles.footer}>
                <Pressable
                  onPress={() => applyPreset("30d")}
                  style={[styles.footerBtn, { backgroundColor: chipBg }]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.footerBtnText, { color: textPrimary }]}>
                    Reset
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleApply}
                  style={[
                    styles.footerBtn,
                    styles.applyBtn,
                    { opacity: isRangeReady ? 1 : 0.45 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.footerBtnText, { color: "#FFFFFF" }]}>
                    Apply Range
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Hairline Liquid Glass border */}
            <View
              pointerEvents="none"
              style={{ borderColor: borderCol }}
              className="absolute inset-0 rounded-[24px] border"
            />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dropdownWrap: {
    position: "absolute",
    left: 20,
    right: 20,
    borderRadius: 24,
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    paddingRight: 4,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    alignItems: "center",
  },
  presetText: {
    fontSize: 11,
    fontWeight: "600",
  },
  summaryRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  summaryBox: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: "500",
    marginBottom: 2,
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: "700",
  },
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
  monthTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  weekRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  dayCell: {
    width: "14.2857%",
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  dayInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayText: {
    fontSize: 11,
    fontWeight: "600",
  },
  dayText: {
    fontSize: 13,
    fontWeight: "600",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(255, 69, 58, 0.14)",
  },
  errorText: {
    color: "#FF453A",
    fontSize: 12,
    fontWeight: "500",
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: "center",
  },
  applyBtn: {
    backgroundColor: "#007AFF",
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
