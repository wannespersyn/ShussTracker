/**
 * /api/v1/games/[gameId]
 *
 * GET    → the game result screen: teams in finishing order with players,
 *          mama/shot/defense counts, kruip and Elo change, the crew,
 *          comments, reaction tallies, photo, whether the viewer may delete
 *          it or toggle kruip, and (celebrations beta) what to celebrate.
 * PATCH  → `{ ranks, mamas?, kruip? }` edits the result (lib/services/
 *          edit-game.ts): logger, crew owner or admin; not tournament or
 *          Americano games. GET says `canEdit`, `onMat`, `rounds` and who
 *          logged it (`loggedBy`).
 * DELETE → deletes the game (logger, crew owner or admin; not tournament
 *          games) and refreshes the crew's stats.
 */
import { count, eq } from "drizzle-orm";
import { ApiError, api, badRequest, notFound, readJson } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { db } from "@/lib/db";
import { gameRounds, games, rotationGames, tournamentMatches, users } from "@/lib/db/schema";
import { getGameActivity } from "@/lib/db/activity";
import { getCrew, getCrewInsights } from "@/lib/db/crew-insights";
import { canDeleteGame, canEditKruip } from "@/lib/db/game-permissions";
import { hasBeta } from "@/lib/db/beta";
import { getCelebration } from "@/lib/db/celebrate";
import { deleteGameAs, GameNotFoundError, requireGameAccess } from "@/lib/services/games";
import { editGameAs, type EditGameInput } from "@/lib/services/edit-game";
import { expireCrew } from "@/lib/cache-tags";
import { photoSrc } from "@/lib/photo";

type Ctx = { params: Promise<{ gameId: string }> };

async function access(gameId: string, userId: string) {
  try {
    return await requireGameAccess(gameId, userId);
  } catch (e) {
    // Don't reveal whether a game exists to people outside its crew.
    if (e instanceof GameNotFoundError || (e as Error).name === "ForbiddenError") throw notFound();
    throw e;
  }
}

export const GET = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { gameId } = await params;
  const base = await access(gameId, userId);

  const [game, activity, insights, crew, canDelete, match, mayKruip, rotationSlot, celebrate] = await Promise.all([
    db.query.games.findFirst({
      where: eq(games.id, gameId),
      with: { teams: { with: { players: { with: { user: { columns: { id: true, name: true, isGuest: true } }, shots: { columns: { fieldHit: true, defense: true } } } } } } },
    }),
    getGameActivity(gameId, userId),
    base.groupId ? getCrewInsights(base.groupId) : null,
    base.groupId ? getCrew(base.groupId) : null,
    canDeleteGame(base, userId),
    db.query.tournamentMatches.findFirst({ where: eq(tournamentMatches.gameId, gameId), columns: { tournamentId: true } }),
    canEditKruip(base, userId),
    db.query.rotationGames.findFirst({ where: eq(rotationGames.gameId, gameId), columns: { rotationId: true } }),
    hasBeta(userId, "celebrations"),
  ]);
  const [celebration, logger, rounds] = await Promise.all([
    celebrate ? getCelebration(gameId, userId) : [],
    db.query.users.findFirst({ where: eq(users.id, base.createdBy), columns: { name: true } }),
    db.select({ n: count() }).from(gameRounds).where(eq(gameRounds.gameId, gameId)),
  ]);
  if (!game) throw notFound();
  const elo = insights?.gameElo[gameId] ?? {};

  return {
    game: {
      id: game.id,
      playedAt: game.playedAt,
      matType: game.matType,
      createdBy: game.createdBy,
      crew: crew ? { id: crew.id, name: crew.name } : null,
      photoPath: game.photoUrl ? photoSrc(game.id, game.photoUrl) : null,
      tournamentId: match?.tournamentId ?? null,
      rotationId: rotationSlot?.rotationId ?? null,
      canDelete: canDelete && !match,
      canEditKruip: mayKruip,
      canEdit: canDelete && !match && !rotationSlot,
      onMat: game.matA1Corner !== null,
      rounds: rounds[0]?.n ?? 0,
      loggedBy: logger?.name ?? null,
      teams: [...game.teams]
        .sort((a, b) => (a.finalRank ?? 99) - (b.finalRank ?? 99))
        .map((t) => ({
          id: t.id,
          label: t.teamLabel,
          finalRank: t.finalRank,
          kruip: t.kruip,
          players: t.players.map((p) => {
            const count = (hit: string) => p.shots.filter((s) => s.fieldHit === hit && !s.defense).length;
            return {
              id: p.user.id,
              name: p.user.name,
              isGuest: p.user.isGuest,
              eloDelta: elo[p.user.id] ?? null,
              shots: { "1": count("1"), "2": count("2"), "3": count("3"), mama: count("mama"), mamaOut: count("mama_out"), miss: count("miss"), defense: p.shots.filter((s) => s.defense).length },
            };
          }),
        })),
    },
    comments: activity.comments,
    reactions: activity.reactions,
    celebration,
  };
});

export const DELETE = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { gameId } = await params;
  await access(gameId, userId);
  try {
    const { groupId } = await deleteGameAs(gameId, userId);
    expireCrew(groupId);
  } catch (e) {
    if ((e as Error).name === "ForbiddenError") throw new ApiError(403, "forbidden", (e as Error).message);
    throw e;
  }
});

export const PATCH = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { gameId } = await params;
  await access(gameId, userId);
  const body = await readJson(req);
  if (body.ranks === null || typeof body.ranks !== "object") throw badRequest('Send { "ranks": { gameTeamId: place } }');
  try {
    const { groupId } = await editGameAs(gameId, userId, body as unknown as EditGameInput);
    expireCrew(groupId);
  } catch (e) {
    if ((e as Error).name === "ForbiddenError") throw new ApiError(403, "forbidden", (e as Error).message);
    throw e;
  }
});
