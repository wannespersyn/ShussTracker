/**
 * Manage crew actions
 *
 * Crew-admin server actions for the manage-crew screen: rename, invite code,
 * members, game rules, leaderboard settings and deleting the crew.
 */
"use server";

import { invalidateCrew } from "@/lib/cache-tags";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUserId, requireGroupAdmin } from "@/lib/db/authz";
import { renameCrew, regenerateInviteCode, removeCrewMember, deleteCrew, setCrewBoard, setCrewRules } from "@/lib/db/crews";
import { crewAdminIds, getCrewRole } from "@/lib/db/crew-roles";
import type { Ruleset } from "@/lib/rules";
import type { BoardSettings } from "@/lib/board";

export async function renameCrewAction(groupId: string, formData: FormData) {
  const userId = await requireUserId();
  await requireGroupAdmin(userId, groupId);

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Give your crew a name");

  await renameCrew(groupId, name);
  invalidateCrew(groupId);
  revalidatePath(`/crews/${groupId}`);
  revalidatePath(`/crews/${groupId}/manage`);
}

export async function regenerateInviteCodeAction(groupId: string) {
  const userId = await requireUserId();
  await requireGroupAdmin(userId, groupId);

  await regenerateInviteCode(groupId);
  revalidatePath(`/crews/${groupId}`);
  revalidatePath(`/crews/${groupId}/manage`);
}

export async function removeCrewMemberAction(groupId: string, memberUserId: string) {
  const userId = await requireUserId();
  await requireGroupAdmin(userId, groupId);
  if (memberUserId === userId || (await getCrewRole(groupId, memberUserId)) === "owner") throw new Error("Can't remove this player");

  await removeCrewMember(groupId, memberUserId);
  invalidateCrew(groupId);
  revalidatePath(`/crews/${groupId}/manage`);
  revalidatePath(`/crews/${groupId}`);
}

export async function deleteCrewAction(groupId: string) {
  const userId = await requireUserId();
  await requireGroupAdmin(userId, groupId);
  if ((await crewAdminIds(groupId)).some((id) => id !== userId)) throw new Error("Only the last admin can delete the crew");

  await deleteCrew(groupId);
  invalidateCrew(groupId);
  redirect("/crews");
}

/** Game, theme and house rules. Crew admins only; invalid values fall back to the game's defaults. */
export async function setCrewRulesAction(groupId: string, rules: Ruleset) {
  const userId = await requireUserId();
  await requireGroupAdmin(userId, groupId);

  await setCrewRules(groupId, rules);
  invalidateCrew(groupId);
  revalidatePath("/", "layout");
}

/** Leaderboard sort, minimum games for win rate and the Christmas look. Crew admins only. */
export async function setCrewBoardAction(groupId: string, board: BoardSettings): Promise<BoardSettings> {
  const userId = await requireUserId();
  await requireGroupAdmin(userId, groupId);

  const saved = await setCrewBoard(groupId, board);
  invalidateCrew(groupId);
  revalidatePath("/", "layout");
  return saved;
}
