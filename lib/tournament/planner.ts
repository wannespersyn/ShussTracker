/**
 * Mat planner
 *
 * Decides what goes on which mat. "Next free mat": a match is ready as soon
 * as both its teams are free, and takes a free mat or a mat whose match is
 * done (preferring the mat one of its teams just played on). "Fixed rounds":
 * only matches of the lowest unfinished round are eligible, so everyone
 * waits until the round is done. Also explains why a match waits
 * ("Waits for Mama Mia · Mat 2") and which teams wait for a free opponent.
 *
 * Exports: planMats, MatchStatus, PlanMatch, MatView, QueueItem, MatPlan
 * Data: plain match rows in, a view model out — no DB access.
 * Notes: the match on a mat is the one called there last; a done match keeps
 *        its mat until the organiser presses "Call next".
 */

export type MatchStatus = "queued" | "called" | "playing" | "entered" | "confirmed";

export type PlanMatch = {
  id: string;
  /** Null while the team is not known yet (knock-out: "Winner QF 3"). */
  a: string | null;
  b: string | null;
  status: MatchStatus;
  mat: number | null;
  queuePos: number | null;
  /** When it was sent to its mat (ms); the latest per mat is what's on it. */
  calledAt: number | null;
  round?: number | null;
};

export type MatView = { mat: number; state: "free" | "playing" | "done"; matchId: string | null; nextMatchId: string | null };
export type QueueItem = {
  matchId: string;
  ready: boolean;
  /** Mat it goes to on "Call next" (ready items only). */
  mat: number | null;
  /** Busy or already-placed teams it waits for, with their mat. */
  waitsFor: { team: string | null; mat: number | null }[];
};
export type MatPlan = {
  mats: MatView[];
  queue: QueueItem[];
  /** What "Call next (n)" does: match → mat. */
  callable: { matchId: string; mat: number }[];
  /** Free teams that still have matches but no free opponent right now. */
  waitingForOpponent: string[];
  blocked: "paused" | null;
};

const PLAYING: MatchStatus[] = ["called", "playing"];
const DONE: MatchStatus[] = ["entered", "confirmed"];

export function planMats(matches: PlanMatch[], matCount: number, opts: { planning: "fixed_rounds" | "next_free_mat"; paused?: boolean }): MatPlan {
  // Who is on each mat right now.
  const occupant = new Map<number, PlanMatch>();
  for (const m of matches) {
    if (m.mat === null || m.calledAt === null || m.status === "queued") continue;
    const cur = occupant.get(m.mat);
    if (!cur || (cur.calledAt ?? 0) < m.calledAt) occupant.set(m.mat, m);
  }
  const mats: MatView[] = Array.from({ length: matCount }, (_, i) => {
    const o = occupant.get(i + 1);
    const state = !o ? "free" : PLAYING.includes(o.status) ? "playing" : "done";
    return { mat: i + 1, state, matchId: o?.id ?? null, nextMatchId: null };
  });

  const busy = new Map<string, number>(); // team → mat it's playing on
  for (const m of matches) {
    if (!PLAYING.includes(m.status)) continue;
    for (const t of [m.a, m.b]) if (t) busy.set(t, m.mat ?? 0);
  }

  const queued = matches.filter((m) => m.status === "queued").sort((x, y) => (x.queuePos ?? Infinity) - (y.queuePos ?? Infinity));

  let currentRound: number | null = null;
  if (opts.planning === "fixed_rounds") {
    const open = matches.filter((m) => !DONE.includes(m.status) && m.round != null).map((m) => m.round!);
    currentRound = open.length ? Math.min(...open) : null;
  }

  const reserved = new Map<string, number>(); // team → mat it's about to go to
  const usedMats = new Set<number>();
  const queue: QueueItem[] = [];
  const callable: { matchId: string; mat: number }[] = [];

  const pickMat = (m: PlanMatch): number | null => {
    const open = mats.filter((v) => v.state !== "playing" && !usedMats.has(v.mat));
    const own = open.find((v) => {
      if (v.state !== "done") return false;
      const o = occupant.get(v.mat)!;
      return [o.a, o.b].some((t) => t && (t === m.a || t === m.b));
    });
    return (own ?? open.find((v) => v.state === "free") ?? open[0])?.mat ?? null;
  };

  for (const m of queued) {
    const eligible = !opts.paused && (currentRound === null || m.round === currentRound);
    const waitsFor: QueueItem["waitsFor"] = [];
    for (const t of [m.a, m.b]) {
      if (t === null) waitsFor.push({ team: null, mat: null });
      else if (busy.has(t)) waitsFor.push({ team: t, mat: busy.get(t)! });
      else if (reserved.has(t)) waitsFor.push({ team: t, mat: reserved.get(t)! });
    }
    const mat = eligible && waitsFor.length === 0 ? pickMat(m) : null;
    if (mat !== null) {
      usedMats.add(mat);
      reserved.set(m.a!, mat);
      reserved.set(m.b!, mat);
      mats[mat - 1].nextMatchId = m.id;
      callable.push({ matchId: m.id, mat });
    }
    queue.push({ matchId: m.id, ready: mat !== null, mat, waitsFor });
  }

  const free = (t: string) => !busy.has(t) && !reserved.has(t);
  const waitingForOpponent = [...new Set(queued.flatMap((m) => [m.a, m.b]).filter((t): t is string => t !== null && free(t)))];

  return { mats, queue, callable, waitingForOpponent, blocked: opts.paused ? "paused" : null };
}
