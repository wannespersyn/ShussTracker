/**
 * GET /api/v1/players/[userId]?crewId=
 *
 * A player's profile as seen by the viewer: basics, their row in the crew
 * both share (`crewId` when both are in it, else the most active shared
 * crew: Elo, rank, form, Elo history), achievements with progress, nemesis
 * and frequent opponents, the end-of-year badges (`seasonBadges`: this
 * season while it runs, else the last one if any was earned; null when
 * there's nothing to show — as on the website), and for the v2 profile
 * (design: Me) `extras` (head-to-heads with last five and mamas, nemesis,
 * favourite victim, best partner, record vs the viewer and as a duo, first
 * game, Elo this month), `badges` (21 badges: got, points, rank in the
 * crew) and, on your own profile, `wrapped` (the next Christmas edition and
 * the editions you can watch). Only for players who share a crew with the
 * viewer (404 otherwise, so ids can't be probed).
 */
import { eq } from "drizzle-orm";
import { api, notFound } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireSharesCrew } from "@/lib/db/authz";
import { getCrewHistory, getCrewInsights, getUserCrews } from "@/lib/db/crew-insights";
import { seasonBadgesFor } from "@/lib/season-badges";
import { xmasSeasonAt } from "@/lib/season";
import { getPlayerAchievements } from "@/lib/db/player-achievements";
import { getNemesis } from "@/lib/db/h2h";
import { getPlayerOpponents } from "@/lib/db/players";
import { getCrewBadges } from "@/lib/db/badges";
import { wrappedEditions } from "@/lib/db/wrapped-v2";
import { badgePoints, BADGE_TOTAL } from "@/lib/badges";
import { profileExtras } from "@/lib/profile-extras";
import { getT } from "@/lib/i18n/server";

type Ctx = { params: Promise<{ userId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const viewerId = await requireApiUser(req);
  const { userId } = await params;
  const wantCrew = new URL(req.url).searchParams.get("crewId");
  const player = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { id: true, name: true, image: true, isGuest: true } });
  if (!player) throw notFound();
  await requireSharesCrew(viewerId, userId).catch(() => {
    throw notFound();
  });

  const [viewerCrews, playerCrews, opponents, achievements, nemesis, t] = await Promise.all([
    getUserCrews(viewerId),
    getUserCrews(userId),
    getPlayerOpponents(userId),
    getPlayerAchievements(userId, new Date()),
    getNemesis(userId),
    getT(),
  ]);
  const sharedAll = viewerCrews.filter((c) => playerCrews.some((p) => p.id === c.id));
  const shared = sharedAll.find((c) => c.id === wantCrew) ?? sharedAll[0] ?? playerCrews[0] ?? null;
  const [insights, history, crewBadges] = shared
    ? await Promise.all([getCrewInsights(shared.id), getCrewHistory(shared.id), getCrewBadges(shared.id, t)])
    : [null, null, null];
  const stats = insights?.players.find((p) => p.userId === userId) ?? null;
  const now = new Date();
  const badgeYear = xmasSeasonAt(now)?.year ?? (now.getUTCMonth() === 11 ? now.getUTCFullYear() : now.getUTCFullYear() - 1);
  const badgeGames = (await Promise.all(playerCrews.map((c) => getCrewHistory(c.id)))).flatMap((h) => h.games);
  const badges = seasonBadgesFor(badgeGames, userId, badgeYear);
  const seasonBadges = xmasSeasonAt(now) !== null || badges.some((b) => b.got) ? badges : null;
  const myBadges = crewBadges?.byUser.get(userId) ?? null;

  return {
    player: { ...player, isSelf: viewerId === userId },
    crew: shared ? { id: shared.id, name: shared.name, rankedPlayers: insights!.players.filter((p) => p.games > 0).length } : null,
    crewStreakRecord: (() => {
      const holder = insights?.players.reduce<(typeof insights.players)[number] | null>((best, p) => (!best || p.bestWinStreak > best.bestWinStreak ? p : best), null);
      return holder && holder.bestWinStreak > 0 ? { n: holder.bestWinStreak, userId: holder.userId, name: holder.name } : null;
    })(),
    stats,
    achievements,
    nemesis,
    opponents,
    seasonBadges,
    extras: insights && history ? profileExtras(history.games, insights, userId, viewerId, now) : null,
    badges: myBadges
      ? {
          got: myBadges.filter((b) => b.got).length,
          total: BADGE_TOTAL,
          points: badgePoints(myBadges),
          rank: crewBadges!.board.findIndex((r) => r.userId === userId) + 1,
        }
      : null,
    wrapped: shared && viewerId === userId ? await wrappedEditions(userId, shared.id, now) : null,
  };
});
