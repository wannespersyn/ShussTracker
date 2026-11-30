/**
 * Live tournaments (v2): poules, mats, queue and results
 *
 * Everything the organiser screens (gsm + laptop), the TV and the players'
 * screens need on top of lib/db/tournaments.ts: creating a v2 tournament
 * (poules + knock-out, knock-out or round robin with the organiser's
 * settings), the live read model, calling matches to mats, entering /
 * confirming / rejecting / editing results, pause and breaks, settings,
 * teams and poules, starting the knock-out, organisers and following.
 *
 * Exports: createLiveTournament, getTournamentLive, callNext, enterResult,
 *          confirmResult, rejectResult, startMatch, editResult, reorderQueue, setPaused,
 *          tournamentIdBySlug, addBreak, updateSettings, updateEntrant, addTeam, shuffleTeams, startKnockout,
 *          setOrganiser, setFollow, resultsCsv, loadActor, LiveError + types
 * Data: Drizzle reads/writes on tournament_* tables and game rows.
 * Notes: a result creates the game at once (Elo/stats), but only moves on in
 *        the bracket once confirmed. Business rules live in lib/tournament/*.
 */
import { after } from "next/server";
import { notifyMatchesCalled } from "@/lib/notify";
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import {
  games,
  groupMembers,
  tournamentBreaks,
  tournamentEntrants,
  tournamentFollows,
  tournamentMatchEdits,
  tournamentMatches,
  tournamentOrganisers,
  tournamentPoules,
  tournaments,
  users,
} from "@/lib/db/schema";
import { isCrewAdmin } from "@/lib/db/game-permissions";
import { createGameRecord, type ShotInput } from "@/lib/db/games";
import { createTournament, propagateMatchResult } from "@/lib/db/tournaments";
import { knockoutFirstRound } from "@/lib/tournament/bracket";
import { canConfirmResult, canEnterResult, isOverdue, needsConfirmation, type Actor } from "@/lib/tournament/confirm";
import { planMats, type MatPlan, type MatchStatus } from "@/lib/tournament/planner";
import { maxConcurrentMatches, pouleLabel, pouleMatchCount, roundRobin, splitIntoPoules } from "@/lib/tournament/poules";
import { DEFAULT_SETTINGS, suggestPoules, type TournamentSettings } from "@/lib/tournament/settings";
import { matchPoints, parsePouleTiebreaks, pouleStandings, type PouleResult, type PouleStanding } from "@/lib/tournament/standings";

/** A rule broken by the request (→ 409 in the API). */
export class LiveError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export type LiveFormat = "poules_ko" | "single_elim" | "round_robin";
export type NewTeam = { players: [string, string]; name?: string | null };

type MatchRow = typeof tournamentMatches.$inferInsert;

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

/** Poule matches for every poule, interleaved round by round so the queue
 * is fair: round 1 of A, B, C, D, then round 2 of A, B, … */
function pouleMatchRows(tournamentId: string, poules: { id: string; entrantIds: string[] }[], firstQueuePos = 1): MatchRow[] {
  const perPoule = poules.map((p) => ({ p, rr: roundRobin(p.entrantIds) }));
  const rounds = Math.max(0, ...perPoule.map((x) => Math.max(0, ...x.rr.matches.map((m) => m.round))));
  const rows: MatchRow[] = [];
  let queuePos = firstQueuePos;
  for (let r = 1; r <= rounds; r++) {
    let slot = 0;
    for (const { p, rr } of perPoule) {
      for (const m of rr.matches.filter((x) => x.round === r)) {
        rows.push({ id: randomUUID(), tournamentId, bracket: "poule", round: r, slot: slot++, pouleId: p.id, entrantAId: m.a, entrantBId: m.b, queuePos: queuePos++ });
      }
    }
  }
  return rows;
}

/** A short random slug for the public follow page (/t/{slug}). */
const newPublicSlug = () => randomBytes(6).toString("base64url");

/** Settings → tournament columns. `publicLink` becomes publicSlug: kept if
 * there is one, a new one when switched on, null when switched off. */
function settingsColumns(s: Partial<TournamentSettings>, currentSlug: string | null = null) {
  const { tiebreaks, publicLink, ...rest } = s;
  return { ...rest, ...(tiebreaks ? { tiebreaks: tiebreaks.join(",") } : {}), ...(publicLink === undefined ? {} : { publicSlug: publicLink ? (currentSlug ?? newPublicSlug()) : null }) };
}

/** Creates a v2 tournament. Poules + knock-out builds the poules and their
 * matches now; the knock-out is built by `startKnockout` from the standings. */
