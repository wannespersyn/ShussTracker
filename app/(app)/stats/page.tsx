/**
 * Stats page
 *
 * Server entry for /stats: loads the viewer's crews, games and own stats
 * layout and renders the StatsPage, or an empty state without crew/games.
 * Building your own screens is Crew Pro; free players get the default layout.
 */
import { requireSession } from "@/lib/db/authz";
import { getStatsExplorerData } from "@/lib/db/stats";
import { getRememberedCrewId } from "@/lib/active-crew";
import { getStatsLayout } from "@/lib/db/stats-layout";
import { Card, LinkButton } from "@/components/ui";
import { StatsPage as StatsView } from "@/components/stats/StatsPage";
import { getT } from "@/lib/i18n/server";
import { userHasPro } from "@/lib/db/pro";

export default async function StatsPage() {
  const session = await requireSession();
  const userId = session.user.id;

  const [data, t, rememberedCrewId, layout] = await Promise.all([getStatsExplorerData(userId), getT(), getRememberedCrewId(), getStatsLayout(userId)]);

  if (data.crews.length === 0) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-5 pb-16">
        <Card variant="flat" className="text-center py-8 flex flex-col items-center gap-3 w-full max-w-sm">
          <div className="font-display text-2xl text-cream">{t.more.noCrew}</div>
          <div className="font-body text-body-sm text-muted max-w-70">
            {t.empty.statsNoCrew}
          </div>
          <LinkButton href="/crews">{t.home.findCrew}</LinkButton>
        </Card>
      </div>
    );
  }

  if (data.games.length === 0) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-5 pb-16">
        <Card variant="hero" className="text-center py-8 flex flex-col items-center gap-3 w-full max-w-sm">
          <div className="font-display text-2xl text-cream">{t.empty.statsNoGames}</div>
          <div className="font-body text-body-sm text-muted max-w-70">
            {t.empty.statsNoGamesBody}
          </div>
          <LinkButton href="/log">{t.home.logGame}</LinkButton>
        </Card>
      </div>
    );
  }

  // Own screens are Crew Pro: free players see the default layout.
  const pro = await userHasPro(userId);
  const proCrew = rememberedCrewId && data.crews.some((c) => c.id === rememberedCrewId) ? rememberedCrewId : data.crews[0]?.id;
  return (
    <StatsView
      data={data}
      currentUserId={userId}
      initialCrewId={rememberedCrewId}
      initialLayout={pro ? layout : null}
      proHref={pro ? null : `/crews/${proCrew}/pro`}
    />
  );
}
