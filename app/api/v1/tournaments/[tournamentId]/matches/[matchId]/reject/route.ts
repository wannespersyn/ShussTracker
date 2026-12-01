/**
 * POST /api/v1/tournaments/[tournamentId]/matches/[matchId]/reject
 *
 * TConfirm "Something's wrong": drops an entered result (its game is
 * deleted) and puts the match back on its mat. The other team or an
 * organiser only.
 */
import { after } from "next/server";
import { api } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { rejectResult } from "@/lib/db/tournament-live";
import { expireCrew } from "@/lib/cache-tags";

type Ctx = { params: Promise<{ tournamentId: string; matchId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId, matchId } = await params;
  const { userId, groupId } = await requireTournamentUser(req, tournamentId);
  await liveCall(() => rejectResult(tournamentId, matchId, userId));
  after(() => expireCrew(groupId));
});
