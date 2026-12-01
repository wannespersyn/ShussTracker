/**
 * End-of-year badges
 *
 * Three badges that can only be earned around Christmas, and stay on the
 * profile for good once earned (they're worked out from the games, so
 * nothing is stored):
 *  - Kerstshuss: a game on the night of 24, 25 or 26 December.
 *  - Oudejaarsworp: a game played between 31 Dec 23:00 and 1 Jan 01:00.
 *  - Winterstreak: 5 games during the Flemish Christmas holidays.
 *
 * Exports: SeasonBadgeKey, SEASON_BADGES, SeasonBadge, seasonBadgesFor,
 *          seasonBadgeEvents, christmasHolidays, SeasonBadgeEvent
 * Notes: pure; times are Brussels time. A "night" runs until 06:00 (lib/insights).
 */
import { nightKey, type InsightGame } from "@/lib/insights";

export type SeasonBadgeKey = "xmasShuss" | "newYearThrow" | "winterStreak";
export const SEASON_BADGES: SeasonBadgeKey[] = ["xmasShuss", "newYearThrow", "winterStreak"];
const WINTER_GAMES = 5;

export type SeasonBadge = { key: SeasonBadgeKey; year: number; got: boolean; have: number; need: number };
export type SeasonBadgeEvent = { key: SeasonBadgeKey; year: number; userId: string; gameId: string; at: Date };

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Flemish Christmas holidays of the season starting in December `year`:
 * two weeks from the Monday of the week with Christmas (the next Monday when
 * Christmas falls on a weekend). Returned as first and last night (YYYY-MM-DD). */
export function christmasHolidays(year: number): { from: string; to: string } {
  const xmas = new Date(Date.UTC(year, 11, 25));
  const dow = xmas.getUTCDay(); // 0 = Sunday
  const back = dow === 0 ? -1 : dow === 6 ? -2 : dow - 1; // Sat/Sun → next Monday
  const start = new Date(Date.UTC(year, 11, 25 - back));
  const end = new Date(start.getTime() + 13 * 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(start), to: iso(end) };
}

/** Minutes past midnight and the date, in Brussels time. */
function brussels(at: Date): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(at);
  const v = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  return { date: `${v("year")}-${v("month")}-${v("day")}`, minutes: Number(v("hour")) * 60 + Number(v("minute")) };
}

function inBadge(key: SeasonBadgeKey, year: number, at: Date): boolean {
  if (key === "xmasShuss") {
    const n = nightKey(at);
    return n === ymd(year, 12, 24) || n === ymd(year, 12, 25) || n === ymd(year, 12, 26);
  }
  if (key === "newYearThrow") {
    const b = brussels(at);
    return (b.date === ymd(year, 12, 31) && b.minutes >= 23 * 60) || (b.date === ymd(year + 1, 1, 1) && b.minutes < 60);
  }
  const { from, to } = christmasHolidays(year);
  const n = nightKey(at);
  return n >= from && n <= to;
}

const played = (g: InsightGame, userId: string) => g.teams.some((t) => t.players.some((p) => p.id === userId));
const needFor = (key: SeasonBadgeKey) => (key === "winterStreak" ? WINTER_GAMES : 1);

/** One player's three badges for the season starting in December `year`. */
export function seasonBadgesFor(games: InsightGame[], userId: string, year: number): SeasonBadge[] {
  const mine = games.filter((g) => played(g, userId));
  return SEASON_BADGES.map((key) => {
    const need = needFor(key);
    const have = Math.min(need, mine.filter((g) => inBadge(key, year, g.playedAt)).length);
    return { key, year, got: have >= need, have, need };
  });
}

/** The game in which each player earned each badge, per season (for the
 * feed). Oldest first. */
export function seasonBadgeEvents(games: InsightGame[]): SeasonBadgeEvent[] {
  const sorted = [...games].sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  const count = new Map<string, number>();
  const out: SeasonBadgeEvent[] = [];
  for (const g of sorted) {
    const m = g.playedAt.getUTCMonth();
    if (m !== 11 && m !== 0) continue;
    const year = m === 11 ? g.playedAt.getUTCFullYear() : g.playedAt.getUTCFullYear() - 1;
    for (const key of SEASON_BADGES) {
      if (!inBadge(key, year, g.playedAt)) continue;
      for (const t of g.teams)
        for (const p of t.players) {
          const k = `${key}|${year}|${p.id}`;
          const n = (count.get(k) ?? 0) + 1;
          count.set(k, n);
          if (n === needFor(key)) out.push({ key, year, userId: p.id, gameId: g.id, at: g.playedAt });
        }
    }
  }
  return out;
}
