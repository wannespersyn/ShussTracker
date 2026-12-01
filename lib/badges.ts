/**
 * Badges
 *
 * The 21 badges of the design (Achievements – badges): the 18 v2
 * achievements plus the three Christmas-season badges, each with its
 * category and rarity tier. The tier gives the badge points for the crew's
 * badge leaderboard (Common 10 · Rare 25 · Epic 50 · Legendary 100 ·
 * Christmas 50 · Shame 0).
 *
 * Exports: BadgeTier, BadgeCat, Badge, BADGE_TIER, BADGE_CAT, TIER_POINTS,
 *          BADGE_TOTAL, badgesOf, badgePoints, bestBadge, mergeBadges
 * Notes: pure. Names and descriptions come from the dictionary (`t.ach`,
 *        `t.xbadge`), so this file only holds ids, tiers and categories.
 */
import type { AchievementV2 } from "@/lib/achievements-v2";
import type { SeasonBadge, SeasonBadgeKey } from "@/lib/season-badges";

export type BadgeTier = "common" | "rare" | "epic" | "legendary" | "christmas" | "shame";
export type BadgeCat = "streak" | "games" | "mama" | "social" | "shame" | "xmas";

export type Badge = {
  id: string;
  cat: BadgeCat;
  tier: BadgeTier;
  name: string;
  desc: string;
  have: number;
  need: number;
  got: boolean;
  /** % of the crew's players who have it (0–100). Filled in by the loader. */
  rarity: number;
  /** When it was unlocked (end of that night), when known. Filled in by the loader. */
  at: string | null;
};

export const TIER_POINTS: Record<BadgeTier, number> = { common: 10, rare: 25, epic: 50, legendary: 100, christmas: 50, shame: 0 };

export const BADGE_TIER: Record<string, BadgeTier> = {
  "hot-hand": "common",
  "on-a-roll": "rare",
  unstoppable: "epic",
  "untouchable-duo": "epic",
  "streak-breaker": "rare",
  comeback: "rare",
  "first-flick": "common",
  regular: "common",
  veteran: "rare",
  legend: "legendary",
  sharpshooter: "legendary",
  "dead-eye": "epic",
  "red-zone": "epic",
  chug: "legendary",
  mvp: "rare",
  crowd: "epic",
  "first-kruip": "shame",
  "kruip-king": "shame",
  "xmas-shuss": "christmas",
  "winter-streak": "christmas",
  "newyear-throw": "christmas",
};

export const BADGE_CAT: Record<string, BadgeCat> = {
  "hot-hand": "streak",
  "on-a-roll": "streak",
  unstoppable: "streak",
  "untouchable-duo": "streak",
  "streak-breaker": "streak",
  comeback: "streak",
  "first-flick": "games",
  regular: "games",
  veteran: "games",
  legend: "games",
  sharpshooter: "mama",
  "dead-eye": "mama",
  "red-zone": "mama",
  chug: "mama",
  mvp: "social",
  crowd: "social",
  "first-kruip": "shame",
  "kruip-king": "shame",
  "xmas-shuss": "xmas",
  "winter-streak": "xmas",
  "newyear-throw": "xmas",
};

export const BADGE_TOTAL = Object.keys(BADGE_TIER).length;

const SEASON_ID: Record<SeasonBadgeKey, string> = { xmasShuss: "xmas-shuss", winterStreak: "winter-streak", newYearThrow: "newyear-throw" };

/** One list of 21 badges from the v2 achievements and the season badges. */
export function badgesOf(
  achievements: AchievementV2[],
  season: SeasonBadge[],
  names: Record<SeasonBadgeKey, { name: string; desc: string }>,
): Badge[] {
  const list: Badge[] = achievements.map((a) => ({
    id: a.id,
    cat: BADGE_CAT[a.id] ?? "games",
    tier: BADGE_TIER[a.id] ?? "common",
    name: a.name,
    desc: a.desc,
    have: Math.min(a.have, a.need),
    need: a.need,
    got: a.got,
    rarity: 0,
    at: null,
  }));
  for (const key of ["xmasShuss", "winterStreak", "newYearThrow"] as SeasonBadgeKey[]) {
    const s = season.find((b) => b.key === key);
    const id = SEASON_ID[key];
    list.push({ id, cat: "xmas", tier: "christmas", name: names[key].name, desc: names[key].desc, have: s?.have ?? 0, need: s?.need ?? 1, got: !!s?.got, rarity: 0, at: null });
  }
  return list;
}

const TIER_ORDER: BadgeTier[] = ["legendary", "epic", "christmas", "rare", "common", "shame"];

/** The rarest badge someone has (by tier, then crew rarity). */
export function bestBadge(badges: Badge[]): Badge | null {
  return [...badges].filter((b) => b.got).sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || a.rarity - b.rarity)[0] ?? null;
}

/** One list of badges from someone's lists in several crews: got when got in
 * any crew (earliest unlock), otherwise the most progress. Tier and the
 * global rarity are the same in every crew. */
export function mergeBadges(lists: Badge[][]): Badge[] {
  const out = new Map<string, Badge>();
  for (const list of lists) {
    for (const b of list) {
      const cur = out.get(b.id);
      if (!cur) {
        out.set(b.id, { ...b });
        continue;
      }
      const got = cur.got || b.got;
      const at = [cur.got ? cur.at : null, b.got ? b.at : null].filter((x): x is string => !!x).sort()[0] ?? null;
      out.set(b.id, { ...cur, got, at, have: Math.max(cur.have, b.have), rarity: Math.max(cur.rarity, b.rarity) });
    }
  }
  return [...out.values()];
}

export function badgePoints(badges: Badge[]): number {
  return badges.reduce((n, b) => n + (b.got ? TIER_POINTS[b.tier] : 0), 0);
}
