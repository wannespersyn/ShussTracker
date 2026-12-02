/**
 * BadgeIcon
 *
 * A badge as the design draws it (Achievements – alle badges): the badge's
 * own art from lib/badge-art.ts, a hexagon frame whose shape and colour tell
 * the rarity (Common bronze, Rare ice blue with wings, Epic purple with
 * blades, Legendary gold with laurels, Mythic holographic, Christmas red, Shame grey) around
 * its cap emblem. Locked badges are drawn grey at 35%, as in the design's
 * States. Also exports the tier colours.
 *
 * Exports: BadgeIcon, TIER_COLOR
 */
import { memo } from "react";
import { SvgXml } from "react-native-svg";
import type { BadgeCat, BadgeTier } from "@/api/types";
import { BADGE_ART, BADGE_CAPS, BADGE_VIEWBOX } from "@shared/badge-art";

export const TIER_COLOR: Record<BadgeTier, string> = {
  common: "#e08a3a",
  rare: "#8fd3ff",
  epic: "#b57bff",
  legendary: "#ffcf3a",
  mythic: "#e98aff",
  christmas: "#e0413a",
  shame: "#8a7f70",
};

/** Design ratio of a badge (112 × 122). */
const RATIO = 122 / 112;

/** Hex colour → its grey (Rec. 709 luma), for the locked state. */
function grey(hex: string): string {
  let h = hex.slice(1);
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const n = parseInt(h.slice(0, 6), 16);
  const y = Math.round(0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255));
  const g = y.toString(16).padStart(2, "0");
  return `#${g}${g}${g}${h.length === 8 ? h.slice(6) : ""}`;
}

const cache = new Map<string, string>();

/** The full SVG of one badge, with the caps it uses as symbols. */
function badgeXml(id: string, got: boolean): string | null {
  const key = `${id}|${got ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const art = BADGE_ART[id];
  if (!art) return null;
  const caps = art.caps.map((c) => BADGE_CAPS[c] ?? "").join("");
  let body = art.body.replace("<defs>", `<defs>${caps}`);
  if (!got) {
    const i = body.indexOf("</defs>") + 7;
    body = `${body.slice(0, i)}<g opacity="0.35">${body.slice(i)}</g>`.replace(/="(#[0-9a-fA-F]{3,8})"/g, (_m, c: string) => `="${grey(c)}"`);
  }
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BADGE_VIEWBOX}">${body}</svg>`;
  cache.set(key, xml);
  return xml;
}

export const BadgeIcon = memo(function BadgeIcon({ id, got, size = 48 }: { id: string; cat?: BadgeCat; tier?: BadgeTier; got: boolean; size?: number }) {
  const xml = badgeXml(id, got);
  if (!xml) return null;
  return <SvgXml xml={xml} width={size} height={Math.round(size * RATIO)} />;
});
