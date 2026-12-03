/**
 * AchievementsView (web, badges v2.1)
 *
 * The app's Achievements screen on the web (design rij 5: Achievements,
 * Badges – alle badges). Two tabs (links, the page loads the data):
 *  - Badges: scope chips for your own view (All crews / per crew), unlocked
 *    / 48 with points and rank, the Christmas card (1 Dec – 6 Jan, closed card
 *    through January), the three latest unlocked, "Almost there" (closest
 *    three, progress ring) and "See all 48 badges" per section (3 per row,
 *    every tile shows its points).
 *  - Leaderboard: the crew's badge points board (crew-only), podium + rows,
 *    crew chips to switch crew.
 * Clicking a badge opens its sheet (tier pill "Epic · 50 pt", what it takes,
 * unlocked date or progress, % of all players). No badge yet (your own
 * view): the design's empty state.
 *
 * Exports: AchievementsView, AchievementsData
 */
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { format } from "@/lib/i18n";
import { intlLocale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";
import type { Badge, BadgeCat } from "@/lib/badges";
import { BadgeIcon, TIER_COLOR, TIER_POINTS } from "@/components/badges/BadgeIcon";
import { cardVisible, XmasCardView, type CardView } from "@/components/badges/XmasCard";

export type AchievementsData = {
  crew: { id: string; name: string };
  badges: Badge[];
  got: number;
  total: number;
  points: number;
  rank: number;
  board: { userId: string; name: string; points: number; got: number; best: string | null; me: boolean }[];
  card: CardView | null;
  /** Set for "All crews": how many crews it covers. */
  crews?: number;
};

type LinkOpt = { href: string; label: string; on: boolean };

const CATS: BadgeCat[] = ["streak", "days", "form", "games", "mama", "social", "shame", "xmas", "card"];

export function AchievementsView({
  data,
  isMe,
  tab,
  tabs,
  scopes,
  crewLinks,
  backHref,
  title,
  openBadge,
}: Readonly<{
  data: AchievementsData;
  isMe: boolean;
  tab: "badges" | "board";
  tabs: [LinkOpt, LinkOpt];
  /** Scope chips (own view with 2+ crews), else null. */
  scopes: LinkOpt[] | null;
  /** Crews for the leaderboard. */
  crewLinks: LinkOpt[];
  backHref: string;
  title: string;
  /** Open this badge's sheet on load (?badge=). */
  openBadge?: string;
}>) {
  const { t, locale } = useT();
  const b = t.bdg;
  const [all, setAll] = useState(false);
  const [sel, setSel] = useState<Badge | null>(() => (openBadge ? (data.badges.find((x) => x.id === openBadge) ?? null) : null));
  const dialog = useRef<HTMLDialogElement>(null);
  const loc = intlLocale(locale);
  const dateFmt = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short" });
  const longFmt = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric" });
  const useAll = data.crews !== undefined;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (sel && !d.open) d.showModal();
    if (!sel && d.open) d.close();
  }, [sel]);

  const latest = data.badges
    .filter((x) => x.got && x.at)
    .sort((x, y) => (y.at ?? "").localeCompare(x.at ?? ""))
    .slice(0, 3);
  const almost = data.badges
    .filter((x) => !x.got && x.have > 0 && x.tier !== "shame")
    .sort((x, y) => y.have / y.need - x.have / x.need)
    .slice(0, 3);
  const podium = [data.board[1], data.board[0], data.board[2]];

  const back = (
    <Link href={backHref} aria-label={t.common.back} className="w-10 h-10 shrink-0 rounded-full bg-chip text-cream flex items-center justify-center">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 6l-6 6 6 6" />
      </svg>
    </Link>
  );

  const sheet = (
    <dialog
      ref={dialog}
      aria-label={sel?.name}
      onClose={() => setSel(null)}
      onClick={(e) => {
        if (e.target === e.currentTarget) setSel(null);
      }}
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-[22px] bg-surface-raised border border-line text-cream p-0 backdrop:bg-black/60"
    >
      {sel && (
        <div className="flex flex-col items-center gap-2 px-5 pt-6 pb-5 text-center">
          <BadgeIcon id={sel.id} got={sel.got} size={140} />
          <span className="px-2 py-0.5 rounded-lg font-body font-bold text-[11px] tracking-[0.08em] uppercase" style={{ color: TIER_COLOR[sel.tier], backgroundColor: `${TIER_COLOR[sel.tier]}26` }}>
            {format(b.tierPts, { t: b.tier[sel.tier], p: TIER_POINTS[sel.tier] })}
          </span>
          <span className="font-display font-extrabold text-[30px] leading-none tracking-[0.02em] uppercase">{sel.name}</span>
          <span className="font-body text-[15px] text-soft">{sel.desc}</span>
          <span className="font-body font-semibold text-[15px] mt-1">
            {sel.got
              ? sel.at
                ? format(b.unlockedOn, { d: longFmt.format(new Date(sel.at)), p: TIER_POINTS[sel.tier] })
                : format(b.unlockedPts, { p: TIER_POINTS[sel.tier] })
              : format(b.progress, { h: sel.have, n: sel.need, p: TIER_POINTS[sel.tier] })}
          </span>
          <span className="font-body text-[13px] text-muted">{format(b.rarity, { p: sel.rarity })}</span>
          <button type="button" onClick={() => setSel(null)} className="mt-3 h-11 w-full rounded-[14px] border border-line-strong font-body font-semibold text-[15px]">
            {b.close}
          </button>
        </div>
      )}
    </dialog>
  );

  if (isMe && data.got === 0 && !all && tab === "badges") {
    return (
      <>
        <header className="flex items-center gap-3 h-11">
          {back}
          <h1 className="flex-1 font-display font-extrabold text-[24px] tracking-[0.03em] uppercase">{b.title}</h1>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center gap-2.5 px-6 pb-24 text-center">
          <span className="w-21 h-21 rounded-[26px] bg-gold/10 flex items-center justify-center mb-1.5">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--color-gold)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8.5 9.5 6 3h4l2 4.5L14 3h4l-2.5 6.5" />
              <circle cx="12" cy="15" r="6" />
              <path d="m12 12.2.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" />
            </svg>
          </span>
          <span className="font-display font-extrabold text-[28px] leading-none tracking-[0.02em] uppercase">{b.emptyTitle}</span>
          <span className="font-body text-[15px] leading-[1.45] text-soft">{format(b.emptyBody, { a: t.ach.firstFlick, b: t.ach.hotHand })}</span>
          <button type="button" onClick={() => setAll(true)} className="self-stretch h-13 mt-3.5 rounded-[14px] bg-amber text-ink font-body font-bold text-base">
            {b.emptyCta}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <header className="flex items-center gap-2.5 h-11">
        {back}
        <h1 className="flex-1 text-center font-display font-extrabold text-[22px] tracking-[0.03em] uppercase truncate">{title}</h1>
        <span className="w-10" />
      </header>

      <nav className="flex p-1 rounded-[22px] bg-chip" aria-label={b.title}>
        {tabs.map((o) => (
          <Link
            key={o.href}
            href={o.href}
            aria-current={o.on ? "page" : undefined}
            className={cn("flex-1 h-9 rounded-[18px] flex items-center justify-center font-body font-semibold text-sm", o.on ? "bg-surface-raised text-cream" : "text-muted")}
          >
            {o.label}
          </Link>
        ))}
      </nav>

      {tab === "badges" ? (
        <>
          {scopes && <Chips label={b.scopeA11y} options={scopes} />}
          <div className="flex items-end justify-between px-1 pt-1">
            <div>
              <div className="font-heading font-bold text-[48px] leading-none">
                {data.got}
                <span className="text-[22px] text-muted"> / {data.total}</span>
              </div>
              <div className="font-body text-[13px] text-muted mt-1.5">{useAll ? format(b.acrossCrews, { n: data.crews ?? 0 }) : b.unlocked}</div>
            </div>
            <div className="text-right">
              <div className="font-heading font-bold text-[30px] leading-none text-gold">{useAll ? format(b.crewsN, { n: data.crews ?? 0 }) : format(b.pt, { n: data.points })}</div>
              <div className="font-body text-[13px] text-muted mt-1.5">{useAll ? b.perCrewPoints : format(b.rankIn, { r: data.rank, crew: data.crew.name })}</div>
            </div>
          </div>

          {!all ? (
            <>
              {cardVisible(data.card) && <XmasCardView card={data.card} badges={data.badges} onOpen={setSel} />}
              {latest.length > 0 && (
                <>
                  <Section>{b.latest}</Section>
                  <div className="flex items-end gap-1.5 pt-4 px-2 pb-4.5 rounded-[22px] bg-surface-raised">
                    {(latest.length === 3 ? [latest[1], latest[0], latest[2]] : latest).map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        onClick={() => setSel(x)}
                        className="flex-1 flex flex-col items-center gap-1 pb-2.5 text-center"
                        style={x === latest[0] ? { flexGrow: 1.3 } : undefined}
                      >
                        <BadgeIcon id={x.id} got size={x === latest[0] ? 84 : 66} />
                        <span className="font-body font-bold text-sm leading-[1.15] line-clamp-2">{x.name}</span>
                        <span className="font-body text-xs text-muted">{x.at ? dateFmt.format(new Date(x.at)) : ""}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {almost.length > 0 && (
                <>
                  <Section>{b.almost}</Section>
                  <div className="rounded-[22px] bg-surface-raised px-3.5 py-1">
                    {almost.map((x, i) => (
                      <button key={x.id} type="button" onClick={() => setSel(x)} className={cn("w-full flex items-center gap-3 min-h-16 text-left", i < almost.length - 1 && "border-b border-line")}>
                        <BadgeIcon id={x.id} got={false} size={40} className="shrink-0" />
                        <span className="flex-1 flex flex-col gap-0.5">
                          <span className="font-body font-semibold text-[15px]">{x.name}</span>
                          <span className="font-body text-xs text-muted">{format(b.toGo, { n: x.need - x.have })}</span>
                        </span>
                        <Ring pct={x.have / x.need} label={`${x.have}/${x.need}`} />
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button type="button" onClick={() => setAll(true)} className="h-12 rounded-[16px] border border-line-strong font-body font-semibold text-[15px]">
                {format(b.seeAll, { n: data.total })}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="flex-1 font-body font-semibold text-sm text-soft px-1">{b.allBadges}</span>
                <button type="button" onClick={() => setAll(false)} className="h-7.5 px-3 rounded-full bg-chip font-body font-semibold text-[13px]">
                  {b.close}
                </button>
              </div>
              {CATS.map((c) => {
                const list = data.badges.filter((x) => x.cat === c);
                if (!list.length) return null;
                return (
                  <section key={c} className="flex flex-col gap-2">
                    <div className="flex items-baseline px-1 pt-1.5">
                      <span className="font-body font-semibold text-[15px]">{b.cat[c]}</span>
                      <span className="ml-auto font-body text-xs text-muted">{format(b.catCount, { a: list.filter((x) => x.got).length, b: list.length })}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {list.map((x) => (
                        <button key={x.id} type="button" onClick={() => setSel(x)} className="flex flex-col items-center gap-1.25 pt-3 px-1.5 pb-2.5 rounded-[18px] bg-surface-raised text-center">
                          <BadgeIcon id={x.id} got={x.got} size={64} />
                          <span className="font-body font-semibold text-[13px] leading-[1.15] line-clamp-2">{x.name}</span>
                          <span className="font-body text-xs text-muted whitespace-nowrap">
                            {x.got ? format(b.pt, { n: TIER_POINTS[x.tier] }) : `${x.have} / ${x.need} · ${format(b.pt, { n: TIER_POINTS[x.tier] })}`}
                          </span>
                          {!x.got && (
                            <span className="block w-[70%] h-0.75 rounded-full bg-chip overflow-hidden">
                              <span className="block h-full bg-gold" style={{ width: `${Math.round(Math.min(1, x.have / x.need) * 100)}%` }} />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </section>
                );
              })}
            </>
          )}
        </>
      ) : (
        <>
          {crewLinks.length > 1 && <Chips label={b.boardOf} options={crewLinks} />}
          {isMe && data.rank > 0 && <span className="font-body text-[13px] text-muted px-1">{format(b.youreOf, { r: data.rank, n: data.board.length })}</span>}
          {data.board.length > 0 && (
            <div className="flex items-end pt-2 px-2 border-b border-line">
              {podium.map((r, i) =>
                r ? (
                  <div key={r.userId} className="flex-1 flex flex-col items-center gap-1 min-w-0" style={i === 1 ? { flexGrow: 1.3 } : undefined}>
                    <span className="font-body font-semibold text-[15px] truncate max-w-full">{r.me ? b.you : r.name}</span>
                    <span className="font-body text-xs text-muted">{format(b.pt, { n: r.points })}</span>
                    <span
                      className={cn(
                        "w-18 mt-1 rounded-t-[12px] flex justify-center pt-1.5 font-display font-extrabold text-2xl",
                        i === 1 ? "bg-gold text-ink" : i === 0 ? "bg-chip text-soft" : "bg-gold/10 text-gold",
                      )}
                      style={{ height: i === 1 ? 64 : i === 0 ? 44 : 32 }}
                    >
                      {i === 1 ? 1 : i === 0 ? 2 : 3}
                    </span>
                  </div>
                ) : (
                  <div key={i} className="flex-1" />
                ),
              )}
            </div>
          )}
          <div>
            {data.board.map((r, i) => (
              <div key={r.userId} className={cn("flex items-center gap-3 min-h-14 px-2 border-b border-line", r.me && "bg-gold/10 rounded-[12px]")}>
                <span className="w-5 font-heading font-bold text-base text-muted">{i + 1}</span>
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className={cn("font-body text-[15px] truncate", r.me ? "font-bold" : "font-semibold")}>{r.me ? b.you : r.name}</span>
                  <span className="font-body text-xs text-muted truncate">{format(r.best ? b.boardLine : b.boardLineNone, { n: r.got, best: r.best ?? "" })}</span>
                </span>
                <span className="font-heading font-bold text-xl">
                  {r.points}
                  <span className="font-body font-semibold text-xs text-muted"> pt</span>
                </span>
              </div>
            ))}
          </div>
          <p className="font-body text-xs leading-[1.4] text-muted px-1.5">{b.boardNote}</p>
        </>
      )}
      {sheet}
    </>
  );
}

function Section({ children }: Readonly<{ children: React.ReactNode }>) {
  return <span className="font-body font-semibold text-sm text-soft px-1 pt-1.5">{children}</span>;
}

function Chips({ label, options }: Readonly<{ label: string; options: LinkOpt[] }>) {
  return (
    <nav aria-label={label} className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-0.5 [scrollbar-width:none]">
      {options.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          aria-current={o.on ? "page" : undefined}
          className={cn("h-8.5 px-3.5 shrink-0 rounded-full flex items-center font-body font-semibold text-[13px]", o.on ? "bg-amber text-ink" : "bg-chip text-soft")}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}

function Ring({ pct, label }: Readonly<{ pct: number; label: string }>) {
  const c = 2 * Math.PI * 24;
  return (
    <span className="relative w-13.5 h-13.5 shrink-0 flex items-center justify-center">
      <svg width="54" height="54" viewBox="0 0 54 54" className="absolute inset-0" aria-hidden="true">
        <circle cx="27" cy="27" r="24" fill="none" stroke="var(--color-chip)" strokeWidth="3.5" />
        <circle
          cx="27"
          cy="27"
          r="24"
          fill="none"
          stroke="var(--color-gold)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${(Math.min(1, pct) * c).toFixed(1)} ${c.toFixed(1)}`}
          transform="rotate(-90 27 27)"
        />
      </svg>
      <span className="relative font-body font-bold text-xs">{label}</span>
    </span>
  );
}
