/**
 * GET /api/v1/me/badges
 *
 * Your 21 badges over all your crews (Achievements → "All crews"): a badge
 * counts when you got it in any crew (earliest unlock), otherwise your most
 * progress. With the badge points over that list and how many crews it
 * covers. Only for the signed-in user: other players' badges stay per crew,
 * so nobody sees crews they don't share.
 */
import { api } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { getUserCrews } from "@/lib/db/crew-insights";
import { getCrewBadges } from "@/lib/db/badges";
import { badgePoints, BADGE_TOTAL, mergeBadges } from "@/lib/badges";
import { getT } from "@/lib/i18n/server";

export const GET = api(async (req) => {
  const userId = await requireApiUser(req);
  const t = await getT();
  const crews = await getUserCrews(userId);
  const all = await Promise.all(crews.map((c) => getCrewBadges(c.id, t)));
  const lists = all.map((d) => d?.byUser.get(userId) ?? []).filter((l) => l.length > 0);
  const badges = mergeBadges(lists);
  return {
    badges,
    got: badges.filter((b) => b.got).length,
    total: BADGE_TOTAL,
    points: badgePoints(badges),
    crews: crews.length,
  };
});
