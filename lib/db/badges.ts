/**
 * Crew badges
 *
 * Everyone's 48 badges in one crew (lib/badges.ts): the v2 achievements
 * from the crew insights, the 21 badges of v2.1 and the Christmas card from
 * the crew history (lib/badge-rules.ts; tournaments won from the crew's
 * finished tournaments), the Christmas-season badges (earned in any
 * season), reactions on each player's games, and when each player unlocked
 * it (replayed night by night). Members without games get their badges at
 * zero (empty state). Each member's Christmas card of the latest season is
 * returned too (Badges tab, Home "Deck the tree"). Rarity is the % of ALL
 * players (any crew, at least one game) who have the badge in some crew,
 * cached for 10 minutes (design: "x% of all players have this"). Also the
 * crew's badge points leaderboard (crew-only, design: Achievements –
 * Leaderboard).
 *
 * Also your badges over all your crews (getMyBadges: Achievements → All crews).
 *
 * Exports: CrewBadges, getCrewBadges, getMyBadges, cardView, getCrewTree
 */
import { unstable_cache } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { gameReactions, gameTeamPlayers, gameTeams, groups, tournamentEntrants, tournamentMatches, tournaments } from "@/lib/db/schema";
import { ALL_CREWS_TAG } from "@/lib/cache-tags";
import { en } from "@/lib/i18n/dictionaries/en";
import { getCrew, getCrewHistory, getCrewInsights, getUserCrews } from "@/lib/db/crew-insights";
import { achievementsFor, chugMonthList } from "@/lib/achievements-v2";
import { christmasCard, crewRuleData, rulesFor, CARD_IDS, type CrewRuleData, type XmasCard } from "@/lib/badge-rules";
import { badgePoints, badgesOf, bestBadge, mergeBadges, mergeCards, BADGE_TOTAL, type Badge } from "@/lib/badges";
import { seasonBadgeEvents, seasonBadgesFor, type SeasonBadge } from "@/lib/season-badges";
import { daysLeft, latestXmasSeason, xmasSeasonAt } from "@/lib/season";
import { buildCrewInsights, firstName, nightKey, type CrewInsights } from "@/lib/insights";
import type { Dictionary } from "@/lib/i18n";

export type CrewBadges = {
  crew: { id: string; name: string };
  /** Badge points per player, most first (players with games only). */
  board: { userId: string; name: string; points: number; got: number; best: string | null }[];
  /** Each member's 48 badges, with the global rarity filled in. */
  byUser: Map<string, Badge[]>;
  /** Each member's Christmas card of the latest season. */
  cards: Map<string, XmasCard>;
};

/** When each player won a tournament of this crew (finished, with a final). */
async function titlesOf(crewIds: string[]): Promise<Map<string, Map<string, Date[]>>> {
  const out = new Map<string, Map<string, Date[]>>();
  if (!crewIds.length) return out;
  const rows = await db
    .select({ crewId: tournaments.groupId, tId: tournaments.id, format: tournaments.format, created: tournaments.createdAt, bracket: tournamentMatches.bracket, round: tournamentMatches.round, winner: tournamentMatches.winnerEntrantId, ended: tournamentMatches.endedAt })
    .from(tournaments)
    .innerJoin(tournamentMatches, eq(tournamentMatches.tournamentId, tournaments.id))
    .where(and(inArray(tournaments.groupId, crewIds), eq(tournaments.status, "completed")));
  const finals = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    if (r.format === "round_robin") continue;
    const isFinal = r.format === "double_elim" ? r.bracket === "grand_final" : r.bracket === "winners";
    if (!isFinal) continue;
    const cur = finals.get(r.tId);
    if (!cur || r.round > cur.round) finals.set(r.tId, r);
  }
  const winners = [...finals.values()].filter((f) => f.winner);
  if (!winners.length) return out;
  const entrants = await db
    .select({ id: tournamentEntrants.id, p1: tournamentEntrants.player1Id, p2: tournamentEntrants.player2Id })
    .from(tournamentEntrants)
    .where(inArray(tournamentEntrants.id, winners.map((w) => w.winner!)));
  const byId = new Map(entrants.map((e) => [e.id, e]));
  for (const w of winners) {
    const e = byId.get(w.winner!);
    if (!e) continue;
    const crew = out.get(w.crewId) ?? out.set(w.crewId, new Map()).get(w.crewId)!;
    for (const id of [e.p1, e.p2]) (crew.get(id) ?? crew.set(id, []).get(id)!).push(w.ended ?? w.created);
  }
  return out;
}

