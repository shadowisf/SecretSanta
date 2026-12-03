import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayInSentence, formatDate, formatTimestamp, isPastDay, isToday, onDay } from "./dates";

describe("dates", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 3, 15, 30)); // Thursday, Dec. 3, 2026, mid-afternoon
  });
  afterEach(() => vi.useRealTimers());

  it("says Today, Tomorrow and Yesterday for planned days around now", () => {
    expect(formatDate("2026-12-03")).toBe("Today");
    expect(formatDate("2026-12-04")).toBe("Tomorrow");
    expect(formatDate("2026-12-02")).toBe("Yesterday");
  });

  it("shortens months the usual way otherwise", () => {
    expect(formatDate("2026-12-20")).toBe("Sunday, Dec. 20");
    expect(formatDate("2026-09-07")).toBe("Monday, Sept. 7");
    expect(formatDate("2026-06-01")).toBe("Monday, June 1"); // short months stay whole
    expect(formatTimestamp(new Date(2026, 10, 30, 9).getTime())).toBe("Nov. 30, 2026");
  });

  it("does the same for moments, by calendar day", () => {
    expect(formatTimestamp(new Date(2026, 11, 3, 0, 5).getTime())).toBe("Today");
    expect(formatTimestamp(new Date(2026, 11, 2, 23, 59).getTime())).toBe("Yesterday");
  });

  it("words days to sit inside a sentence", () => {
    expect(onDay("2026-12-03")).toBe("today");
    expect(onDay("2026-12-04")).toBe("tomorrow");
    expect(onDay("2026-12-10")).toBe("on Thursday, Dec. 10");
    expect(onDay(new Date(2026, 11, 2, 12).getTime())).toBe("yesterday");
    expect(dayInSentence("2026-12-04")).toBe("tomorrow");
    expect(dayInSentence("2026-12-28")).toBe("Monday, Dec. 28");
  });

  it("knows past days and today", () => {
    expect(isPastDay("2026-12-02")).toBe(true);
    expect(isPastDay("2026-12-03")).toBe(false);
    expect(isToday("2026-12-03")).toBe(true);
    expect(formatDate("not a date")).toBe("not a date");
  });
});
