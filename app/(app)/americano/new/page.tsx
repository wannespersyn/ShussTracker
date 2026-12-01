/**
 * New Americano / Mexicano — Route: /americano/new?crewId=
 *
 * Loads the crew roster (with Elo, for the player chips) and renders the
 * RotationSetup form (?players= preselects a line-up). Requires crew membership
 * and Crew Pro; free crews see the Crew Pro lock.
 */
import { notFound } from "next/navigation";
import { requireGroupMember, requireSession } from "@/lib/db/authz";
import { getCrewInsights } from "@/lib/db/crew-insights";
import { RotationSetup } from "@/components/rotation/RotationSetup";
import { getT } from "@/lib/i18n/server";
import { crewIsPro } from "@/lib/db/pro";
import { ProGateScreen } from "@/components/pro/ProLock";

export default async function NewRotationPage({ searchParams }: Readonly<{ searchParams: Promise<{ crewId?: string; players?: string }> }>) {
  const session = await requireSession();
  const { crewId, players } = await searchParams;
  if (!crewId) notFound();
  try {
    await requireGroupMember(session.user.id, crewId);
  } catch {
    notFound();
  }
  if (!(await crewIsPro(crewId))) return <ProGateScreen t={await getT()} crewId={crewId} feature="tournaments" backHref={`/crews/${crewId}`} />;
  const insights = await getCrewInsights(crewId);
  // Most active first, so the usual suspects are at the top.
  const roster = [...insights.players]
    .sort((a, b) => b.games - a.games)
    .map((p) => ({ id: p.userId, name: p.name, elo: p.elo, games: p.games }));
  return <RotationSetup groupId={crewId} roster={roster} presetIds={players ? players.split(",").filter(Boolean) : undefined} />;
}
