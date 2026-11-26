/**
 * Tests for lib/xmas-wrapped.ts and the Christmas Wrapped dates in lib/season.ts.
 */
import { describe, expect, it } from "vitest";
import { buildCrewInsights, type InsightGame } from "@/lib/insights";
import { computeXmasWrapped } from "@/lib/xmas-wrapped";
import { xmasWrappedOpen } from "@/lib/season";

const P = (id: string, mama = 0) => ({ id, name: id, isGuest: false, mama, shots: 0 });
const members = ["anna", "bert", "cas", "dirk"].map((id) => ({ id, name: id, isGuest: false }));
const games: InsightGame[] = [];
const game = (w: string[], l: string[]) =>
  games.push({
    id: `g${games.length}`,
    playedAt: new Date(Date.UTC(2026, 11, 5, 20, games.length)),
    matType: "4",
    teams: [
      { rank: 1, players: w.map((x) => P(x, x === "cas" ? 1 : 0)) },
      { rank: 2, players: l.map((x) => P(x)) },
    ],
  });
for (let i = 0; i < 6; i++) game(["anna", "bert"], ["cas", "dirk"]);
game(["cas", "dirk"], ["anna", "bert"]);

describe("computeXmasWrapped", () => {
  const w = computeXmasWrapped(buildCrewInsights(members, games, new Date("2027-01-06T12:00:00Z")), "cas", { minGames: 5, badges: [] });

  it("sums up the crew's Christmas", () => {
    expect(w.crew).toEqual({ games: 7, players: 4, mamas: 1 });
  });
  it("crowns the top Elo and hands out prizes", () => {
    expect(w.champion?.gain).toBeGreaterThan(0);
    expect(w.prizes.find((p) => p.key === "mama")?.who.userId).toBe("cas");
  });
  it("shows the viewer's own rank", () => {
    expect(w.me).toMatchObject({ games: 7, wins: 1, of: 4 });
  });
});

describe("xmasWrappedOpen", () => {
  it("opens on 6 January and closes at the end of January", () => {
    expect(xmasWrappedOpen(new Date("2027-01-05T12:00:00Z"))).toBeNull();
    expect(xmasWrappedOpen(new Date("2027-01-06T12:00:00Z"))?.key).toBe("xmas-2026");
    expect(xmasWrappedOpen(new Date("2027-02-01T12:00:00Z"))).toBeNull();
  });
});
