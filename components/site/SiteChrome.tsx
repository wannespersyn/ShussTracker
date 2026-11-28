/**
 * Public website chrome — nav bar, footer, store buttons and theme-aware
 * screenshots shared by the landing page and Privacy & terms.
 *
 * Design: canvas rij 9 "Landing page (web)", "Landing page – gsm" and
 * "Privacy & terms (web)". Desktop from lg, the phone layout below.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n";
import { CONTACT_HREF, STORE_LINKS } from "@/lib/site";
import { cn } from "@/lib/cn";

type S = Dictionary["site"];

/** The red cap logo (public/logo-cap.svg, same art as the app icon). */
export function SiteLogo({ className }: Readonly<{ className?: string }>) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo-cap.svg" alt="" aria-hidden="true" width={40} height={34} className={className} />;
}

/** `home` = the links point at sections of this page; elsewhere at `/#…`. */
export function SiteNav({ s, home = false }: Readonly<{ s: S; home?: boolean }>) {
  const base = home ? "" : "/";
  const links = [
    [`${base}#features`, s.navFeatures],
    [`${base}#tournaments`, s.navTournaments],
    [`${base}#pro`, s.navPro],
    [`${base}#faq`, s.navFaq],
  ] as const;
  return (
    <nav aria-label="Site" className="relative h-16 lg:h-19 px-4 lg:px-18 flex items-center gap-2.5 lg:gap-8 border-b border-line">
      <Link href="/" className="flex items-center gap-2.5 text-cream">
        <SiteLogo className="w-8 h-[27px] lg:w-10 lg:h-[34px]" />
        <span className="font-heading font-extrabold text-[22px] lg:text-[26px] leading-none">SHUSSAPP</span>
      </Link>
      <span className="flex-1" />
      {links.map(([href, label]) => (
        <a key={href} href={href} className="hidden lg:inline text-[15px] text-soft hover:text-cream">
          {label}
        </a>
      ))}
      <Link href="/onboarding" className="hidden lg:inline-flex h-10.5 px-4.5 rounded-xl border border-line-strong font-bold text-sm items-center text-cream">
        {s.openApp}
      </Link>
      <a href="#download" className="lg:hidden h-10 px-3.5 rounded-xl bg-amber text-ink font-bold text-sm inline-flex items-center">
        {s.getApp}
      </a>
      <details className="lg:hidden group">
        <summary aria-label={s.menu} className="list-none [&::-webkit-details-marker]:hidden w-11 h-11 rounded-xl flex items-center justify-center text-cream cursor-pointer">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </summary>
        <div className="absolute left-0 right-0 top-16 z-20 bg-surface border-b border-line px-5 py-2 flex flex-col">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="min-h-12 flex items-center text-base text-soft border-b border-line last:border-0">
              {label}
            </a>
          ))}
          <Link href="/onboarding" className="min-h-12 flex items-center text-base font-bold text-cream">
            {s.openApp}
          </Link>
        </div>
      </details>
    </nav>
  );
}

export function SiteFooter({ s }: Readonly<{ s: S }>) {
  const links = [
    ["/privacy", s.privacy],
    ["/terms", s.terms],
    ["/feedback", s.feedback],
  ] as const;
  return (
    <footer className="px-5 lg:px-18 py-8 lg:py-10 border-t border-line flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-7 text-sm text-muted">
      <span className="font-heading font-extrabold text-xl text-cream">SHUSSAPP</span>
      <span>{s.made}</span>
      <span className="hidden lg:block flex-1" />
      <div className="flex flex-wrap gap-x-5 lg:gap-7">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="min-h-11 lg:min-h-0 inline-flex items-center text-muted hover:text-cream">
            {label}
          </Link>
        ))}
        <a href={CONTACT_HREF} className="min-h-11 lg:min-h-0 inline-flex items-center text-muted hover:text-cream">
          {s.contact}
        </a>
      </div>
    </footer>
  );
}

function StoreButton({ href, small, big, stretch }: Readonly<{ href: string; small: string; big: string; stretch?: boolean }>) {
  return (
    <a href={href} className={cn("h-14 px-4 lg:px-5 rounded-[14px] bg-amber text-ink inline-flex items-center gap-3", stretch && "flex-1 justify-center lg:flex-none")}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="7" y="2" width="10" height="20" rx="2.5" />
        <path d="M11 18h2" />
      </svg>
      <span className="flex flex-col leading-[1.1]!">
        <span className="text-xs font-semibold">{small}</span>
        <span className="text-lg font-extrabold">{big}</span>
      </span>
    </a>
  );
}

export function StoreButtons({ s, className }: Readonly<{ s: S; className?: string }>) {
  return (
    <div className={cn("flex gap-2.5 lg:gap-3", className)}>
      <StoreButton href={STORE_LINKS.ios} small={s.downloadFor} big="iPhone" stretch />
      <StoreButton href={STORE_LINKS.android} small={s.getItOn} big="Android" stretch />
    </div>
  );
}

/** Bump when the screenshots in public/landing change, so browsers don't keep
 * showing the old ones (2: fictional names on the tournament TV, 27 nov). */
const SHOT_VERSION = 2;

/** A screenshot from the design in the dark and the light look; CSS shows the
 * one that matches the site theme (globals.css `.shot-dark` / `.shot-light`). */
export function ThemedShot({ name, w, h, alt }: Readonly<{ name: string; w: number; h: number; alt: string }>) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/landing/${name}-dark.webp?v=${SHOT_VERSION}`} alt={alt} width={w} height={h} className="shot-dark block w-full h-auto" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/landing/${name}-light.webp?v=${SHOT_VERSION}`} alt={alt} width={w} height={h} className="shot-light block w-full h-auto" />
    </>
  );
}

/** Phone frame around a 390×844 screenshot, scaled to `width`. */
export function PhoneFrame({ children, className }: Readonly<{ children: ReactNode; className?: string }>) {
  return <div className={cn("rounded-[18px] lg:rounded-[26px] overflow-hidden border-8 border-[#1b1e1d] shadow-[0_30px_80px_rgba(0,0,0,0.45)] bg-surface", className)}>{children}</div>;
}
