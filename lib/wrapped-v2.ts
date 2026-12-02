/**
 * Shuss Wrapped (v2)
 *
 * The ten-slide story of the design (Shuss Wrapped): a Year edition over a
 * calendar year and a Christmas edition over 1 Dec – 6 Jan, for one player
 * in one crew. Elo restarts at 1000 for the window (like the Christmas
 * leaderboard). Slides: intro, games played (per month / per night),
 * win % with the Elo curve, mama count, partner, nemesis + victim, longest
 * win streak, badges unlocked, spot in the crew (podium), share card.
 *
 * Exports: WrappedEdition, WrappedV2, WRAPPED_NEED, wrappedWindow,
 *          wrappedOpensAt, computeWrappedV2
 * Notes: pure. Badge numbers are passed in by the loader (lib/db/wrapped-v2.ts).
 */
import { buildCrewInsights, firstName, nightKey, type InsightGame, type InsightPlayerRef } from "@/lib/insights";
import { profileExtras } from "@/lib/profile-extras";
import { xmasSeasonFor, xmasWrappedFrom } from "@/lib/season";

export type WrappedEdition = "year" | "xmas";

export type WrappedV2 = {
  edition: WrappedEdition;
  year: number;
  crewName: string;
  name: string;
  games: number;
  nights: number;
  /** Days per game over the window (up to now for a running window). */
  everyDays: number;
  /** Year: 12 months (label = month index 0–11). Christmas: the busiest nights (label = YYYY-MM-DD), oldest first. */
  buckets: { key: string; n: number }[];
  busiest: { key: string; n: number } | null;
  wins: number;
  winPct: number;
  elo: { start: number; end: number; peak: number; peakAt: string | null; curve: number[] };
  mamas: number;
  bestMamaNight: { night: string; n: number } | null;
  mamaRank: number;
  partner: { name: string; games: number; wins: number; winPct: number; mamas: number } | null;
  nemesis: { name: string; n: number } | null;
  victim: { name: string; n: number } | null;
  streak: { n: number; from: string; to: string } | null;
  badges: { n: number; rarest: { name: string; rarity: number } | null; icons: string[] };
  rank: number;
  of: number;
  above: string[];
  podium: { name: string; rank: number; me: boolean }[];
};

export const WRAPPED_NEED: Record<WrappedEdition, number> = { year: 10, xmas: 3 };

/** The window of an edition: [start, end). Year = calendar year in Brussels
 * (midnight there is 23:00 UTC in winter), so it runs until 31 Dec 23:59. */
export function wrappedWindow(edition: WrappedEdition, year: number): { start: Date; end: Date } {
  if (edition === "xmas") {
    const s = xmasSeasonFor(year);
    return { start: s.start, end: s.end };
  }
  return { start: new Date(Date.UTC(year - 1, 11, 31, 23)), end: new Date(Date.UTC(year, 11, 31, 23)) };
}

/** From when the edition can be watched: Christmas on 6 January; the year
 * already on 26 December (Brussels), live until the year ends (31 Dec 23:59). */
export function wrappedOpensAt(edition: WrappedEdition, year: number): Date {
  return edition === "xmas" ? xmasWrappedFrom(xmasSeasonFor(year)) : new Date(Date.UTC(year, 11, 25, 23));
}

