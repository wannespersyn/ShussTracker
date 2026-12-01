/**
 * Public website — store links and contact
 *
 * The landing page's download buttons. Until the app is in the stores they
 * open the web app; set NEXT_PUBLIC_APP_STORE_URL / NEXT_PUBLIC_PLAY_STORE_URL
 * once the listings are live.
 */
import { LEGAL } from "@/lib/legal";

export const STORE_LINKS = {
  ios: process.env.NEXT_PUBLIC_APP_STORE_URL || "/onboarding",
  android: process.env.NEXT_PUBLIC_PLAY_STORE_URL || "/onboarding",
};

export const CONTACT_HREF = `mailto:${LEGAL.supportEmail}`;

/** Absolute origin of the site, for links that leave it (push images).
 * NEXT_PUBLIC_SITE_URL wins; on Vercel the production domain. */
export function siteOrigin(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

