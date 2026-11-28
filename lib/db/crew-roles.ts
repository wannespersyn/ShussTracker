/**
 * Crew roles
 *
 * Who runs a crew. Every member has a role in `group_member.role`: "admin" or
 * "member". The owner (`group.createdBy`) is always an admin and can't be
 * demoted or removed by another admin. Admins rename the crew, set the rules
 * and leaderboard, replace the invite code, make others admin, merge guests
 * into accounts and remove players (their games stay). App admins
 * (lib/admin.ts) count as crew admin everywhere.
 *
 * Imported by lib/db/authz.ts, so it must not import modules that pull in
 * lib/api/http (e.g. lib/db/guests → lib/db/pro): that makes an import cycle.
 */
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { groupMembers, groups, users } from "@/lib/db/schema";
import { isAdminEmail } from "@/lib/admin";

export type CrewRole = "owner" | "admin" | "member";

/** The user's role in the crew ("owner" for the creator), or null if they aren't a member. */
export async function getCrewRole(groupId: string, userId: string): Promise<CrewRole | null> {
  const [row] = await db
    .select({ role: groupMembers.role, createdBy: groups.createdBy })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)))
    .limit(1);
  if (!row) return null;
  if (row.createdBy === userId) return "owner";
  return row.role;
}

export const isAdminRole = (role: CrewRole | null | undefined) => role === "owner" || role === "admin";

/** Crew admin: the owner, an admin, or an app admin. */
export async function isCrewAdmin(groupId: string, userId: string) {
  const [role, me] = await Promise.all([
    getCrewRole(groupId, userId),
    db.query.users.findFirst({ where: eq(users.id, userId), columns: { email: true } }),
  ]);
  return isAdminRole(role) || isAdminEmail(me?.email);
}

/** Every admin of the crew (owner included), longest-standing first. */
export async function crewAdminIds(groupId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: groupMembers.userId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.role, "admin")))
    .orderBy(asc(groupMembers.joinedAt));
  return rows.map((r) => r.userId);
}

export type CrewMemberRow = { userId: string; name: string; role: CrewRole; isGuest: boolean; joinedAt: Date };

/** Everyone in the crew with their role: admins first, then members, then guests, by name. */
export async function getCrewMembers(groupId: string): Promise<CrewMemberRow[]> {
  const crew = await db.query.groups.findFirst({ where: eq(groups.id, groupId), columns: { createdBy: true } });
  const rows = await db
    .select({ userId: groupMembers.userId, role: groupMembers.role, joinedAt: groupMembers.joinedAt, name: users.name, isGuest: users.isGuest, claimToken: users.claimToken })
    .from(groupMembers)
    .innerJoin(users, eq(users.id, groupMembers.userId))
    .where(eq(groupMembers.groupId, groupId));
  const rank = (m: CrewMemberRow) => (m.role === "owner" ? 0 : m.role === "admin" ? 1 : m.isGuest ? 3 : 2);
  return rows
    // A guest without a claim code is a "Former player" (deleted account): not shown.
    .filter((r) => !r.isGuest || r.claimToken)
    .map((r) => ({
      userId: r.userId,
      name: r.name ?? "",
      role: (r.userId === crew?.createdBy ? "owner" : r.role) as CrewRole,
      isGuest: r.isGuest,
      joinedAt: r.joinedAt,
    }))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** Makes a member admin or member again. Guests can't be admin; the owner stays admin. */
export async function setCrewMemberRole(groupId: string, userId: string, role: "admin" | "member") {
  await db
    .update(groupMembers)
    .set({ role })
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
}

/** The owner leaves: ownership passes to the longest-standing other admin.
 * Returns false when there is none (the owner must first make someone admin). */
export async function handOverOwnership(groupId: string, ownerId: string): Promise<boolean> {
  const [heir] = await db
    .select({ userId: groupMembers.userId })
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.role, "admin"), ne(groupMembers.userId, ownerId)))
    .orderBy(asc(groupMembers.joinedAt))
    .limit(1);
  if (!heir) return false;
  await db.update(groups).set({ createdBy: heir.userId }).where(eq(groups.id, groupId));
  return true;
}
