/**
 * Data export (GDPR)
 *
 * Everything Shussapp keeps about one user, as plain JSON: profile, sign-in
 * providers, crews, the games they played (with team mates' names only),
 * badges per crew and the feedback they sent. Used by
 * GET /api/v1/me/export (Settings › Download your data).
 *
 * Exports: exportUserData
 */
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { accounts, feedback, gameTeamPlayers, gameTeams, games, groupMembers, groups, users } from "@/lib/db/schema";
import { getCrewBadges } from "@/lib/db/badges";
import type { Dictionary } from "@/lib/i18n";

export async function exportUserData(userId: string, t: Dictionary) {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) return null;

  const [logins, memberships, sent, myTeams] = await Promise.all([
    db.select({ provider: accounts.provider }).from(accounts).where(eq(accounts.userId, userId)),
    db
      .select({ id: groups.id, name: groups.name, joinedAt: groupMembers.joinedAt, ownerId: groups.createdBy })
      .from(groupMembers)
      .innerJoin(groups, eq(groups.id, groupMembers.groupId))
      .where(eq(groupMembers.userId, userId)),
    db
      .select({ type: feedback.type, text: feedback.text, status: feedback.status, createdAt: feedback.createdAt })
      .from(feedback)
      .where(eq(feedback.userId, userId))
      .orderBy(desc(feedback.createdAt)),
    db
      .select({ gameId: gameTeams.gameId, teamId: gameTeams.id, rank: gameTeams.finalRank, kruip: gameTeams.kruip })
      .from(gameTeamPlayers)
      .innerJoin(gameTeams, eq(gameTeams.id, gameTeamPlayers.gameTeamId))
      .where(eq(gameTeamPlayers.userId, userId)),
  ]);

  const gameIds = [...new Set(myTeams.map((r) => r.gameId))];
  const teamIds = myTeams.map((r) => r.teamId);
  const [gameRows, mates] = await Promise.all([
    gameIds.length
      ? db
          .select({ id: games.id, playedAt: games.playedAt, crewId: games.groupId, crew: groups.name, location: games.location, matType: games.matType })
          .from(games)
          .leftJoin(groups, eq(groups.id, games.groupId))
          .where(inArray(games.id, gameIds))
      : Promise.resolve([]),
    teamIds.length
      ? db
          .select({ teamId: gameTeamPlayers.gameTeamId, name: users.name, id: users.id })
          .from(gameTeamPlayers)
          .innerJoin(users, eq(users.id, gameTeamPlayers.userId))
          .where(inArray(gameTeamPlayers.gameTeamId, teamIds))
      : Promise.resolve([]),
  ]);
  const byGame = new Map(gameRows.map((g) => [g.id, g]));

  const badges = [];
  for (const crew of memberships) {
    const res = await getCrewBadges(crew.id, t).catch(() => null);
    const mine = res?.byUser.get(userId) ?? [];
    badges.push({ crew: crew.name, badges: mine.filter((b) => b.got).map((b) => ({ id: b.id, name: b.name, tier: b.tier })) });
  }

  return {
    exportedAt: new Date().toISOString(),
    profile: { id: user.id, name: user.name, email: user.email, photo: user.image, cameraAccess: user.cameraAccess },
    signIn: [...new Set(logins.map((l) => l.provider))],
    crews: memberships.map((c) => ({ id: c.id, name: c.name, joinedAt: c.joinedAt, owner: c.ownerId === userId })),
    games: myTeams
      .map((r) => {
        const g = byGame.get(r.gameId);
        return {
          id: r.gameId,
          playedAt: g?.playedAt ?? null,
          crew: g?.crew ?? null,
          location: g?.location ?? null,
          mat: g?.matType ?? null,
          won: r.rank === 1,
          kruip: r.kruip,
          teamMates: mates.filter((m) => m.teamId === r.teamId && m.id !== userId).map((m) => m.name),
        };
      })
      .sort((a, b) => String(b.playedAt).localeCompare(String(a.playedAt))),
    badges,
    feedback: sent,
  };
}
