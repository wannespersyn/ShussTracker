/**
 * Poule standings
 *
 * Builds the P / W / L / Mama (/ Pts) table of one poule from its results,
 * ranked by wins (default) or points, then the organiser's tie-break order:
 * head to head, mamas, fewest played (any order).
 *
 * Exports: pouleStandings, matchPoints, parsePouleTiebreaks, POULE_TIEBREAKS,
 *          PouleResult, PouleStanding, RankingSettings
 * Data: plain ids and results in, rows out — no DB access.
 * Notes: points (win/loss/mama bonus) only matter when rankBy is "points";
 *        a team's mamas are the mamas it scored in that match.
 */
import { rankWithChain, type RankKey } from "./rank";

export type PouleTiebreak = "h2h" | "mamas" | "played";
export const POULE_TIEBREAKS: PouleTiebreak[] = ["h2h", "mamas", "played"];

export type RankingSettings = { rankBy: "wins" | "points"; pointsWin: number; pointsLoss: number; mamaBonus: boolean; mamaBonusMax: number; tiebreaks: PouleTiebreak[] };

/** A finished poule match: team a vs team b, mamas each team scored. */
export type PouleResult = { a: string; b: string; aWon: boolean; mamasA: number; mamasB: number };

export type PouleStanding = { id: string; played: number; wins: number; losses: number; mamas: number; points: number };

/** Parses a stored "h2h,mamas,played" order; unknown keys dropped, missing ones appended. */
export function parsePouleTiebreaks(raw: string | null | undefined): PouleTiebreak[] {
  const picked = (raw ?? "").split(",").filter((k): k is PouleTiebreak => (POULE_TIEBREAKS as string[]).includes(k));
  return [...new Set([...picked, ...POULE_TIEBREAKS])];
}

/** Points one team gets for one match (the "3 for the win, +1 mama" line). */
export function matchPoints(s: Pick<RankingSettings, "pointsWin" | "pointsLoss" | "mamaBonus" | "mamaBonusMax">, won: boolean, mamas: number): number {
  const bonus = s.mamaBonus ? Math.min(Math.max(mamas, 0), s.mamaBonusMax) : 0;
  return (won ? s.pointsWin : s.pointsLoss) + bonus;
}

/** Standings for one poule. `teams` in seed order (the last resort for ties). */
export function pouleStandings(teams: string[], results: PouleResult[], s: RankingSettings): PouleStanding[] {
  const rows = new Map<string, PouleStanding>(teams.map((id) => [id, { id, played: 0, wins: 0, losses: 0, mamas: 0, points: 0 }]));
  for (const r of results) {
    for (const [id, won, mamas] of [
      [r.a, r.aWon, r.mamasA],
      [r.b, !r.aWon, r.mamasB],
    ] as const) {
      const row = rows.get(id);
      if (!row) continue;
      row.played++;
      if (won) row.wins++;
      else row.losses++;
      row.mamas += mamas;
      row.points += matchPoints(s, won, mamas);
    }
  }

  const primary: RankKey<PouleStanding> = (x) => (s.rankBy === "points" ? x.points : x.wins);
  // Head to head: the same primary measure, counted only over matches between the tied teams.
  const h2h: RankKey<PouleStanding> = (x, group) => {
    const ids = new Set(group.map((g) => g.id));
    let v = 0;
    for (const r of results) {
      if (!ids.has(r.a) || !ids.has(r.b)) continue;
      if (r.a === x.id) v += s.rankBy === "points" ? matchPoints(s, r.aWon, r.mamasA) : r.aWon ? 1 : 0;
      if (r.b === x.id) v += s.rankBy === "points" ? matchPoints(s, !r.aWon, r.mamasB) : r.aWon ? 0 : 1;
    }
    return v;
  };
  const byKey: Record<PouleTiebreak, RankKey<PouleStanding>> = { h2h, mamas: (x) => x.mamas, played: (x) => -x.played };
  return rankWithChain([...rows.values()], [primary, ...s.tiebreaks.map((k) => byKey[k])]);
}
