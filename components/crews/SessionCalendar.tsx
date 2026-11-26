/**
 * SessionCalendar
 *
 * The calendar button on the sessions screen: opens a month grid where
 * every night the crew played is marked and can be tapped; the night on
 * screen is filled gold. Arrows step through the months that have games.
 *
 * Data: the crew's nights (YYYY-MM-DD with game count) from its insights.
 */
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { format } from "@/lib/i18n";

type Labels = { open: string; count: string; prev: string; next: string; played: string; picked: string; games: string };

const monthOf = (night: string) => night.slice(0, 7);

export function SessionCalendar({
  crewId,
  nights,
  selected,
  lang,
  labels,
}: Readonly<{ crewId: string; nights: { night: string; games: number }[]; selected: string; lang: string; labels: Labels }>) {
  const months = useMemo(() => [...new Set(nights.map((n) => monthOf(n.night)))].sort(), [nights]);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthOf(selected));
  const byDay = useMemo(() => new Map(nights.map((n) => [n.night, n.games])), [nights]);

  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const monthName = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const shortMonth = new Intl.DateTimeFormat(lang, { month: "short", timeZone: "UTC" }).format(first).replace(".", "");
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))).slice(0, 2),
  );
  const played = nights.filter((n) => monthOf(n.night) === month).length;
  const at = months.indexOf(month);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={labels.open}
          className={cn(
            "h-11 px-3.5 rounded-pill border flex items-center gap-2 font-heading font-bold text-[15px] tracking-[0.08em] uppercase",
            open ? "border-gold bg-gold/14 text-gold" : "border-line-strong bg-surface-panel text-cream",
          )}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
            <path d="M3.5 10h17M8 3v4M16 3v4" />
          </svg>
          {shortMonth}
        </button>
        <span className="font-body text-[13px] text-muted">{format(labels.count, { n: played, month: monthName })}</span>
      </div>

      {open && (
        <div className="flex flex-col gap-2 p-3 rounded-[18px] bg-surface-raised border border-line">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label={labels.prev}
              disabled={at <= 0}
              onClick={() => setMonth(months[at - 1])}
              className="w-10 h-10 rounded-pill flex items-center justify-center text-muted disabled:opacity-30"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
            <span className="font-heading font-extrabold text-lg tracking-[0.08em] uppercase">{monthName}</span>
            <button
              type="button"
              aria-label={labels.next}
              disabled={at < 0 || at >= months.length - 1}
              onClick={() => setMonth(months[at + 1])}
              className="w-10 h-10 rounded-pill flex items-center justify-center text-muted disabled:opacity-30"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </div>
          <div className="grid grid-cols-7 text-center font-heading font-semibold text-xs tracking-[0.08em] uppercase text-muted">
            {weekdays.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: lead }, (_, i) => (
              <span key={`lead-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const night = `${month}-${String(day).padStart(2, "0")}`;
              const games = byDay.get(night);
              const isPicked = night === selected;
              if (!games) {
                return (
                  <span key={night} className="h-10 flex items-center justify-center font-heading font-semibold text-base text-[#5b6460]">
                    {day}
                  </span>
                );
              }
              return (
                <Link
                  key={night}
                  href={`/crews/${crewId}/sessions?night=${night}`}
                  aria-current={isPicked ? "date" : undefined}
                  aria-label={`${day} ${monthName}, ${format(labels.games, { n: games })}`}
                  className={cn(
                    "h-10 rounded-pill flex flex-col items-center justify-center gap-0.5 font-heading font-extrabold text-base leading-none",
                    isPicked ? "bg-amber text-ink" : "text-cream",
                  )}
                >
                  {day}
                  <span className={cn("w-1.25 h-1.25 rounded-pill", isPicked ? "bg-ink" : "bg-gold")} />
                </Link>
              );
            })}
          </div>
          <div className="flex justify-center gap-4 pt-0.5 font-body text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-pill bg-gold" />
              {labels.played}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-pill bg-amber" />
              {labels.picked}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
