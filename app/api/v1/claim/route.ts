/**
 * POST /api/v1/claim
 *
 * `{ code }` claims a guest's games: every game the guest played moves to
 * the signed-in account and the guest row disappears (lib/db/guests.ts).
 *
 * GET /api/v1/claim?code= previews the guest behind a code before claiming:
 * `{ guest: { name, crew, games, elo } }` (their first crew), or 404.
 */
import { ApiError, api, notFound, readJson, str } from "@/lib/api/http";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { groupMembers } from "@/lib/db/schema";
import { getCrew, getCrewInsights } from "@/lib/db/crew-insights";
import { requireApiUser } from "@/lib/api/session";
import { claimGuest, findGuestByClaimCode } from "@/lib/db/guests";
import { expireAllCrews } from "@/lib/cache-tags";
import { getT } from "@/lib/i18n/server";

export const POST = api(async (req) => {
  const userId = await requireApiUser(req);
  const code = str(await readJson(req), "code", 20);
  const [guest, t] = await Promise.all([findGuestByClaimCode(code), getT()]);
  if (!guest) throw new ApiError(400, "invalid_code", t.errors.claimNoMatch);
  if (guest.id === userId) throw new ApiError(400, "already_you", t.errors.claimSelf);
  await claimGuest(guest.id, userId);
  expireAllCrews();
});

export const GET = api(async (req) => {
  await requireApiUser(req);
  const guest = await findGuestByClaimCode(new URL(req.url).searchParams.get("code") ?? "");
  if (!guest) throw notFound();
  const [membership] = await db.select().from(groupMembers).where(eq(groupMembers.userId, guest.id)).limit(1);
  const crew = membership ? await getCrew(membership.groupId) : null;
  const me = crew ? (await getCrewInsights(crew.id)).players.find((p) => p.userId === guest.id) : undefined;
  return { guest: { name: guest.name ?? "", crew: crew?.name ?? null, games: me?.games ?? 0, elo: me?.elo ?? null } };
});