/** Christmas card names (t.ach.<camelCase id>). */
function cardNames(t: Dictionary): Record<string, { name: string; desc: string }> {
  const a = t.ach as unknown as Record<string, string>;
  const out: Record<string, { name: string; desc: string }> = {};
  for (const id of [...CARD_IDS, "christmas-star"]) {
    const key = id.replace(/-(\w)/g, (_m, c: string) => c.toUpperCase());
    out[id] = { name: a[key] ?? id, desc: a[`${key}Desc`] ?? "" };
  }
  return out;
}

/** Christmas card: got when got in any season the crew played, progress from the latest. */
function cardAll(data: CrewRuleData, games: { playedAt: Date }[], userId: string, now: Date): XmasCard {
  const latest = latestXmasSeason(now).year;
  const years = new Set<number>();
  for (const g of games) {
    const m = g.playedAt.getUTCMonth();
    if (m === 11) years.add(g.playedAt.getUTCFullYear());
    if (m === 0) years.add(g.playedAt.getUTCFullYear() - 1);
  }
  years.delete(latest);
  const card = christmasCard(data, userId, latest);
  for (const y of years) {
    const old = christmasCard(data, userId, y);
    card.rows = card.rows.map((r, i) => (!r.got && old.rows[i].got ? { ...r, got: true, at: old.rows[i].at, have: r.need } : r));
    if (!card.star.got && old.star.got) card.star = old.star;
  }
  return card;
}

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

/** Each listed player's 48 badges in one crew (no rarity; Christmas card dates only) and their Christmas card. */
function listsFor(
  players: CrewInsights["players"],
  crewName: string,
  insights: CrewInsights,
  history: Awaited<ReturnType<typeof getCrewHistory>>,
  reactions: Map<string, number>,
  titles: Map<string, Date[]>,
  t: Dictionary,
  now: Date,
): { byUser: Map<string, Badge[]>; cards: Map<string, XmasCard> } {
  const names = {
    xmasShuss: { name: t.xbadge.xmasShuss, desc: t.xbadge.xmasShussDesc },
    winterStreak: { name: t.xbadge.winterStreak, desc: t.xbadge.winterStreakDesc },
    newYearThrow: { name: t.xbadge.newYearThrow, desc: t.xbadge.newYearThrowDesc },
  };
  const data = crewRuleData(history.games, insights.gameElo, now);
  const cNames = cardNames(t);
  const byUser = new Map<string, Badge[]>();
  const cards = new Map<string, XmasCard>();
  for (const p of players) {
    const rules = rulesFor(data, p.userId, { chugMonths: chugMonthList(insights.sessions, p.userId, now), titles: titles.get(p.userId)?.length ?? 0 });
    const ach = achievementsFor(p, { duos: insights.duos, sessions: insights.sessions, reactions: reactions.get(p.userId) ?? 0, crewName, now, rules }, t);
    const card = cardAll(data, history.games, p.userId, now);
    cards.set(p.userId, card);
    byUser.set(p.userId, badgesOf(ach, seasonBadgesAll(history.games, p.userId, now), names, { card, names: cNames }));
  }
  return { byUser, cards };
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
    const titles = await titlesOf(crews.map((c) => c.id));
    const got = new Map<string, Set<string>>();
    for (const { c, insights, history } of per) {
      const { byUser: lists } = listsFor(insights.players.filter((p) => p.games > 0), c.name, insights, history, reactions, titles.get(c.id) ?? new Map(), en, now);
      for (const [userId, list] of lists) for (const b of list) if (b.got) (got.get(b.id) ?? got.set(b.id, new Set()).get(b.id)!).add(userId);
    }
    return { players: ids.length, holders: Object.fromEntries([...got].map(([id, users]) => [id, users.size])) };
  },
  ["badge-rarity-v2"],
  { tags: [ALL_CREWS_TAG], revalidate: 600 },
);

