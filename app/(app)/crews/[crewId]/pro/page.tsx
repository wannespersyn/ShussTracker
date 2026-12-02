/**
 * Crew Pro — Route: /crews/[crewId]/pro?status=
 *
 * What Crew Pro unlocks for this crew, its current status (founding,
 * subscribed via web or app, or free) and, for the owner, the button to
 * subscribe on the web (Stripe Checkout) or manage the subscription.
 */
import { intlLocale } from "@/lib/i18n/config";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireGroupMember, requireSession } from "@/lib/db/authz";
import { crewBilling } from "@/lib/db/billing";
import { crewIsPro } from "@/lib/db/pro";
import { stripeConfigured } from "@/lib/billing/stripe";
import { FREE_MAX_PLAYERS, PRO_FEATURES, type ProFeature } from "@/lib/plan";
import { getLocale, getT } from "@/lib/i18n/server";
import { format } from "@/lib/i18n";
import { Screen } from "@/components/v2";
import { ProPill, proFeatureLabel } from "@/components/pro/ProLock";
import { openBillingPortalAction, startCheckoutAction } from "./actions";

export default async function CrewProPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ crewId: string }>; searchParams: Promise<{ status?: string }> }>) {
  const [{ crewId }, { status }] = await Promise.all([params, searchParams]);
  const session = await requireSession();
  try {
    await requireGroupMember(session.user.id, crewId);
  } catch {
    notFound();
  }
  const [crew, pro, t, locale] = await Promise.all([crewBilling(crewId), crewIsPro(crewId), getT(), getLocale()]);
  if (!crew) notFound();
  const P = t.pro;
  const isOwner = crew.createdBy === session.user.id;
  const date = (d: Date) => new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Brussels" }).format(d);
  const subscribed = pro && (crew.proSource === "stripe" || crew.proSource === "revenuecat");
  const price = process.env.PRO_PRICE_LABEL ?? "€12,99";
  const sub: Record<ProFeature, string> = {
    tournaments: P.featTournamentsSub,
    deepStats: P.featDeepStatsSub,
    wrapped: P.featWrappedSub,
    photos: P.featPhotosSub,
    bigCrew: format(P.featBigCrewSub, { n: FREE_MAX_PLAYERS }),
  };

  return (
    <Screen className="gap-4">
      <header className="h-11 flex items-center gap-3">
        <Link
          href={`/crews/${crewId}`}
          aria-label={t.common.back}
          className="w-11 h-11 shrink-0 rounded-pill bg-surface-panel border border-line-strong text-cream flex items-center justify-center"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <span className="font-body text-sm text-muted truncate">{crew.name}</span>
      </header>

      <div className="flex flex-col gap-1.5">
        <ProPill className="self-start" />
        <h1 className="font-display font-extrabold text-[44px] leading-none uppercase">{P.title}</h1>
        <p className="font-body text-[15px] text-soft">{P.sub}</p>
      </div>

      {status === "success" && (
        <p role="status" className="px-3.5 py-3 rounded-[14px] bg-mint/12 border border-mint/40 font-body text-sm text-mint">
          {P.thanks}
        </p>
      )}
      {status === "canceled" && (
        <p role="status" className="px-3.5 py-3 rounded-[14px] bg-surface-deep border border-line font-body text-sm text-soft">
          {P.canceled}
        </p>
      )}

      {pro && crew.proUntil && (
        <section className="flex flex-col gap-1 px-4 py-3.5 rounded-[18px] border border-gold bg-gold/8">
          <span className="font-heading font-bold text-[17px] tracking-[0.06em] uppercase text-gold">
            {crew.proSource === "founding" ? format(P.founding, { d: date(crew.proUntil) }) : subscribed ? P.activeRenews : format(P.activeUntil, { d: date(crew.proUntil) })}
          </span>
          {crew.proSource === "founding" && <span className="font-body text-sm text-soft">{P.foundingSub}</span>}
        </section>
      )}

      <ul className="flex flex-col gap-2">
        {PRO_FEATURES.map((f) => (
          <li key={f} className="flex items-start gap-3 px-3.5 py-3 rounded-[16px] bg-surface-deep border border-line">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-gold)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            <span className="flex flex-col gap-0.5">
              <span className="font-body font-semibold text-[15px]">{proFeatureLabel(t, f)}</span>
              <span className="font-body text-[13px] text-muted">{sub[f]}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2 pt-1">
        <span className="font-body text-sm text-soft text-center">{format(P.price, { p: price })}</span>
        {!isOwner ? (
          <p className="font-body text-sm text-muted text-center">{P.ownerOnly}</p>
        ) : crew.proSource === "stripe" && crew.stripeCustomerId ? (
          <form action={openBillingPortalAction.bind(null, crewId)}>
            <button type="submit" className="w-full h-13 rounded-[14px] border border-line-strong text-cream font-heading font-extrabold text-lg tracking-[0.06em] uppercase">
              {P.manage}
            </button>
          </form>
        ) : crew.proSource === "revenuecat" ? (
          <p className="font-body text-sm text-muted text-center">{P.priceApp}</p>
        ) : stripeConfigured() ? (
          <form action={startCheckoutAction.bind(null, crewId)}>
            <button type="submit" className="w-full h-14 rounded-[14px] bg-amber text-ink font-heading font-extrabold text-xl tracking-[0.06em] uppercase">
              {P.cta}
            </button>
          </form>
        ) : (
          <p className="font-body text-sm text-muted text-center">{P.soon}</p>
        )}
      </div>
    </Screen>
  );
}
