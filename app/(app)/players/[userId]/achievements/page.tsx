/**
 * Achievements (web) — /players/{id}/achievements?crew=&scope=all&tab=board&badge=
 *
 * The app's Achievements screen (badges v2.1, design rij 5) on the web: the
 * 48 badges of a player with the Christmas card, latest, almost there, all
 * badges per section and the crew's badge points leaderboard
 * (components/badges/AchievementsView.tsx).
 * Your own view: "All crews" (default with 2+ crews, getMyBadges) or one crew.
 * Another player: one crew you share (never crews you don't share).
 * Crew order: the remembered active crew first, then most active.
 */
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireSession, requireSharesCrew } from "@/lib/db/authz";
import { getUserCrews } from "@/lib/db/crew-insights";
import { cardView, getCrewBadges, getMyBadges } from "@/lib/db/badges";
import { getRememberedCrewId } from "@/lib/active-crew";
import { badgePoints, BADGE_TOTAL } from "@/lib/badges";
import { firstName } from "@/lib/insights";
import { getT } from "@/lib/i18n/server";
import { Screen } from "@/components/v2";
import { AchievementsView, type AchievementsData } from "@/components/badges/AchievementsView";

type Search = { crew?: string; scope?: string; tab?: string; badge?: string };

export default async function PlayerAchievementsPage({ params, searchParams }: Readonly<{ params: Promise<{ userId: string }>; searchParams: Promise<Search> }>) {
  const [{ userId: viewedId }, sp] = await Promise.all([params, searchParams]);
  const session = await requireSession();
  const viewerId = session.user.id;
  const isMe = viewerId === viewedId;

  const player = await db.query.users.findFirst({ where: eq(users.id, viewedId) });
  if (!player) notFound();
  try {
    await requireSharesCrew(viewerId, viewedId);
  } catch {
    notFound();
  }

  const [t, viewerCrews, playerCrews, remembered] = await Promise.all([getT(), getUserCrews(viewerId), isMe ? null : getUserCrews(viewedId), getRememberedCrewId()]);
  const pool = isMe ? viewerCrews : viewerCrews.filter((c) => playerCrews!.some((p) => p.id === c.id));
  if (pool.length === 0) notFound();
  const crews = [...pool.filter((c) => c.id === remembered), ...pool.filter((c) => c.id !== remembered)];

  const tab = sp.tab === "board" ? "board" : "badges";
  const crew = crews.find((c) => c.id === sp.crew) ?? crews[0];
  const useAll = isMe && tab === "badges" && crews.length > 1 && (sp.scope === "all" || !sp.crew);

  const base = `/players/${viewedId}/achievements`;
  const href = (q: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1])).toString();
    return s ? `${base}?${s}` : base;
  };

  let data: AchievementsData;
  if (useAll) {
    const mine = await getMyBadges(viewedId, t);
    data = { crew: { id: "all", name: t.bdg.allCrews }, badges: mine.badges, got: mine.got, total: mine.total, points: mine.points, rank: 0, board: [], card: mine.card, crews: mine.crews };
  } else {
    const d = await getCrewBadges(crew.id, t);
    if (!d) notFound();
    const badges = d.byUser.get(viewedId) ?? [];
    data = {
      crew: d.crew,
      badges,
      got: badges.filter((b) => b.got).length,
      total: BADGE_TOTAL,
      points: badgePoints(badges),
      rank: d.board.findIndex((r) => r.userId === viewedId) + 1,
      board: d.board.map((r) => ({ ...r, me: r.userId === viewerId })),
      card: cardView(d.cards.get(viewedId) ?? null),
    };
  }

  const crewQ = useAll ? undefined : crew.id;
  return (
    <Screen nav={false} className="pb-10">
      <AchievementsView
        data={data}
        isMe={isMe}
        tab={tab}
        title={isMe ? t.bdg.title : firstName(player.name ?? t.more.player)}
        backHref={`/players/${viewedId}`}
        openBadge={sp.badge}
        tabs={[
          { href: href({ crew: crewQ, scope: useAll ? "all" : undefined }), label: t.bdg.tabBadges, on: tab === "badges" },
          { href: href({ crew: crew.id, tab: "board" }), label: t.bdg.tabBoard, on: tab === "board" },
        ]}
        scopes={
          isMe && crews.length > 1
            ? [{ href: href({ scope: "all" }), label: t.bdg.allCrews, on: useAll }, ...crews.map((c) => ({ href: href({ crew: c.id }), label: c.name, on: !useAll && c.id === crew.id }))]
            : null
        }
        crewLinks={crews.map((c) => ({ href: href({ crew: c.id, tab: "board" }), label: c.name, on: c.id === crew.id }))}
      />
    </Screen>
  );
}
