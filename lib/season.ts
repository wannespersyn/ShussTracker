/**
 * Christmas season
 *
 * The end-of-year window (1 December – 6 January, Brussels time) that drives
 * the Christmas look, the separate Christmas leaderboard and its Wrapped.
 *
 * Exports: XmasSeason, xmasSeasonAt, xmasSeasonFor, inSeason, daysLeft,
 *          xmasWrappedFrom, latestXmasSeason, xmasWrappedOpen
 * Notes: dates are computed in Europe/Brussels so the season flips at local
 *        midnight, not UTC. `XMAS_START=YYYY-MM-DD` (env) lets the season
 *        start earlier, e.g. to preview the look in November; that day's
 *        games then count for the Christmas board too. The app sets
 *        it from `EXPO_PUBLIC_XMAS_START` (mobile/src/lib/season.ts).
 *        `XMAS_OFF=1` (dev only, store screenshots) hides the season.
 */

export type XmasSeason = {
  /** Stable id, e.g. "xmas-2026" (the year of its December). */
  key: string;
  year: number;
  /** First instant of 1 December, Brussels time. */
  start: Date;
  /** First instant of 7 January, Brussels time (exclusive end). */
  end: Date;
};

/** Offset of Brussels from UTC at a given instant, in minutes (60 or 120). */
function brusselsOffsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", timeZoneName: "shortOffset" }).formatToParts(at);
  const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT+1";
  const m = /GMT([+-]\d+)(?::(\d+))?/.exec(name);
  if (!m) return 60;
  const hours = Number(m[1]);
  return hours * 60 + Math.sign(hours) * Number(m[2] ?? 0);
}

/** Midnight in Brussels on the given calendar day, as a UTC instant. */
function brusselsMidnight(year: number, monthIndex: number, day: number): Date {
  const guess = new Date(Date.UTC(year, monthIndex, day));
  return new Date(guess.getTime() - brusselsOffsetMinutes(guess) * 60_000);
}

/** `XMAS_START` as [year, monthIndex, day], or null when unset or invalid. */
function earlyStart(): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(process.env.XMAS_START ?? "");
  return m ? [Number(m[1]), Number(m[2]) - 1, Number(m[3])] : null;
}

/** The season whose December falls in `year`. */
export function xmasSeasonFor(year: number): XmasSeason {
  const early = earlyStart();
  const start = early && early[0] === year && early[1] < 11 ? brusselsMidnight(...early) : brusselsMidnight(year, 11, 1);
  return { key: `xmas-${year}`, year, start, end: brusselsMidnight(year + 1, 0, 7) };
}

/** The season running at `now`, or null outside 1 Dec – 6 Jan. */
export function xmasSeasonAt(now: Date = new Date()): XmasSeason | null {
  if (process.env.XMAS_OFF === "1") return null;
  const year = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", year: "numeric" }).format(now));
  for (const s of [xmasSeasonFor(year), xmasSeasonFor(year - 1)]) {
    if (inSeason(s, now)) return s;
  }
  return null;
}

export function inSeason(season: XmasSeason, at: Date): boolean {
  return at.getTime() >= season.start.getTime() && at.getTime() < season.end.getTime();
}

/** Whole days left until the season ends (0 on its last day). */
export function daysLeft(season: XmasSeason, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((season.end.getTime() - now.getTime()) / 86_400_000) - 1);
}

/** Christmas Wrapped opens on 6 January (Brussels midnight), the season's last day. */
export function xmasWrappedFrom(season: XmasSeason): Date {
  return brusselsMidnight(season.year + 1, 0, 6);
}

/** The season of the most recent December (the running one in December). */
export function latestXmasSeason(now: Date = new Date()): XmasSeason {
  const year = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", year: "numeric" }).format(now));
  const month = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", month: "numeric" }).format(now));
  return xmasSeasonFor(month === 12 ? year : year - 1);
}

/** Christmas Wrapped is on show from 6 January until the end of January. */
export function xmasWrappedOpen(now: Date = new Date()): XmasSeason | null {
  const s = latestXmasSeason(now);
  const until = brusselsMidnight(s.year + 1, 1, 1);
  return now >= xmasWrappedFrom(s) && now < until ? s : null;
}
