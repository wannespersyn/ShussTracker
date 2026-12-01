/**
 * POST /api/v1/tournaments/[tournamentId]/breaks
 *
 * `{ durationMin, startsAt? }` — "Add break": no match is called during
 * it. `startsAt` (ISO) defaults to now. Organisers only.
 */
import { api, badRequest, readJson } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { addBreak } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const body = await readJson(req);
  const minutes = body.durationMin;
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > 240) throw badRequest('"durationMin" must be 1 to 240');
  const startsAt = typeof body.startsAt === "string" ? new Date(body.startsAt) : new Date();
  if (Number.isNaN(startsAt.getTime())) throw badRequest('"startsAt" must be an ISO date');
  await liveCall(() => addBreak(tournamentId, userId, startsAt, minutes));
  return new Response(null, { status: 201 });
});
