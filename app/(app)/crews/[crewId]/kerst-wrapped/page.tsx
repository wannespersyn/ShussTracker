/**
 * Christmas Wrapped — Route: /crews/[crewId]/kerst-wrapped (Crew Pro)
 *
 * The crew's Christmas in three story cards (lib/xmas-wrapped.ts), open from
 * 6 January until the end of January. Before that it says when it opens;
 * app admins can look early with ?preview=1.
 */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireGroupMember, requireSession } from "@/lib/db/authz";
import { getCrew, getCrewHistory, getCrewSeasonInsights } from "@/lib/db/crew-insights";
import { crewIsPro } from "@/lib/db/pro";
import { isAdminEmail } from "@/lib/admin";
import { parseBoardSettings } from "@/lib/board";
import { latestXmasSeason, xmasSeasonAt, xmasWrappedOpen } from "@/lib/season";
import { seasonBadgesFor } from "@/lib/season-badges";
import { computeXmasWrapped } from "@/lib/xmas-wrapped";
import { firstName } from "@/lib/insights";
import { getT } from "@/lib/i18n/server";
import { Screen } from "@/components/v2";
import { ProGateScreen } from "@/components/pro/ProLock";
import { Snowflake } from "@/components/xmas/Xmas";
import { XmasWrappedStory } from "@/components/xmas/XmasWrappedStory";

export default async function XmasWrappedPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ crewId: string }>; searchParams: Promise<{ preview?: string }> }>) {
  const [{ crewId }, { preview }] = await Promise.all([params, searchParams]);
  const session = await requireSession();
  const userId = session.user.id;
  try {
    await requireGroupMember(userId, crewId);
  } catch {
    notFound();
  }
  const [group, t] = await Promise.all([getCrew(crewId), getT()]);
  if (!group) notFound();
  const back = `/crews/${crewId}`;
  if (!(await crewIsPro(crewId))) return <ProGateScreen t={t} crewId={crewId} feature="wrapped" backHref={back} />;

  const early = preview === "1" && isAdminEmail(session.user.email);
  const season = xmasWrappedOpen() ?? (early ? (xmasSeasonAt() ?? latestXmasSeason()) : null);
  if (!season) {
    return (
      <Screen className="items-center justify-center text-center gap-4">
        <Snowflake size={48} className="text-gold" />
        <h1 className="font-display font-extrabold text-4xl uppercase">{t.xwrap.soonTitle}</h1>
        <p className="font-body text-sm text-soft max-w-80">{t.xwrap.soonBody}</p>
        <Link href={back} className="h-12 px-5 rounded-lg border border-line-strong flex items-center font-heading font-bold tracking-[0.08em] uppercase text-cream">
          {t.common.back}
        </Link>
      </Screen>
    );
  }

  const [insights, history] = await Promise.all([getCrewSeasonInsights(crewId, season), getCrewHistory(crewId)]);
  const data = computeXmasWrapped(insights, userId, {
    minGames: parseBoardSettings(group.rules).minGames,
    badges: seasonBadgesFor(history.games, userId, season.year),
  });
  const me = insights.players.find((p) => p.userId === userId);
  return <XmasWrappedStory data={data} crewName={group.name} myName={firstName(me?.name ?? session.user.name ?? t.more.player)} closeHref={back} />;
}
