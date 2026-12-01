/**
 * /api/v1/crews/[crewId]/members/[userId]
 *
 * Crew admins only (owner, admins, app admins — lib/db/crew-roles.ts).
 *
 * PATCH  → `{ role: "admin" | "member" }` makes a member admin or takes it
 *          away. Guests can't be admin (400); the owner always stays admin
 *          (409 `owner_stays_admin`).
 * DELETE → removes a player from the crew; their games stay. An unclaimed
 *          guest who never played is deleted entirely (removeGuestPlayer).
 *          Nobody can remove the owner (409); you leave via …/leave instead
 *          of removing yourself (409).
 */
import { eq } from "drizzle-orm";
import { ApiError, api, badRequest, notFound, readJson } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireGroupAdmin } from "@/lib/db/authz";
import { getCrewRole, setCrewMemberRole } from "@/lib/db/crew-roles";
import { removeCrewMember } from "@/lib/db/crews";
import { removeGuestPlayer } from "@/lib/db/guests";
import { expireCrew } from "@/lib/cache-tags";

type Ctx = { params: Promise<{ crewId: string; userId: string }> };

async function target(crewId: string, userId: string) {
  const role = await getCrewRole(crewId, userId);
  if (!role) throw notFound();
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { isGuest: true, claimToken: true } });
  return { role, isGuest: !!user?.isGuest, claimToken: user?.claimToken ?? null };
}

export const PATCH = api<Ctx>(async (req, { params }) => {
  const adminId = await requireApiUser(req);
  const { crewId, userId } = await params;
  await requireGroupAdmin(adminId, crewId);
  const body = await readJson(req);
  if (body.role !== "admin" && body.role !== "member") throw badRequest('"role" must be "admin" or "member"');
  const t = await target(crewId, userId);
  if (t.role === "owner") throw new ApiError(409, "owner_stays_admin", "The owner always stays admin");
  if (t.isGuest && body.role === "admin") throw badRequest("A guest can't be admin");
  await setCrewMemberRole(crewId, userId, body.role);
  expireCrew(crewId);
});

export const DELETE = api<Ctx>(async (req, { params }) => {
  const adminId = await requireApiUser(req);
  const { crewId, userId } = await params;
  await requireGroupAdmin(adminId, crewId);
  if (userId === adminId) throw new ApiError(409, "use_leave", "Leave the crew instead of removing yourself");
  const t = await target(crewId, userId);
  if (t.role === "owner") throw new ApiError(409, "owner_cannot_be_removed", "The owner can't be removed");
  if (t.isGuest && t.claimToken) await removeGuestPlayer(crewId, userId);
  else await removeCrewMember(crewId, userId);
  expireCrew(crewId);
});
