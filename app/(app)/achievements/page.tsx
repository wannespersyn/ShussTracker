/**
 * /achievements?crewId=&badge= (web)
 *
 * Short link to your own Achievements (the "New badge" push opens it, same
 * URL as in the app): redirects to /players/{you}/achievements with the crew
 * and badge.
 */
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/db/authz";

export default async function AchievementsRedirect({ searchParams }: Readonly<{ searchParams: Promise<{ crewId?: string; badge?: string; tab?: string }> }>) {
  const [session, sp] = await Promise.all([requireSession(), searchParams]);
  const q = new URLSearchParams();
  if (sp.crewId) q.set("crew", sp.crewId);
  if (sp.tab === "board") q.set("tab", "board");
  if (sp.badge) q.set("badge", sp.badge);
  const s = q.toString();
  redirect(`/players/${session.user.id}/achievements${s ? `?${s}` : ""}`);
}
