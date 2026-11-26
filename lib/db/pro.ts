/**
 * Crew Pro checks
 *
 * Server-side gates for Pro features (lib/plan.ts): is this crew Pro, does
 * this player have Pro through any of their crews, and a 402 error the API
 * and server actions throw when a free crew tries a Pro feature.
 *
 * Exports: ProRequiredError, crewIsPro, requireCrewPro, userHasPro,
 *          crewMemberCount, requireRoomForMember
 */
import { cache } from "react";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { groupMembers, groups } from "@/lib/db/schema";
import { ApiError } from "@/lib/api/http";
import { FREE_MAX_PLAYERS, isPro, proGatesOn, type ProFeature } from "@/lib/plan";
import { getUserCrews } from "@/lib/db/crew-insights";

export class ProRequiredError extends ApiError {
  constructor(public feature: ProFeature) {
    super(402, "pro_required", `Crew Pro needed: ${feature}`);
    this.name = "ProRequiredError";
  }
}

/** True when the crew has Pro now (or the gates are off). */
export const crewIsPro = cache(async (groupId: string | null | undefined): Promise<boolean> => {
  if (!proGatesOn()) return true;
  if (!groupId) return false;
  const crew = await db.query.groups.findFirst({ where: eq(groups.id, groupId), columns: { plan: true, proUntil: true } });
  return !!crew && isPro(crew);
});

export async function requireCrewPro(groupId: string | null | undefined, feature: ProFeature) {
  if (!(await crewIsPro(groupId))) throw new ProRequiredError(feature);
}

/** Player-level Pro (stats screens, head-to-head): any of their crews is Pro. */
export const userHasPro = cache(async (userId: string): Promise<boolean> => {
  if (!proGatesOn()) return true;
  const crews = await getUserCrews(userId);
  const flags = await Promise.all(crews.map((c) => crewIsPro(c.id)));
  return flags.some(Boolean);
});

export async function crewMemberCount(groupId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(groupMembers).where(eq(groupMembers.groupId, groupId));
  return row?.n ?? 0;
}

/** A free crew stops at FREE_MAX_PLAYERS members (guests included). */
export async function requireRoomForMember(groupId: string) {
  if (await crewIsPro(groupId)) return;
  if ((await crewMemberCount(groupId)) >= FREE_MAX_PLAYERS) throw new ProRequiredError("bigCrew");
}
