/**
 * Terms of use — Route: /terms
 *
 * Design: canvas rij 9 "Privacy & terms (web)". Same copy as the app
 * (`t.s7.terms*`).
 */
import { getT } from "@/lib/i18n/server";
import { LegalWebPage } from "@/components/site/LegalWebPage";

export async function generateMetadata() {
  const t = await getT();
  return { title: `${t.site.termsTitle} · Shussapp` };
}

export default function TermsPage() {
  return <LegalWebPage kind="terms" />;
}
