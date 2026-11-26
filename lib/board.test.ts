/**
 * Tests for lib/board.ts — leaderboard settings and sorting on a metric.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_BOARD, gameRulesChosen, parseBoardSettings, sortPlayers } from "@/lib/board";

const p = (userId: string, elo: number, wins: number, games: number, extra: Partial<{ mama: number; eloWeek: number; move: number }> = {}) => ({
  userId,
  elo,
  wins,
  games,
  mama: extra.mama ?? 0,
  eloWeek: extra.eloWeek ?? 0,
  move: extra.move ?? 0,
});

describe("parseBoardSettings", () => {
  it("falls back to the defaults", () => {
    expect(parseBoardSettings(null)).toEqual(DEFAULT_BOARD);
    expect(parseBoardSettings({ board: { metric: "nope", minGames: 99 } })).toEqual({ ...DEFAULT_BOARD, minGames: 30 });
  });
  it("reads stored values next to the game rules", () => {
    expect(parseBoardSettings({ game: "beertoss", board: { metric: "winrate", minGames: 8 }, xmas: false })).toEqual({ metric: "winrate", minGames: 8, xmas: false });
  });
});

describe("gameRulesChosen", () => {
  it("ignores the leaderboard settings", () => {
    expect(gameRulesChosen(null)).toBe(false);
    expect(gameRulesChosen({ board: { metric: "elo" }, xmas: true })).toBe(false);
    expect(gameRulesChosen({ game: "leberschuss", board: {} })).toBe(true);
  });
});

describe("sortPlayers", () => {
  const players = [p("a", 1091, 21, 35), p("b", 1192, 28, 49), p("c", 1029, 2, 3, { mama: 4 }), p("d", 1000, 0, 0)];

  it("sorts on Elo and keeps unplayed apart", () => {
    const s = sortPlayers(players, "elo", 5);
    expect(s.ranked.map((x) => x.userId)).toEqual(["b", "a", "c"]);
    expect(s.unplayed.map((x) => x.userId)).toEqual(["d"]);
  });
  it("puts players under the minimum below the win-rate board", () => {
    const s = sortPlayers(players, "winrate", 5);
    expect(s.ranked.map((x) => x.userId)).toEqual(["a", "b"]);
    expect(s.low.map((x) => x.userId)).toEqual(["c"]);
  });
  it("breaks ties on Elo", () => {
    const s = sortPlayers([p("x", 1000, 3, 5), p("y", 1100, 3, 9)], "wins", 1);
    expect(s.ranked.map((x) => x.userId)).toEqual(["y", "x"]);
  });
  it("works out the weekly Elo move", () => {
    // y passed x this week: x was ahead before y's +150.
    const s = sortPlayers([p("x", 1050, 5, 10), p("y", 1100, 5, 10, { eloWeek: 150 })], "elo", 1);
    expect(s.moves.get("y")).toBe(1);
    expect(s.moves.get("x")).toBe(-1);
  });
  it("has no moves for metrics without history", () => {
    expect(sortPlayers(players, "mama", 1).moves.size).toBe(0);
  });
});
