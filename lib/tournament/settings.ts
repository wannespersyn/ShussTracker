/**
 * Tournament settings
 *
 * The organiser's settings for a v2 tournament (TSetup, TSettingsPhone,
 * TAdminSettings): defaults, and validation of a create/PATCH body into a
 * clean patch. Also suggests a poule split for the number of teams and mats.
 *
 * Exports: TournamentSettings, DEFAULT_SETTINGS, parseSettingsPatch,
 *          suggestPoules, SettingsError
 * Notes: unknown keys are ignored; a bad value throws SettingsError (→ 400).
 */
import { parsePouleTiebreaks, type PouleTiebreak } from "./standings";

export type TournamentSettings = {
  mats: number;
  planning: "fixed_rounds" | "next_free_mat";
  pouleCount: number | null;
  teamsThrough: number;
  thirdPlace: boolean;
  finalBestOf: 1 | 3;
  rankBy: "wins" | "points";
  pointsWin: number;
  pointsLoss: number;
  mamaBonus: boolean;
  mamaBonusMax: number;
  tiebreaks: PouleTiebreak[];
  scoreEntry: "organisers" | "players" | "everyone";
  shotLogging: "off" | "optional" | "required";
  teamNames: "off" | "organisers" | "teams";
  rules: { joker: boolean; adFundumAfter: number | null; extraThrowFromBox: boolean } | null;
  timeLimitMin: 20 | 30 | null;
  countsForElo: boolean;
  tvRotateSec: number | null;
  /** Public follow page + QR on the TV (stored as tournament.publicSlug). */
  publicLink: boolean;
};

export const DEFAULT_SETTINGS: TournamentSettings = {
  mats: 1,
  planning: "next_free_mat",
  pouleCount: null,
  teamsThrough: 2,
  thirdPlace: true,
  finalBestOf: 1,
  rankBy: "wins",
  pointsWin: 3,
  pointsLoss: 0,
  mamaBonus: true,
  mamaBonusMax: 2,
  tiebreaks: ["h2h", "mamas", "played"],
  scoreEntry: "players",
  shotLogging: "optional",
  teamNames: "organisers",
  rules: null,
  timeLimitMin: null,
  countsForElo: true,
  tvRotateSec: 20,
  publicLink: true,
};

export class SettingsError extends Error {}

const int = (v: unknown, key: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new SettingsError(`"${key}" must be a whole number from ${min} to ${max}`);
  return v;
};
const bool = (v: unknown, key: string): boolean => {
  if (typeof v !== "boolean") throw new SettingsError(`"${key}" must be true or false`);
  return v;
};
const pick = <T extends string>(v: unknown, key: string, allowed: readonly T[]): T => {
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) throw new SettingsError(`"${key}" must be one of ${allowed.join(", ")}`);
  return v as T;
};

/** Validates the settings keys present in `body`; returns only those. */
export function parseSettingsPatch(body: Record<string, unknown>): Partial<TournamentSettings> {
  const out: Partial<TournamentSettings> = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k) && body[k] !== undefined;
  if (has("mats")) out.mats = int(body.mats, "mats", 1, 20);
  if (has("planning")) out.planning = pick(body.planning, "planning", ["fixed_rounds", "next_free_mat"] as const);
  if (has("pouleCount")) out.pouleCount = body.pouleCount === null ? null : int(body.pouleCount, "pouleCount", 1, 16);
  if (has("teamsThrough")) out.teamsThrough = int(body.teamsThrough, "teamsThrough", 1, 8);
  if (has("thirdPlace")) out.thirdPlace = bool(body.thirdPlace, "thirdPlace");
  if (has("finalBestOf")) out.finalBestOf = pick(String(body.finalBestOf), "finalBestOf", ["1", "3"] as const) === "3" ? 3 : 1;
  if (has("rankBy")) out.rankBy = pick(body.rankBy, "rankBy", ["wins", "points"] as const);
  if (has("pointsWin")) out.pointsWin = int(body.pointsWin, "pointsWin", 0, 20);
  if (has("pointsLoss")) out.pointsLoss = int(body.pointsLoss, "pointsLoss", 0, 20);
  if (has("mamaBonus")) out.mamaBonus = bool(body.mamaBonus, "mamaBonus");
  if (has("mamaBonusMax")) out.mamaBonusMax = int(body.mamaBonusMax, "mamaBonusMax", 0, 10);
  if (has("tiebreaks")) {
    if (!Array.isArray(body.tiebreaks)) throw new SettingsError('"tiebreaks" must be a list');
    out.tiebreaks = parsePouleTiebreaks(body.tiebreaks.filter((x) => typeof x === "string").join(","));
  }
  if (has("scoreEntry")) out.scoreEntry = pick(body.scoreEntry, "scoreEntry", ["organisers", "players", "everyone"] as const);
  if (has("shotLogging")) out.shotLogging = pick(body.shotLogging, "shotLogging", ["off", "optional", "required"] as const);
  if (has("teamNames")) out.teamNames = pick(body.teamNames, "teamNames", ["off", "organisers", "teams"] as const);
  if (has("rules")) {
    const r = body.rules;
    if (r === null) out.rules = null;
    else if (typeof r === "object" && !Array.isArray(r)) {
      const x = r as Record<string, unknown>;
      out.rules = {
        joker: bool(x.joker ?? false, "rules.joker"),
        adFundumAfter: x.adFundumAfter == null ? null : int(x.adFundumAfter, "rules.adFundumAfter", 1, 20),
        extraThrowFromBox: bool(x.extraThrowFromBox ?? false, "rules.extraThrowFromBox"),
      };
    } else throw new SettingsError('"rules" must be an object or null');
  }
  if (has("timeLimitMin")) out.timeLimitMin = body.timeLimitMin === null ? null : pick(String(body.timeLimitMin), "timeLimitMin", ["20", "30"] as const) === "20" ? 20 : 30;
  if (has("countsForElo")) out.countsForElo = bool(body.countsForElo, "countsForElo");
  if (has("publicLink")) out.publicLink = bool(body.publicLink, "publicLink");
  if (has("tvRotateSec")) out.tvRotateSec = body.tvRotateSec === null ? null : int(body.tvRotateSec, "tvRotateSec", 5, 300);
  return out;
}

/** A poule split for `teams` teams: poules of 4–5, as many as keep the mats
 * busy without going over (20 teams on 10 mats → 5 × 4; on 8 mats → 4 × 5). */
export function suggestPoules(teams: number, mats: number): number {
  if (teams < 4) return 1;
  let best = Math.max(1, Math.round(teams / 4));
  let bestScore = -Infinity;
  for (let p = 1; p <= Math.floor(teams / 3); p++) {
    const size = teams / p;
    if (size < 3 || size > 6) continue;
    const small = Math.floor(teams / p);
    const big = small + (teams % p ? 1 : 0);
    const sizes = Array.from({ length: p }, (_, i) => (i < teams % p ? big : small));
    const concurrent = Math.min(
      mats,
      sizes.reduce((s, n) => s + Math.floor(n / 2), 0),
    );
    // Prefer filling the mats, then poules of 4–5, then fewer poules.
    const score = concurrent * 10 - Math.abs(size - 4.5) - p * 0.01;
    if (score > bestScore) [best, bestScore] = [p, score];
  }
  return best;
}
