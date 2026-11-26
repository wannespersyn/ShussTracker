/**
 * Tournament services
 *
 * Bracket / round-robin tournament rules shared by the web server actions
 * and the /api/v1 handlers. For now: deleting a tournament.
 *
 * Exports: deleteTournamentAs, TournamentNotFoundError
 * Data: Neon via Drizzle; game photos in Vercel Blob.
 * Notes: deleting removes the tournament AND every game played in it, so
 *        Elo and stats are recalculated without them (they are computed from
 *        the games). Callers invalidate the crew caches.
 */
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { games, tournamentMatches, tournaments } from "@/lib/db/schema";
import { runAtomic } from "@/lib/db/batch";
import { ForbiddenError } from "@/lib/db/authz";
import { isCrewAdmin } from "@/lib/db/game-permissions";
import { gamePhotoUrls, removeGamePhotos } from "@/lib/services/games";
import { ApiError } from "@/lib/api/http";

export class TournamentNotFoundError extends ApiError {
  constructor() {
    super(404, "not_found", "Tournament not found");
    this.name = "TournamentNotFoundError";
  }
}

/** Deletes a tournament with its entrants, matches and every game played in
 * it. Crew owner or app admin only. Returns the crew id and how many games
 * were removed. */
export async function deleteTournamentAs(tournamentId: string, userId: string): Promise<{ groupId: string; deletedGames: number }> {
  const tournament = await db.query.tournaments.findFirst({ where: eq(tournaments.id, tournamentId), columns: { id: true, groupId: true } });
  if (!tournament) throw new TournamentNotFoundError();
  if (!(await isCrewAdmin(tournament.groupId, userId))) throw new ForbiddenError("Only the crew owner can delete a tournament");

  const matches = await db.query.tournamentMatches.findMany({ where: eq(tournamentMatches.tournamentId, tournamentId), columns: { gameId: true } });
  const gameIds = matches.map((m) => m.gameId).filter((id): id is string => !!id);
  const photos = await gamePhotoUrls(gameIds);

  await runAtomic((x) => [
    x.delete(tournaments).where(eq(tournaments.id, tournamentId)),
    ...(gameIds.length ? [x.delete(games).where(inArray(games.id, gameIds))] : []),
  ]);
  await removeGamePhotos(photos);
  return { groupId: tournament.groupId, deletedGames: gameIds.length };
}
