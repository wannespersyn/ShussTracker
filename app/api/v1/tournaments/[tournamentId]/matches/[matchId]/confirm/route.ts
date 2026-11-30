/**
 * POST /api/v1/tournaments/[tournamentId]/matches/[matchId]/confirm
 *
 * TConfirm "Confirm": the other team (or an organiser) accepts an entered
 * result; the winner then moves on in the bracket.
 */
import { after } from "next/server";
import { api } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { confirmResult } from "@/lib/db/tournament-live";
import { expireCrew } from "@/lib/cache-tags";

type Ctx = { params: Promise<{ tournamentId: string; matchId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId, matchId } = await params;
  const { userId, groupId } = await requireTournamentUser(req, tournamentId);
  await liveCall(() => confirmResult(tournamentId, matchId, userId));
  after(() => expireCrew(groupId));
});
