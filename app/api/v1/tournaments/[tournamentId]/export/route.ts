/**
 * GET /api/v1/tournaments/[tournamentId]/export
 *
 * TAdminResults "Export CSV": every decided match (mat, poule, winner,
 * loser, mamas, points when ranking by points, who entered it, time,
 * status). Organisers only. Returns text/csv.
 */
import { ApiError, api, notFound } from "@/lib/api/http";
import { requireTournamentUser } from "@/lib/api/tournament";
import { getTournamentLive, resultsCsv } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const live = await getTournamentLive(tournamentId, userId);
  if (!live) throw notFound();
  if (!live.viewer.isOrganiser) throw new ApiError(403, "forbidden", "Only organisers can export results");
  const file = live.name.replace(/[^\w-]+/g, "-").toLowerCase() || "tournament";
  return new Response(resultsCsv(live), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${file}-results.csv"` } });
});
