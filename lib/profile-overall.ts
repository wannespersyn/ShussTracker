/**
 * Profile overall
 *
 * Your own profile over all your crews (design: Me → chip "Overall"):
 * games, W–L, win %, mamas summed per crew, the best and current win
 * streak over all games in time order, and per crew your Elo, rank,
 * games and Elo this month (card "Elo per crew"; Elo stays per crew).
 * Also merges the crews' duo records and per-game Elo so the profile
 * extras (head to head, nemesis, best partner) can run over every game.
 *
 * Exports: CrewElo, ProfileOverall, profileOverall, mergeExtrasInput
 * Notes: pure (lib/insights.ts shapes); used by GET /api/v1/players/{id}?scope=all.
 */
import type { CrewInsights, DuoInsight, InsightGame, Streak } from "@/lib/insights";
import { eloThisMonth, resultFor } from "@/lib/profile-extras";

export type CrewElo = { crewId: string; name: string; elo: number; rank: number; ranked: number; games: number; eloMonth: number };
export type ProfileOverall = { crews: number; games: number; wins: number; losses: number; winPct: number; mama: number; bestWinStreak: number; streak: Streak | null; eloByCrew: CrewElo[] };
export type CrewInput = { id: string; name: string; insights: CrewInsights; games: InsightGame[] };

export function profileOverall(crews: CrewInput[], userId: string, now: Date): ProfileOverall {
  const eloByCrew: CrewElo[] = [];
  let games = 0;
  let wins = 0;
  let losses = 0;
  let mama = 0;
  for (const c of crews) {
    const p = c.insights.players.find((x) => x.userId === userId);
    if (!p || p.games === 0) continue;
    games += p.games;
    wins += p.wins;
    losses += p.losses;
    mama += p.mama;
    const ranked = c.insights.players.filter((x) => x.games > 0).length;
    eloByCrew.push({ crewId: c.id, name: c.name, elo: Math.round(p.elo), rank: p.rank, ranked, games: p.games, eloMonth: eloThisMonth(c.games, c.insights.gameElo, userId, now) });
  }
  eloByCrew.sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));

  // Streaks run over every game in time order, whichever crew it was in.
  const res = crews
    .flatMap((c) => c.games)
    .sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime())
    .map((g) => resultFor(g, userId))
    .filter((r): r is "W" | "L" => r !== null);
  let best = 0;
  let cur = 0;
  for (const r of res) {
    cur = r === "W" ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  let n = 0;
  const last = res[res.length - 1];
  for (let i = res.length - 1; i >= 0 && res[i] === last; i--) n++;

  return { crews: eloByCrew.length, games, wins, losses, winPct: games ? Math.round((wins / games) * 100) : 0, mama, bestWinStreak: best, streak: last ? { kind: last, n } : null, eloByCrew };
}

/** The crews' duo records (summed per pair) and per-game Elo, for profileExtras over all crews. */
export function mergeExtrasInput(list: CrewInsights[]): Pick<CrewInsights, "duos" | "gameElo"> {
  const duos = new Map<string, DuoInsight>();
  for (const i of list)
    for (const d of i.duos) {
      const e = duos.get(d.key);
      if (!e) duos.set(d.key, { ...d });
      else {
        e.games += d.games;
        e.wins += d.wins;
        e.losses += d.losses;
        e.winPct = e.games ? Math.round((e.wins / e.games) * 100) : 0;
      }
    }
  return { duos: [...duos.values()], gameElo: Object.assign({}, ...list.map((i) => i.gameElo)) };
}
