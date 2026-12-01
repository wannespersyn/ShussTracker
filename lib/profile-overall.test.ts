/**
 * Tests for lib/profile-overall.ts — your profile summed over all your crews.
 */
import { describe, expect, it } from "vitest";
import { mergeExtrasInput, profileOverall } from "@/lib/profile-overall";
import type { CrewInsights, DuoInsight, InsightGame, PlayerInsight } from "@/lib/insights";

const ref = (id: string) => ({ id, name: id, isGuest: false });
const game = (id: string, day: number, win: string, lose: string): InsightGame => ({
  id,
  playedAt: new Date(Date.UTC(2026, 10, day, 20)),
  matType: "2",
  teams: [
    { rank: 1, players: [{ ...ref(win), mama: 0, shots: 0 }] },
    { rank: 2, players: [{ ...ref(lose), mama: 1, shots: 0 }] },
  ],
});
const player = (userId: string, o: Partial<PlayerInsight>) => ({ userId, name: userId, isGuest: false, elo: 1000, rank: 1, games: 0, wins: 0, losses: 0, mama: 0, ...o }) as PlayerInsight;
const ins = (players: PlayerInsight[], gameElo: CrewInsights["gameElo"] = {}, duos: DuoInsight[] = []) => ({ players, duos, sessions: [], totalGames: 0, firstGameAt: null, gameElo }) as CrewInsights;

describe("profileOverall", () => {
  it("sums per crew, keeps Elo per crew and runs streaks over all games in time order", () => {
    const a = [game("a1", 1, "me", "x"), game("a2", 3, "x", "me"), game("a3", 5, "me", "x")];
    const b = [game("b1", 2, "me", "y"), game("b2", 4, "me", "y"), game("b3", 6, "me", "y")];
    const out = profileOverall(
      [
        { id: "A", name: "Mena", games: a, insights: ins([player("me", { games: 3, wins: 2, losses: 1, mama: 1, elo: 1010.4, rank: 1 }), player("x", { games: 3 })], { a3: { me: 12 } }) },
        { id: "B", name: "Kot", games: b, insights: ins([player("me", { games: 3, wins: 3, losses: 0, elo: 1050, rank: 2 }), player("y", { games: 3 }), player("z", {})]) },
        { id: "C", name: "Leeg", games: [], insights: ins([player("me", {})]) },
      ],
      "me",
      new Date(Date.UTC(2026, 10, 20)),
    );
    expect(out).toMatchObject({ crews: 2, games: 6, wins: 5, losses: 1, winPct: 83, mama: 1, bestWinStreak: 3, streak: { kind: "W", n: 3 } });
    expect(out.eloByCrew).toEqual([
      { crewId: "B", name: "Kot", elo: 1050, rank: 2, ranked: 2, games: 3, eloMonth: 0 },
      { crewId: "A", name: "Mena", elo: 1010, rank: 1, ranked: 2, games: 3, eloMonth: 12 },
    ]);
  });

  it("merges duo records over crews", () => {
    const d = (wins: number, losses: number) => ({ key: "me+p", a: ref("me"), b: ref("p"), games: wins + losses, wins, losses, winPct: 0 }) as DuoInsight;
    const m = mergeExtrasInput([ins([], { g1: { me: 5 } }, [d(2, 1)]), ins([], { g2: { me: -3 } }, [d(1, 0)])]);
    expect(m.duos[0]).toMatchObject({ games: 4, wins: 3, losses: 1, winPct: 75 });
    expect(m.gameElo).toEqual({ g1: { me: 5 }, g2: { me: -3 } });
  });
});
