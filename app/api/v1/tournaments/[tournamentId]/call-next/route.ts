/**
 * POST /api/v1/tournaments/[tournamentId]/call-next
 *
 * `{ mat? }` — "Call next": sends the ready matches to their mats (all of
 * them, or only the one for `mat`). Organisers only. Returns `{ called }`.
 */
import { api, readJson } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { callNext } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const body = await readJson(req).catch(() => ({}) as Record<string, unknown>);
  const mat = typeof body.mat === "number" && Number.isInteger(body.mat) ? body.mat : undefined;
  return { called: await liveCall(() => callNext(tournamentId, userId, mat)) };
});
