/**
 * GET /api/v1/crews/[crewId]/badges?userId=
 *
 * Badges in one crew (lib/db/badges.ts): the 48 badges of a player (the
 * viewer unless `userId`, who must be in the crew) with progress, tier and
 * crew rarity, their badge points and rank, the crew's badge points
 * leaderboard, and their Christmas card (`card`, with `open` while the
 * season runs and `daysLeft`). Crew members only (the board is crew-only).
 */
import { api, notFound } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupMember } from "@/lib/db/authz";
import { getCrewBadges } from "@/lib/db/badges";
import { badgePoints, BADGE_TOTAL } from "@/lib/badges";
import { getT } from "@/lib/i18n/server";
import { cardView } from "@/lib/db/badges";

type Ctx = { params: Promise<{ crewId: string }> };

export const GET = api<Ctx>(async (req, { params }) => {
  const viewerId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupMember(viewerId, crewId);
  const userId = new URL(req.url).searchParams.get("userId") || viewerId;
  const data = await getCrewBadges(crewId, await getT());
  if (!data) throw notFound();
  const badges = data.byUser.get(userId) ?? [];
  if (userId !== viewerId && badges.length === 0) throw notFound();
  return {
    crew: data.crew,
    badges,
    got: badges.filter((b) => b.got).length,
    total: BADGE_TOTAL,
    points: badgePoints(badges),
    rank: data.board.findIndex((r) => r.userId === userId) + 1,
    board: data.board.map((r) => ({ ...r, me: r.userId === viewerId })),
    card: cardView(data.cards.get(userId) ?? null),
  };
});
