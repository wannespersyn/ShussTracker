/**
 * Organiser actions (laptop admin)
 *
 * Server actions behind the buttons of /organise/[tournamentId]/*: call
 * next, pause, breaks, queue order, results (enter / confirm / reject /
 * edit), settings, teams (add, shuffle, name, poule), the knock-out and
 * co-organisers.
 * Rules and permissions live in lib/db/tournament-live.ts; a refused action
 * returns `{ error }` for the button to show. Every action refreshes the page.
 */
"use server";

import { refresh } from "next/cache";
import { requireUserId } from "@/lib/db/authz";
import { invalidateCrew } from "@/lib/cache-tags";
import * as live from "@/lib/db/tournament-live";
import { parseSettingsPatch, SettingsError } from "@/lib/tournament/settings";
import type { ActionResult } from "@/components/organise/ActionButton";

async function run(fn: (userId: string) => Promise<unknown>, groupId?: string): Promise<ActionResult> {
  const userId = await requireUserId();
  try {
    await fn(userId);
  } catch (e) {
    if (e instanceof live.LiveError || e instanceof SettingsError) return { error: e.message };
    throw e;
  }
  if (groupId) invalidateCrew(groupId);
  refresh();
}

export async function callNextAction(tournamentId: string, mat?: number) {
  return run((u) => live.callNext(tournamentId, u, mat));
}

export async function setPausedAction(tournamentId: string, paused: boolean) {
  return run((u) => live.setPaused(tournamentId, u, paused));
}

export async function addBreakAction(tournamentId: string, minutes: number) {
  return run((u) => live.addBreak(tournamentId, u, new Date(), minutes));
}

export async function reorderQueueAction(tournamentId: string, matchIds: string[]) {
  return run((u) => live.reorderQueue(tournamentId, u, matchIds));
}

export type ResultForm = { winnerEntrantId: string; mamasA: number; mamasB: number };

export async function enterResultAction(tournamentId: string, groupId: string, matchId: string, r: ResultForm) {
  return run((u) => live.enterResult(tournamentId, matchId, u, r), groupId);
}

export async function editResultAction(tournamentId: string, groupId: string, matchId: string, r: ResultForm) {
  return run((u) => live.editResult(tournamentId, matchId, u, r), groupId);
}

export async function confirmResultAction(tournamentId: string, groupId: string, matchId: string) {
  return run((u) => live.confirmResult(tournamentId, matchId, u), groupId);
}

export async function rejectResultAction(tournamentId: string, groupId: string, matchId: string) {
  return run((u) => live.rejectResult(tournamentId, matchId, u), groupId);
}

/** Settings page "Save changes": any subset of the settings. */
export async function saveSettingsAction(tournamentId: string, body: Record<string, unknown>) {
  return run((u) => live.updateSettings(tournamentId, u, parseSettingsPatch(body)));
}

export async function renameTeamAction(tournamentId: string, entrantId: string, name: string | null) {
  return run((u) => live.updateEntrant(tournamentId, entrantId, u, { name }));
}

export async function moveTeamAction(tournamentId: string, entrantId: string, pouleId: string) {
  return run((u) => live.updateEntrant(tournamentId, entrantId, u, { pouleId }));
}

export async function startKnockoutAction(tournamentId: string) {
  return run((u) => live.startKnockout(tournamentId, u));
}

export async function setOrganiserAction(tournamentId: string, targetId: string, add: boolean) {
  return run((u) => live.setOrganiser(tournamentId, u, targetId, add));
}

export async function addTeamAction(tournamentId: string, players: [string, string], name: string | null) {
  return run((u) => live.addTeam(tournamentId, u, { players, name }));
}

export async function shuffleTeamsAction(tournamentId: string) {
  return run((u) => live.shuffleTeams(tournamentId, u));
}
