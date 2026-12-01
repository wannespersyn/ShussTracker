/**
 * Crew Pro — Route: /pro
 *
 * Shortcut to the Crew Pro page of the viewer's active crew (or the crews
 * list when they have none).
 */
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/db/authz";
import { getActiveCrew } from "@/lib/active-crew";

export default async function ProShortcut() {
  const session = await requireSession();
  const { crew } = await getActiveCrew(session.user.id);
  redirect(crew ? `/crews/${crew.id}/pro` : "/crews");
}
