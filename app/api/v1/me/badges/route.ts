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
import { getMyBadges } from "@/lib/db/badges";
import { getT } from "@/lib/i18n/server";

export const GET = api(async (req) => {
  const userId = await requireApiUser(req);
  return getMyBadges(userId, await getT());
});
