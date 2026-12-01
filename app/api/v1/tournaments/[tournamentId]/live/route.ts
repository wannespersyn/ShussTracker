/**
 * GET /api/v1/tournaments/[tournamentId]/live
 *
 * The live read model for every v2 tournament screen (schedule, poules,
 * knock-out, organiser, laptop admin, TV): settings, teams, poules with
 * standings, matches, the mat plan, stats and the viewer's role.
 * Crew members only. Clients poll it (5 s TV/admin, 10 s phone).
 */
import { api, notFound } from "@/lib/api/http";
import { requireTournamentUser } from "@/lib/api/tournament";
import { getTournamentLive } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const live = await getTournamentLive(tournamentId, userId);
  if (!live) throw notFound();
  return { tournament: live };
});
