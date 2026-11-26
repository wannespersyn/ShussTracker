/**
 * Tournament page actions
 *
 * Deleting a tournament (crew owner / app admin): the tournament and every
 * game played in it. Rules live in lib/services/tournaments.ts.
 */
"use server";

import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/db/authz";
import { invalidateCrew } from "@/lib/cache-tags";
import { deleteTournamentAs } from "@/lib/services/tournaments";

export async function deleteTournamentAction(tournamentId: string) {
  const userId = await requireUserId();
  const { groupId } = await deleteTournamentAs(tournamentId, userId);
  invalidateCrew(groupId);
  redirect(`/crews/${groupId}/tournaments`);
}
