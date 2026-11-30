/**
 * POST /api/v1/tournaments
 *
 * v2: `{ groupId, name, format: "poules_ko" | "single_elim" | "round_robin",
 * teams: [{ players: [id, id], name? }, …], settings? }` creates a tournament
 * with the organiser's settings (lib/tournament/settings.ts); poules + knock-out
 * builds the poules now and the knock-out later. The creator becomes owner-organiser.
 * Legacy: `{ groupId, name, format, entrantPairs: [[id, id], …] }` (also double_elim).
 * Every player must be in the crew and appear once. Returns `{ tournamentId }`.
 * Crew Pro only (402 `pro_required` for free crews).
 */
import { and, eq, inArray } from "drizzle-orm";
import { api, badRequest, oneOf, readJson, str } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { liveCall } from "@/lib/api/tournament";
import { db } from "@/lib/db";
import { groupMembers } from "@/lib/db/schema";
import { requireGroupMember } from "@/lib/db/authz";
import { createTournament, type TournamentFormat } from "@/lib/db/tournaments";
import { createLiveTournament, type LiveFormat, type NewTeam } from "@/lib/db/tournament-live";
import { requireCrewPro } from "@/lib/db/pro";
import { parseSettingsPatch } from "@/lib/tournament/settings";

const FORMATS: TournamentFormat[] = ["single_elim", "double_elim", "round_robin"];
const LIVE_FORMATS: LiveFormat[] = ["poules_ko", "single_elim", "round_robin"];

async function requireCrewPlayers(groupId: string, ids: string[]) {
  if (new Set(ids).size !== ids.length) throw badRequest("A player can only be in one team");
  const members = await db
    .select({ userId: groupMembers.userId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), inArray(groupMembers.userId, ids)));
  if (members.length !== ids.length) throw badRequest("Every player must be a member of the crew");
}

export const POST = api(async (req) => {
  const userId = await requireApiUser(req);
  const body = await readJson(req);
  const groupId = str(body, "groupId", 60);
  await requireGroupMember(userId, groupId);
  await requireCrewPro(groupId, "tournaments");
  const name = str(body, "name", 60);

  if (Array.isArray(body.teams)) {
    const format = oneOf(body, "format", LIVE_FORMATS);
    const teams = body.teams as unknown[];
    if (teams.length < 2 || teams.length > 64) throw badRequest("A tournament needs 2 to 64 teams");
    const parsed: NewTeam[] = teams.map((t) => {
      const x = t as { players?: unknown; name?: unknown };
      if (!Array.isArray(x.players) || x.players.length !== 2 || !x.players.every((p) => typeof p === "string")) throw badRequest("Every team needs two player ids");
      if (x.name != null && typeof x.name !== "string") throw badRequest("A team name must be text");
      return { players: x.players as [string, string], name: typeof x.name === "string" ? x.name.slice(0, 30) : null };
    });
    await requireCrewPlayers(groupId, parsed.flatMap((t) => t.players));
    const settings = body.settings && typeof body.settings === "object" && !Array.isArray(body.settings) ? (body.settings as Record<string, unknown>) : {};
    const tournamentId = await liveCall(() => createLiveTournament({ groupId, createdBy: userId, name, format, teams: parsed, settings: parseSettingsPatch(settings) }));
    return Response.json({ tournamentId }, { status: 201 });
  }

  const format = oneOf(body, "format", FORMATS);
  const pairs = body.entrantPairs;
  if (!Array.isArray(pairs) || pairs.length < 2 || pairs.length > 32) throw badRequest("A tournament needs 2 to 32 duos");
  if (!pairs.every((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "string"))) {
    throw badRequest('"entrantPairs" must be pairs of player ids');
  }
  await requireCrewPlayers(groupId, (pairs as [string, string][]).flat());
  if (format === "double_elim" && (pairs.length < 4 || (pairs.length & (pairs.length - 1)) !== 0)) throw badRequest("Double elimination needs 4, 8, 16… duos");

  const tournamentId = await createTournament(groupId, userId, name, pairs as [string, string][], format);
  return Response.json({ tournamentId }, { status: 201 });
});
