/**
 * Public tournament link
 *
 * The public follow page of a tournament (/t/{slug}, on when the organiser
 * turns "Public link" on) and the QR code the TV shows for it. Server only.
 *
 * Exports: requestOrigin, publicTournamentPath, qrSvg
 */
import { headers } from "next/headers";
import QRCode from "qrcode";
import { siteOrigin } from "@/lib/site";

/** Origin of the current request (so a QR made on a laptop on the LAN points
 * back at that laptop); NEXT_PUBLIC_SITE_URL wins. Server only. */
export async function requestOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return siteOrigin();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return siteOrigin();
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Path of a tournament's public follow page. */
export const publicTournamentPath = (slug: string) => `/t/${slug}`;

/** The QR code for a URL as SVG markup (dark on white, no margin). */
export function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } });
}
