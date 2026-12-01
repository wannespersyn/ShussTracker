/**
 * Tests for lib/feed-highlights.ts — picking each night's highlight.
 */
import { describe, expect, it } from "vitest";
import { buildCrewInsights, type InsightGame } from "@/lib/insights";
import { crewRecords } from "@/lib/records";
import { gameResult, nightHighlights } from "@/lib/feed-highlights";

const P = (id: string) => ({ id, name: id.toUpperCase(), isGuest: false, mama: 0, shots: 0 });
const members = ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase(), isGuest: false }));

function crew(results: [string[], string[], string][]): InsightGame[] {
  return results.map(([w, l, day], i) => ({
    id: `g${i}`,
    playedAt: new Date(Date.parse(`2026-12-${day}T20:00:00Z`) + i * 60_000),
    matType: "4",
    teams: [
      { rank: 1, players: w.map(P) },
      { rank: 2, players: l.map(P) },
    ],
  }));
}

describe("nightHighlights", () => {
  const games = crew([
    ...Array.from({ length: 5 }, (): [string[], string[], string] => [["a", "b"], ["c", "d"], "05"]),
    [["c", "d"], ["a", "b"], "12"],
    [["a", "c"], ["b", "d"], "12"],
  ]);
  const ins = buildCrewInsights(members, games, new Date("2026-12-13T12:00:00Z"));
  const hl = nightHighlights(games, ins.gameElo, crewRecords(games), ins.sessions, new Set(["2026-12-05", "2026-12-12"]));

  it("shows a new crew record when nothing beats it", () => {
    expect(hl.get("2026-12-05")?.kind).toBe("record");
  });
  it("prefers an upset over the streak it broke", () => {
    const h = hl.get("2026-12-12");
    expect(h?.kind).toBe("upset");
    if (h?.kind === "upset") expect(h.winners.map((w) => w.id)).toEqual(["c", "d"]);
  });
});

describe("gameResult", () => {
  it("lists winners first with their average Elo gain", () => {
    const [g] = crew([[["a", "b"], ["c", "d"], "05"]]);
    const r = gameResult(g, { [g.id]: { a: 24, b: 24, c: -24, d: -24 } });
    expect(r.winners.map((w) => w.id)).toEqual(["a", "b"]);
    expect(r.losers.map((l) => l.id)).toEqual(["c", "d"]);
    expect(r.gain).toBe(24);
  });
});
