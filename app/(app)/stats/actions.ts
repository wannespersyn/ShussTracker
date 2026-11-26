/**
 * Stats page actions
 *
 * Saves the signed-in player's stats layout (screens and blocks). The input
 * is untrusted JSON from the editor; it's validated before it's stored.
 * Own screens are Crew Pro.
 */
"use server";

import { requireUserId } from "@/lib/db/authz";
import { saveStatsLayout } from "@/lib/db/stats-layout";
import { userHasPro } from "@/lib/db/pro";

export async function saveStatsLayoutAction(layout: unknown): Promise<boolean> {
  const userId = await requireUserId();
  if (!(await userHasPro(userId))) return false;
  return saveStatsLayout(userId, layout);
}
