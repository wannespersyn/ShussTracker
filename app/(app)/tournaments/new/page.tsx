/**
 * New tournament — Route: /tournaments/new?crewId=
 *
 * Bracket / round-robin setup for a crew (Crew Pro). Free crews see the
 * Crew Pro lock instead.
 */
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { groupMembers } from "@/lib/db/schema";
import { requireSession, requireGroupMember } from "@/lib/db/authz";
import { TournamentSetup } from "@/components/tournaments/TournamentSetup";
import { getT } from "@/lib/i18n/server";
import { crewIsPro } from "@/lib/db/pro";
import { ProGateScreen } from "@/components/pro/ProLock";

export default async function NewTournamentPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ crewId?: string; entrants?: string }> }>) {
  const session = await requireSession();
  const { crewId, entrants } = await searchParams;
  if (!crewId) notFound();

  try {
    await requireGroupMember(session.user.id, crewId);
  } catch {
    notFound();
  }

  if (!(await crewIsPro(crewId))) return <ProGateScreen t={await getT()} crewId={crewId} feature="tournaments" backHref={`/crews/${crewId}`} />;

  const members = await db.query.groupMembers.findMany({
    where: eq(groupMembers.groupId, crewId),
    with: { user: true },
  });
  const P = (await getT()).more.player;
  const roster = members.map((m) => ({ id: m.user.id, name: m.user.name ?? P }));
  const presetEntrantIds = entrants ? entrants.split(",").filter(Boolean) : undefined;

  return <TournamentSetup groupId={crewId} roster={roster} presetEntrantIds={presetEntrantIds} />;
}
