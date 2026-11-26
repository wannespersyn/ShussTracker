/**
 * POST /api/webhooks/revenuecat
 *
 * RevenueCat → Crew Pro, for subscriptions bought in the iOS / Android app.
 * The app buys Pro for one crew by logging in to RevenueCat as
 * `crew_<crewId>`, so every event names the crew. Purchases and renewals
 * set Pro until the expiration date; an expiration ends it (founding crews
 * fall back to their free period). Cancelling keeps Pro until it expires.
 *
 * Env: REVENUECAT_WEBHOOK_SECRET (sent by RevenueCat as the Authorization
 * header value).
 */
import { timingSafeEqual } from "node:crypto";
import { endCrewPro, grantCrewPro } from "@/lib/db/billing";
import { expireCrew } from "@/lib/cache-tags";

type RcEvent = { type: string; app_user_id?: string; original_app_user_id?: string; aliases?: string[]; expiration_at_ms?: number | null };

const GRANT = new Set(["INITIAL_PURCHASE", "RENEWAL", "PRODUCT_CHANGE", "UNCANCELLATION", "NON_RENEWING_PURCHASE", "SUBSCRIPTION_EXTENDED", "TEMPORARY_ENTITLEMENT_GRANT"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function authorized(header: string | null): boolean {
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const given = header.replace(/^Bearer\s+/i, "");
  return given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

/** The crew id from `crew_<uuid>` in any of the event's user ids. */
function crewOf(e: RcEvent): string | null {
  for (const id of [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])]) {
    const m = id && /^crew_(.+)$/.exec(id);
    if (m && UUID.test(m[1])) return m[1];
  }
  return null;
}

export async function POST(req: Request): Promise<Response> {
  if (!authorized(req.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const { event } = (await req.json()) as { event?: RcEvent };
  const crewId = event && crewOf(event);
  if (!event || !crewId) return Response.json({ ignored: true });

  if (GRANT.has(event.type)) {
    await grantCrewPro(crewId, { source: "revenuecat", until: event.expiration_at_ms ? new Date(event.expiration_at_ms) : null });
  } else if (event.type === "EXPIRATION") {
    await endCrewPro(crewId, "revenuecat");
  }
  expireCrew(crewId);
  return Response.json({ received: true });
}