export async function createLiveTournament(input: { groupId: string; createdBy: string; name: string; format: LiveFormat; teams: NewTeam[]; settings: Partial<TournamentSettings> }): Promise<string> {
  const settings = { ...DEFAULT_SETTINGS, ...input.settings };
  const pairs = input.teams.map((t) => t.players);
  let tournamentId: string;

  if (input.format === "poules_ko") {
    if (input.teams.length < 4) throw new LiveError("too_few_teams", "Poules + knock-out needs at least 4 teams");
    const pouleCount = settings.pouleCount ?? suggestPoules(input.teams.length, settings.mats);
    tournamentId = randomUUID();
    const entrantIds = input.teams.map(() => randomUUID());
    const split = splitIntoPoules(entrantIds, pouleCount);
    const poules = split.map((ids, i) => ({ id: randomUUID(), label: pouleLabel(i), entrantIds: ids }));
    const pouleOf = new Map(poules.flatMap((p) => p.entrantIds.map((id, sort) => [id, { pouleId: p.id, sort }] as const)));
    await runAtomic((x) => [
      x
        .insert(tournaments)
        .values({
          id: tournamentId,
          groupId: input.groupId,
          name: input.name,
          format: "poules_ko",
          status: "active",
          createdBy: input.createdBy,
          ...settingsColumns({ ...settings, pouleCount: poules.length }),
        }),
      ...poules.map((p, i) => x.insert(tournamentPoules).values({ id: p.id, tournamentId, label: p.label, sort: i })),
      ...input.teams.map((t, i) =>
        x
          .insert(tournamentEntrants)
          .values({ id: entrantIds[i], tournamentId, seed: i + 1, name: t.name?.trim() || null, player1Id: t.players[0], player2Id: t.players[1], ...pouleOf.get(entrantIds[i])! }),
      ),
      ...pouleMatchRows(tournamentId, poules).map((m) => x.insert(tournamentMatches).values(m)),
    ]);
  } else {
    tournamentId = await createTournament(input.groupId, input.createdBy, input.name, pairs, input.format);
    const entrants = await db.query.tournamentEntrants.findMany({ where: eq(tournamentEntrants.tournamentId, tournamentId) });
    const matches = await db.query.tournamentMatches.findMany({ where: eq(tournamentMatches.tournamentId, tournamentId) });
    const playable = matches.filter((m) => m.entrantAId && m.entrantBId && !m.winnerEntrantId).sort((a, b) => a.round - b.round || a.slot - b.slot);
    await runAtomic((x) => [
      x.update(tournaments).set(settingsColumns(settings)).where(eq(tournaments.id, tournamentId)),
      ...entrants
        .filter((e) => input.teams[e.seed - 1]?.name?.trim())
        .map((e) =>
          x
            .update(tournamentEntrants)
            .set({ name: input.teams[e.seed - 1].name!.trim() })
            .where(eq(tournamentEntrants.id, e.id)),
        ),
      ...playable.map((m, i) =>
        x
          .update(tournamentMatches)
          .set({ queuePos: i + 1 })
          .where(eq(tournamentMatches.id, m.id)),
      ),
      // Byes are decided at creation.
      x
        .update(tournamentMatches)
        .set({ status: "confirmed" })
        .where(and(eq(tournamentMatches.tournamentId, tournamentId), isNotNull(tournamentMatches.winnerEntrantId))),
    ]);
  }

  await db.insert(tournamentOrganisers).values({ tournamentId, userId: input.createdBy, role: "owner" });
  return tournamentId;
}

// ---------------------------------------------------------------------------
// Read model
// ---------------------------------------------------------------------------

export type LivePlayer = { id: string; name: string; isGuest: boolean };
export type LiveTeam = { id: string; seed: number; name: string | null; label: string; players: [LivePlayer, LivePlayer]; pouleId: string | null };
export type LiveMatch = {
  id: string;
  bracket: string;
  round: number;
  slot: number;
  pouleId: string | null;
  a: string | null;
  b: string | null;
  status: MatchStatus;
  mat: number | null;
  queuePos: number | null;
  winner: string | null;
  mamasA: number;
  mamasB: number;
  gameId: string | null;
  calledAt: string | null;
  /** "We're ready": the teams started playing on their mat. */
  startedAt: string | null;
  endedAt: string | null;
  enteredBy: { id: string; name: string } | null;
  confirmedBy: string | null;
  /** Entered, not confirmed for 10 minutes: the organiser decides. */
  overdue: boolean;
  /** Edited by an organiser after it was entered. */
  editedBy: string | null;
};
export type LivePoule = { id: string; label: string; teams: string[]; standings: (PouleStanding & { rank: number })[]; played: number; total: number };

export type TournamentLive = {
  id: string;
  name: string;
  groupId: string;
  format: string;
  status: string;
  createdAt: string;
  /** Set when the public link is on: /t/{publicSlug}. */
  publicSlug: string | null;
  settings: TournamentSettings;
  teams: LiveTeam[];
  poules: LivePoule[];
  matches: LiveMatch[];
  plan: MatPlan;
  stats: { played: number; total: number; matsInUse: number; mats: number; avgGameMin: number | null; mamas: number; maxConcurrent: number };
  stage: "poules" | "knockout" | "bracket" | "finished";
  toConfirm: string[];
  organisers: { userId: string; name: string; role: "owner" | "co" }[];
  breaks: { startsAt: string; durationMin: number }[];
  champion: string | null;
  viewer: { userId: string | null; isOrganiser: boolean; teamId: string | null; follows: { teamId: string; notify: boolean }[] };
};

const firstName = (n: string | null | undefined) => n?.split(" ")[0] ?? "Player";

function settingsOf(t: typeof tournaments.$inferSelect): TournamentSettings {
  return {
    mats: t.mats,
    planning: t.planning,
    pouleCount: t.pouleCount,
    teamsThrough: t.teamsThrough,
    thirdPlace: t.thirdPlace,
    finalBestOf: t.finalBestOf === 3 ? 3 : 1,
    rankBy: t.rankBy,
    pointsWin: t.pointsWin,
    pointsLoss: t.pointsLoss,
    mamaBonus: t.mamaBonus,
    mamaBonusMax: t.mamaBonusMax,
    tiebreaks: parsePouleTiebreaks(t.tiebreaks),
    scoreEntry: t.scoreEntry,
    shotLogging: t.shotLogging,
    teamNames: t.teamNames,
    rules: t.rules ?? null,
    timeLimitMin: t.timeLimitMin === 20 || t.timeLimitMin === 30 ? t.timeLimitMin : null,
    countsForElo: t.countsForElo,
    tvRotateSec: t.tvRotateSec,
    publicLink: t.publicSlug != null,
  };
}

async function loadCore(tournamentId: string) {
  const t = await db.query.tournaments.findFirst({ where: eq(tournaments.id, tournamentId), with: { entrants: { with: { player1: true, player2: true } }, matches: true } });
  if (!t) return null;
  const [poules, organisers, breaks] = await Promise.all([
    db.select().from(tournamentPoules).where(eq(tournamentPoules.tournamentId, tournamentId)),
    db
      .select({ userId: tournamentOrganisers.userId, role: tournamentOrganisers.role, name: users.name })
      .from(tournamentOrganisers)
      .innerJoin(users, eq(users.id, tournamentOrganisers.userId))
      .where(eq(tournamentOrganisers.tournamentId, tournamentId)),
    db.select().from(tournamentBreaks).where(eq(tournamentBreaks.tournamentId, tournamentId)),
  ]);
  return { t, poules: poules.sort((a, b) => a.sort - b.sort), organisers, breaks };
}
type Core = NonNullable<Awaited<ReturnType<typeof loadCore>>>;

