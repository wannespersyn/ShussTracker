/**
 * Once-only pushes on a date (design PushNotifications, rij 8), run by the
 * daily cron (app/api/cron/push): the start of the Christmas season (Crew
 * news, 1 Dec) and "Your Wrapped is ready" (Christmas on 6 Jan, the year on
 * 26 Dec; only players with enough games, WRAPPED_NEED). Each broadcast is
 * claimed in push_sent first, so a second run sends nothing.
 *
 * Exports: runDailyPushes
 */
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { groupMembers, groups, pushSent, users } from "@/lib/db/schema";
import { sendPush } from "@/lib/push";
import { getCrewHistory } from "@/lib/db/crew-insights";
import { xmasSeasonAt } from "@/lib/season";
import { WRAPPED_NEED, wrappedOpensAt, wrappedWindow, type WrappedEdition } from "@/lib/wrapped-v2";
import { format } from "@/lib/i18n";

const WINDOW_MS = 2 * 24 * 3600 * 1000;

/** True once per key: the first caller claims it. */
async function claim(key: string): Promise<boolean> {
  const rows = await db.insert(pushSent).values({ key }).onConflictDoNothing().returning();
  return rows.length > 0;
}

async function crewMembers() {
  return db.select({ userId: groupMembers.userId, groupId: groupMembers.groupId }).from(groupMembers).innerJoin(users, eq(users.id, groupMembers.userId)).where(eq(users.isGuest, false));
}

async function xmasStart(now: Date): Promise<string | null> {
  const s = xmasSeasonAt(now);
  if (!s || now.getTime() - s.start.getTime() > WINDOW_MS) return null;
  if (!(await claim(`xmas-start-${s.year}`))) return null;
  const to = [...new Set((await crewMembers()).map((m) => m.userId))];
  await sendPush(to, "crew", (t) => ({ title: t.push.xmasTitle, body: t.push.xmasBody, url: "/crews?board=xmas", tag: s.key, category: "season" }));
  return `xmas-start ${to.length}`;
}

async function wrappedReady(edition: WrappedEdition, year: number, now: Date): Promise<string | null> {
  const opens = wrappedOpensAt(edition, year);
  if (now < opens || now.getTime() - opens.getTime() > WINDOW_MS) return null;
  if (!(await claim(`wrapped-${edition}-${year}`))) return null;
  const { start, end } = wrappedWindow(edition, year);
  const crews = await db.select({ id: groups.id }).from(groups);
  const ready = new Set<string>();
  for (const c of crews) {
    const h = await getCrewHistory(c.id);
    const n = new Map<string, number>();
    for (const g of h.games) {
      if (g.playedAt < start || g.playedAt >= end) continue;
      for (const team of g.teams) for (const p of team.players) n.set(p.id, (n.get(p.id) ?? 0) + 1);
    }
    for (const [id, count] of n) if (count >= WRAPPED_NEED[edition]) ready.add(id);
  }
  const members = new Set((await crewMembers()).map((m) => m.userId));
  const to = [...ready].filter((id) => members.has(id));
  await sendPush(to, "wrapped", (t) =>
    edition === "xmas"
      ? { title: t.push.wrappedXmasTitle, body: t.push.wrappedXmasBody, url: `/wrapped?edition=xmas&year=${year}`, category: "wrapped" }
      : { title: t.push.wrappedTitle, body: format(t.push.wrappedBody, { year }), url: `/wrapped?edition=year&year=${year}`, category: "wrapped" },
  );
  return `wrapped-${edition}-${year} ${to.length}`;
}

/** Everything due today; returns what was sent (for the cron log). */
export async function runDailyPushes(now = new Date()): Promise<string[]> {
  const y = now.getUTCFullYear();
  // The year edition opens on 26 Dec of that same year; Christmas on 6 Jan of the next.
  const done = await Promise.all([xmasStart(now), wrappedReady("year", y, now), wrappedReady("xmas", y - 1, now)]);
  return done.filter((x): x is string => !!x);
}
