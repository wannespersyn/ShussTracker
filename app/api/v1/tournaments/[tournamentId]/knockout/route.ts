/**
 * POST /api/v1/tournaments/[tournamentId]/knockout
 *
 * Starts the knock-out of a poules + knock-out tournament from the poule
 * standings (A1–B2, B1–A2, …, plus the match for third place). Every poule
 * match must be confirmed (409 `poules_open`). Organisers only.
 */
import { api } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { startKnockout } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  await liveCall(() => startKnockout(tournamentId, userId));
  return new Response(null, { status: 201 });
});