async function isOrganiserOf(core: Core, userId: string): Promise<boolean> {
  if (core.t.createdBy === userId || core.organisers.some((o) => o.userId === userId)) return true;
  return isCrewAdmin(core.t.groupId, userId);
}

const inBreak = (core: Core, now: number) => core.breaks.some((b) => now >= b.startsAt.getTime() && now < b.startsAt.getTime() + b.durationMin * 60_000);

function planFor(core: Core, now = Date.now()): MatPlan {
  return planMats(
    core.t.matches.map((m) => ({
      id: m.id,
      a: m.entrantAId,
      b: m.entrantBId,
      status: m.status,
      mat: m.mat,
      queuePos: m.queuePos,
      calledAt: m.calledAt?.getTime() ?? null,
      round: core.t.planning === "fixed_rounds" ? m.round + (m.bracket === "poule" ? 0 : 1000) : null,
    })),
    core.t.mats,
    { planning: core.t.planning, paused: core.t.status === "paused" || inBreak(core, now) },
  );
}

/** Results of decided poule matches, as the standings want them. */
function pouleResults(core: Core, pouleId: string): PouleResult[] {
  return core.t.matches
    .filter((m) => m.pouleId === pouleId && m.winnerEntrantId && m.entrantAId && m.entrantBId)
    .map((m) => ({ a: m.entrantAId!, b: m.entrantBId!, aWon: m.winnerEntrantId === m.entrantAId, mamasA: m.mamasA, mamasB: m.mamasB }));
}

function standingsFor(core: Core) {
  const s = settingsOf(core.t);
  return core.poules.map((p) => {
    const teams = core.t.entrants
      .filter((e) => e.pouleId === p.id)
      .sort((a, b) => a.sort - b.sort || a.seed - b.seed)
      .map((e) => e.id);
    const ms = core.t.matches.filter((m) => m.pouleId === p.id);
    return {
      id: p.id,
      label: p.label,
      teams,
      standings: pouleStandings(teams, pouleResults(core, p.id), s).map((row, i) => ({ ...row, rank: i + 1 })),
      played: ms.filter((m) => m.winnerEntrantId).length,
      total: ms.length,
    };
  });
}

/** The tournament behind a public link, or null when the link is off. */
export async function tournamentIdBySlug(slug: string): Promise<string | null> {
  const [row] = await db.select({ id: tournaments.id }).from(tournaments).where(eq(tournaments.publicSlug, slug)).limit(1);
  return row?.id ?? null;
}

export async function getTournamentLive(tournamentId: string, viewerId: string | null): Promise<TournamentLive | null> {
  const core = await loadCore(tournamentId);
  if (!core) return null;
  const { t } = core;
  const now = Date.now();

  const matchIds = t.matches.map((m) => m.id);
  const [enterers, edits, follows] = await Promise.all([
    (async () => {
      const ids = [...new Set(t.matches.map((m) => m.enteredBy).filter((x): x is string => !!x))];
      return ids.length ? db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids)) : [];
    })(),
    matchIds.length
      ? db
          .select({ matchId: tournamentMatchEdits.matchId, by: users.name })
          .from(tournamentMatchEdits)
          .leftJoin(users, eq(users.id, tournamentMatchEdits.by))
          .where(inArray(tournamentMatchEdits.matchId, matchIds))
      : [],
    viewerId ? db.select().from(tournamentFollows).where(eq(tournamentFollows.userId, viewerId)) : [],
  ]);
  const nameOf = new Map(enterers.map((u) => [u.id, firstName(u.name)]));
  const editedBy = new Map(edits.map((e) => [e.matchId, firstName(e.by)]));

  const teams: LiveTeam[] = [...t.entrants]
    .sort((a, b) => a.seed - b.seed)
    .map((e) => {
      const players: [LivePlayer, LivePlayer] = [
        { id: e.player1Id, name: firstName(e.player1.name), isGuest: e.player1.isGuest },
        { id: e.player2Id, name: firstName(e.player2.name), isGuest: e.player2.isGuest },
      ];
      return { id: e.id, seed: e.seed, name: e.name, label: e.name ?? `${players[0].name} & ${players[1].name}`, players, pouleId: e.pouleId };
    });

  const matches: LiveMatch[] = [...t.matches]
    .sort((a, b) => a.round - b.round || a.slot - b.slot)
    .map((m) => ({
      id: m.id,
      bracket: m.bracket,
      round: m.round,
      slot: m.slot,
      pouleId: m.pouleId,
      a: m.entrantAId,
      b: m.entrantBId,
      status: m.status,
      mat: m.mat,
      queuePos: m.queuePos,
      winner: m.winnerEntrantId,
      mamasA: m.mamasA,
      mamasB: m.mamasB,
      gameId: m.gameId,
      calledAt: m.calledAt?.toISOString() ?? null,
      startedAt: m.startedAt?.toISOString() ?? null,
      endedAt: m.endedAt?.toISOString() ?? null,
      enteredBy: m.enteredBy ? { id: m.enteredBy, name: nameOf.get(m.enteredBy) ?? "Player" } : null,
      confirmedBy: m.confirmedBy,
      overdue: m.status === "entered" && !!m.endedAt && isOverdue(m.endedAt.getTime(), now),
      editedBy: editedBy.get(m.id) ?? null,
    }));

  const poules = standingsFor(core);
  const plan = planFor(core, now);
  const counted = t.format === "poules_ko" ? t.matches.filter((m) => m.bracket === "poule") : t.matches.filter((m) => m.entrantAId && m.entrantBId);
  const finished = t.matches.filter((m) => m.calledAt && m.endedAt && m.winnerEntrantId);
  const avg = finished.length ? finished.reduce((s, m) => s + (m.endedAt!.getTime() - m.calledAt!.getTime()), 0) / finished.length / 60_000 : null;
  const hasKo = t.matches.some((m) => m.bracket !== "poule");
  const stage = t.status === "completed" ? "finished" : t.format !== "poules_ko" ? "bracket" : hasKo ? "knockout" : "poules";

  const finalMatch = t.matches.filter((m) => m.bracket === "winners").sort((a, b) => b.round - a.round)[0];
  const champion =
    t.status !== "completed" ? null : t.format === "round_robin" ? null : ((t.format === "double_elim" ? t.matches.find((m) => m.bracket === "grand_final") : finalMatch)?.winnerEntrantId ?? null);

  const viewerTeam = viewerId ? (t.entrants.find((e) => e.player1Id === viewerId || e.player2Id === viewerId)?.id ?? null) : null;
  const teamIds = new Set(t.entrants.map((e) => e.id));

  return {
    id: t.id,
    name: t.name,
    groupId: t.groupId,
    format: t.format,
    status: t.status,
    createdAt: t.createdAt.toISOString(),
    publicSlug: t.publicSlug ?? null,
    settings: settingsOf(t),
    teams,
    poules,
    matches,
    plan,
    stats: {
      played: counted.filter((m) => m.winnerEntrantId).length,
      total: t.format === "poules_ko" ? pouleMatchCount(poules.map((p) => p.teams.length)) : counted.length,
      matsInUse: plan.mats.filter((v) => v.state === "playing").length,
      mats: t.mats,
      avgGameMin: avg === null ? null : Math.round(avg),
      mamas: t.matches.reduce((s, m) => s + m.mamasA + m.mamasB, 0),
      maxConcurrent:
        t.format === "poules_ko"
          ? maxConcurrentMatches(
              poules.map((p) => p.teams.length),
              t.mats,
            )
          : t.mats,
    },
    stage,
    toConfirm: matches.filter((m) => m.status === "entered").map((m) => m.id),
    organisers: core.organisers.map((o) => ({ userId: o.userId, name: firstName(o.name), role: o.role })),
    breaks: core.breaks.map((b) => ({ startsAt: b.startsAt.toISOString(), durationMin: b.durationMin })),
    champion,
    viewer: {
      userId: viewerId,
      isOrganiser: viewerId ? await isOrganiserOf(core, viewerId) : false,
      teamId: viewerTeam,
      follows: follows.filter((f) => teamIds.has(f.entrantId)).map((f) => ({ teamId: f.entrantId, notify: f.notify })),
    },
  };
}

