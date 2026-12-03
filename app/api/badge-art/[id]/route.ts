/**
 * /api/badge-art/{id}.png · /api/badge-art/{id}.svg · /api/badge-art/{id}-locked.svg
 *
 * One badge drawing (design rij 5, lib/badge-art.ts):
 *  - .png: 1024×512 on the dark badge card — the picture of the expanded
 *    "New badge" push on Android (design PushNotifications). Cached for a year.
 *  - .svg: the badge alone for the web Achievements (`-locked` = grey at 35%).
 *    Cached for a day (the art is regenerated from the canvas now and then).
 * Public.
 */
import sharp from "sharp";
import { BADGE_VIEWBOX } from "@/lib/badge-art";
import { badgeBody, badgeSvg } from "@/lib/badge-svg";

export const runtime = "nodejs";

const W = 1024;
const H = 512;
const ART_H = 400;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const raw = (await ctx.params).id;
  if (raw.endsWith(".svg")) {
    const locked = raw.endsWith("-locked.svg");
    const svg = badgeSvg(raw.replace(/(-locked)?\.svg$/, ""), !locked);
    if (!svg) return new Response("Not found", { status: 404 });
    return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400, stale-while-revalidate=604800" } });
  }
  const body = badgeBody(raw.replace(/\.png$/, ""));
  if (!body) return new Response("Not found", { status: 404 });
  const [, , vw, vh] = BADGE_VIEWBOX.split(" ").map(Number);
  const artW = Math.round((ART_H * vw) / vh);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="#0b0d0c"/>
<svg x="${(W - artW) / 2}" y="${(H - ART_H) / 2}" width="${artW}" height="${ART_H}" viewBox="${BADGE_VIEWBOX}">${body}</svg>
</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" } });
}
