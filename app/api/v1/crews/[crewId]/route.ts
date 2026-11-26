/**
 * GET /api/v1/crews/[crewId]
 *
 * Everything the crew screens need in one call: the crew, the full insights
 * (leaderboard, duos, sessions, Elo per game), its guests, tournaments, the
 * crew's events (brackets + Americano/Mexicano) and live beta cameras.
 * The invite code is only included for the owner. Members only.
 * Also the leaderboard settings (`board`: default sort, minimum games for
 * win rate, Christmas on/off) and, from 1 Dec to 6 Jan when the crew keeps
 * Christmas on, the running `season` with its own insights (`seasonInsights`,
 * Elo restarting at 1000).
 *
 * PATCH  → owner: `{ name }` renames the crew; `{ rules }` sets the game,
 *          theme and house rules (lib/rules.ts; invalid values fall back);
 *          `{ board }` sets the leaderboard settings (lib/board.ts).
 * DELETE → owner: deletes the crew (games stay on record, crew-less).
 */
import { api, badRequest, notFound, readJson } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupMember, requireGroupOwner } from "@/lib/db/authz";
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
import { crewIsPro } from "@/lib/db/pro";

type Ctx = { params: Promise<{ crewId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupMember(userId, crewId);
  const crew = await getCrew(crewId);
  if (!crew) throw notFound();

  const [insights, guests, tournaments, events, cameras] = await Promise.all([
    getCrewInsights(crewId),
    getCrewGuests(crewId),
    getGroupTournaments(crewId),
    getCrewEvents(crewId, { limit: 12 }),
    getLiveCameras(crewId),
  ]);
  const isOwner = crew.createdBy === userId;
  const board = parseBoardSettings(crew.rules);
  const season = board.xmas ? xmasSeasonAt() : null;
  const pro = await crewIsPro(crewId);
  const seasonInsights = season && pro ? await getCrewSeasonInsights(crewId, season) : null;
  return {
    crew: {
      id: crew.id,
      name: crew.name,
      createdBy: crew.createdBy,
      isOwner,
      plan: crew.plan,
      isPro: pro,
      proUntil: crew.proUntil,
      proSource: crew.proSource,
      inviteCode: isOwner ? crew.inviteCode : undefined,
      rules: parseRuleset(crew.rules),
      /** False until the owner picked a game / house rules (kickstart checklist). */
      rulesSet: gameRulesChosen(crew.rules),
      board,
    },
    insights,
    season: season ? { key: season.key, start: season.start, end: season.end, daysLeft: daysLeft(season) } : null,
    seasonInsights,
    guests,
    tournaments,
    events,
    cameras,
  };
});

export const PATCH = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupOwner(userId, crewId);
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
  await requireGroupOwner(userId, crewId);
  await deleteCrew(crewId);
  expireCrew(crewId);
});
