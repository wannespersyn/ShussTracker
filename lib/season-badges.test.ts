/**
 * Tests for lib/season-badges.ts — the three end-of-year badges.
 */
import { describe, expect, it } from "vitest";
import type { InsightGame } from "@/lib/insights";
import { christmasHolidays, seasonBadgeEvents, seasonBadgesFor } from "@/lib/season-badges";

const P = (id: string) => ({ id, name: id, isGuest: false, mama: 0, shots: 0 });
const g = (id: string, iso: string): InsightGame => ({
  id,
  playedAt: new Date(iso),
  matType: "4",
  teams: [
    { rank: 1, players: [P("a")] },
    { rank: 2, players: [P("b")] },
  ],
});

describe("christmasHolidays", () => {
  it("starts on the Monday of Christmas week, or the next Monday after a weekend Christmas", () => {
    expect(christmasHolidays(2026)).toEqual({ from: "2026-12-21", to: "2027-01-03" });
    expect(christmasHolidays(2027)).toEqual({ from: "2027-12-27", to: "2028-01-09" });
    expect(christmasHolidays(2022)).toEqual({ from: "2022-12-26", to: "2023-01-08" });
  });
});

describe("seasonBadgesFor", () => {
  const games = [
    g("x1", "2026-12-25T20:00:00Z"),
    g("x2", "2026-12-31T22:30:00Z"), // 23:30 in Brussels
    g("x3", "2027-01-01T00:30:00Z"), // 01:30: too late for the New Year's throw
    g("x4", "2026-12-22T20:00:00Z"),
  ];
  it("finds Kerstshuss and the New Year's throw, and counts Winterstreak", () => {
    const [shuss, nye, winter] = seasonBadgesFor(games, "a", 2026);
    expect(shuss.got).toBe(true);
    expect(nye.got).toBe(true);
    expect(winter).toMatchObject({ got: false, have: 4, need: 5 });
  });
  it("is empty for someone who didn't play", () => {
    expect(seasonBadgesFor(games, "z", 2026).every((b) => !b.got && b.have === 0)).toBe(true);
  });
});

describe("seasonBadgeEvents", () => {
  it("names the game that earned each badge", () => {
    const events = seasonBadgeEvents([g("x1", "2026-12-25T20:00:00Z")]);
    expect(events.map((e) => [e.key, e.userId, e.gameId])).toEqual([
      ["xmasShuss", "a", "x1"],
      ["xmasShuss", "b", "x1"],
    ]);
  });
});
