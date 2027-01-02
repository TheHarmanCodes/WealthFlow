import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_RANGE_DAYS,
  computePresetDateRange,
  detectActivePreset,
  formatDateRangeLabel,
  normalizeUtcDateToLocalDay,
  startOfDay,
  toCalendarUtcMidnightIso,
  validateDateRange,
} from "../date-range.ts";

describe("date-range utilities", () => {
  it("normalizes local dates to start of day without mutating input", () => {
    const raw = new Date(2027, 0, 15, 23, 59, 59, 999);
    const normalized = startOfDay(raw);
    assert.equal(normalized.getFullYear(), 2027);
    assert.equal(normalized.getMonth(), 0);
    assert.equal(normalized.getDate(), 15);
    assert.equal(normalized.getHours(), 0);
    assert.equal(normalized.getMinutes(), 0);
    assert.equal(normalized.getSeconds(), 0);
    assert.equal(normalized.getMilliseconds(), 0);
    assert.equal(raw.getHours(), 23);
  });

  it("converts UTC-midnight Compose dates to exact local calendar date", () => {
    const utcJan1 = new Date(Date.UTC(2027, 0, 1, 0, 0, 0));
    const localJan1 = normalizeUtcDateToLocalDay(utcJan1);
    assert.equal(localJan1.getFullYear(), 2027);
    assert.equal(localJan1.getMonth(), 0);
    assert.equal(localJan1.getDate(), 1);
    assert.equal(localJan1.getHours(), 0);

    const utcLeapDay = new Date(Date.UTC(2024, 1, 29, 0, 0, 0));
    const localLeapDay = normalizeUtcDateToLocalDay(utcLeapDay);
    assert.equal(localLeapDay.getFullYear(), 2024);
    assert.equal(localLeapDay.getMonth(), 1);
    assert.equal(localLeapDay.getDate(), 29);

    // Calendar-date ISO serialization for Compose initialStartDate/initialEndDate
    // MUST preserve exact local Y-M-D as UTC midnight (never shifting Dec 3 -> Dec 2 in IST).
    assert.equal(
      toCalendarUtcMidnightIso(new Date(2026, 11, 3, 0, 0, 0)),
      "2026-12-03T00:00:00.000Z",
    );
    assert.equal(
      toCalendarUtcMidnightIso(new Date(2027, 0, 1, 0, 0, 0)),
      "2027-01-01T00:00:00.000Z",
    );
    assert.equal(
      toCalendarUtcMidnightIso(new Date(2024, 1, 29, 23, 59, 59)),
      "2024-02-29T00:00:00.000Z",
    );

    // Round-trip through Date.getTime() -> normalizeUtcDateToLocalDay matches original local day
    const dec3Local = new Date(2026, 11, 3, 0, 0, 0);
    const dec3RoundTrip = normalizeUtcDateToLocalDay(
      new Date(toCalendarUtcMidnightIso(dec3Local)),
    );
    assert.equal(dec3RoundTrip.getFullYear(), 2026);
    assert.equal(dec3RoundTrip.getMonth(), 11);
    assert.equal(dec3RoundTrip.getDate(), 3);

    // Last 30D on Jan 1, 2027 serializes as Dec 3, 2026 -> Jan 1, 2027 in Compose UTC millis
    const last30 = computePresetDateRange("30d", new Date(2027, 0, 1, 12, 0, 0));
    assert.equal(toCalendarUtcMidnightIso(last30.start), "2026-12-03T00:00:00.000Z");
    assert.equal(toCalendarUtcMidnightIso(last30.end), "2027-01-01T00:00:00.000Z");
  });

  it("enforces null, future, reversed, and MAX_RANGE_DAYS validation rules", () => {
    const today = new Date(2027, 0, 10, 12, 0, 0);

    assert.equal(
      validateDateRange(null, today, today),
      "Select both a start and end date.",
    );
    assert.equal(
      validateDateRange(new Date(2027, 0, 1), null, today),
      "Select both a start and end date.",
    );
    assert.equal(
      validateDateRange(
        new Date(2027, 0, 1),
        new Date(2027, 0, 11),
        today,
      ),
      "Future dates cannot be selected.",
    );
    assert.equal(
      validateDateRange(
        new Date(2027, 0, 9),
        new Date(2027, 0, 5),
        today,
      ),
      "End date cannot be earlier than start date.",
    );

    // Inclusive 365-day window is allowed; 366-day window is rejected
    const exactly365Start = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - (MAX_RANGE_DAYS - 1),
    );
    assert.equal(validateDateRange(exactly365Start, today, today), null);

    const tooLongStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - MAX_RANGE_DAYS,
    );
    assert.equal(
      validateDateRange(tooLongStart, today, today),
      `Date range cannot exceed ${MAX_RANGE_DAYS} days.`,
    );
  });

  it("computes and detects presets accurately across leap years and month boundaries", () => {
    // 2024-03-01 is Friday (dayOfWeek = 5); 2024 is a leap year (Feb has 29 days)
    const leapToday = new Date(2024, 2, 1, 18, 30, 0);

    const week = computePresetDateRange("week", leapToday);
    assert.equal(week.start.getFullYear(), 2024);
    assert.equal(week.start.getMonth(), 1); // February
    assert.equal(week.start.getDate(), 25); // Sunday before Fri Mar 1
    assert.equal(detectActivePreset(week.start, week.end, false, leapToday), "week");

    const month = computePresetDateRange("month", leapToday);
    assert.equal(month.start.getMonth(), 2);
    assert.equal(month.start.getDate(), 1);
    assert.equal(detectActivePreset(month.start, month.end, false, leapToday), "month");

    const last30 = computePresetDateRange("30d", leapToday);
    assert.equal(last30.start.getFullYear(), 2024);
    assert.equal(last30.start.getMonth(), 1); // Feb 1 (leap year = 29 days + Mar 1 = 30 inclusive!)
    assert.equal(last30.start.getDate(), 1);
    assert.equal(detectActivePreset(last30.start, last30.end, false, leapToday), "30d");

    const last6m = computePresetDateRange("6m", leapToday);
    assert.equal(last6m.start.getFullYear(), 2023);
    assert.equal(last6m.start.getMonth(), 9); // Oct 1, 2023
    assert.equal(last6m.start.getDate(), 1);
    assert.equal(detectActivePreset(last6m.start, last6m.end, false, leapToday), "6m");

    const all = computePresetDateRange("all", leapToday);
    assert.equal(all.isAllTime, true);
    assert.equal(detectActivePreset(all.start, all.end, true, leapToday), "all");
  });

  it("formats range labels cleanly for All Time, Month, single day, same month, and cross month", () => {
    const today = new Date(2027, 0, 20);
    assert.equal(
      formatDateRangeLabel({ start: new Date(2000, 0, 1), end: today, isAllTime: true }, today),
      "All Time",
    );
    assert.equal(
      formatDateRangeLabel({ start: new Date(2027, 0, 1), end: today }, today),
      "January",
    );
    assert.equal(
      formatDateRangeLabel(
        { start: new Date(2027, 0, 12), end: new Date(2027, 0, 12) },
        today,
      ),
      "Jan 12",
    );
    assert.equal(
      formatDateRangeLabel(
        { start: new Date(2027, 0, 5), end: new Date(2027, 0, 15) },
        today,
      ),
      "Jan 5–15",
    );
    assert.equal(
      formatDateRangeLabel(
        { start: new Date(2026, 11, 20), end: new Date(2027, 0, 5) },
        today,
      ),
      "Dec 20 – Jan 5",
    );
  });
});
