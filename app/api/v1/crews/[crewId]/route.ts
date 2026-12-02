/**
 * GET /api/v1/crews/[crewId]
 *
 * Everything the crew screens need in one call: the crew, the full insights
 * (leaderboard, duos, sessions, Elo per game), its guests, tournaments, the
 * crew's events (brackets + Americano/Mexicano) and live beta cameras.
 * The invite code is included for every member (anyone can invite). Members only.
 * Also the leaderboard settings (`board`: default sort, minimum games for
 * win rate, Christmas on/off) and, from 1 Dec to 6 Jan when the crew keeps
 * Christmas on, the running `season` with its own insights (`seasonInsights`,
 * Elo restarting at 1000) and `tree` (Christmas card "Deck the tree": the
 * crew's mama this season of 24, and yours; Home bar).
 *
 * `crew.role` is the viewer's role ("owner" | "admin" | "member", see
 * lib/db/crew-roles.ts); `isAdmin` is true for the owner and admins,
 * `admins` counts them. `members` counts players incl. guests (for the
 * "crew is full" sheet on free crews).
 *
 * PATCH  → admins: `{ name }` renames the crew; `{ rules }` sets the game,
 *          theme and house rules (lib/rules.ts; invalid values fall back);
 *          `{ board }` sets the leaderboard settings (lib/board.ts).
 * DELETE → only the last admin: deletes the crew (games stay on record,
 *          crew-less). 409 `not_last_admin` while other admins remain.
 */
import { ApiError, api, badRequest, notFound, readJson } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupAdmin, requireGroupMember } from "@/lib/db/authz";
import { crewAdminIds, getCrewRole, isAdminRole } from "@/lib/db/crew-roles";
import { deleteCrew, renameCrew, setCrewBoard, setCrewRules } from "@/lib/db/crews";
import { parseRuleset } from "@/lib/rules";
import { expireCrew } from "@/lib/cache-tags";
import { getCrew, getCrewInsights, getCrewSeasonInsights } from "@/lib/db/crew-insights";
import { getCrewGuests } from "@/lib/db/guests";
import { getGroupTournaments } from "@/lib/db/tournaments";
import { getCrewEvents } from "@/lib/db/crew-events";
import { getLiveCameras } from "@/lib/db/camera";
import { gameRulesChosen, parseBoardSettings } from "@/lib/board";
import { daysLeft, xmasSeasonAt } from "@/lib/season";
import { getCrewTree } from "@/lib/db/badges";
import { crewIsPro, crewMemberCount } from "@/lib/db/pro";

type Ctx = { params: Promise<{ crewId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupMember(userId, crewId);
  const crew = await getCrew(crewId);
  if (!crew) throw notFound();

  const [insights, guests, tournaments, events, cameras, role, admins] = await Promise.all([
    getCrewInsights(crewId),
    getCrewGuests(crewId),
    getGroupTournaments(crewId),
    getCrewEvents(crewId, { limit: 12 }),
    getLiveCameras(crewId),
    getCrewRole(crewId, userId),
    crewAdminIds(crewId),
  ]);
  const isOwner = crew.createdBy === userId;
  const board = parseBoardSettings(crew.rules);
  const season = board.xmas ? xmasSeasonAt() : null;
  const [pro, members] = await Promise.all([crewIsPro(crewId), crewMemberCount(crewId)]);
  const [seasonInsights, tree] = await Promise.all([season && pro ? getCrewSeasonInsights(crewId, season) : null, season ? getCrewTree(crewId, userId) : null]);
  return {
    crew: {
      id: crew.id,
      name: crew.name,
      createdBy: crew.createdBy,
      isOwner,
      role,
      isAdmin: isAdminRole(role),
      admins: admins.length,
      plan: crew.plan,
      isPro: pro,
      /** Members incl. guests; free crews stop at FREE_MAX_PLAYERS (locked sheet). */
      members,
      proUntil: crew.proUntil,
      proSource: crew.proSource,
      inviteCode: crew.inviteCode,
      rules: parseRuleset(crew.rules),
      /** False until the owner picked a game / house rules (kickstart checklist). */
      rulesSet: gameRulesChosen(crew.rules),
      board,
    },
    insights,
    season: season ? { key: season.key, start: season.start, end: season.end, daysLeft: daysLeft(season) } : null,
    seasonInsights,
    tree,
    guests,
    tournaments,
    events,
    cameras,
  };
});

export const PATCH = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupAdmin(userId, crewId);
  const body = await readJson(req);
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim()) throw badRequest('"name" must be a non-empty string');
    await renameCrew(crewId, body.name.trim().slice(0, 40));
  }
  if (body.rules !== undefined) {
    if (body.rules === null || typeof body.rules !== "object") throw badRequest('"rules" must be an object');
    await setCrewRules(crewId, body.rules);
  }
  if (body.board !== undefined) {
    if (body.board === null || typeof body.board !== "object") throw badRequest('"board" must be an object');
    await setCrewBoard(crewId, body.board);
  }
  expireCrew(crewId);
});

export const DELETE = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupAdmin(userId, crewId);
  const admins = await crewAdminIds(crewId);
  if (admins.some((id) => id !== userId)) throw new ApiError(409, "not_last_admin", "Only the last admin can delete the crew");
  await deleteCrew(crewId);
  expireCrew(crewId);
});