export function computeWrappedV2(
  userId: string,
  members: InsightPlayerRef[],
  crewGames: InsightGame[],
  meta: { edition: WrappedEdition; year: number; crewName: string; now: Date; badges: WrappedV2["badges"] },
): WrappedV2 | null {
  const { start, end } = wrappedWindow(meta.edition, meta.year);
  const games = crewGames.filter((g) => g.playedAt >= start && g.playedAt < end).sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  const ins = buildCrewInsights(members, games, end < meta.now ? end : meta.now);
  const me = ins.players.find((p) => p.userId === userId);
  if (!me || me.games === 0) return null;

  // Games, nights and buckets.
  const mine = games.filter((g) => g.teams.some((t) => t.rank != null && t.players.some((p) => p.id === userId)));
  const nightCount = new Map<string, number>();
  for (const g of mine) nightCount.set(nightKey(g.playedAt), (nightCount.get(nightKey(g.playedAt)) ?? 0) + 1);
  let buckets: { key: string; n: number }[];
  if (meta.edition === "year") {
    const months = new Array(12).fill(0) as number[];
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", month: "numeric" });
    for (const g of mine) months[Number(fmt.format(g.playedAt)) - 1]++;
    buckets = months.map((n, i) => ({ key: String(i), n }));
  } else {
    buckets = [...nightCount]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, n]) => ({ key, n }));
  }
  const busiest = [...buckets].sort((a, b) => b.n - a.n)[0] ?? null;
  const spanDays = Math.max(1, ((end < meta.now ? end : meta.now).getTime() - start.getTime()) / 86_400_000);

  // Elo over the window (per night), from 1000.
  const curve = [1000, ...me.eloHistory.map((h) => h.elo)];
  const peakIdx = curve.indexOf(Math.max(...curve));
  const peakAt = peakIdx > 0 ? me.eloHistory[peakIdx - 1].date : null;

  // Mamas.
  let bestMamaNight: WrappedV2["bestMamaNight"] = null;
  for (const s of ins.sessions) {
    const line = s.lines.find((l) => l.userId === userId);
    if (line && line.mama > 0 && (!bestMamaNight || line.mama > bestMamaNight.n)) bestMamaNight = { night: s.night, n: line.mama };
  }
  const played = ins.players.filter((p) => p.games > 0);
  const mamaRank = [...played].sort((a, b) => b.mama - a.mama).findIndex((p) => p.userId === userId) + 1;

  // Partner: most wins together.
  const duo = ins.duos.filter((d) => d.a.id === userId || d.b.id === userId).sort((a, b) => b.wins - a.wins || b.winPct - a.winPct)[0];
  const partner = duo
    ? { name: firstName((duo.a.id === userId ? duo.b : duo.a).name), games: duo.games, wins: duo.wins, winPct: duo.winPct, mamas: duo.mamaA + duo.mamaB }
    : null;

  // Nemesis and victim.
  const x = profileExtras(games, ins, userId, userId, meta.now);

  // Longest win streak with its dates.
  let streak: WrappedV2["streak"] = null;
  let run = 0;
  let runFrom: Date | null = null;
  for (const g of mine) {
    const ranked = g.teams.filter((t) => t.rank != null);
    const best = Math.min(...ranked.map((t) => t.rank!));
    const won = ranked.find((t) => t.players.some((p) => p.id === userId))?.rank === best;
    if (won) {
      run++;
      runFrom ??= g.playedAt;
      if (!streak || run > streak.n) streak = { n: run, from: runFrom.toISOString(), to: g.playedAt.toISOString() };
    } else {
      run = 0;
      runFrom = null;
    }
  }

  // Spot in the crew.
  const byElo = [...played].sort((a, b) => b.elo - a.elo || b.games - a.games);
  const rank = byElo.findIndex((p) => p.userId === userId) + 1;

  return {
    edition: meta.edition,
    year: meta.year,
    crewName: meta.crewName,
    name: firstName(me.name),
    games: me.games,
    nights: nightCount.size,
    everyDays: Math.round((spanDays / me.games) * 10) / 10,
    buckets,
    busiest: busiest && busiest.n > 0 ? busiest : null,
    wins: me.wins,
    winPct: me.winPct,
    elo: { start: 1000, end: Math.round(me.elo), peak: Math.round(curve[peakIdx]), peakAt, curve },
    mamas: me.mama,
    bestMamaNight,
    mamaRank,
    partner,
    nemesis: x.nemesis ? { name: x.nemesis.name, n: x.nemesis.l } : null,
    victim: x.victim ? { name: x.victim.name, n: x.victim.w } : null,
    streak: streak && streak.n >= 2 ? streak : null,
    badges: meta.badges,
    rank,
    of: byElo.length,
    above: byElo.slice(0, Math.max(0, rank - 1)).map((p) => firstName(p.name)),
    podium: byElo.slice(0, 3).map((p, i) => ({ name: firstName(p.name), rank: i + 1, me: p.userId === userId })),
  };
}
