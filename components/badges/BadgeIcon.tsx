/**
 * BadgeIcon (web)
 *
 * One badge as the design draws it (Achievements – alle badges): the badge
 * art from /api/badge-art/{id}.svg (locked = grey at 35%), in the design
 * ratio 112 × 122. Same look as the app's BadgeIcon. Also the tier colours
 * and points.
 *
 * Exports: BadgeIcon, TIER_COLOR, TIER_POINTS
 */
import type { BadgeTier } from "@/lib/badges";

export { TIER_POINTS } from "@/lib/badges";

export const TIER_COLOR: Record<BadgeTier, string> = { common: "#e08a3a", rare: "#8fd3ff", epic: "#b57bff", legendary: "#ffcf3a", mythic: "#e98aff", christmas: "#e0413a", shame: "#8a7f70" };

export function BadgeIcon({ id, got, size = 48, className }: Readonly<{ id: string; got: boolean; size?: number; className?: string }>) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small static SVG, no optimisation needed
    <img src={`/api/badge-art/${id}${got ? "" : "-locked"}.svg`} width={size} height={Math.round((size * 122) / 112)} alt="" loading="lazy" decoding="async" className={className} />
  );
}
