/**
 * GET /api/v1/crews/[crewId]/members
 *
 * The crew's people for the Members screen: `{ members: [{ userId, name,
 * role, isGuest }] }` with role "owner" | "admin" | "member" (guests are
 * always "member"). Owner and admins first, then members, then guests.
 * Members only.
 */
import { api } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupMember } from "@/lib/db/authz";
import { getCrewMembers } from "@/lib/db/crew-roles";

type Ctx = { params: Promise<{ crewId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupMember(userId, crewId);
  const members = await getCrewMembers(crewId);
  return { members: members.map(({ userId: id, name, role, isGuest }) => ({ userId: id, name, role, isGuest })) };
});
