/**
 * Push triggers (design PushNotifications, rij 8)
 *
 * What sends a push, per kind of the Notification settings:
 * - games: someone logs a game you played (win/loss + Elo), comments and reactions
 * - badges: a badge you didn't have yet (checked after each game, best one only)
 * - tournaments: "Call next" puts your match (or a team you follow) on a mat
 * - crew: someone joins your crew (season start: lib/notify-broadcast.ts)
 * - wrapped: lib/notify-broadcast.ts (cron)
 * Called inside `after()`, so the user who did the thing never waits on it.
 * Payloads are built per receiver language via `sendPush(ids, kind, (t, locale) => …)`.
 *
 * Exports: notifyComment, notifyReaction, notifyGameLogged, notifyBadges,
 *          notifyMatchesCalled, notifyCrewJoin
 */
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { games, groupMembers, groups, tournamentEntrants, tournamentFollows, tournamentMatches, tournaments, userBadges, users } from "@/lib/db/schema";
import { sendPush } from "@/lib/push";
import { buildCrewInsights, firstName } from "@/lib/insights";
import { getCrewHistory } from "@/lib/db/crew-insights";
import { getCrewBadges } from "@/lib/db/badges";
import { bestBadge, type Badge } from "@/lib/badges";
import { format, getDictionary } from "@/lib/i18n";
import { siteOrigin } from "@/lib/site";

async function gamePeople(gameId: string) {
  return db.query.games.findFirst({
    where: eq(games.id, gameId),
    columns: { id: true, createdBy: true, groupId: true },
    with: { teams: { columns: { finalRank: true }, with: { players: { columns: { userId: true }, with: { user: { columns: { name: true, isGuest: true } } } } } } },
  });
}

async function nameOf(userId: string) {
  const u = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { name: true } });
  return u?.name ? firstName(u.name) : null;
}

const playersOf = (game: NonNullable<Awaited<ReturnType<typeof gamePeople>>>) => game.teams.flatMap((t) => t.players.filter((p) => !p.user.isGuest).map((p) => p.userId));
const names = (list: { user: { name: string | null } }[]) => list.map((p) => firstName(p.user.name ?? "")).join(" & ");
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

export async function notifyComment(gameId: string, authorId: string, text: string) {
  const game = await gamePeople(gameId);
  if (!game) return;
  const to = [...playersOf(game), game.createdBy].filter((id) => id !== authorId);
  const who = await nameOf(authorId);
  await sendPush(to, "games", (t) => ({ title: format(t.push.comment, { who: who ?? t.push.someone }), body: text.slice(0, 140), url: `/game/${gameId}`, tag: `game-${gameId}-comments`, category: "game" }));
}

export async function notifyReaction(gameId: string, reactorId: string, reaction: string) {
  const game = await gamePeople(gameId);
  if (!game) return;
  const to = playersOf(game).filter((id) => id !== reactorId);
  const who = await nameOf(reactorId);
  await sendPush(to, "games", (t) => {
    const word = { fire: t.more.reactFire, laugh: t.more.reactLaugh, beer: t.more.reactBeer, skull: t.more.reactSkull }[reaction] ?? reaction;
    return { title: format(t.push.reacted, { who: who ?? t.push.someone }), body: `“${word}”`, url: `/game/${gameId}`, tag: `game-${gameId}-reactions`, category: "game" };
  });
}

/** "Wakko logged a game with you — You and Wakko beat Flor & Eppe. +14 Elo."
 * Then checks everyone in the game for new badges. */
export async function notifyGameLogged(gameId: string, loggerId: string) {
  const game = await gamePeople(gameId);
  if (!game) return;
  const who = await nameOf(loggerId);
  let elo: Record<string, number> = {};
  if (game.groupId) {
    const h = await getCrewHistory(game.groupId, { fresh: true });
    elo = buildCrewInsights(h.members, h.games).gameElo[gameId] ?? {};
  }
  const best = Math.min(...game.teams.map((t) => t.finalRank ?? 99));
  await Promise.all(
    game.teams.flatMap((team) =>
      team.players
        .filter((p) => !p.user.isGuest && p.userId !== loggerId)
        .map((p) => {
          const mate = names(team.players.filter((q) => q.userId !== p.userId));
          const opp = names(game.teams.filter((x) => x !== team).flatMap((x) => x.players));
          const won = team.finalRank === best;
          const e = signed(elo[p.userId] ?? 0);
          return sendPush([p.userId], "games", (d) => ({
            title: format(d.push.gameTitle, { who: who ?? d.push.someone }),
            body: format(won ? (mate ? d.push.gameWin : d.push.gameWinSolo) : mate ? d.push.gameLoss : d.push.gameLossSolo, { mate, opp, elo: e }),
            url: `/game/${gameId}`,
            category: "game",
          }));
        }),
    ),
  );
  if (game.groupId) await notifyBadges(game.groupId, playersOf(game));
}

/** New badges since we last looked: stored in user_badge, the best new one
 * is pushed (with its art on Android). The first look at a player in a
 * crew only records what they have, so nobody gets a flood of old badges. */
