/**
 * Result entry and confirmation rules
 *
 * Who may enter a match result, whether it still needs the other team's
 * confirmation, who may confirm it, and when an organiser has to decide
 * ("Not confirmed in 10 minutes? An organiser decides.").
 *
 * Exports: canEnterResult, needsConfirmation, canConfirmResult, isOverdue,
 *          CONFIRM_TIMEOUT_MS, ScoreEntry, Actor, MatchSides
 * Notes: guests have no account, so they never act themselves; organisers
 *        can always enter or edit a result.
 */

export type ScoreEntry = "organisers" | "players" | "everyone";

export type Actor = { userId: string; isOrganiser: boolean; isGuest?: boolean; inTournament: boolean };
/** Player ids of both teams of one match. */
export type MatchSides = { a: string[]; b: string[] };

export const CONFIRM_TIMEOUT_MS = 10 * 60 * 1000;

const sideOf = (m: MatchSides, userId: string): "a" | "b" | null => (m.a.includes(userId) ? "a" : m.b.includes(userId) ? "b" : null);

export function canEnterResult(mode: ScoreEntry, who: Actor, match: MatchSides): boolean {
  if (who.isOrganiser) return true;
  if (who.isGuest) return false;
  if (mode === "everyone") return who.inTournament;
  if (mode === "players") return sideOf(match, who.userId) !== null;
  return false;
}

/** Only "players in the match" needs a second team; organisers' results count at once. */
export function needsConfirmation(mode: ScoreEntry, enteredBy: Actor): boolean {
  return mode === "players" && !enteredBy.isOrganiser;
}

/** The other team confirms; an organiser can always settle it. */
export function canConfirmResult(who: Actor, match: MatchSides, enteredByUserId: string): boolean {
  if (who.isOrganiser) return true;
  if (who.isGuest) return false;
  const mine = sideOf(match, who.userId);
  const theirs = sideOf(match, enteredByUserId);
  return mine !== null && theirs !== null && mine !== theirs;
}

/** Entered but still not confirmed after 10 minutes → shows up for the organiser. */
export function isOverdue(enteredAt: number, now: number): boolean {
  return now - enteredAt >= CONFIRM_TIMEOUT_MS;
}
