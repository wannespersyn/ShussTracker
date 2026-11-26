/**
 * Crew Pro locks
 *
 * What a free crew sees where a Pro feature would be: a gold card that
 * names the feature and links to the crew's Crew Pro page, a full-screen
 * version for Pro-only routes, and a small PRO pill for buttons.
 *
 * Exports: ProLock, ProGateScreen, ProPill, proFeatureLabel
 */
import Link from "next/link";
import { format, type Dictionary } from "@/lib/i18n";
import { Screen } from "@/components/v2";
import type { ProFeature } from "@/lib/plan";

export function proFeatureLabel(t: Dictionary, f: ProFeature): string {
  return { tournaments: t.pro.featTournaments, deepStats: t.pro.featDeepStats, wrapped: t.pro.featWrapped, photos: t.pro.featPhotos, bigCrew: t.pro.featBigCrew }[f];
}

const proHref = (crewId: string | null | undefined) => (crewId ? `/crews/${crewId}/pro` : "/pro");

export function ProPill({ className = "" }: Readonly<{ className?: string }>) {
  return <span className={`px-1.5 py-0.5 rounded-sm bg-amber text-ink font-heading font-extrabold text-[11px] tracking-[0.1em] ${className}`}>PRO</span>;
}

export function ProLock({ t, crewId, feature }: Readonly<{ t: Dictionary; crewId: string | null | undefined; feature: ProFeature }>) {
  return (
    <section aria-label={t.pro.locked} className="flex flex-col gap-3 p-4 rounded-[18px] border border-gold bg-gold/8">
      <div className="flex items-center gap-2">
        <ProPill />
        <span className="font-heading font-bold text-[15px] tracking-[0.1em] uppercase text-gold">{t.pro.locked}</span>
      </div>
      <p className="font-body text-sm text-soft">{format(t.pro.lockedSub, { feature: proFeatureLabel(t, feature) })}</p>
      <Link href={proHref(crewId)} className="h-11 rounded-md bg-amber text-ink flex items-center justify-center font-heading font-extrabold tracking-[0.06em] uppercase">
        {t.pro.see}
      </Link>
    </section>
  );
}

export function ProGateScreen({ t, crewId, feature, backHref }: Readonly<{ t: Dictionary; crewId: string | null | undefined; feature: ProFeature; backHref: string }>) {
  return (
    <Screen className="gap-4">
      <header className="h-11 flex items-center">
        <Link
          href={backHref}
          aria-label={t.common.back}
          className="w-11 h-11 rounded-pill bg-surface-panel border border-line-strong text-cream flex items-center justify-center"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
      </header>
      <h1 className="font-display font-extrabold text-[34px] leading-none uppercase">{proFeatureLabel(t, feature)}</h1>
      <ProLock t={t} crewId={crewId} feature={feature} />
    </Screen>
  );
}
