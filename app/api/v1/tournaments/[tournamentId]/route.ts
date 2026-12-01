/**
 * /api/v1/tournaments/[tournamentId]
 *
 * GET    → the full tournament: bracket rounds (winners / losers / grand
 *          final) or round-robin rounds with standings, the champion once
 *          decided, which matches can be played now, and whether the viewer
 *          may delete it. Crew members only.
 * DELETE → crew owner / app admin: deletes the tournament and every game
 *          played in it (Elo and stats are recalculated without them).
 */
import { ApiError, api, notFound } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupMember } from "@/lib/db/authz";
import { getTournament } from "@/lib/db/tournaments";
import { isCrewAdmin } from "@/lib/db/game-permissions";
import { deleteTournamentAs } from "@/lib/services/tournaments";
import { expireCrew } from "@/lib/cache-tags";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { tournamentId } = await params;
  const tournament = await getTournament(tournamentId);
  if (!tournament) throw notFound();
  await requireGroupMember(userId, tournament.groupId).catch(() => {
    throw notFound();
  });
  return { tournament, canDelete: await isCrewAdmin(tournament.groupId, userId) };
});

export const DELETE = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { tournamentId } = await params;
  const tournament = await getTournament(tournamentId);
  if (!tournament) throw notFound();
  await requireGroupMember(userId, tournament.groupId).catch(() => {
    throw notFound();
  });
  try {
    const { groupId, deletedGames } = await deleteTournamentAs(tournamentId, userId);
    expireCrew(groupId);
    return { deletedGames };
  } catch (e) {
    if ((e as Error).name === "ForbiddenError") throw new ApiError(403, "forbidden", (e as Error).message);
    throw e;
  }
});
