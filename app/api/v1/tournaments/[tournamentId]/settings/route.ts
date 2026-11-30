/**
 * PATCH /api/v1/tournaments/[tournamentId]/settings
 *
 * Any subset of the tournament settings (lib/tournament/settings.ts):
 * mats, planning, pouleCount, ranking and points, tiebreaks, who enters
 * scores, shot logging, team names, rules, time limit, Elo, TV rotation.
 * Organisers only; applies from the next match. A new pouleCount re-deals
 * the teams (only before the first match, else 409 `started`).
 */
import { api, readJson } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { updateSettings } from "@/lib/db/tournament-live";
import { parseSettingsPatch } from "@/lib/tournament/settings";

type Ctx = { params: Promise<{ tournamentId: string }> };

export const PATCH = api<Ctx>(async (req, { params }) => {
  const { tournamentId } = await params;
  const { userId } = await requireTournamentUser(req, tournamentId);
  const body = await readJson(req);
  await liveCall(async () => updateSettings(tournamentId, userId, parseSettingsPatch(body)));
});