// ---------------------------------------------------------------------------
// Actors and guards
// ---------------------------------------------------------------------------

/** The viewer as the confirmation rules see them, for one tournament. */
export async function loadActor(tournamentId: string, userId: string): Promise<{ core: Core; actor: Actor }> {
  const core = await loadCore(tournamentId);
  if (!core) throw new LiveError("not_found", "Tournament not found");
  const [u] = await db.select({ isGuest: users.isGuest }).from(users).where(eq(users.id, userId)).limit(1);
  return {
    core,
    actor: { userId, isOrganiser: await isOrganiserOf(core, userId), isGuest: u?.isGuest ?? false, inTournament: core.t.entrants.some((e) => e.player1Id === userId || e.player2Id === userId) },
  };
}

async function requireOrganiser(tournamentId: string, userId: string): Promise<Core> {
  const { core, actor } = await loadActor(tournamentId, userId);
  if (!actor.isOrganiser) throw new LiveError("forbidden", "Only organisers can do this");
  return core;
}

const sidesOf = (core: Core, m: Core["t"]["matches"][number]) => {
  const e = (id: string | null) => core.t.entrants.find((x) => x.id === id);
  const a = e(m.entrantAId);
  const b = e(m.entrantBId);
  return { a: a ? [a.player1Id, a.player2Id] : [], b: b ? [b.player1Id, b.player2Id] : [] };
};

/** A decided match moves on: next bracket match, completion, and the queue. */
async function advance(tournamentId: string, matchId: string) {
  await propagateMatchResult(matchId);
  await queueReadyKnockout(tournamentId);
}

function findMatch(core: Core, matchId: string) {
  const m = core.t.matches.find((x) => x.id === matchId);
  if (!m) throw new LiveError("not_found", "Match not found");
  return m;
}

// ---------------------------------------------------------------------------
// Mats and queue
// ---------------------------------------------------------------------------

/** "Call next": sends ready matches to their mat — all of them, or only the
 * one going to `mat`. Returns what was called. */
export async function callNext(tournamentId: string, userId: string, mat?: number): Promise<{ matchId: string; mat: number }[]> {
  const core = await requireOrganiser(tournamentId, userId);
  const plan = planFor(core);
  const picks = plan.callable.filter((c) => mat === undefined || c.mat === mat);
  if (!picks.length) return [];
  const now = new Date();
  await runAtomic((x) => picks.map((c) => x.update(tournamentMatches).set({ status: "called", mat: c.mat, calledAt: now, queuePos: null }).where(eq(tournamentMatches.id, c.matchId))));
  // Push (rij 8): players and followers hear their match is on a mat.
  after(() => notifyMatchesCalled(tournamentId, picks).catch(() => {}));
  return picks;
}

/** Drag in the queue: the given queued match ids in their new order. */
export async function reorderQueue(tournamentId: string, userId: string, matchIds: string[]): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  const queued = new Set(core.t.matches.filter((m) => m.status === "queued").map((m) => m.id));
  if (matchIds.some((id) => !queued.has(id))) throw new LiveError("not_queued", "Only matches in the queue can be moved");
  const rest = core.t.matches.filter((m) => m.status === "queued" && !matchIds.includes(m.id)).sort((a, b) => (a.queuePos ?? 1e9) - (b.queuePos ?? 1e9));
  const order = [...matchIds, ...rest.map((m) => m.id)];
  await runAtomic((x) =>
    order.map((id, i) =>
      x
        .update(tournamentMatches)
        .set({ queuePos: i + 1 })
        .where(eq(tournamentMatches.id, id)),
    ),
  );
}

