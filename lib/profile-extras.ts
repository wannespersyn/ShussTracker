/**
 * Profile extras
 *
 * The head-to-head numbers of the Me / player profile (design: Me):
 * every opponent with W–L, the last five meetings and both players'
 * mamas in them (most played first), the nemesis and favourite victim,
 * the best partner, the record against the viewer and as a duo with
 * them, the first game and the Elo change this month.
 *
 * Exports: Rival, ProfileExtras, profileExtras, resultFor, eloThisMonth
 * Notes: pure, over one crew's history (lib/insights.ts shapes) or several
 * crews' histories merged (lib/profile-overall.ts, Me → Overall).
 */
import { firstName, type CrewInsights, type InsightGame } from "@/lib/insights";

export type Rival = { userId: string; name: string; w: number; l: number; n: number; last5: ("W" | "L")[]; mamaMe: number; mamaThem: number };
export type ProfileExtras = {
  rivals: Rival[];
  nemesis: Rival | null;
  victim: Rival | null;
  bestPartner: { userId: string; name: string; w: number; l: number } | null;
  vsViewer: { w: number; l: number; together: { w: number; l: number } } | null;
  since: string | null;
  eloMonth: number;
};

/** Meetings needed before someone can be a nemesis or victim. */
const MIN_MEETINGS = 3;

function winners(g: InsightGame) {
  const ranked = g.teams.filter((t) => t.rank != null && t.players.length > 0);
  if (ranked.length < 2) return null;
  const best = Math.min(...ranked.map((t) => t.rank!));
  return { ranked, best };
}

/** This player's result in a ranked game: W, L, or null when they didn't play or it has no result. */
export function resultFor(g: InsightGame, userId: string): "W" | "L" | null {
  const r = winners(g);
  const mine = r?.ranked.find((t) => t.players.some((p) => p.id === userId));
  return r && mine ? (mine.rank === r.best ? "W" : "L") : null;
}

/** Elo change this calendar month (Brussels month of each game). */
export function eloThisMonth(games: InsightGame[], gameElo: CrewInsights["gameElo"], userId: string, now: Date): number {
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit" });
  const thisMonth = month.format(now);
  let d = 0;
  for (const g of games) if (month.format(g.playedAt) === thisMonth) d += gameElo[g.id]?.[userId] ?? 0;
  return Math.round(d);
}

export function profileExtras(games: InsightGame[], insights: Pick<CrewInsights, "duos" | "gameElo">, userId: string, viewerId: string, now: Date): ProfileExtras {
  const sorted = [...games].sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  const per = new Map<string, Rival & { res: ("W" | "L")[] }>();
  const vs = { w: 0, l: 0 };
  const together = { w: 0, l: 0 };
  let since: Date | null = null;

  for (const g of sorted) {
    const r = winners(g);
    if (!r) continue;
    const mine = r.ranked.find((t) => t.players.some((p) => p.id === userId));
    if (!mine) continue;
    since ??= g.playedAt;
    const won = mine.rank === r.best;
    const me = mine.players.find((p) => p.id === userId)!;
    if (viewerId !== userId && mine.players.some((p) => p.id === viewerId)) {
      if (won) together.w++;
      else together.l++;
    }
    for (const t of r.ranked) {
      if (t === mine) continue;
      for (const o of t.players) {
        const e = per.get(o.id) ?? { userId: o.id, name: firstName(o.name), w: 0, l: 0, n: 0, last5: [], mamaMe: 0, mamaThem: 0, res: [] };
        e.n++;
        if (won) e.w++;
        else e.l++;
        e.res.push(won ? "W" : "L");
        e.mamaMe += me.mama;
        e.mamaThem += o.mama;
        per.set(o.id, e);
        // The viewer's record against this player = this player's record reversed.
        if (o.id === viewerId) {
          if (won) vs.l++;
          else vs.w++;
        }
      }
    }
  }

  const rivals: Rival[] = [...per.values()]
    .map(({ res, ...e }) => ({ ...e, last5: res.slice(-5) }))
    .sort((a, b) => b.n - a.n || b.w - a.w || a.name.localeCompare(b.name));
  const eligible = rivals.filter((r) => r.n >= MIN_MEETINGS);
  const nemesis = [...eligible].filter((r) => r.l > r.w).sort((a, b) => b.l - a.l || a.w - b.w)[0] ?? null;
  const victim = [...eligible].filter((r) => r.w > r.l).sort((a, b) => b.w - a.w || a.l - b.l)[0] ?? null;

  const duo = insights.duos
    .filter((d) => d.a.id === userId || d.b.id === userId)
    .sort((a, b) => b.wins - a.wins || b.winPct - a.winPct)[0];
  const partner = duo ? (duo.a.id === userId ? duo.b : duo.a) : null;


  return {
    rivals,
    nemesis,
    victim,
    bestPartner: duo && partner ? { userId: partner.id, name: firstName(partner.name), w: duo.wins, l: duo.losses } : null,
    vsViewer: viewerId !== userId ? { ...vs, together } : null,
    since: since ? since.toISOString() : null,
    eloMonth: eloThisMonth(sorted, insights.gameElo, userId, now),
  };
}
