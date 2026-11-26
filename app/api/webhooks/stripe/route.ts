/**
 * POST /api/webhooks/stripe
 *
 * Stripe → Crew Pro. Keeps a crew's Pro in step with its web subscription:
 * checkout done / subscription updated or renewed → Pro until the paid
 * period ends; subscription deleted or no longer active → Pro ends (founding
 * crews fall back to their free period). The crew id travels in the
 * subscription's metadata (set at checkout).
 *
 * Env: STRIPE_WEBHOOK_SECRET (signature check), STRIPE_SECRET_KEY.
 * Events to send: checkout.session.completed, customer.subscription.updated,
 * customer.subscription.deleted, invoice.paid.
 */
import { getSubscription, verifyStripeSignature, type StripeSubscription } from "@/lib/billing/stripe";
import { endCrewPro, grantCrewPro } from "@/lib/db/billing";
import { expireCrew } from "@/lib/cache-tags";

type StripeEvent = { type: string; data: { object: Record<string, unknown> } };

const periodEnd = (s: StripeSubscription) => s.current_period_end ?? s.items?.data[0]?.current_period_end;

async function apply(sub: StripeSubscription) {
  const crewId = sub.metadata?.crewId;
  if (!crewId) return;
  const end = periodEnd(sub);
  if ((sub.status === "active" || sub.status === "trialing" || sub.status === "past_due") && end) {
    await grantCrewPro(crewId, { source: "stripe", until: new Date(end * 1000), stripeCustomerId: sub.customer, stripeSubscriptionId: sub.id });
  } else if (sub.status === "canceled" || sub.status === "unpaid" || sub.status === "incomplete_expired") {
    await endCrewPro(crewId, "stripe");
  }
  expireCrew(crewId);
}

export async function POST(req: Request): Promise<Response> {
  const payload = await req.text();
  if (!verifyStripeSignature(payload, req.headers.get("stripe-signature"))) return new Response("Bad signature", { status: 400 });
  const event = JSON.parse(payload) as StripeEvent;
  const obj = event.data.object;

  switch (event.type) {
    case "checkout.session.completed":
      if (typeof obj.subscription === "string") await apply(await getSubscription(obj.subscription));
      break;
    case "invoice.paid": {
      const sub = (obj.subscription ?? (obj.parent as { subscription_details?: { subscription?: string } } | undefined)?.subscription_details?.subscription) as string | undefined;
      if (typeof sub === "string") await apply(await getSubscription(sub));
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await apply(obj as unknown as StripeSubscription);
      break;
  }
  return Response.json({ received: true });
}