export async function notifyBadges(groupId: string, userIds: string[]) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const crew = await getCrewBadges(groupId, getDictionary("en"));
  if (!crew) return;
  const seen = await db
    .select({ userId: userBadges.userId, badgeId: userBadges.badgeId })
    .from(userBadges)
    .where(and(eq(userBadges.groupId, groupId), inArray(userBadges.userId, ids)));
  const seenBy = new Map<string, Set<string>>();
  for (const r of seen) (seenBy.get(r.userId) ?? seenBy.set(r.userId, new Set()).get(r.userId)!).add(r.badgeId);

  const fresh: { userId: string; badge: Badge }[] = [];
  const rows: { userId: string; groupId: string; badgeId: string }[] = [];
  for (const userId of ids) {
    const got = (crew.byUser.get(userId) ?? []).filter((b) => b.got);
    const had = seenBy.get(userId);
    const added = got.filter((b) => !had?.has(b.id));
    rows.push(...added.map((b) => ({ userId, groupId, badgeId: b.id })));
    const top = had ? bestBadge(added) : null;
    if (top) fresh.push({ userId, badge: top });
  }
  if (rows.length) await db.insert(userBadges).values(rows).onConflictDoNothing();
  if (!fresh.length) return;

  // Names in the receiver's language (only computed when someone has one).
  const byLocale = new Map<string, Awaited<ReturnType<typeof getCrewBadges>>>();
  for (const l of ["nl", "de"] as const) byLocale.set(l, await getCrewBadges(groupId, getDictionary(l)));
  await Promise.all(
    fresh.map(({ userId, badge }) =>
      sendPush([userId], "badges", (t, locale) => {
        const b = byLocale.get(locale)?.byUser.get(userId)?.find((x) => x.id === badge.id) ?? badge;
        return {
          title: format(t.push.badgeTitle, { name: b.name }),
          body: b.desc,
          url: `/achievements?crewId=${groupId}&badge=${badge.id}`,
          tag: `badge-${badge.id}`,
          category: "badge",
          image: `${siteOrigin()}/api/badge-art/${badge.id}.png`,
        };
      }),
    ),
  );
}

/** "Winter Cup · your next match — Mat 2: you & Wakko vs Flor & Eppe."
 * Sent when Call next puts a match on a mat; followers of a team (with
 * notify on) get "Winter Cup · Dopkes is up". */
export async function notifyMatchesCalled(tournamentId: string, picks: { matchId: string; mat: number }[]) {
  if (!picks.length) return;
  const t = await db.query.tournaments.findFirst({ where: eq(tournaments.id, tournamentId), columns: { name: true, teamNames: true } });
  if (!t) return;
  const matches = await db.select().from(tournamentMatches).where(inArray(tournamentMatches.id, picks.map((p) => p.matchId)));
  const entrantIds = matches.flatMap((m) => [m.entrantAId, m.entrantBId]).filter((x): x is string => !!x);
  if (!entrantIds.length) return;
  const entrants = await db.query.tournamentEntrants.findMany({
    where: inArray(tournamentEntrants.id, entrantIds),
    with: { player1: { columns: { id: true, name: true, isGuest: true } }, player2: { columns: { id: true, name: true, isGuest: true } } },
  });
  const follows = await db.select().from(tournamentFollows).where(and(inArray(tournamentFollows.entrantId, entrantIds), eq(tournamentFollows.notify, true)));
  const byId = new Map(entrants.map((e) => [e.id, e]));
  type E = (typeof entrants)[number];
  const people = (e: E) => [e.player1, e.player2].filter((p): p is NonNullable<typeof p> => !!p);
  const label = (e: E) => (t.teamNames !== "off" && e.name ? e.name : people(e).map((p) => firstName(p.name ?? "")).join(" & "));

  const sends: Promise<void>[] = [];
  for (const m of matches) {
    const mat = picks.find((p) => p.matchId === m.id)?.mat ?? m.mat ?? 0;
    const a = m.entrantAId ? byId.get(m.entrantAId) : undefined;
    const b = m.entrantBId ? byId.get(m.entrantBId) : undefined;
    if (!a || !b) continue;
    const players = new Set<string>();
    for (const [me, them] of [
      [a, b],
      [b, a],
    ] as const) {
      for (const p of people(me).filter((x) => !x.isGuest)) {
        players.add(p.id);
        const mate = people(me)
          .filter((x) => x.id !== p.id)
          .map((x) => firstName(x.name ?? ""))
          .join(" & ");
        sends.push(
          sendPush([p.id], "tournaments", (d) => ({
            title: format(d.push.tourTitle, { tour: t.name }),
            body: format(mate ? d.push.tourBody : d.push.tourBodySolo, { mat, mate, opp: label(them) }),
            url: `/tournaments/${tournamentId}`,
            tag: `tour-${tournamentId}`,
            category: "tournament",
          })),
        );
      }
      const fans = follows.filter((f) => f.entrantId === me.id && !players.has(f.userId)).map((f) => f.userId);
      sends.push(
        sendPush(fans, "tournaments", (d) => ({
          title: format(d.push.tourFollowTitle, { tour: t.name, team: label(me) }),
          body: format(d.push.tourFollowBody, { mat, team: label(me), opp: label(them) }),
          url: `/tournaments/${tournamentId}`,
          tag: `tour-${tournamentId}-${me.id}`,
          category: "tournament",
        })),
      );
    }
  }
  await Promise.all(sends);
}

/** "Eppe joined D9 — Your crew now has 14 players." To the other (non-guest) members. */
export async function notifyCrewJoin(groupId: string, joinerId: string) {
  const crew = await db.query.groups.findFirst({ where: eq(groups.id, groupId), columns: { name: true } });
  if (!crew) return;
  const members = await db
    .select({ userId: groupMembers.userId, isGuest: users.isGuest })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.userId))
    .where(eq(groupMembers.groupId, groupId));
  const to = members.filter((m) => !m.isGuest && m.userId !== joinerId).map((m) => m.userId);
  const who = await nameOf(joinerId);
  await sendPush(to, "crew", (t) => ({
    title: format(t.push.crewJoinTitle, { who: who ?? t.push.someone, crew: crew.name }),
    body: format(t.push.crewJoinBody, { n: members.length }),
    url: `/crews/${groupId}`,
    category: "crew",
  }));
}
