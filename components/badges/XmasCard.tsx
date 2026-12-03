/**
 * Christmas card (web, badges v2.1)
 *
 * The design's "Christmas card in the app" (Achievements – alle badges), on
 * top of the Badges tab, 1 Dec – 6 Jan: days left and "n/5 done", one row per
 * challenge (badge, name, n/need or a check, short rule, progress bar, status;
 * Three Kings dimmed with a lock until 1 Jan) and the Christmas Star (grey
 * until all 5 are done). After 6 Jan (through January) the closed card.
 * Clicking a row opens that badge's sheet. Same as the app's XmasCardView.
 *
 * Exports: XmasCardView, cardVisible, CardView
 */
"use client";

import { cn } from "@/lib/cn";
import { format } from "@/lib/i18n";
import { intlLocale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";
import type { Badge } from "@/lib/badges";
import type { cardView } from "@/lib/db/badges";
import { BadgeIcon } from "@/components/badges/BadgeIcon";

export type CardView = NonNullable<ReturnType<typeof cardView>>;

/** Open during the season; the closed card shows through January. */
export function cardVisible(card: CardView | null | undefined, now = new Date()): card is CardView {
  if (!card) return false;
  return card.open || now < new Date(Date.UTC(card.year + 1, 1, 1));
}

function Bar({ pct, done }: Readonly<{ pct: number; done: boolean }>) {
  return (
    <span className="block h-1.25 rounded-full bg-chip overflow-hidden">
      <span className={cn("block h-full", done ? "bg-mint" : "bg-gold")} style={{ width: `${Math.round(Math.min(1, pct) * 100)}%` }} />
    </span>
  );
}

export function XmasCardView({ card, badges, onOpen }: Readonly<{ card: CardView; badges: Badge[]; onOpen: (b: Badge) => void }>) {
  const { t, locale } = useT();
  const b = t.bdg;
  const dateFmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" });
  const badge = (id: string) => badges.find((x) => x.id === id);
  const done = card.rows.filter((r) => r.got).length;

  if (!card.open) {
    return (
      <div className="flex flex-col gap-2 p-4 rounded-[20px] bg-surface-deep border border-line opacity-80">
        <span className="font-display font-extrabold text-[22px] leading-none tracking-[0.02em] uppercase text-muted">{b.closedTitle}</span>
        <span className="font-body text-[13px] text-soft">{format(b.closedBody, { n: done })}</span>
        <span className="flex gap-1.5">
          {card.rows.map((r) => (
            <BadgeIcon key={r.id} id={r.id} got={r.got} size={40} />
          ))}
        </span>
      </div>
    );
  }

  const status = (r: CardView["rows"][number]) => {
    if (r.got) return format(b.doneOn, { d: r.at ? dateFmt.format(new Date(r.at)) : "" });
    if (r.id === "snowball") return card.snowDay > 0 ? format(b.snowNote, { d: card.snowDay, w: card.snowWins }) : b.snowStart;
    if (r.id === "deck-the-tree") return format(b.treeNote, { h: card.crewMama, m: card.myMama });
    if (r.id === "mistletoe" && card.mistletoeWith && r.have > 0) return format(b.mistWith, { h: r.have, name: card.mistletoeWith.split(" ")[0] });
    if (r.id === "three-kings" && !card.kingsOpen) return b.opensJan;
    return format(b.ofN, { h: r.have, n: r.need });
  };
  const star = badge("christmas-star");

  return (
    <div className="flex flex-col p-4 rounded-[20px] bg-surface-deep border border-line">
      <div className="flex items-start gap-2.5 pb-3">
        <span className="flex-1 flex flex-col gap-0.5">
          <span className="font-display font-extrabold text-[22px] leading-none tracking-[0.02em] uppercase text-gold">{b.cardTitle}</span>
          <span className="font-body text-xs text-muted">{card.daysLeft > 0 ? format(b.cardDates, { n: card.daysLeft }) : b.cardDatesLast}</span>
        </span>
        <span className="flex flex-col items-end gap-0.5">
          <span className="font-display font-extrabold text-[26px] leading-none">{done}/5</span>
          <span className="font-body text-[11px] text-muted">{b.cardDone}</span>
        </span>
      </div>
      {card.rows.map((r) => {
        const locked = r.id === "three-kings" && !card.kingsOpen && !r.got;
        const x = badge(r.id);
        const have = r.id === "deck-the-tree" ? card.crewMama : r.have;
        return (
          <button key={r.id} type="button" disabled={!x} onClick={() => x && onOpen(x)} className={cn("flex items-center gap-3 py-2.5 border-t border-line text-left", locked && "opacity-45")}>
            <BadgeIcon id={r.id} got={r.got} size={48} className="shrink-0" />
            <span className="flex-1 min-w-0 flex flex-col gap-1">
              <span className="flex justify-between items-center gap-2">
                <span className="font-body font-bold text-[15px] truncate">{x?.name ?? r.id}</span>
                {r.got ? (
                  <span className="w-6 h-6 shrink-0 rounded-full bg-mint flex items-center justify-center">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-surface)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                ) : locked ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-muted shrink-0"
                    aria-hidden="true"
                  >
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                  </svg>
                ) : (
                  <span className="font-display font-extrabold text-[17px]">
                    {have}/{r.need}
                  </span>
                )}
              </span>
              <span className="font-body text-xs text-muted">{b.cardRule[r.id]}</span>
              <Bar pct={r.got ? 1 : have / r.need} done={r.got} />
              <span className="font-body text-[11px] text-soft">{status(r)}</span>
            </span>
          </button>
        );
      })}
      <button type="button" disabled={!star} onClick={() => star && onOpen(star)} className="flex items-center gap-3 mt-1.5 p-3 rounded-[14px] bg-gold/10 border border-dashed border-gold text-left">
        <BadgeIcon id="christmas-star" got={card.star.got} size={48} className={cn("shrink-0", !card.star.got && "opacity-55")} />
        <span className="flex-1 flex flex-col gap-0.5">
          <span className="font-body font-bold text-[15px]">{star?.name ?? "Christmas Star"}</span>
          <span className="font-body text-xs text-soft">
            {card.star.got ? format(b.starDone, { d: card.star.at ? dateFmt.format(new Date(card.star.at)) : "" }) : format(b.starToGo, { n: 5 - done })}
          </span>
        </span>
      </button>
    </div>
  );
}
