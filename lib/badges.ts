/**
 * Badges
 *
 * The 48 badges of the design (Achievements – alle badges, v2.1): the 18 v2
 * achievements, the 21 new ones (lib/badge-rules.ts), the three
 * Christmas-season badges and the Christmas card (5 challenges + Christmas
 * Star), each with its category and rarity tier. The tier gives the badge
 * points for the crew's badge leaderboard (Common 10 · Rare 25 · Epic 50 ·
 * Legendary 100 · Mythic 200 · Christmas 50 · Shame 0).
 *
 * Exports: BadgeTier, BadgeCat, Badge, BADGE_TIER, BADGE_CAT, TIER_POINTS,
 *          BADGE_TOTAL, badgesOf, badgePoints, bestBadge, mergeBadges,
 *          mergeCards
 * Notes: pure. Names and descriptions come from the dictionary (`t.ach`,
 *        `t.xbadge`), so this file only holds ids, tiers and categories.
 */
import type { AchievementV2 } from "@/lib/achievements-v2";
import type { SeasonBadge, SeasonBadgeKey } from "@/lib/season-badges";
import type { XmasCard } from "@/lib/badge-rules";

export type BadgeTier = "common" | "rare" | "epic" | "legendary" | "mythic" | "christmas" | "shame";
/** Sections of the design: Streaks · Days in a row · Form · Games · Mama · Crew (social) · Wall of shame · Christmas season · Christmas card. */
export type BadgeCat = "streak" | "days" | "form" | "games" | "mama" | "social" | "shame" | "xmas" | "card";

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

export const TIER_POINTS: Record<BadgeTier, number> = { common: 10, rare: 25, epic: 50, legendary: 100, mythic: 200, christmas: 50, shame: 0 };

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
  chug: "epic",
  mvp: "rare",
  crowd: "epic",
  "first-kruip": "shame",
  "kruip-king": "shame",
  "xmas-shuss": "christmas",
  "winter-streak": "christmas",
  "newyear-throw": "christmas",
  // v2.1
  juggernaut: "legendary",
  indomitable: "mythic",
  phoenix: "legendary",
  "back-to-back": "common",
  "five-nights": "rare",
  "full-week": "epic",
  "year-round": "legendary",
  "iron-year": "mythic",
  "big-night": "epic",
  "month-of-form": "epic",
  "real-deal": "epic",
  "perfect-night": "mythic",
  "hall-of-fame": "mythic",
  "mama-master": "legendary",
  "mama-dynasty": "legendary",
  "mama-machine": "mythic",
  "duo-for-life": "legendary",
  "crew-killer": "legendary",
  "month-king": "legendary",
  champion: "legendary",
  "king-of-crew": "mythic",
  snowball: "christmas",
  "reindeer-sleigh": "christmas",
  "deck-the-tree": "christmas",
  mistletoe: "christmas",
  "three-kings": "christmas",
  "christmas-star": "christmas",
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
  // v2.1
  juggernaut: "streak",
  indomitable: "streak",
  phoenix: "streak",
  "back-to-back": "days",
  "five-nights": "days",
  "full-week": "days",
  "year-round": "days",
  "iron-year": "days",
  "big-night": "form",
  "month-of-form": "form",
  "real-deal": "form",
  "perfect-night": "form",
  "hall-of-fame": "games",
  "mama-master": "mama",
  "mama-dynasty": "mama",
  "mama-machine": "mama",
  "duo-for-life": "social",
  "crew-killer": "social",
  "month-king": "social",
  champion: "social",
  "king-of-crew": "social",
  snowball: "card",
  "reindeer-sleigh": "card",
  "deck-the-tree": "card",
  mistletoe: "card",
  "three-kings": "card",
  "christmas-star": "card",
};

/** Canvas order (section by section). */
const CANVAS: string[] = [
  "hot-hand", "on-a-roll", "unstoppable", "juggernaut", "indomitable", "untouchable-duo", "streak-breaker", "comeback", "phoenix",
  "back-to-back", "five-nights", "full-week", "year-round", "iron-year",
  "big-night", "month-of-form", "real-deal", "perfect-night",
  "first-flick", "regular", "veteran", "legend", "hall-of-fame",
  "sharpshooter", "dead-eye", "red-zone", "mama-master", "chug", "mama-dynasty", "mama-machine",
  "mvp", "crowd", "duo-for-life", "crew-killer", "month-king", "champion", "king-of-crew",
  "first-kruip", "kruip-king",
  "xmas-shuss", "winter-streak", "newyear-throw",
  "snowball", "reindeer-sleigh", "deck-the-tree", "mistletoe", "three-kings", "christmas-star",
];

export const BADGE_TOTAL = Object.keys(BADGE_TIER).length;

const SEASON_ID: Record<SeasonBadgeKey, string> = { xmasShuss: "xmas-shuss", winterStreak: "winter-streak", newYearThrow: "newyear-throw" };

/** One list of 48 badges (canvas order) from the achievements (18 + the 21
 * of v2.1), the season badges and the Christmas card. */
export function badgesOf(
  achievements: AchievementV2[],
  season: SeasonBadge[],
  names: Record<SeasonBadgeKey, { name: string; desc: string }>,
  card?: { card: XmasCard; names: Record<string, { name: string; desc: string }> },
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
  if (card) {
    const n = card.names;
    for (const r of card.card.rows) list.push({ id: r.id, cat: "card", tier: "christmas", name: n[r.id].name, desc: n[r.id].desc, have: r.have, need: r.need, got: r.got, rarity: 0, at: r.at });
    const st = card.card.star;
    list.push({ id: "christmas-star", cat: "card", tier: "christmas", name: n["christmas-star"].name, desc: n["christmas-star"].desc, have: st.have, need: 5, got: st.got, rarity: 0, at: st.at });
  }
  return list.sort((x, y) => CANVAS.indexOf(x.id) - CANVAS.indexOf(y.id));
}

const TIER_ORDER: BadgeTier[] = ["mythic", "legendary", "epic", "christmas", "rare", "common", "shame"];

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

/** One Christmas card from someone's cards in several crews: per challenge
 * the most progress (got when got in any crew, earliest date); Deck the tree
 * from the crew that got furthest. */
export function mergeCards(cards: XmasCard[]): XmasCard | null {
  if (!cards.length) return null;
  const tree = [...cards].sort((a, b) => b.crewMama - a.crewMama)[0];
  const rows = cards[0].rows.map((r, i) => {
    const all = cards.map((c) => c.rows[i]);
    const got = all.some((x) => x.got);
    const at = all.filter((x) => x.got && x.at).map((x) => x.at!).sort()[0] ?? null;
    return { ...r, got, at, have: Math.max(...all.map((x) => x.have)) };
  });
  const done = rows.filter((r) => r.got);
  return {
    ...cards[0],
    rows,
    star: { have: done.length, got: done.length === 5, at: done.length === 5 ? done.map((r) => r.at ?? "").sort().at(-1) || null : null },
    snowDay: Math.max(...cards.map((c) => c.snowDay)),
    snowWins: Math.max(...cards.map((c) => c.snowWins)),
    mistletoeWith: [...cards].sort((a, b) => (b.rows[3]?.have ?? 0) - (a.rows[3]?.have ?? 0))[0].mistletoeWith,
    crewMama: tree.crewMama,
    myMama: tree.myMama,
  };
}
