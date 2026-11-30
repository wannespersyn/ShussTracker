/**
 * PUT /api/v1/tournaments/[tournamentId]/queue
 *
 * `{ matchIds: [...] }` — drag in the queue: these queued matches first, in
 * this order; the rest keep their order after them. Organisers only.
 */
import { api, badRequest, readJson } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { reorderQueue } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const PUT = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const body = await readJson(req);
  const ids = body.matchIds;
  if (!Array.isArray(ids) || ids.length > 500 || !ids.every((x) => typeof x === "string")) throw badRequest('"matchIds" must be a list of match ids');
  await liveCall(() => reorderQueue(tournamentId, userId, ids as string[]));
});
