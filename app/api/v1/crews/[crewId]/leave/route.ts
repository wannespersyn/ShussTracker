/**
 * POST /api/v1/crews/[crewId]/leave
 *
 * Leaves a crew. When the owner leaves, ownership passes to the
 * longest-standing other admin; with no other admin the owner can't leave
 * (409 `last_admin`) — make someone admin first, or delete the crew.
 */
import { ApiError, api } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupMember } from "@/lib/db/authz";
import { getCrew } from "@/lib/db/crew-insights";
import { removeCrewMember } from "@/lib/db/crews";
import { handOverOwnership } from "@/lib/db/crew-roles";
import { expireCrew } from "@/lib/cache-tags";

type Ctx = { params: Promise<{ crewId: string }> };

export const POST = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupMember(userId, crewId);
  const crew = await getCrew(crewId);
  if (crew?.createdBy === userId && !(await handOverOwnership(crewId, userId))) {
    throw new ApiError(409, "last_admin", "Make someone admin before you leave");
  }
  await removeCrewMember(crewId, userId);
  expireCrew(crewId);
});
