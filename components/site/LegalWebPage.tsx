/**
 * Privacy & terms on the website — the layout of canvas rij 9
 * "Privacy & terms (web)": site nav, "On this page" sidebar, a Privacy /
 * Terms switch, the big title and the eight numbered sections. The copy is
 * the app's (`t.s7.privacy*` / `t.s7.terms*`) with the company details from
 * lib/legal.ts, so web and app always say the same.
 */
import { intlLocale } from "@/lib/i18n/config";
import Link from "next/link";
import { format } from "@/lib/i18n";
import { getLocale, getT } from "@/lib/i18n/server";
import { LEGAL, legalValues } from "@/lib/legal";
import { cn } from "@/lib/cn";
import { SiteFooter, SiteNav } from "@/components/site/SiteChrome";
import { LegalToc } from "@/components/site/LegalToc";

const SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export async function LegalWebPage({ kind }: Readonly<{ kind: "privacy" | "terms" }>) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const s = t.site;
  const S = t.s7 as unknown as Record<string, string>;
  const values = legalValues();
  const updated = new Date(`${LEGAL.updated}T12:00:00Z`).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" });
  const sections = SECTIONS.map((n) => ({
    id: `s${n}`,
    title: S[`${kind}${n}T`],
    short: S[`${kind}${n}T`].replace(/^\d+\.\s*/, ""),
    body: format(S[`${kind}${n}`], values),
  }));
  const title = kind === "privacy" ? s.privacyTitle : s.termsTitle;

  return (
    <div className="min-h-screen bg-surface text-cream font-body">
      <div className="max-w-[1440px] mx-auto">
        <SiteNav s={s} />
        <div className="px-5 py-10 lg:px-18 lg:py-17.5 flex gap-18">
          <aside className="hidden lg:flex flex-[0_0_260px] flex-col pt-[110px]">
            <div className="sticky top-8 flex flex-col gap-3.5">
              <span className="text-xs font-bold tracking-[0.08em] uppercase text-muted">{s.onThisPage}</span>
              <LegalToc items={sections.map(({ id, short }) => ({ id, label: short }))} />
            </div>
          </aside>
          <article className="flex-1 min-w-0 max-w-[760px] flex flex-col gap-2.5">
            <nav aria-label={s.onThisPage} className="flex gap-2">
              {(
                [
                  ["privacy", "/privacy", s.privacy],
                  ["terms", "/terms", s.terms],
                ] as const
              ).map(([k, href, label]) => (
                <Link
                  key={k}
                  href={href}
                  aria-current={k === kind ? "page" : undefined}
                  className={cn("h-8 px-3.5 rounded-full text-sm inline-flex items-center", k === kind ? "bg-surface-raised font-bold text-cream" : "text-muted hover:text-cream")}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <h1 className="font-heading font-extrabold text-5xl lg:text-[64px] leading-none! uppercase mt-3">{title}</h1>
            <span className="text-[15px] text-muted mb-4.5">{format(s.updated, { d: updated })}</span>
            {sections.map((sec) => (
              <section key={sec.id} id={sec.id} className="scroll-mt-6 flex flex-col gap-2 py-4.5 border-t border-line">
                <h2 className="font-bold text-xl">{sec.title}</h2>
                <p className="text-base lg:text-[17px] leading-[1.6]! text-soft">{sec.body}</p>
              </section>
            ))}
          </article>
        </div>
        <SiteFooter s={s} />
      </div>
    </div>
  );
}
