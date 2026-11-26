/**
 * Feed highlights
 *
 * Picks the one moment of each night that the crew feed puts on top:
 * an end-of-year badge earned (lib/season-badges.ts), an upset (winners
 * beat a much higher Elo), a broken win streak, a new crew record, or
 * otherwise the night's MVP. Also works out who won each
 * game and how much Elo they gained, for the night card.
 *
 * Exports: Highlight, nightHighlights, gameResult, GameResult, UPSET_MIN_GAIN
 * Notes: pure; replays the crew history oldest first. Elo deltas come from
 *        buildCrewInsights (gameElo), records from lib/records.ts.
 */
import { ELO_K } from "@/lib/elo";
import { nightKey, type InsightGame, type InsightPlayerRef, type SessionInsight } from "@/lib/insights";
import type { RecordEvent } from "@/lib/records";
import type { SeasonBadgeEvent, SeasonBadgeKey } from "@/lib/season-badges";

/** A winner's Elo gain this big means they had well under a 40% chance. */
export const UPSET_MIN_GAIN = Math.round(ELO_K * 0.6);
/** Only streaks at least this long are worth "streak broken". */
const STREAK_MIN = 3;

export type Highlight =
  | { kind: "badge"; gameId: string; badge: SeasonBadgeKey; players: InsightPlayerRef[] }
  | { kind: "upset"; gameId: string; winners: InsightPlayerRef[]; losers: InsightPlayerRef[]; gain: number }
  | { kind: "streak"; gameId: string; winners: InsightPlayerRef[]; broken: InsightPlayerRef; n: number; gain: number }
  | { kind: "record"; gameId: string; record: RecordEvent }
  | { kind: "mvp"; userId: string; name: string; wins: number; eloDelta: number };

export type GameResult = {
  winners: InsightPlayerRef[];
  /** Every other team's players (best finish first). */
  losers: InsightPlayerRef[];
  /** Average Elo the winners gained (0 when unknown). */
  gain: number;
};

const ref = (p: InsightPlayerRef): InsightPlayerRef => ({ id: p.id, name: p.name, isGuest: p.isGuest });

/** Winners, losers and the winners' average Elo gain of one game. */
export function gameResult(game: InsightGame, gameElo: Record<string, Record<string, number>>): GameResult {
  const teams = [...game.teams].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const winners = (teams[0]?.players ?? []).map(ref);
  const losers = teams.slice(1).flatMap((t) => t.players.map(ref));
  const deltas = winners.map((w) => gameElo[game.id]?.[w.id]).filter((d): d is number => typeof d === "number");
  const gain = deltas.length ? Math.round(deltas.reduce((a, b) => a + b, 0) / deltas.length) : 0;
  return { winners, losers, gain };
}

/** One highlight per night (keyed by nightKey), for the nights in `nights`.
 * Priority: badge > upset > broken streak > record > MVP. */
export function nightHighlights(
  history: InsightGame[],
  gameElo: Record<string, Record<string, number>>,
  records: RecordEvent[],
  sessions: SessionInsight[],
  nights: Set<string>,
  badges: SeasonBadgeEvent[] = [],
): Map<string, Highlight> {
  const games = [...history].sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  const upsets = new Map<string, Highlight & { kind: "upset" }>();
  const streaks = new Map<string, Highlight & { kind: "streak" }>();
  const run = new Map<string, number>();

  for (const g of games) {
    const night = nightKey(g.playedAt);
    const res = gameResult(g, gameElo);
    const winnerIds = new Set(res.winners.map((w) => w.id));
    if (nights.has(night)) {
      if (res.winners.length && res.gain >= UPSET_MIN_GAIN && (upsets.get(night)?.gain ?? 0) < res.gain) {
        upsets.set(night, { kind: "upset", gameId: g.id, winners: res.winners, losers: res.losers, gain: res.gain });
      }
      for (const l of res.losers) {
        const n = run.get(l.id) ?? 0;
        if (n >= STREAK_MIN && (streaks.get(night)?.n ?? 0) < n) {
          streaks.set(night, { kind: "streak", gameId: g.id, winners: res.winners, broken: l, n, gain: res.gain });
        }
      }
    }
    if (g.teams.every((t) => t.rank === null)) continue;
    for (const w of res.winners) run.set(w.id, (run.get(w.id) ?? 0) + 1);
    for (const l of res.losers) if (!winnerIds.has(l.id)) run.set(l.id, 0);
  }

  const people = new Map<string, InsightPlayerRef>();
  for (const g of games) for (const t of g.teams) for (const p of t.players) people.set(p.id, ref(p));
  const badgeOf = (night: string): Highlight | undefined => {
    const here = badges.filter((b) => nightKey(b.at) === night);
    if (here.length === 0) return undefined;
    const first = here[0];
    const same = here.filter((b) => b.key === first.key && b.gameId === first.gameId);
    return { kind: "badge", gameId: first.gameId, badge: first.key, players: same.map((b) => people.get(b.userId)).filter((p): p is InsightPlayerRef => !!p) };
  };

  const out = new Map<string, Highlight>();
  for (const night of nights) {
    const record = records.filter((r) => nightKey(r.at) === night).sort((a, b) => b.value - a.value)[0];
    const mvp = sessions.find((s) => s.night === night)?.mvp;
    const pick: Highlight | undefined =
      badgeOf(night) ??
      upsets.get(night) ??
      streaks.get(night) ??
      (record ? { kind: "record", gameId: record.gameId, record } : undefined) ??
      (mvp ? { kind: "mvp", userId: mvp.userId, name: mvp.name, wins: mvp.wins, eloDelta: mvp.eloDelta } : undefined);
    if (pick) out.set(night, pick);
  }
  return out;
}
