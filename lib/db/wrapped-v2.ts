/**
 * Shuss Wrapped (v2) loader
 *
 * One player's Wrapped for one crew and edition (lib/wrapped-v2.ts): the
 * crew history, the badges unlocked inside the window (all-time
 * achievements at the end minus those at the start, plus that season's
 * Christmas badges) with the rarest by crew rarity, and which editions the
 * player can watch (for the Me card).
 *
 * Exports: WrappedV2Resp, WrappedEditionRef, getWrappedV2, wrappedEditions
 */
import { getCrew, getCrewHistory } from "@/lib/db/crew-insights";
import { getCrewBadges } from "@/lib/db/badges";
import { achievementsFor } from "@/lib/achievements-v2";
import { buildCrewInsights, type InsightGame } from "@/lib/insights";
import { seasonBadgesFor } from "@/lib/season-badges";
import { latestXmasSeason, xmasSeasonAt } from "@/lib/season";
import { computeWrappedV2, WRAPPED_NEED, wrappedOpensAt, wrappedWindow, type WrappedEdition, type WrappedV2 } from "@/lib/wrapped-v2";
import type { Dictionary } from "@/lib/i18n";

export type WrappedV2Resp =
  | { ready: true; data: WrappedV2 }
  | { ready: false; reason: "not_open"; opensAt: string }
  | { ready: false; reason: "few_games"; games: number; need: number };

export type WrappedEditionRef = { edition: WrappedEdition; year: number };

const playedIn = (g: InsightGame, userId: string) => g.teams.some((t) => t.rank != null && t.players.some((p) => p.id === userId));

/** `preview` skips the opening date, only outside production (to check the slides before 6 Jan). */
export async function getWrappedV2(userId: string, crewId: string, edition: WrappedEdition, year: number, t: Dictionary, now = new Date(), preview = false): Promise<WrappedV2Resp | null> {
  const crew = await getCrew(crewId);
  if (!crew) return null;
  const opensAt = wrappedOpensAt(edition, year);
  if (now < opensAt && !(preview && process.env.NODE_ENV !== "production")) return { ready: false, reason: "not_open", opensAt: opensAt.toISOString() };

  const history = await getCrewHistory(crewId);
  const { start, end } = wrappedWindow(edition, year);
  const mine = history.games.filter((g) => g.playedAt >= start && g.playedAt < end && playedIn(g, userId)).length;
  if (mine < WRAPPED_NEED[edition]) return { ready: false, reason: "few_games", games: mine, need: WRAPPED_NEED[edition] };

  // Badges unlocked in the window.
  const achAt = (until: Date) => {
    const ins = buildCrewInsights(history.members, history.games.filter((g) => g.playedAt < until), until);
    const p = ins.players.find((x) => x.userId === userId);
    return p ? achievementsFor(p, { duos: ins.duos, sessions: ins.sessions, reactions: 0, crewName: crew.name, now: until }, t) : [];
  };
  const before = new Set(achAt(start).filter((a) => a.got).map((a) => a.id));
  const fresh = achAt(end < now ? end : now).filter((a) => a.got && !before.has(a.id));
  // The Christmas badges of the season in this window (for the year edition: the one starting in its December).
  const seasonGot = seasonBadgesFor(history.games, userId, year).filter((b) => b.got);
  const seasonId = { xmasShuss: "xmas-shuss", winterStreak: "winter-streak", newYearThrow: "newyear-throw" } as const;
  const crewBadges = await getCrewBadges(crewId, t, now);
  const rarity = new Map((crewBadges?.byUser.get(userId) ?? []).map((b) => [b.id, b]));
  const ids = [...fresh.map((a) => a.id), ...seasonGot.map((b) => seasonId[b.key])];
  const rarest = ids
    .map((id) => rarity.get(id))
    .filter((b): b is NonNullable<typeof b> => !!b)
    .sort((a, b) => a.rarity - b.rarity)[0];

  const data = computeWrappedV2(userId, history.members, history.games, {
    edition,
    year,
    crewName: crew.name,
    now,
    badges: { n: ids.length, rarest: rarest ? { name: rarest.name, rarity: rarest.rarity } : null, icons: ids.slice(0, 3) },
  });
  if (!data) return { ready: false, reason: "few_games", games: mine, need: WRAPPED_NEED[edition] };
  return { ready: true, data };
}

/** Editions this player can watch in the crew (newest first), and the next
 * Christmas edition while it isn't open yet (1 Dec – 5 Jan). */
export async function wrappedEditions(userId: string, crewId: string, now = new Date()): Promise<{ next: (WrappedEditionRef & { opensAt: string }) | null; open: WrappedEditionRef[] }> {
  const history = await getCrewHistory(crewId);
  const mine = history.games.filter((g) => playedIn(g, userId));
  // A Christmas season runs into January, so January games also count for the year before.
  const years = new Set(mine.flatMap((g) => [g.playedAt.getUTCFullYear(), g.playedAt.getUTCFullYear() - 1]));
  const open: WrappedEditionRef[] = [];
  for (const y of [...years].sort((a, b) => b - a)) {
    for (const edition of ["xmas", "year"] as WrappedEdition[]) {
      if (now < wrappedOpensAt(edition, y)) continue;
      const { start, end } = wrappedWindow(edition, y);
      if (mine.filter((g) => g.playedAt >= start && g.playedAt < end).length >= WRAPPED_NEED[edition]) open.push({ edition, year: y });
    }
  }
  const s = xmasSeasonAt(now) ?? latestXmasSeason(now);
  const opens = wrappedOpensAt("xmas", s.year);
  const next = now >= s.start && now < opens ? { edition: "xmas" as const, year: s.year, opensAt: opens.toISOString() } : null;
  return { next, open };
}
