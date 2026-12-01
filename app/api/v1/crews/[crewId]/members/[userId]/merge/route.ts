/**
 * POST /api/v1/crews/[crewId]/members/[userId]/merge
 *
 * Crew admins only: `{ into }` merges the guest `userId` into the account of
 * crew member `into`. All the guest's games and tournament entries move to
 * that account and the guest disappears — the same as claiming the guest
 * with its code (lib/db/guests.ts claimGuest). 400 unless `userId` is a
 * guest and `into` a real account, both in this crew.
 */
import { eq } from "drizzle-orm";
import { api, badRequest, notFound, readJson, str } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireGroupAdmin } from "@/lib/db/authz";
import { getCrewRole } from "@/lib/db/crew-roles";
import { claimGuest } from "@/lib/db/guests";
import { expireAllCrews } from "@/lib/cache-tags";

type Ctx = { params: Promise<{ crewId: string; userId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const adminId = await requireApiUser(req);
  const { crewId, userId: guestId } = await params;
  await requireGroupAdmin(adminId, crewId);
  const into = str(await readJson(req), "into", 60);
  if (into === guestId) throw badRequest("Pick another player");
  const [guestRole, intoRole, guest, account] = await Promise.all([
    getCrewRole(crewId, guestId),
    getCrewRole(crewId, into),
    db.query.users.findFirst({ where: eq(users.id, guestId), columns: { isGuest: true, claimToken: true } }),
    db.query.users.findFirst({ where: eq(users.id, into), columns: { isGuest: true } }),
  ]);
  if (!guestRole || !intoRole) throw notFound();
  if (!guest?.isGuest || !guest.claimToken) throw badRequest("Only a guest can be merged");
  if (!account || account.isGuest) throw badRequest("Merge into a player with an account");
  await claimGuest(guestId, into);
  // The guest may have played in other crews too: their history moves everywhere.
  expireAllCrews();
});
