/**
 * POST /api/v1/tournaments/[tournamentId]/pause
 *
 * `{ paused: boolean }` — Pause / resume: while paused no match is called.
 * Organisers only.
 */
import { api, badRequest, readJson } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { setPaused } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const body = await readJson(req);
  if (typeof body.paused !== "boolean") throw badRequest('"paused" must be true or false');
  await liveCall(() => setPaused(tournamentId, userId, body.paused as boolean));
});
