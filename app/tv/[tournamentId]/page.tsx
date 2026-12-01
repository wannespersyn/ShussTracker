/**
 * Tournament TV — Route: /tv/[tournamentId]
 *
 * Full-screen TV view of a live tournament for crew members (open it on a
 * laptop or TV next to the mats). Server component that loads the live
 * tournament and refreshes every 5 s; the screen itself is TournamentTv.
 * With the public link on, the footer shows a QR code to /t/{slug}.
 */
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireGroupMember } from "@/lib/db/authz";
import { groups } from "@/lib/db/schema";
import { getTournamentLive } from "@/lib/db/tournament-live";
import { publicTournamentPath, qrSvg, requestOrigin } from "@/lib/public-link";
import { TournamentTv } from "@/components/tv/TournamentTv";
import { AutoRefresh } from "@/components/rotation/AutoRefresh";

export const metadata = { title: "TV · Shussapp" };

export default async function TournamentTvPage({ params }: Readonly<{ params: Promise<{ tournamentId: string }> }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/onboarding");
  const { tournamentId } = await params;
  const live = await getTournamentLive(tournamentId, session.user.id);
  if (!live) notFound();
  await requireGroupMember(session.user.id, live.groupId).catch(() => notFound());
  const [crew] = await db.select({ name: groups.name }).from(groups).where(eq(groups.id, live.groupId)).limit(1);
  const qr = live.publicSlug ? await qrSvg(`${await requestOrigin()}${publicTournamentPath(live.publicSlug)}`) : null;
  return (
    <>
      <TournamentTv live={live} crewName={crew?.name ?? "Crew"} qrSvg={qr} />
      <AutoRefresh seconds={5} />
    </>
  );
}
