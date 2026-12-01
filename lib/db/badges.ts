/**
 * Crew badges
 *
 * Everyone's 21 badges in one crew (lib/badges.ts): the v2 achievements
 * from the crew insights, the Christmas-season badges from the crew
 * history (earned in any season), reactions on each player's games, and
 * when each player unlocked it (replayed night by night). Members without
 * games get their 21 badges at zero (empty state). Rarity is the % of ALL
 * players (any crew, at least one game) who have the badge in some crew,
 * cached for 10 minutes (design: "x% of all players have this"). Also the
 * crew's badge points leaderboard (crew-only, design: Achievements –
 * Leaderboard).
 *
 * Exports: CrewBadges, getCrewBadges
 */
import { unstable_cache } from "next/cache";
import { inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { gameReactions, gameTeamPlayers, gameTeams, groups } from "@/lib/db/schema";
import { ALL_CREWS_TAG } from "@/lib/cache-tags";
import { en } from "@/lib/i18n/dictionaries/en";
import { getCrew, getCrewHistory, getCrewInsights } from "@/lib/db/crew-insights";
import { achievementsFor } from "@/lib/achievements-v2";
import { badgePoints, badgesOf, bestBadge, type Badge } from "@/lib/badges";
import { seasonBadgeEvents, seasonBadgesFor, type SeasonBadge } from "@/lib/season-badges";
import { latestXmasSeason } from "@/lib/season";
import { buildCrewInsights, firstName, nightKey, type CrewInsights } from "@/lib/insights";
import type { Dictionary } from "@/lib/i18n";

export type CrewBadges = {
  crew: { id: string; name: string };
  /** Badge points per player, most first (players with games only). */
  board: { userId: string; name: string; points: number; got: number; best: string | null }[];
  /** Each member's 21 badges, with the global rarity filled in. */
  byUser: Map<string, Badge[]>;
};

/** Season badges across every season the crew played: got when earned in
 * any of them, progress from the latest season. */
function seasonBadgesAll(games: Parameters<typeof seasonBadgesFor>[0], userId: string, now: Date): SeasonBadge[] {
  const latest = latestXmasSeason(now).year;
  const years = new Set<number>([latest]);
  for (const g of games) {
    const m = g.playedAt.getUTCMonth();
    if (m === 11) years.add(g.playedAt.getUTCFullYear());
    if (m === 0) years.add(g.playedAt.getUTCFullYear() - 1);
  }
  const per = [...years].map((y) => seasonBadgesFor(games, userId, y));
  const current = per[0];
  return current.map((b, i) => ({ ...b, got: per.some((list) => list[i].got) }));
}

/** Reactions by others on each player's games (any crew). */
async function reactionsOf(ids: string[]): Promise<Map<string, number>> {
  const reactions = new Map<string, number>();
  if (!ids.length) return reactions;
  const rows = await db
    .select({ userId: gameTeamPlayers.userId, n: sql<number>`count(${gameReactions.id})::int` })
    .from(gameReactions)
    .innerJoin(gameTeams, sql`${gameTeams.gameId} = ${gameReactions.gameId}`)
    .innerJoin(gameTeamPlayers, sql`${gameTeamPlayers.gameTeamId} = ${gameTeams.id}`)
    .where(sql`${inArray(gameTeamPlayers.userId, ids)} and ${gameReactions.userId} <> ${gameTeamPlayers.userId}`)
    .groupBy(gameTeamPlayers.userId);
  for (const r of rows) reactions.set(r.userId, Number(r.n));
  return reactions;
}

/** Each listed player's 21 badges in one crew (no dates, no rarity). */
function listsFor(
  players: CrewInsights["players"],
  crewName: string,
  insights: CrewInsights,
  history: Awaited<ReturnType<typeof getCrewHistory>>,
  reactions: Map<string, number>,
  t: Dictionary,
  now: Date,
): Map<string, Badge[]> {
  const names = {
    xmasShuss: { name: t.xbadge.xmasShuss, desc: t.xbadge.xmasShussDesc },
    winterStreak: { name: t.xbadge.winterStreak, desc: t.xbadge.winterStreakDesc },
    newYearThrow: { name: t.xbadge.newYearThrow, desc: t.xbadge.newYearThrowDesc },
  };
  const byUser = new Map<string, Badge[]>();
  for (const p of players) {
    const ach = achievementsFor(p, { duos: insights.duos, sessions: insights.sessions, reactions: reactions.get(p.userId) ?? 0, crewName, now }, t);
    byUser.set(p.userId, badgesOf(ach, seasonBadgesAll(history.games, p.userId, now), names));
  }
  return byUser;
}

/** Per badge id, how many players (any crew, at least one game) have it in
 * some crew, and how many players there are. Cached for 10 minutes. */
const globalRarity = unstable_cache(
  async (): Promise<{ players: number; holders: Record<string, number> }> => {
    const now = new Date();
    const crews = await db.select({ id: groups.id, name: groups.name }).from(groups);
    const per = await Promise.all(crews.map(async (c) => ({ c, insights: await getCrewInsights(c.id), history: await getCrewHistory(c.id) })));
    const ids = [...new Set(per.flatMap((x) => x.insights.players.filter((p) => p.games > 0).map((p) => p.userId)))];
    const reactions = await reactionsOf(ids);
    const got = new Map<string, Set<string>>();
    for (const { c, insights, history } of per) {
      const lists = listsFor(insights.players.filter((p) => p.games > 0), c.name, insights, history, reactions, en, now);
      for (const [userId, list] of lists) for (const b of list) if (b.got) (got.get(b.id) ?? got.set(b.id, new Set()).get(b.id)!).add(userId);
    }
    return { players: ids.length, holders: Object.fromEntries([...got].map(([id, users]) => [id, users.size])) };
  },
  ["badge-rarity-v1"],
  { tags: [ALL_CREWS_TAG], revalidate: 600 },
);

export async function getCrewBadges(crewId: string, t: Dictionary, now = new Date()): Promise<CrewBadges | null> {
  const crew = await getCrew(crewId);
  if (!crew) return null;
  const [insights, history] = await Promise.all([getCrewInsights(crewId), getCrewHistory(crewId)]);
  const players = insights.players.filter((p) => p.games > 0);
  const ids = players.map((p) => p.userId);

  const reactions = await reactionsOf(ids);
  // Every member (zero-game members get their badges at zero).
  const byUser = listsFor(insights.players, crew.name, insights, history, reactions, t, now);

  // Unlock dates: replay the history night by night (achievements) and take
  // the game that completed each Christmas badge.
  const dated = new Map<string, string>();
  const ordered = [...history.games].sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  let i = 0;
  while (i < ordered.length) {
    const night = nightKey(ordered[i].playedAt);
    while (i < ordered.length && nightKey(ordered[i].playedAt) === night) i++;
    const until = ordered[i - 1].playedAt;
    const ins = buildCrewInsights(history.members, ordered.slice(0, i), until);
    for (const p of ins.players) {
      if (!byUser.has(p.userId)) continue;
      const list = achievementsFor(p, { duos: ins.duos, sessions: ins.sessions, reactions: reactions.get(p.userId) ?? 0, crewName: crew.name, now: until }, t);
      for (const a of list) if (a.got && !dated.has(`${p.userId}|${a.id}`)) dated.set(`${p.userId}|${a.id}`, until.toISOString());
    }
  }
  const seasonId = { xmasShuss: "xmas-shuss", winterStreak: "winter-streak", newYearThrow: "newyear-throw" } as const;
  for (const e of seasonBadgeEvents(history.games)) {
    const k = `${e.userId}|${seasonId[e.key]}`;
    if (!dated.has(k)) dated.set(k, e.at.toISOString());
  }
  for (const [userId, list] of byUser) for (const b of list) if (b.got) b.at = dated.get(`${userId}|${b.id}`) ?? null;

  // Rarity: share of all players (any crew) who have each badge.
  const rarity = await globalRarity();
  for (const list of byUser.values()) for (const b of list) b.rarity = rarity.players ? Math.round(((rarity.holders[b.id] ?? 0) / rarity.players) * 100) : 0;

  const board = players
    .map((p) => {
      const list = byUser.get(p.userId) ?? [];
      return { userId: p.userId, name: firstName(p.name), points: badgePoints(list), got: list.filter((b) => b.got).length, best: bestBadge(list)?.name ?? null };
    })
    .sort((a, b) => b.points - a.points || b.got - a.got || a.name.localeCompare(b.name));

  return { crew: { id: crew.id, name: crew.name }, board, byUser };
}
