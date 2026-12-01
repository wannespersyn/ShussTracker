/**
 * PUT /api/v1/tournaments/[tournamentId]/follow
 *
 * `{ entrantId, follow, notify? }` — TSpectator: follow a team ("Only for
 * you") and whether to get a push before they play and when they win or
 * lose. Any crew member.
 */
import { api, badRequest, readJson, str } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { setFollow } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const PUT = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const body = await readJson(req);
  const entrantId = str(body, "entrantId", 60);
  if (typeof body.follow !== "boolean") throw badRequest('"follow" must be true or false');
  await liveCall(() => setFollow(tournamentId, userId, entrantId, body.follow as boolean, body.notify !== false));
});
