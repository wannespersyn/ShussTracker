/**
 * Landing page — Route: /
 *
 * Public website. Design: canvas rij 9 "Landing page (web)" (from lg) and
 * "Landing page – gsm" (below lg). Signed-in users go straight to the app.
 * The phone and TV mockups are screenshots of the design's demo artboards
 * (public/landing, dark + light).
 */
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { PRO_PRICE } from "@/lib/legal";
import { PhoneFrame, SiteFooter, SiteLogo, SiteNav, StoreButtons, ThemedShot } from "@/components/site/SiteChrome";

export async function generateMetadata() {
  const t = await getT();
  return { title: "Shussapp", description: t.site.lead };
}

const H2 = "font-heading font-extrabold uppercase leading-none!";

function Icon({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <span className="w-12 h-12 rounded-[14px] bg-gold/10 text-gold flex items-center justify-center">
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

function Check() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

export default async function LandingPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/home");
  const t = await getT();
  const s = t.site;

  const features: { title: string; body: string; icon: ReactNode }[] = [
    { title: s.f1, body: s.f1d, icon: <path d="M13 2 4 14h7l-1 8 9-12h-7z" /> },
    { title: s.f2, body: s.f2d, icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
    {
      title: s.f3,
      body: s.f3d,
      icon: (
        <>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
          <path d="M17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
        </>
      ),
    },
    { title: s.f4, body: s.f4d, icon: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9Z" /> },
    {
      title: s.f5,
      body: s.f5d,
      icon: (
        <>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
          <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
        </>
      ),
    },
    {
      title: s.f6,
      body: s.f6d,
      icon: (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </>
      ),
    },
  ];
  const steps = [
    [s.s1, s.s1d],
    [s.s2, s.s2d],
    [s.s3, s.s3d],
  ];
  const faq = [
    [s.q1, s.a1],
    [s.q2, s.a2],
    [s.q3, s.a3],
    [s.q4, s.a4],
  ];

  return (
    <div className="min-h-screen bg-surface text-cream font-body overflow-x-hidden">
      <div className="max-w-[1440px] mx-auto">
        <SiteNav s={s} home />

        {/* Hero */}
        <section className="px-5 pt-9 pb-2.5 lg:px-18 lg:pt-20 lg:pb-10 flex flex-col xl:flex-row gap-10 xl:items-center">
          <div className="flex-1 flex flex-col gap-4 lg:gap-5.5">
            <span className="self-start h-7 lg:h-7.5 px-3 rounded-full bg-gold/10 text-gold text-[13px] font-bold inline-flex items-center">{s.tag}</span>
            <h1 className="font-heading font-extrabold text-[56px] lg:text-[92px] leading-[0.92]! uppercase">
              {s.h1a}
              <br />
              {s.h1b}
              <br />
              {s.h1c}
            </h1>
            <p className="text-[17px] lg:text-[21px] leading-normal! text-soft max-w-[560px]">{s.lead}</p>
            <StoreButtons s={s} className="mt-1 lg:mt-1.5" />
            <span className="text-[13px] lg:text-sm text-muted text-center lg:text-left">{s.priceNote}</span>
          </div>
          <div aria-hidden="true" className="relative flex-none self-center w-[390px] h-[520px] lg:w-[640px] lg:h-[700px] mt-2.5 lg:mt-0">
            <svg viewBox="0 0 300 250" className="absolute left-0 top-0 w-[180px] h-[150px] lg:-left-10 lg:top-2.5 lg:w-[300px] lg:h-[250px]">
              <path d="M10 240 C80 230 150 190 200 120" fill="none" stroke="var(--color-red)" strokeWidth="10" strokeLinecap="round" opacity="0.35" />
            </svg>
            <SiteLogo className="absolute w-[90px] h-[75px] left-[90px] top-[6px] lg:w-[150px] lg:h-[125px] lg:left-[110px] lg:top-[20px]" />
            <div className="absolute left-[14px] top-[60px] -rotate-5 lg:left-[60px] lg:top-[70px] lg:-rotate-4">
              <PhoneFrame className="w-[211px] h-[438px] lg:w-[297px] lg:h-[624px]">
                <ThemedShot name="crew" w={390} h={844} alt="" />
              </PhoneFrame>
            </div>
            <div className="absolute left-[168px] top-[20px] rotate-4 lg:left-[330px] lg:rotate-3">
              <PhoneFrame className="w-[211px] h-[438px] lg:w-[297px] lg:h-[624px]">
                <ThemedShot name="home" w={390} h={844} alt="" />
              </PhoneFrame>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-4 px-5 py-7.5 lg:px-18 lg:py-17.5 flex flex-col gap-4.5 lg:gap-9">
          <h2 className={`${H2} text-4xl lg:text-[56px]`}>{s.featuresTitle}</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-4.5">
            {features.map((f) => (
              <div key={f.title} className="flex flex-col gap-2.5 p-5 lg:p-6.5 rounded-[22px] bg-surface-raised border border-line">
                <Icon>{f.icon}</Icon>
                <h3 className="font-bold text-[19px] lg:text-[21px]">{f.title}</h3>
                <p className="text-[15px] lg:text-base leading-normal! text-soft">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mx-5 lg:mx-18 p-6 lg:p-14 rounded-3xl lg:rounded-[30px] bg-surface-raised border border-line flex flex-col lg:flex-row gap-6 lg:gap-14">
          {steps.map(([title, body], i) => (
            <div key={title} className="flex-1 flex flex-col gap-1.5 lg:gap-2">
              <span className="font-heading font-extrabold text-5xl lg:text-[64px] leading-none! text-gold">{i + 1}</span>
              <h3 className="font-bold text-xl lg:text-[22px]">{title}</h3>
              <p className="text-[15px] lg:text-base leading-normal! text-soft">{body}</p>
            </div>
          ))}
        </section>

        {/* Tournaments */}
        <section id="tournaments" className="scroll-mt-4 px-5 pt-12.5 pb-5 lg:px-18 lg:pt-22.5 lg:pb-10 flex flex-col xl:flex-row gap-3.5 xl:gap-14 xl:items-center">
          <div className="flex-1 flex flex-col gap-3.5 lg:gap-4.5">
            <span className="text-xs font-bold tracking-[0.08em] uppercase text-gold">{s.tKicker}</span>
            <h2 className={`${H2} text-4xl lg:text-[56px] lg:leading-[0.98]!`}>{s.tTitle}</h2>
            <p className="text-base lg:text-lg leading-[1.55]! text-soft">{s.tBody}</p>
          </div>
          <div aria-hidden="true" className="flex-none w-full max-w-[350px] lg:max-w-[784px] xl:w-[784px] mt-1.5 lg:mt-4 xl:mt-0 rounded-xl lg:rounded-[18px] overflow-hidden border-[6px] lg:border-8 border-[#1b1e1d] lg:shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
            <ThemedShot name="tv" w={1280} h={720} alt="" />
          </div>
        </section>

        {/* Crew Pro + Free */}
        <section id="pro" className="scroll-mt-4 px-5 py-10 lg:px-18 lg:py-17.5 flex flex-col lg:flex-row gap-3.5 lg:gap-10 lg:items-stretch">
          <div className="flex-1 p-7 lg:p-10 rounded-3xl lg:rounded-[30px] bg-amber text-ink flex flex-col gap-3 lg:gap-4">
            <span className="text-[13px] font-extrabold tracking-[0.12em] uppercase">{s.proKicker}</span>
            <span className="font-heading font-extrabold text-5xl lg:text-[64px] leading-none!">{PRO_PRICE}</span>
            <span className="text-base lg:text-[17px] font-semibold">{s.proPer}</span>
            <ul className="flex flex-col gap-2 lg:gap-2.5 mt-1.5 lg:mt-2">
              {[s.p1, s.p2, s.p3, s.p4, s.p5].map((p) => (
                <li key={p} className="flex gap-2.5 items-center text-[15px] lg:text-base">
                  <Check />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex-1 p-7 lg:p-10 rounded-3xl lg:rounded-[30px] bg-surface-raised border border-line flex flex-col gap-3 lg:gap-3.5">
            <span className="text-xs font-bold tracking-[0.08em] uppercase text-muted">{s.freeLabel}</span>
            <span className="font-heading font-extrabold text-5xl lg:text-[64px] leading-none!">€0</span>
            <span className="text-base lg:text-[17px] text-soft">{s.freeBody}</span>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-4 px-5 pt-2.5 pb-10 lg:px-18 lg:pt-10 lg:pb-22.5 flex flex-col lg:flex-row gap-1.5 lg:gap-14">
          <h2 className={`${H2} text-4xl lg:text-[56px] lg:flex-[0_0_380px] mb-3 lg:mb-0`}>{s.faqTitle}</h2>
          <div className="flex-1">
            {faq.map(([q, a]) => (
              <div key={q} className="py-4.5 lg:py-5.5 border-t border-line flex flex-col gap-2">
                <h3 className="font-bold text-[17px] lg:text-[19px]">{q}</h3>
                <p className="text-[15px] lg:text-base leading-normal! text-soft">{a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Closing call to action */}
        <section id="download" className="scroll-mt-4 mx-5 mb-10 lg:mx-18 lg:mb-20 px-5.5 py-7 lg:p-16 rounded-3xl lg:rounded-[30px] bg-surface-raised border border-line flex flex-col lg:flex-row lg:items-center gap-4.5 lg:gap-10">
          <h2 className={`${H2} flex-1 text-4xl lg:text-[56px]`}>{s.ctaTitle}</h2>
          <StoreButtons s={s} />
        </section>

        <SiteFooter s={s} />
      </div>
    </div>
  );
}
