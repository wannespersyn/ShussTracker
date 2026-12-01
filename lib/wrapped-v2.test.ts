/**
 * Tests for Shuss Wrapped v2 and the profile extras: games, streak with
 * dates, partner, nemesis / victim and the record against the viewer.
 */
import { describe, expect, it } from "vitest";
import type { InsightGame } from "@/lib/insights";
import { buildCrewInsights } from "@/lib/insights";
import { computeWrappedV2 } from "@/lib/wrapped-v2";
import { profileExtras } from "@/lib/profile-extras";

const P = (id: string) => ({ id, name: id.toUpperCase(), isGuest: false });
const members = ["a", "b", "c", "d"].map(P);
let n = 0;
function game(at: string, win: string[], lose: string[], mama: Record<string, number> = {}): InsightGame {
  const pl = (id: string) => ({ ...P(id), mama: mama[id] ?? 0, shots: 0 });
  return { id: `g${n++}`, playedAt: new Date(at), matType: "4", teams: [{ rank: 1, players: win.map(pl) }, { rank: 2, players: lose.map(pl) }] };
}
const games = [
  game("2026-03-03T20:00:00Z", ["a", "b"], ["c", "d"], { a: 1 }),
  game("2026-03-03T21:00:00Z", ["a", "b"], ["c", "d"], { a: 2 }),
  game("2026-03-10T20:00:00Z", ["a", "c"], ["b", "d"]),
  game("2026-04-02T20:00:00Z", ["c", "d"], ["a", "b"]),
  game("2026-04-02T21:00:00Z", ["c", "d"], ["a", "b"]),
  game("2026-04-02T22:00:00Z", ["c", "d"], ["a", "b"]),
];
const badges = { n: 0, rarest: null, icons: [] };

describe("computeWrappedV2", () => {
  it("counts games, streak and partner for the year", () => {
    const w = computeWrappedV2("a", members, games, { edition: "year", year: 2026, crewName: "Crew", now: new Date("2027-01-02"), badges })!;
    expect(w.games).toBe(6);
    expect(w.nights).toBe(3);
    expect(w.buckets[2].n).toBe(3);
    expect(w.streak?.n).toBe(3);
    expect(w.partner?.name).toBe("B");
    expect(w.mamas).toBe(3);
    expect(w.bestMamaNight?.n).toBe(3);
    expect(w.elo.start).toBe(1000);
  });
  it("returns null without games in the window", () => {
    expect(computeWrappedV2("a", members, games, { edition: "year", year: 2025, crewName: "Crew", now: new Date("2027-01-02"), badges })).toBeNull();
  });
});

describe("profileExtras", () => {
  it("finds the nemesis and the record against the viewer", () => {
    const ins = buildCrewInsights(members, games, new Date("2026-05-01"));
    const x = profileExtras(games, ins, "a", "d", new Date("2026-04-20"));
    const d = x.rivals.find((r) => r.userId === "d")!;
    expect(d).toMatchObject({ w: 3, l: 3, n: 6 });
    expect(x.vsViewer).toEqual({ w: 3, l: 3, together: { w: 0, l: 0 } });
    expect(x.nemesis).toMatchObject({ userId: "c", w: 2, l: 3 });
    expect(x.bestPartner?.userId).toBe("b");
    expect(x.since).toBe("2026-03-03T20:00:00.000Z");
  });
});
