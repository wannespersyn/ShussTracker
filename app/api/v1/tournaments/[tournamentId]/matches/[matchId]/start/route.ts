/**
 * POST /api/v1/tournaments/[tournamentId]/matches/[matchId]/start
 *
 * TMyTeam "We're ready": a called match is now being played (its players or
 * an organiser). The mat tile then counts the minutes from here.
 */
import { api } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { startMatch } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string; matchId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId, matchId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  await liveCall(() => startMatch(tournamentId, matchId, userId));
});