export async function setPaused(tournamentId: string, userId: string, paused: boolean): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  if (core.t.status === "completed") throw new LiveError("finished", "This tournament is finished");
  await db
    .update(tournaments)
    .set({ status: paused ? "paused" : "active", pausedAt: paused ? new Date() : null })
    .where(eq(tournaments.id, tournamentId));
}

export async function addBreak(tournamentId: string, userId: string, startsAt: Date, durationMin: number): Promise<void> {
  await requireOrganiser(tournamentId, userId);
  await db.insert(tournamentBreaks).values({ tournamentId, startsAt, durationMin });
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export type ResultInput = {
  winnerEntrantId: string;
  /** Mamas per player (preferred) … */
  mamasByPlayer?: Record<string, number>;
  /** … or per team, credited to the team's first player. */
  mamasA?: number;
  mamasB?: number;
  shotsByPlayer?: ShotInput[];
  kruip?: boolean;
};

function resolveMamas(core: Core, m: Core["t"]["matches"][number], input: ResultInput) {
  const sides = sidesOf(core, m);
  const byPlayer: Record<string, number> = {};
  if (input.mamasByPlayer) {
    for (const [id, n] of Object.entries(input.mamasByPlayer)) {
      if (![...sides.a, ...sides.b].includes(id)) throw new LiveError("bad_player", "Mamas must belong to players in this match");
      byPlayer[id] = Math.max(0, Math.min(20, Math.round(n)));
    }
  } else {
    if (sides.a[0]) byPlayer[sides.a[0]] = Math.max(0, Math.min(20, Math.round(input.mamasA ?? 0)));
    if (sides.b[0]) byPlayer[sides.b[0]] = Math.max(0, Math.min(20, Math.round(input.mamasB ?? 0)));
  }
  const fromShots = (ids: string[]) => (input.shotsByPlayer ?? []).filter((s) => ids.includes(s.playerId) && s.fieldHit === "mama" && !s.ownGoal).length;
  const team = (ids: string[]) => ids.reduce((s, id) => s + (byPlayer[id] ?? 0), 0) + fromShots(ids);
  return { sides, byPlayer, mamasA: team(sides.a), mamasB: team(sides.b) };
}

async function writeGame(core: Core, m: Core["t"]["matches"][number], userId: string, input: ResultInput) {
  if (input.winnerEntrantId !== m.entrantAId && input.winnerEntrantId !== m.entrantBId) throw new LiveError("bad_winner", '"winnerEntrantId" must be one of the two teams');
  const { sides, byPlayer, mamasA, mamasB } = resolveMamas(core, m, input);
  if ((input.shotsByPlayer ?? []).some((x) => ![...sides.a, ...sides.b].includes(x.playerId))) throw new LiveError("bad_player", "Shots must belong to players in this match");
  const mamaShots: ShotInput[] = Object.entries(byPlayer).flatMap(([playerId, n]) => Array.from({ length: n }, () => ({ playerId, fieldHit: "mama" as const })));
  const aWon = input.winnerEntrantId === m.entrantAId;
  const { gameId } = await createGameRecord({
    groupId: core.t.groupId,
    createdBy: userId,
    matType: "4",
    teams: [
      { label: "A", playerIds: sides.a, finalRank: aWon ? 1 : 2, kruip: !aWon && input.kruip === true },
      { label: "B", playerIds: sides.b, finalRank: aWon ? 2 : 1, kruip: aWon && input.kruip === true },
    ],
    shotsByPlayer: [...(input.shotsByPlayer ?? []), ...mamaShots],
  });
  return { gameId, mamasA, mamasB };
}

/** Enters a result (TResult). Counts at once when no confirmation is needed;
 * otherwise waits for the other team (TConfirm). Returns the game id. */
export async function enterResult(tournamentId: string, matchId: string, userId: string, input: ResultInput): Promise<{ gameId: string; status: MatchStatus }> {
  const { core, actor } = await loadActor(tournamentId, userId);
  const m = findMatch(core, matchId);
  if (m.winnerEntrantId || m.gameId) throw new LiveError("already_played", "This match already has a result");
  if (!m.entrantAId || !m.entrantBId) throw new LiveError("not_ready", "This match is still waiting for its teams");
  if (!canEnterResult(core.t.scoreEntry, actor, sidesOf(core, m))) throw new LiveError("forbidden", "You can't enter this result");

  const { gameId, mamasA, mamasB } = await writeGame(core, m, userId, input);
  const status: MatchStatus = needsConfirmation(core.t.scoreEntry, actor) ? "entered" : "confirmed";
  const now = new Date();
  await db
    .update(tournamentMatches)
    .set({
      gameId,
      winnerEntrantId: input.winnerEntrantId,
      mamasA,
      mamasB,
      status,
      enteredBy: userId,
      confirmedBy: status === "confirmed" ? userId : null,
      endedAt: now,
      // A match played without "Call next" (e.g. old tournaments) still gets a start.
      calledAt: m.calledAt ?? now,
    })
    .where(eq(tournamentMatches.id, matchId));
  if (status === "confirmed") await advance(tournamentId, matchId);
  return { gameId, status };
}

export async function confirmResult(tournamentId: string, matchId: string, userId: string): Promise<void> {
  const { core, actor } = await loadActor(tournamentId, userId);
  const m = findMatch(core, matchId);
  if (m.status !== "entered" || !m.enteredBy) throw new LiveError("not_waiting", "This result isn't waiting for confirmation");
  if (!canConfirmResult(actor, sidesOf(core, m), m.enteredBy)) throw new LiveError("forbidden", "The other team or an organiser confirms this result");
  await db.update(tournamentMatches).set({ status: "confirmed", confirmedBy: userId }).where(eq(tournamentMatches.id, matchId));
  await advance(tournamentId, matchId);
}

/** "Something's wrong": the result is dropped (its game deleted) and the
 * match is back on its mat. */
export async function rejectResult(tournamentId: string, matchId: string, userId: string): Promise<void> {
  const { core, actor } = await loadActor(tournamentId, userId);
  const m = findMatch(core, matchId);
  if (m.status !== "entered" || !m.enteredBy) throw new LiveError("not_waiting", "This result isn't waiting for confirmation");
  if (!canConfirmResult(actor, sidesOf(core, m), m.enteredBy)) throw new LiveError("forbidden", "The other team or an organiser decides this");
  await runAtomic((x) => [
    x.insert(tournamentMatchEdits).values({ matchId, by: userId, before: { winner: m.winnerEntrantId, mamasA: m.mamasA, mamasB: m.mamasB }, after: { rejected: true } }),
    x.update(tournamentMatches).set({ status: "called", winnerEntrantId: null, gameId: null, mamasA: 0, mamasB: 0, enteredBy: null, endedAt: null }).where(eq(tournamentMatches.id, matchId)),
    ...(m.gameId ? [x.delete(games).where(eq(games.id, m.gameId))] : []),
  ]);
}

/** TMyTeam "We're ready": a team of a called match (or an organiser) says
 * they're on the mat; the match is then "playing". */
export async function startMatch(tournamentId: string, matchId: string, userId: string): Promise<void> {
  const { core, actor } = await loadActor(tournamentId, userId);
  const m = findMatch(core, matchId);
  if (m.status !== "called") throw new LiveError("not_called", "This match isn't on a mat yet");
  const sides = sidesOf(core, m);
  if (!actor.isOrganiser && ![...sides.a, ...sides.b].includes(userId)) throw new LiveError("forbidden", "Only the players of this match can start it");
  await db.update(tournamentMatches).set({ status: "playing", startedAt: new Date() }).where(eq(tournamentMatches.id, matchId));
}

/** Organiser fixes a result ("Edited by Lars"). In the knock-out only while
 * the next match hasn't been played yet. */
export async function editResult(tournamentId: string, matchId: string, userId: string, input: ResultInput): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  const m = findMatch(core, matchId);
  if (!m.winnerEntrantId || !m.entrantAId || !m.entrantBId) throw new LiveError("not_played", "This match has no result yet");
  const next = [m.winnerNextMatchId, m.loserNextMatchId].map((id) => core.t.matches.find((x) => x.id === id)).filter((x) => !!x);
  const winnerChanges = input.winnerEntrantId !== m.winnerEntrantId;
  if (winnerChanges && m.status === "confirmed" && next.some((x) => x!.winnerEntrantId || x!.calledAt)) {
    throw new LiveError("too_late", "The next match has already started");
  }
  const { gameId, mamasA, mamasB } = await writeGame(core, m, userId, input);
  await runAtomic((x) => [
    x.insert(tournamentMatchEdits).values({ matchId, by: userId, before: { winner: m.winnerEntrantId, mamasA: m.mamasA, mamasB: m.mamasB }, after: { winner: input.winnerEntrantId, mamasA, mamasB } }),
    x.update(tournamentMatches).set({ gameId, winnerEntrantId: input.winnerEntrantId, mamasA, mamasB, status: "confirmed", confirmedBy: userId }).where(eq(tournamentMatches.id, matchId)),
    ...(m.gameId ? [x.delete(games).where(eq(games.id, m.gameId))] : []),
  ]);
  // Re-route the knock-out: clear the old winner/loser from the next matches, then propagate again.
  if (m.status === "confirmed" && winnerChanges) {
    for (const [id, slot] of [
      [m.winnerNextMatchId, m.winnerNextSlot],
      [m.loserNextMatchId, m.loserNextSlot],
    ] as const) {
      if (id)
        await db
          .update(tournamentMatches)
          .set(slot === "a" ? { entrantAId: null } : { entrantBId: null })
          .where(eq(tournamentMatches.id, id));
    }
  }
  await advance(tournamentId, matchId);
}

