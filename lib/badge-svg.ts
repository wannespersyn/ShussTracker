/**
 * Badge SVG
 *
 * One badge of lib/badge-art.ts as a standalone SVG document (the caps it
 * uses inlined as symbols). Locked badges are drawn grey at 35%, as in the
 * design's States (same as the app's BadgeIcon). Server-only: badge-art is
 * ±450 KB, the web loads the result through /api/badge-art/{id}.svg.
 *
 * Exports: badgeSvg, badgeBody
 */
import { BADGE_ART, BADGE_CAPS, BADGE_VIEWBOX } from "@/lib/badge-art";

/** Hex colour → its grey (Rec. 709 luma). */
function grey(hex: string): string {
  let h = hex.slice(1);
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const n = parseInt(h.slice(0, 6), 16);
  const y = Math.round(0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255));
  const g = y.toString(16).padStart(2, "0");
  return `#${g}${g}${g}${h.length === 8 ? h.slice(6) : ""}`;
}

/** The inner markup of a badge (defs with its caps + drawing), or null for an unknown id. */
export function badgeBody(id: string, got = true): string | null {
  const art = BADGE_ART[id];
  if (!art) return null;
  const caps = art.caps.map((c) => BADGE_CAPS[c] ?? "").join("");
  let body = art.body.replace("<defs>", `<defs>${caps}`);
  if (!got) {
    const i = body.indexOf("</defs>") + 7;
    body = `${body.slice(0, i)}<g opacity="0.35">${body.slice(i)}</g>`.replace(/="(#[0-9a-fA-F]{3,8})"/g, (_m, c: string) => `="${grey(c)}"`);
  }
  return body;
}

/** A full SVG document of one badge. */
export function badgeSvg(id: string, got = true): string | null {
  const body = badgeBody(id, got);
  if (!body) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${BADGE_VIEWBOX}">${body}</svg>`;
}
