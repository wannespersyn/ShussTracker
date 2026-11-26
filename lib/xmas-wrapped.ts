/**
 * Christmas Wrapped
 *
 * The three story cards a crew gets on 6 January, from its Christmas
 * leaderboard (insights over 1 Dec – 6 Jan only, Elo from 1000):
 *  1. the crew's season in numbers,
 *  2. the Christmas champion with the runners-up and a few prizes,
 *  3. the viewer's own Christmas: rank, games, win rate, mamas, badges.
 *
 * Exports: XmasWrapped, computeXmasWrapped
 * Notes: pure.
 */
import { firstName, type CrewInsights } from "@/lib/insights";
import { wilsonLowerBound } from "@/lib/ranking";
import type { SeasonBadge } from "@/lib/season-badges";

type Person = { userId: string; name: string };
export type XmasWrapped = {
  crew: { games: number; players: number; mamas: number };
  champion: (Person & { elo: number; gain: number }) | null;
  runnersUp: (Person & { elo: number })[];
  prizes: { key: "winrate" | "games" | "mama"; who: Person; value: number }[];
  me: { rank: number; of: number; elo: number; games: number; wins: number; winPct: number; mama: number; badges: SeasonBadge[] } | null;
};

export function computeXmasWrapped(season: CrewInsights, userId: string, opts: { minGames: number; badges: SeasonBadge[] }): XmasWrapped {
  const played = season.players.filter((p) => p.games > 0);
  const byElo = [...played].sort((a, b) => b.elo - a.elo || b.games - a.games);
  const person = (p: { userId: string; name: string }): Person => ({ userId: p.userId, name: firstName(p.name) });
  const top = <T,>(arr: T[], score: (x: T) => number) => [...arr].sort((a, b) => score(b) - score(a))[0];

  const prizes: XmasWrapped["prizes"] = [];
  const eligible = played.filter((p) => p.games >= opts.minGames);
  const bestRate = top(eligible, (p) => wilsonLowerBound(p.wins, p.games));
  if (bestRate) prizes.push({ key: "winrate", who: person(bestRate), value: bestRate.winPct });
  const most = top(played, (p) => p.games);
  if (most) prizes.push({ key: "games", who: person(most), value: most.games });
  const mama = top(played, (p) => p.mama);
  if (mama && mama.mama > 0) prizes.push({ key: "mama", who: person(mama), value: mama.mama });

  const mine = byElo.findIndex((p) => p.userId === userId);
  const me = mine >= 0 ? byElo[mine] : null;
  return {
    crew: { games: season.totalGames, players: played.length, mamas: played.reduce((n, p) => n + p.mama, 0) },
    champion: byElo[0] ? { ...person(byElo[0]), elo: byElo[0].elo, gain: byElo[0].elo - 1000 } : null,
    runnersUp: byElo.slice(1, 3).map((p) => ({ ...person(p), elo: p.elo })),
    prizes,
    me: me ? { rank: mine + 1, of: byElo.length, elo: me.elo, games: me.games, wins: me.wins, winPct: me.winPct, mama: me.mama, badges: opts.badges } : null,
  };
}
