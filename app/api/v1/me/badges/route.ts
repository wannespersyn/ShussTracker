/**
 * GET /api/v1/me/badges
 *
 * Your 48 badges over all your crews (Achievements → "All crews"): a badge
 * counts when you got it in any crew (earliest unlock), otherwise your most
 * progress. With the badge points over that list, how many crews it
 * covers and your Christmas card over all crews (Deck the tree from the crew
 * that got furthest). Only for the signed-in user: other players' badges stay per crew,
 * so nobody sees crews they don't share.
 */
import { api } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { getUserCrews } from "@/lib/db/crew-insights";
import { getCrewBadges } from "@/lib/db/badges";
import { badgePoints, BADGE_TOTAL, mergeBadges, mergeCards } from "@/lib/badges";
import { cardView } from "@/lib/db/badges";
import { getT } from "@/lib/i18n/server";

export const GET = api(async (req) => {
  const userId = await requireApiUser(req);
  const t = await getT();
  const crews = await getUserCrews(userId);
  const all = await Promise.all(crews.map((c) => getCrewBadges(c.id, t)));
  const lists = all.map((d) => d?.byUser.get(userId) ?? []).filter((l) => l.length > 0);
  const badges = mergeBadges(lists);
  const card = mergeCards(all.map((d) => d?.cards.get(userId)).filter((c): c is NonNullable<typeof c> => !!c));
  return {
    badges,
    got: badges.filter((b) => b.got).length,
    total: BADGE_TOTAL,
    points: badgePoints(badges),
    crews: crews.length,
    card: cardView(card),
  };
});
