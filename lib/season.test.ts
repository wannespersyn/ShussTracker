/**
 * Tests for lib/season.ts — the 1 Dec – 6 Jan Christmas window in Brussels time.
 */
import { describe, expect, it } from "vitest";
import { daysLeft, xmasSeasonAt, xmasSeasonFor } from "@/lib/season";

describe("xmasSeasonFor", () => {
  it("starts at Brussels midnight on 1 December and ends after 6 January", () => {
    const s = xmasSeasonFor(2026);
    expect(s.key).toBe("xmas-2026");
    expect(s.start.toISOString()).toBe("2026-11-30T23:00:00.000Z");
    expect(s.end.toISOString()).toBe("2027-01-06T23:00:00.000Z");
  });
});

describe("xmasSeasonAt", () => {
  it("is null in November and from 7 January", () => {
    expect(xmasSeasonAt(new Date("2026-11-30T22:59:00Z"))).toBeNull();
    expect(xmasSeasonAt(new Date("2027-01-06T23:00:00Z"))).toBeNull();
  });
  it("finds the season in December and in early January", () => {
    expect(xmasSeasonAt(new Date("2026-11-30T23:00:00Z"))?.key).toBe("xmas-2026");
    expect(xmasSeasonAt(new Date("2027-01-03T12:00:00Z"))?.key).toBe("xmas-2026");
  });
});

describe("daysLeft", () => {
  it("counts whole days and is 0 on 6 January", () => {
    const s = xmasSeasonFor(2026);
    expect(daysLeft(s, new Date("2026-12-22T10:00:00Z"))).toBe(15);
    expect(daysLeft(s, new Date("2027-01-06T10:00:00Z"))).toBe(0);
  });
});
