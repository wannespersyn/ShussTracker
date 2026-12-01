/**
 * Public follow page — Route: /t/[slug]
 *
 * What the QR code on the TV and "Share" in TSpectator open: the TV view of
 * a live tournament for anyone with the link, no login. Only while the
 * organiser keeps "Public link" on (a new link after switching it off and
 * on again). Shown as the TV screen scaled to fit; refreshes every 10 s.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { groups } from "@/lib/db/schema";
import { getTournamentLive, tournamentIdBySlug } from "@/lib/db/tournament-live";
import { TournamentTv } from "@/components/tv/TournamentTv";
import { TvFrame } from "@/components/tv/TvFrame";
import { AutoRefresh } from "@/components/rotation/AutoRefresh";

type Props = Readonly<{ params: Promise<{ slug: string }> }>;

async function load(slug: string) {
  const id = await tournamentIdBySlug(slug);
  return id ? getTournamentLive(id, null) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const live = await load((await params).slug);
  return { title: live ? `${live.name} · live · Shussapp` : "Shussapp", robots: { index: false } };
}

export default async function PublicTournamentPage({ params }: Props) {
  const live = await load((await params).slug);
  if (!live) notFound();
  const [crew] = await db.select({ name: groups.name }).from(groups).where(eq(groups.id, live.groupId)).limit(1);
  // Nothing about who runs it or who is looking goes to a public page.
  const open = { ...live, organisers: [], viewer: { userId: null, isOrganiser: false, teamId: null, follows: [] } };
  return (
    <>
      <TvFrame>
        <TournamentTv live={open} crewName={crew?.name ?? "Crew"} framed />
      </TvFrame>
      <AutoRefresh seconds={10} />
    </>
  );
}