export async function getCrewBadges(crewId: string, t: Dictionary, now = new Date()): Promise<CrewBadges | null> {
  const crew = await getCrew(crewId);
  if (!crew) return null;
  const [insights, history] = await Promise.all([getCrewInsights(crewId), getCrewHistory(crewId)]);
  const players = insights.players.filter((p) => p.games > 0);
  const ids = players.map((p) => p.userId);

  const [reactions, titlesAll] = await Promise.all([reactionsOf(ids), titlesOf([crewId])]);
  const titles = titlesAll.get(crewId) ?? new Map<string, Date[]>();
  // Every member (zero-game members get their badges at zero).
  const { byUser, cards } = listsFor(insights.players, crew.name, insights, history, reactions, titles, t, now);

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
    const data = crewRuleData(ordered.slice(0, i), ins.gameElo, until);
    for (const p of ins.players) {
      if (!byUser.has(p.userId)) continue;
      const won = (titles.get(p.userId) ?? []).filter((d) => d <= until).length;
      const rules = rulesFor(data, p.userId, { chugMonths: chugMonthList(ins.sessions, p.userId, until), titles: won });
      const list = achievementsFor(p, { duos: ins.duos, sessions: ins.sessions, reactions: reactions.get(p.userId) ?? 0, crewName: crew.name, now: until, rules }, t);
      for (const a of list) if (a.got && !dated.has(`${p.userId}|${a.id}`)) dated.set(`${p.userId}|${a.id}`, until.toISOString());
    }
  }
  const seasonId = { xmasShuss: "xmas-shuss", winterStreak: "winter-streak", newYearThrow: "newyear-throw" } as const;
  for (const e of seasonBadgeEvents(history.games)) {
    const k = `${e.userId}|${seasonId[e.key]}`;
    if (!dated.has(k)) dated.set(k, e.at.toISOString());
  }
  for (const [userId, list] of byUser) for (const b of list) if (b.got) b.at = dated.get(`${userId}|${b.id}`) ?? b.at;

  // Rarity: share of all players (any crew) who have each badge.
  const rarity = await globalRarity();
  for (const list of byUser.values()) for (const b of list) b.rarity = rarity.players ? Math.round(((rarity.holders[b.id] ?? 0) / rarity.players) * 100) : 0;

  const board = players
    .map((p) => {
      const list = byUser.get(p.userId) ?? [];
      return { userId: p.userId, name: firstName(p.name), points: badgePoints(list), got: list.filter((b) => b.got).length, best: bestBadge(list)?.name ?? null };
    })
    .sort((a, b) => b.points - a.points || b.got - a.got || a.name.localeCompare(b.name));

  return { crew: { id: crew.id, name: crew.name }, board, byUser, cards };
}

/** Your badges over all your crews: a badge counts when got in any crew (earliest
 * unlock), otherwise the most progress; points over that list; the Christmas card
 * over all crews (mergeCards). Only for the signed-in user (no crews they don't share). */
export async function getMyBadges(userId: string, t: Dictionary, now = new Date()) {
  const crews = await getUserCrews(userId);
  const all = await Promise.all(crews.map((c) => getCrewBadges(c.id, t, now)));
  const lists = all.map((d) => d?.byUser.get(userId) ?? []).filter((l) => l.length > 0);
  const badges = mergeBadges(lists);
  const card = mergeCards(all.map((d) => d?.cards.get(userId)).filter((c): c is XmasCard => !!c));
  return { badges, got: badges.filter((b) => b.got).length, total: BADGE_TOTAL, points: badgePoints(badges), crews: crews.length, card: cardView(card, now) };
}

/** A Christmas card for the API: with `open` while the season runs, the days left and whether Three Kings is open (from 1 Jan). */
export function cardView(card: XmasCard | null, now = new Date()) {
  if (!card) return null;
  const season = xmasSeasonAt(now);
  const open = !!season && season.year === card.year;
  return { ...card, open, daysLeft: open ? daysLeft(season!, now) : 0, kingsOpen: now.getTime() >= Date.parse(card.kingsFrom) };
}

/** Deck the tree for Home: the crew's mama this season (of 24) and yours.
 * Light: only the crew history, no badge replay. Null outside the season. */
export async function getCrewTree(crewId: string, userId: string, now = new Date()): Promise<{ mama: number; need: number; mine: number; got: boolean } | null> {
  const season = xmasSeasonAt(now);
  if (!season) return null;
  const history = await getCrewHistory(crewId);
  const card = christmasCard(crewRuleData(history.games, {}, now), userId, season.year);
  const row = card.rows.find((r) => r.id === "deck-the-tree")!;
  return { mama: card.crewMama, need: row.need, mine: card.myMama, got: row.got };
}