// ---------------------------------------------------------------------------
// Settings, teams and poules
// ---------------------------------------------------------------------------

const started = (core: Core, pouleId?: string) => core.t.matches.some((m) => (pouleId === undefined || m.pouleId === pouleId) && (m.status !== "queued" || m.winnerEntrantId));

/** Rebuilds poules and their matches from an assignment (entrant → poule
 * index). Only before any match was called. */
async function rebuildPoules(core: Core, assignment: string[][]) {
  const tid = core.t.id;
  const poules = assignment.map((ids, i) => ({ id: randomUUID(), label: pouleLabel(i), entrantIds: ids }));
  await runAtomic((x) => [
    x.delete(tournamentMatches).where(and(eq(tournamentMatches.tournamentId, tid), eq(tournamentMatches.bracket, "poule"))),
    x.delete(tournamentPoules).where(eq(tournamentPoules.tournamentId, tid)),
    ...poules.map((p, i) => x.insert(tournamentPoules).values({ id: p.id, tournamentId: tid, label: p.label, sort: i })),
    ...poules.flatMap((p) => p.entrantIds.map((id, sort) => x.update(tournamentEntrants).set({ pouleId: p.id, sort }).where(eq(tournamentEntrants.id, id)))),
    ...pouleMatchRows(tid, poules).map((m) => x.insert(tournamentMatches).values(m)),
    x.update(tournaments).set({ pouleCount: poules.length }).where(eq(tournaments.id, tid)),
  ]);
}

/** Settings ("changes apply from the next match"). A new poule count
 * re-deals the teams, only before the first match. */
export async function updateSettings(tournamentId: string, userId: string, patch: Partial<TournamentSettings>): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  if (patch.pouleCount != null && core.t.format === "poules_ko" && patch.pouleCount !== core.t.pouleCount) {
    if (started(core)) throw new LiveError("started", "Poules can only change before the first match");
    const ids = [...core.t.entrants].sort((a, b) => a.seed - b.seed).map((e) => e.id);
    await rebuildPoules(core, splitIntoPoules(ids, patch.pouleCount));
  }
  const { pouleCount: _ignored, ...rest } = patch;
  if (Object.keys(rest).length) await db.update(tournaments).set(settingsColumns(rest, core.t.publicSlug)).where(eq(tournaments.id, tournamentId));
}

