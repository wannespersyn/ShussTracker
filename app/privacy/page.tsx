/**
 * Privacy policy — Route: /privacy
 *
 * Design: canvas rij 9 "Privacy & terms (web)". Same copy as the app
 * (`t.s7.privacy*`); Apple and Google link to this page.
 */
import { getT } from "@/lib/i18n/server";
import { LegalWebPage } from "@/components/site/LegalWebPage";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t.site.privacyTitle} · Shussapp` };
}

export default function PrivacyPage() {
  return <LegalWebPage kind="privacy" />;
}
