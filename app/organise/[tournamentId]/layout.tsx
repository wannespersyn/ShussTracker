/**
 * Tournament organiser — layout for /organise/[tournamentId]/*
 *
 * Desktop pages for organisers (canvas rij 6 "Toernooi-admin – …", English):
 * sidebar with the live tournament card and the five pages, refreshed every
 * 5 seconds. Server component; anyone who isn't an organiser gets a 404.
 */
import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { groups } from "@/lib/db/schema";
import { getLiveCached } from "./load";
import { OrganiseShell } from "@/components/organise/OrganiseUi";
import { AutoRefresh } from "@/components/rotation/AutoRefresh";

export const metadata = { title: "Organise · Shussapp" };

export default async function OrganiseLayout({ children, params }: Readonly<{ children: ReactNode; params: Promise<{ tournamentId: string }> }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/onboarding");
  const { tournamentId } = await params;
  const live = await getLiveCached(tournamentId, session.user.id);
  if (!live || !live.viewer.isOrganiser) notFound();
  const [crew] = await db.select({ name: groups.name }).from(groups).where(eq(groups.id, live.groupId)).limit(1);
  return (
    <OrganiseShell live={live} crewName={crew?.name ?? "Crew"}>
      {children}
      <AutoRefresh seconds={5} />
    </OrganiseShell>
  );
}