/** Team name (who may: settings.teamNames) or moving a team to another
 * poule (organisers, before that poule's first match). */
export async function updateEntrant(tournamentId: string, entrantId: string, userId: string, patch: { name?: string | null; pouleId?: string }): Promise<void> {
  const { core, actor } = await loadActor(tournamentId, userId);
  const e = core.t.entrants.find((x) => x.id === entrantId);
  if (!e) throw new LiveError("not_found", "Team not found");
  if (patch.name !== undefined) {
    const own = e.player1Id === userId || e.player2Id === userId;
    const allowed = core.t.teamNames === "organisers" ? actor.isOrganiser : core.t.teamNames === "teams" ? actor.isOrganiser || own : false;
    if (!allowed) throw new LiveError("forbidden", "You can't name this team");
    await db
      .update(tournamentEntrants)
      .set({ name: patch.name?.trim().slice(0, 30) || null })
      .where(eq(tournamentEntrants.id, entrantId));
  }
  if (patch.pouleId !== undefined && patch.pouleId !== e.pouleId) {
    if (!actor.isOrganiser) throw new LiveError("forbidden", "Only organisers can move teams");
    if (!core.poules.some((p) => p.id === patch.pouleId)) throw new LiveError("not_found", "Poule not found");
    if (started(core, e.pouleId ?? undefined) || started(core, patch.pouleId)) throw new LiveError("started", "Teams can only move before their poules start");
    const assignment = core.poules.map((p) =>
      core.t.entrants
        .filter((x) => (x.id === entrantId ? patch.pouleId : x.pouleId) === p.id)
        .sort((a, b) => a.sort - b.sort)
        .map((x) => x.id),
    );
    await rebuildPoules(
      core,
      assignment.filter((ids) => ids.length),
    );
  }
}

/** "Add team" before the start (poules + knock-out: the team joins the
 * smallest poule and the poule schedule is rebuilt). */
export async function addTeam(tournamentId: string, userId: string, team: NewTeam): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  if (core.t.format !== "poules_ko") throw new LiveError("bracket_fixed", "Teams can only be added to a poules tournament");
  if (started(core)) throw new LiveError("started", "Teams can only be added before the first match");
  const [p1, p2] = team.players;
  if (p1 === p2) throw new LiveError("bad_team", "A team needs two different players");
  const taken = new Set(core.t.entrants.flatMap((e) => [e.player1Id, e.player2Id]));
  if (taken.has(p1) || taken.has(p2)) throw new LiveError("bad_team", "A player can only be in one team");
  const members = await db
    .select({ userId: groupMembers.userId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, core.t.groupId), inArray(groupMembers.userId, [p1, p2])));
  if (members.length !== 2) throw new LiveError("bad_team", "Both players must be in the crew");
  const id = randomUUID();
  await db
    .insert(tournamentEntrants)
    .values({ id, tournamentId, seed: Math.max(0, ...core.t.entrants.map((e) => e.seed)) + 1, name: team.name?.trim().slice(0, 30) || null, player1Id: p1, player2Id: p2 });
  const assignment = core.poules.map((p) =>
    core.t.entrants
      .filter((e) => e.pouleId === p.id)
      .sort((a, b) => a.sort - b.sort)
      .map((e) => e.id),
  );
  if (!assignment.length) assignment.push([]);
  assignment.reduce((min, ids) => (ids.length < min.length ? ids : min)).push(id);
  await rebuildPoules(core, assignment);
}

/** "Random teams" before the start: every player gets a new random partner
 * (names are cleared, the poules keep their slots). */
export async function shuffleTeams(tournamentId: string, userId: string, rand: () => number = Math.random): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  if (started(core)) throw new LiveError("started", "Teams can only be shuffled before the first match");
  const players = core.t.entrants.flatMap((e) => [e.player1Id, e.player2Id]);
  for (let i = players.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [players[i], players[j]] = [players[j], players[i]];
  }
  const entrants = [...core.t.entrants].sort((a, b) => a.seed - b.seed);
  await runAtomic((x) =>
    entrants.map((e, i) =>
      x
        .update(tournamentEntrants)
        .set({ player1Id: players[2 * i], player2Id: players[2 * i + 1], name: null })
        .where(eq(tournamentEntrants.id, e.id)),
    ),
  );
}

/** Builds the knock-out from the poule standings (A1–B2, B1–A2, …) plus the
 * match for third place, and queues the first round. */
