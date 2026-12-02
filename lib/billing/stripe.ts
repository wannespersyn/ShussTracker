/**
 * Stripe (web billing for Crew Pro)
 *
 * A small client for the three Stripe calls Crew Pro needs — Checkout for a
 * new subscription, the Billing Portal to manage it, and webhook signature
 * checks — over Stripe's REST API, so no SDK is needed.
 *
 * Exports: stripeConfigured, createCheckoutSession, createPortalSession,
 *          verifyStripeSignature, getSubscription, StripeSubscription
 * Env: STRIPE_SECRET_KEY, STRIPE_PRICE_ID (the 3-month Crew Pro price),
 *      STRIPE_WEBHOOK_SECRET.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.stripe.com/v1";

export function stripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_PRICE_ID;
}

/** Stripe wants form encoding with bracketed keys for nested values. */
function form(params: Record<string, string | number | undefined>): string {
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) body.append(k, String(v));
  return body.toString();
}

async function stripe<T>(path: string, method: "GET" | "POST", params?: Record<string, string | number | undefined>): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: method === "POST" && params ? form(params) : undefined,
    cache: "no-store",
  });
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(`Stripe ${path}: ${json.error?.message ?? res.status}`);
  return json;
}

/** Checkout for one crew's Crew Pro subscription; returns the URL to send the owner to. */
export async function createCheckoutSession(input: {
  crewId: string;
  customerId: string | null;
  email: string | null;
  successUrl: string;
  cancelUrl: string;
  locale: "nl" | "en" | "de";
}): Promise<string> {
  const session = await stripe<{ url: string }>("/checkout/sessions", "POST", {
    mode: "subscription",
    "line_items[0][price]": process.env.STRIPE_PRICE_ID,
    "line_items[0][quantity]": 1,
    client_reference_id: input.crewId,
    "metadata[crewId]": input.crewId,
    "subscription_data[metadata][crewId]": input.crewId,
    customer: input.customerId ?? undefined,
    customer_email: input.customerId ? undefined : (input.email ?? undefined),
    allow_promotion_codes: "true",
    locale: input.locale,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
  });
  return session.url;
}

/** The Billing Portal (cancel, change card, invoices) for a crew's customer. */
export async function createPortalSession(customerId: string, returnUrl: string): Promise<string> {
  const session = await stripe<{ url: string }>("/billing_portal/sessions", "POST", { customer: customerId, return_url: returnUrl });
  return session.url;
}

export type StripeSubscription = {
  id: string;
  customer: string;
  status: string;
  metadata: { crewId?: string };
  /** Seconds since epoch; on the subscription (older API) or its first item. */
  current_period_end?: number;
  items?: { data: { current_period_end?: number }[] };
};

export async function getSubscription(id: string): Promise<StripeSubscription> {
  return stripe<StripeSubscription>(`/subscriptions/${encodeURIComponent(id)}`, "GET");
}

/** Checks the Stripe-Signature header (v1 HMAC-SHA256, 5 minutes tolerance). */
export function verifyStripeSignature(payload: string, header: string | null, now = Date.now()): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  const given = header
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));
  return given.some((sig) => sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected)));
}
