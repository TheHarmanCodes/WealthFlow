export interface DateRange {
  start: Date;
  end: Date;
  isAllTime?: boolean;
}

export type DateRangePreset = "week" | "month" | "30d" | "6m" | "all";

export const MONTH_NAMES = [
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
] as const;

export const SHORT_MONTHS = [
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
] as const;

export const MAX_RANGE_DAYS = 365;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Serializes a local calendar Date as an exact UTC-midnight ISO string
 * (`YYYY-MM-DDT00:00:00.000Z`) for Android Material 3 DateRangePicker props.
 * Prevents IST (+05:30) and other offsets from shifting dates backward via `.toISOString()`.
 */
export function toCalendarUtcMidnightIso(d: Date): string {
  const year = String(d.getFullYear()).padStart(4, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}T00:00:00.000Z`;
}

/**
 * Normalizes a UTC-midnight date emitted by Android Material 3 DateRangePicker
 * into a local-timezone calendar midnight Date (prevents day-shift in +/- UTC offsets).
 */
export function normalizeUtcDateToLocalDay(d: Date): Date {
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function isSameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatShortDate(d: Date): string {
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function formatDateRangeLabel(
  range: DateRange,
  referenceToday: Date = new Date(),
): string {
  if (range.isAllTime) {
    return "All Time";
  }
  const s = startOfDay(range.start);
  const e = startOfDay(range.end);
  const firstOfMonth = new Date(s.getFullYear(), s.getMonth(), 1);
  const lastOfMonth = new Date(s.getFullYear(), s.getMonth() + 1, 0);
  const today = startOfDay(referenceToday);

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
  referenceToday: Date = new Date(),
): string | null {
  if (!start || !end) {
    return "Select both a start and end date.";
  }
  const s = startOfDay(start);
  const e = startOfDay(end);
  const today = startOfDay(referenceToday);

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

export function computePresetDateRange(
  preset: DateRangePreset,
  referenceToday: Date = new Date(),
): DateRange {
  const end = startOfDay(referenceToday);
  if (preset === "all") {
    return {
      start: new Date(2000, 0, 1),
      end,
      isAllTime: true,
    };
  }
  if (preset === "week") {
    const dayOfWeek = end.getDay(); // 0 (Sun) .. 6 (Sat)
    return {
      start: new Date(end.getFullYear(), end.getMonth(), end.getDate() - dayOfWeek),
      end,
      isAllTime: false,
    };
  }
  if (preset === "month") {
    return {
      start: new Date(end.getFullYear(), end.getMonth(), 1),
      end,
      isAllTime: false,
    };
  }
  if (preset === "6m") {
    return {
      start: new Date(end.getFullYear(), end.getMonth() - 5, 1),
      end,
      isAllTime: false,
    };
  }
  return {
    start: new Date(end.getFullYear(), end.getMonth(), end.getDate() - 29),
    end,
    isAllTime: false,
  };
}

export function detectActivePreset(
  start: Date | null,
  end: Date | null,
  isAllTime: boolean,
  referenceToday: Date = new Date(),
): DateRangePreset | null {
  if (isAllTime) return "all";
  if (!start || !end) return null;
  const s = startOfDay(start);
  const e = startOfDay(end);
  const presets: Exclude<DateRangePreset, "all">[] = [
    "week",
    "month",
    "30d",
    "6m",
  ];
  for (const preset of presets) {
    const bounds = computePresetDateRange(preset, referenceToday);
    if (isSameDay(s, bounds.start) && isSameDay(e, bounds.end)) {
      return preset;
    }
  }
  return null;
}