export async function startKnockout(tournamentId: string, userId: string): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  const { t } = core;
  if (t.format !== "poules_ko") throw new LiveError("no_poules", "Only poules + knock-out has a knock-out stage");
  if (t.matches.some((m) => m.bracket !== "poule")) throw new LiveError("started", "The knock-out has already started");
  if (t.matches.some((m) => m.bracket === "poule" && m.status !== "confirmed")) throw new LiveError("poules_open", "Every poule match needs a confirmed result first");

  const ranked = standingsFor(core).map((p) => ({ label: p.label, ranked: p.standings.map((s) => s.id) }));
  const start = knockoutFirstRound(ranked, t.teamsThrough);
  let first: [string | null, string | null][];
  if (start.kind === "pairs") first = start.pairs.map(([x, y]) => [x.id, y.id]);
  else {
    let size = 1;
    while (size < start.seeds.length) size *= 2;
    const order = (n: number): number[] => (n === 1 ? [1] : order(n / 2).flatMap((s) => [s, n + 1 - s]));
    const seat = (s: number) => start.seeds[s - 1]?.id ?? null;
    const o = order(size);
    first = Array.from({ length: size / 2 }, (_, i) => [seat(o[2 * i]), seat(o[2 * i + 1])]);
  }

  const rounds = Math.log2(first.length) + 1;
  const ids = new Map<string, string>();
  for (let r = 1; r <= rounds; r++) for (let s = 0; s < first.length / 2 ** (r - 1); s++) ids.set(`${r}:${s}`, randomUUID());
  const thirdId = t.thirdPlace && rounds >= 2 ? randomUUID() : null;
  const queueStart = Math.max(0, ...t.matches.map((m) => m.queuePos ?? 0)) + 1;

  const rows: MatchRow[] = [];
  if (thirdId) rows.push({ id: thirdId, tournamentId, bracket: "third_place", round: rounds, slot: 0 });
  for (let r = rounds; r >= 1; r--) {
    const count = first.length / 2 ** (r - 1);
    for (let s = 0; s < count; s++) {
      const [a, b] = r === 1 ? first[s] : [null, null];
      const bye = r === 1 && (!a || !b) ? (a ?? b) : null;
      rows.push({
        id: ids.get(`${r}:${s}`)!,
        tournamentId,
        bracket: "winners",
        round: r,
        slot: s,
        entrantAId: a,
        entrantBId: b,
        winnerEntrantId: bye,
        status: bye ? "confirmed" : "queued",
        queuePos: r === 1 && !bye ? queueStart + s : null,
        winnerNextMatchId: r < rounds ? ids.get(`${r + 1}:${Math.floor(s / 2)}`)! : null,
        winnerNextSlot: r < rounds ? (s % 2 === 0 ? "a" : "b") : null,
        loserNextMatchId: thirdId && r === rounds - 1 ? thirdId : null,
        loserNextSlot: thirdId && r === rounds - 1 ? (s % 2 === 0 ? "a" : "b") : null,
      });
    }
  }
  await runAtomic((x) => rows.map((m) => x.insert(tournamentMatches).values(m)));
  for (const m of rows.filter((r) => r.winnerEntrantId)) await propagateMatchResult(m.id!);
  // Later rounds get their queue spot once both teams are known.
  await queueReadyKnockout(tournamentId);
}

/** Gives knock-out matches whose teams are both known a place in the queue. */
export async function queueReadyKnockout(tournamentId: string): Promise<void> {
  const ms = await db.query.tournamentMatches.findMany({ where: eq(tournamentMatches.tournamentId, tournamentId) });
  let pos = Math.max(0, ...ms.map((m) => m.queuePos ?? 0)) + 1;
  const ready = ms
    .filter((m) => m.bracket !== "poule" && m.status === "queued" && m.queuePos === null && m.entrantAId && m.entrantBId)
    .sort((a, b) => a.round - b.round || (a.bracket === "third_place" ? 0 : 1) - (b.bracket === "third_place" ? 0 : 1) || a.slot - b.slot);
  for (const m of ready) await db.update(tournamentMatches).set({ queuePos: pos++ }).where(eq(tournamentMatches.id, m.id));
}

// ---------------------------------------------------------------------------
// Organisers and following
// ---------------------------------------------------------------------------

export async function setOrganiser(tournamentId: string, userId: string, targetId: string, add: boolean): Promise<void> {
  const core = await requireOrganiser(tournamentId, userId);
  if (add) {
    const [member] = await db
      .select({ userId: groupMembers.userId })
      .from(groupMembers)
      .innerJoin(users, eq(users.id, groupMembers.userId))
      .where(and(eq(groupMembers.groupId, core.t.groupId), eq(groupMembers.userId, targetId), eq(users.isGuest, false)))
      .limit(1);
    if (!member) throw new LiveError("not_member", "Co-organisers must be crew members with an account");
    await db.insert(tournamentOrganisers).values({ tournamentId, userId: targetId, role: "co" }).onConflictDoNothing();
  } else {
    if (core.organisers.find((o) => o.userId === targetId)?.role === "owner") throw new LiveError("owner", "The owner stays organiser");
    await db.delete(tournamentOrganisers).where(and(eq(tournamentOrganisers.tournamentId, tournamentId), eq(tournamentOrganisers.userId, targetId)));
  }
}

export async function setFollow(tournamentId: string, userId: string, entrantId: string, follow: boolean, notify = true): Promise<void> {
  const [e] = await db
    .select({ id: tournamentEntrants.id })
    .from(tournamentEntrants)
    .where(and(eq(tournamentEntrants.id, entrantId), eq(tournamentEntrants.tournamentId, tournamentId)))
    .limit(1);
  if (!e) throw new LiveError("not_found", "Team not found");
  if (!follow) {
    await db.delete(tournamentFollows).where(and(eq(tournamentFollows.userId, userId), eq(tournamentFollows.entrantId, entrantId)));
    return;
  }
  await db
    .insert(tournamentFollows)
    .values({ userId, entrantId, notify })
    .onConflictDoUpdate({ target: [tournamentFollows.userId, tournamentFollows.entrantId], set: { notify } });
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

/** TAdminResults "Export CSV": one row per decided match. Points only when ranking by points. */
export function resultsCsv(live: TournamentLive): string {
  const team = new Map(live.teams.map((t) => [t.id, t.label]));
  const poule = new Map(live.poules.map((p) => [p.id, p.label]));
  const byPoints = live.settings.rankBy === "points";
  const esc = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const head = ["Mat", "Poule", "Winner", "Loser", "Mamas winner", "Mamas loser", ...(byPoints ? ["Points winner", "Points loser"] : []), "Entered by", "Time", "Status"];
  const rows = live.matches
    .filter((m) => m.winner && m.a && m.b)
    .map((m) => {
      const aWon = m.winner === m.a;
      const [w, l] = aWon ? [m.a!, m.b!] : [m.b!, m.a!];
      const [mw, ml] = aWon ? [m.mamasA, m.mamasB] : [m.mamasB, m.mamasA];
      return [
        m.mat ?? "",
        m.pouleId ? (poule.get(m.pouleId) ?? "") : m.bracket,
        team.get(w) ?? "",
        team.get(l) ?? "",
        mw,
        ml,
        ...(byPoints ? [matchPoints(live.settings, true, mw), matchPoints(live.settings, false, ml)] : []),
        m.enteredBy?.name ?? "",
        m.endedAt ?? "",
        m.editedBy ? `edited by ${m.editedBy}` : m.status,
      ];
    });
  return [head, ...rows].map((r) => r.map(esc).join(",")).join("\n") + "\n";
}
