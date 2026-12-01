/**
 * Crew Pro actions
 *
 * Owner-only: start a Stripe Checkout for the crew's Crew Pro, or open the
 * Stripe Billing Portal to manage (cancel, card, invoices) it.
 */
"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireGroupOwner, requireUserId } from "@/lib/db/authz";
import { createCheckoutSession, createPortalSession, stripeConfigured } from "@/lib/billing/stripe";
import { crewBilling } from "@/lib/db/billing";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { getLocale } from "@/lib/i18n/server";

async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "shussapp.vercel.app"}`;
}

export async function startCheckoutAction(crewId: string) {
  const userId = await requireUserId();
  await requireGroupOwner(userId, crewId);
  if (!stripeConfigured()) throw new Error("Billing is not configured");
  const [crew, me, base, locale] = await Promise.all([
    crewBilling(crewId),
    db.query.users.findFirst({ where: eq(users.id, userId), columns: { email: true } }),
    origin(),
    getLocale(),
  ]);
  const url = await createCheckoutSession({
    crewId,
    customerId: crew?.stripeCustomerId ?? null,
    email: me?.email ?? null,
    successUrl: `${base}/crews/${crewId}/pro?status=success`,
    cancelUrl: `${base}/crews/${crewId}/pro?status=canceled`,
    locale: locale === "nl" ? "nl" : "en",
  });
  redirect(url);
}

export async function openBillingPortalAction(crewId: string) {
  const userId = await requireUserId();
  await requireGroupOwner(userId, crewId);
  const crew = await crewBilling(crewId);
  if (!crew?.stripeCustomerId) throw new Error("No subscription");
  redirect(await createPortalSession(crew.stripeCustomerId, `${await origin()}/crews/${crewId}/pro`));
}
