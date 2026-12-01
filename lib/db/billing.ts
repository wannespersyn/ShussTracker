/**
 * Crew Pro billing state
 *
 * Writes what Stripe (web) and RevenueCat (App Store / Google Play) report
 * onto the crew: plan, Pro end date and where it comes from. Founding crews
 * keep their free Pro until FOUNDING_UNTIL even if a subscription ends.
 *
 * Exports: grantCrewPro, endCrewPro, setStripeCustomer, crewBilling
 */
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { groups } from "@/lib/db/schema";
import { FOUNDING_UNTIL } from "@/lib/plan";

export type ProSource = "founding" | "stripe" | "revenuecat" | "gift";

export async function crewBilling(groupId: string) {
  return db.query.groups.findFirst({
    where: eq(groups.id, groupId),
    columns: { id: true, name: true, plan: true, proUntil: true, proSource: true, stripeCustomerId: true, stripeSubscriptionId: true, createdBy: true },
  });
}

/** Pro until `until` (a paid period end, or a gift's end date). */
export async function grantCrewPro(
  groupId: string,
  input: { source: Exclude<ProSource, "founding">; until: Date | null; stripeCustomerId?: string; stripeSubscriptionId?: string },
) {
  const crew = await crewBilling(groupId);
  if (!crew) return;
  // A founding crew that subscribes keeps at least its free period.
  const floor = crew.plan === "founding" ? FOUNDING_UNTIL : null;
  const until = input.until && floor && floor > input.until ? floor : input.until;
  await db
    .update(groups)
    .set({
      plan: crew.plan === "founding" ? "founding" : "pro",
      proUntil: until,
      proSource: input.source,
      ...(input.stripeCustomerId ? { stripeCustomerId: input.stripeCustomerId } : {}),
      ...(input.stripeSubscriptionId ? { stripeSubscriptionId: input.stripeSubscriptionId } : {}),
    })
    .where(eq(groups.id, groupId));
}

/** A subscription from `source` ended. Other sources (or the founding
 * period) are left alone. */
export async function endCrewPro(groupId: string, source: Exclude<ProSource, "founding">) {
  const crew = await crewBilling(groupId);
  if (!crew || crew.proSource !== source) return;
  const founding = crew.plan === "founding" && FOUNDING_UNTIL.getTime() > Date.now();
  await db
    .update(groups)
    .set(
      founding
        ? { proUntil: FOUNDING_UNTIL, proSource: "founding", stripeSubscriptionId: null }
        : { plan: crew.plan === "founding" ? "founding" : "free", proUntil: crew.plan === "founding" ? FOUNDING_UNTIL : null, proSource: null, stripeSubscriptionId: null },
    )
    .where(eq(groups.id, groupId));
}

export async function setStripeCustomer(groupId: string, customerId: string) {
  await db.update(groups).set({ stripeCustomerId: customerId }).where(eq(groups.id, groupId));
}
