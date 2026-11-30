/**
 * Organiser page data
 *
 * Loads the live tournament for one organiser page (the layout already
 * checked the viewer is an organiser; each page re-checks).
 *
 * Exports: loadOrganise, getLiveCached
 * Notes: cached per request, so layout and page share one read. Adds `now`
 * (request time) for timers, so pages don't call Date.now() while rendering.
 */
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getTournamentLive } from "@/lib/db/tournament-live";

export const getLiveCached = cache(getTournamentLive);

export async function loadOrganise(params: Promise<{ tournamentId: string }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/onboarding");
  const { tournamentId } = await params;
  const live = await getLiveCached(tournamentId, session.user.id);
  if (!live || !live.viewer.isOrganiser) notFound();
  // Render time for "x min ago" / timers; taken here so pages stay pure.
  return { ...live, now: Date.now() };
}
