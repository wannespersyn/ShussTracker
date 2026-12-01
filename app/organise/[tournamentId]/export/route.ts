/**
 * GET /organise/[tournamentId]/export
 *
 * Results "Export CSV" for the signed-in organiser (web session; the app
 * uses GET /api/v1/tournaments/[id]/export). Returns text/csv.
 */
import { auth } from "@/lib/auth";
import { getTournamentLive, resultsCsv } from "@/lib/db/tournament-live";

export async function GET(_req: Request, { params }: { params: Promise<{ tournamentId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Sign in first", { status: 401 });
  const { tournamentId } = await params;
  const live = await getTournamentLive(tournamentId, session.user.id);
  if (!live || !live.viewer.isOrganiser) return new Response("Not found", { status: 404 });
  const file = live.name.replace(/[^\w-]+/g, "-").toLowerCase() || "tournament";
  return new Response(resultsCsv(live), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${file}-results.csv"` } });
}
