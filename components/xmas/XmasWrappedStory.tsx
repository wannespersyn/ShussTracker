/**
 * XmasWrappedStory
 *
 * Christmas Wrapped as three story cards (lib/xmas-wrapped.ts): the crew's
 * season, the Christmas champion with prizes, and the viewer's own share
 * card. Tap the right side (or Next) to go on, the left side to go back.
 */
"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { format } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";
import type { XmasWrapped } from "@/lib/xmas-wrapped";
import { ShareButton } from "@/components/game/ShareButton";
import { Snowflake, XmasHat, XmasSnow } from "@/components/xmas/Xmas";

const initials = (name: string) => name.slice(0, 2).toUpperCase();

export function XmasWrappedStory({ data, crewName, myName, closeHref }: Readonly<{ data: XmasWrapped; crewName: string; myName: string; closeHref: string }>) {
  const { t } = useT();
  const X = t.xwrap;
  const [i, setI] = useState(0);
  const last = 2;
  const go = (d: number) => setI((n) => Math.min(last, Math.max(0, n + d)));
  const prizeLabel = { winrate: X.prizeWinrate, games: X.prizeGames, mama: X.prizeMama };
  const prizeValue = (k: "winrate" | "games" | "mama", v: number) => (k === "winrate" ? `${v}%` : String(v));

  return (
    <div className="fixed inset-0 z-50 bg-surface text-cream flex flex-col overflow-hidden">
      <XmasSnow />
      <div className="relative flex gap-1 px-5 pt-4" aria-hidden="true">
        {[0, 1, 2].map((n) => (
          <span key={n} className={cn("flex-1 h-[3px] rounded-pill", n <= i ? "bg-cream" : "bg-cream/25")} />
        ))}
      </div>
      <div className="relative flex justify-between items-center px-5 pt-3">
        <span className="font-heading font-bold text-[13px] tracking-[0.14em] uppercase text-gold">{format(X.period, { crew: crewName })}</span>
        <Link href={closeHref} aria-label={X.close} className="w-11 h-11 rounded-pill flex items-center justify-center text-cream">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
      </div>

      <div className="relative flex-1 min-h-0 overflow-y-auto px-6 pb-6 flex flex-col">
        {i === 0 && (
          <section aria-label={X.title} className="flex-1 flex flex-col justify-center gap-6">
            <h1 className="font-display font-extrabold text-[84px] leading-[0.88] uppercase">{X.title}</h1>
            <p className="font-body text-[17px] leading-relaxed text-soft max-w-80">{X.intro}</p>
            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  [data.crew.games, X.games],
                  [data.crew.players, X.players],
                  [data.crew.mamas, X.mamas],
                ] as const
              ).map(([v, l]) => (
                <span key={l} className="flex flex-col">
                  <span className="font-display font-extrabold text-[40px] leading-none text-gold">{v}</span>
                  <span className="font-body text-xs text-muted">{l}</span>
                </span>
              ))}
            </div>
          </section>
        )}

        {i === 1 && data.champion && (
          <section aria-label={X.champion} className="flex-1 flex flex-col items-center justify-center gap-5 text-center">
            <span className="font-heading font-bold text-[13px] tracking-[0.16em] uppercase text-gold">{X.champion}</span>
            <span className="relative w-36 h-36 rounded-pill bg-amber text-ink flex items-center justify-center font-display font-extrabold text-[52px] shadow-[0_0_60px_rgba(255,182,39,0.4)]">
              {initials(data.champion.name)}
              <XmasHat width={90} className="absolute -top-11 left-10 rotate-12" />
            </span>
            <span className="flex flex-col gap-1">
              <span className="font-display font-extrabold text-[52px] leading-none uppercase">{data.champion.name}</span>
              <span className="font-body text-[15px] text-soft">
                {format(X.championSub, { elo: data.champion.elo, d: `${data.champion.gain >= 0 ? "+" : "−"}${Math.abs(data.champion.gain)}` })}
              </span>
            </span>
            <ul className="w-full flex flex-col gap-2">
              {data.prizes.map((p) => (
                <li key={p.key} className="flex justify-between items-center px-4 py-3 rounded-[14px] bg-surface-deep border border-line">
                  <span className="font-body text-sm text-soft">{prizeLabel[p.key]}</span>
                  <span className="font-body font-bold text-[15px]">
                    {p.who.name} · {prizeValue(p.key, p.value)}
                  </span>
                </li>
              ))}
            </ul>
            {data.runnersUp.length > 0 && (
              <span className="font-body text-[13px] text-muted">{data.runnersUp.map((r, n) => `${n + 2}. ${r.name} · ${r.elo}`).join("   ")}</span>
            )}
          </section>
        )}
        {i === 1 && !data.champion && <p className="flex-1 flex items-center justify-center font-body text-soft">{X.empty}</p>}

        {i === 2 && (
          <section aria-label={format(X.yours, { name: myName })} className="flex-1 flex flex-col justify-center gap-4">
            {data.me ? (
              <>
                <div className="rounded-[26px] bg-cream text-ink p-5 flex flex-col gap-4">
                  <div className="flex justify-between items-center">
                    <span className="font-heading font-bold text-[12px] tracking-[0.14em] uppercase text-gold-dark">{X.title}</span>
                    <Snowflake size={22} className="text-gold-dark" />
                  </div>
                  <span className="flex flex-col gap-1">
                    <span className="font-display font-extrabold text-[48px] leading-[0.95] uppercase">{myName}</span>
                    <span className="font-body text-sm text-[#4a5163]">{format(X.yourRank, { r: data.me.rank, n: data.me.of, elo: data.me.elo })}</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        [String(data.me.games), X.games, ""],
                        [`${data.me.winPct}%`, X.winrate, ""],
                        [String(data.me.wins), X.wins, ""],
                        [String(data.me.mama), X.mamas, "text-red-end"],
                      ] as const
                    ).map(([v, l, c]) => (
                      <span key={l} className="rounded-[16px] bg-white px-3.5 py-3 flex flex-col">
                        <span className={cn("font-display font-extrabold text-[36px] leading-none", c)}>{v}</span>
                        <span className="font-body text-[13px] text-[#4a5163]">{l}</span>
                      </span>
                    ))}
                  </div>
                  <span className="font-heading font-bold text-[12px] tracking-[0.12em] uppercase text-[#4a5163]">
                    {format(X.badges, { n: data.me.badges.filter((b) => b.got).length })}
                  </span>
                  <div className="flex gap-2">
                    {data.me.badges.map((b) => (
                      <span
                        key={b.key}
                        title={t.xbadge[b.key]}
                        className={cn("h-9 px-3 rounded-pill flex items-center font-body font-bold text-xs", b.got ? "bg-gold/25 text-gold-dark" : "border border-dashed border-[#b9b2a4] text-[#8c8576]")}
                      >
                        {t.xbadge[b.key]}
                      </span>
                    ))}
                  </div>
                </div>
                <ShareButton
                  label={X.share}
                  cta={X.share}
                  copiedLabel={t.game.copied}
                  title={format(X.shareTitle, { name: myName, r: data.me.rank, crew: crewName })}
                />
              </>
            ) : (
              <p className="font-body text-[17px] text-soft text-center">{X.notPlayed}</p>
            )}
          </section>
        )}
      </div>

      <div className="relative flex gap-2 px-6 pb-6">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={i === 0}
          className="flex-1 h-12 rounded-pill border border-line-strong font-heading font-bold tracking-[0.08em] uppercase disabled:opacity-30"
        >
          {X.prev}
        </button>
        {i < last ? (
          <button type="button" onClick={() => go(1)} className="flex-[2] h-12 rounded-pill bg-amber text-ink font-heading font-extrabold tracking-[0.08em] uppercase">
            {X.next}
          </button>
        ) : (
          <Link href={closeHref} className="flex-[2] h-12 rounded-pill bg-amber text-ink flex items-center justify-center font-heading font-extrabold tracking-[0.08em] uppercase">
            {X.close}
          </Link>
        )}
      </div>
    </div>
  );
}
