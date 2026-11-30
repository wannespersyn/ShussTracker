/**
 * /api/badge-art/{id}.png
 *
 * One badge drawing (design rij 5, mobile/src/components/profile/badge-art.ts)
 * as a 1024×512 PNG on the dark badge card — the picture of the expanded
 * "New badge" push on Android (design PushNotifications). Public and
 * cached for a year: the art only changes with a new id.
 */
import sharp from "sharp";
import { BADGE_ART, BADGE_CAPS, BADGE_VIEWBOX } from "../../../../mobile/src/components/profile/badge-art";

export const runtime = "nodejs";

const W = 1024;
const H = 512;
const ART_H = 400;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = (await ctx.params).id.replace(/\.png$/, "");
  const art = BADGE_ART[id];
  if (!art) return new Response("Not found", { status: 404 });
  const caps = art.caps.map((c) => BADGE_CAPS[c] ?? "").join("");
  const [, , vw, vh] = BADGE_VIEWBOX.split(" ").map(Number);
  const artW = Math.round((ART_H * vw) / vh);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="#0b0d0c"/>
<svg x="${(W - artW) / 2}" y="${(H - ART_H) / 2}" width="${artW}" height="${ART_H}" viewBox="${BADGE_VIEWBOX}">${art.body.replace("<defs>", `<defs>${caps}`)}</svg>
</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" } });
}
