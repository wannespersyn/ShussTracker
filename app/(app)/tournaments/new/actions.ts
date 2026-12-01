/**
 * New tournament actions
 *
 * Creates a bracket / round-robin tournament for a crew (members only,
 * Crew Pro) and opens it.
 */
"use server";

import { redirect } from "next/navigation";
import { requireUserId, requireGroupMember } from "@/lib/db/authz";
import { createTournament, type TournamentFormat } from "@/lib/db/tournaments";
import { requireCrewPro } from "@/lib/db/pro";

export type CreateTournamentInput = {
  groupId: string;
  name: string;
  format: TournamentFormat;
  entrantPairs: [string, string][];
};

export async function createTournamentAction(input: CreateTournamentInput) {
  const userId = await requireUserId();
  await requireGroupMember(userId, input.groupId);
  await requireCrewPro(input.groupId, "tournaments");

  const tournamentId = await createTournament(
    input.groupId,
    userId,
    input.name,
    input.entrantPairs,
    input.format,
  );
  redirect(`/tournaments/${tournamentId}`);
}
