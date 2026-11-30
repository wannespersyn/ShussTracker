/**
 * PATCH /api/v1/tournaments/[tournamentId]/entrants/[entrantId]
 *
 * `{ name?, pouleId? }` — team name (who may: the tournament's teamNames
 * setting; null clears it) and/or move the team to another poule
 * (organisers, before those poules start; the poule schedule is rebuilt).
 */
import { api, badRequest, readJson } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { updateEntrant } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string; entrantId: string }> };

export const PATCH = api<Ctx>(async (req, { params }) => {
  const { tournamentId, entrantId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const body = await readJson(req);
  const patch: { name?: string | null; pouleId?: string } = {};
  if ("name" in body) {
    if (body.name !== null && typeof body.name !== "string") throw badRequest('"name" must be text or null');
    patch.name = body.name as string | null;
  }
  if ("pouleId" in body) {
    if (typeof body.pouleId !== "string") throw badRequest('"pouleId" must be a poule id');
    patch.pouleId = body.pouleId;
  }
  await liveCall(() => updateEntrant(tournamentId, entrantId, userId, patch));
});
