/**
 * Live tournament types (shared)
 *
 * The shape of GET /api/v1/tournaments/{id}/live — the website's
 * TournamentLive from lib/db/tournament-live.ts, without the database code.
 * Settings, mat plan and standings types come from the pure lib/tournament/*.
 *
 * Exports: TournamentLive, LiveTeam, LiveMatch, LivePoule, LivePlayer
 */
import type { MatchStatus, MatPlan } from "@shared/tournament/planner";
import type { TournamentSettings } from "@shared/tournament/settings";
import type { PouleStanding } from "@shared/tournament/standings";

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
  startedAt: string | null;
  endedAt: string | null;
  enteredBy: { id: string; name: string } | null;
  confirmedBy: string | null;
  overdue: boolean;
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
