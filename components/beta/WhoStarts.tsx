/**
 * Beta "Wie begint?" step of the log wizard (Beta › A · Nieuwe game): pick
 * Chwazi (fingers) or no preference. When it's done, onStarted gets a
 * one-line summary and the wizard moves on.
 */
"use client";

import { useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/cn";
import { FingerPicker } from "./FingerPicker";

type Opt = "chwazi" | "none";
const GOLD = "#ffb627";

export function WhoStarts({
  onStarted,
  children,
}: Readonly<{
  onStarted: (summary: string) => void;
  /** Extra settings shown above the start button (e.g. shot tracking). */
  children?: ReactNode;
}>) {
  const { t } = useT();
  const S = t.beta.start;
  const opts: Opt[] = ["chwazi", "none"];
  const [sel, setSel] = useState<Opt>("chwazi");
  const [open, setOpen] = useState<Opt | null>(null);

  function then(result: string) {
    setOpen(null);
    onStarted(result);
  }

  function start() {
    if (sel === "none") then(S.noPrefDone);
    else setOpen(sel);
  }

  const meta: Record<Opt, { title: string; desc: string; cta: string; beta: boolean }> = {
    chwazi: { title: "Chwazi", desc: S.optChwaziDesc, cta: S.optChwaziCta, beta: true },
    none: { title: S.noPref, desc: S.noPrefDesc, cta: S.startGame, beta: false },
  };

  const pill = (
    <span className="inline-flex items-center h-4.5 px-1.75 rounded-pill font-heading font-bold text-[10px] leading-none tracking-[0.08em]" style={{ backgroundColor: GOLD, color: "#111" }}>
      {t.beta.pill}
    </span>
  );

  return (
    <>
      <section className="flex flex-col gap-2" aria-labelledby="who-starts">
        <div id="who-starts" className="font-heading font-bold text-[12px] tracking-[0.14em] uppercase text-muted">
          {S.whoStarts}
        </div>
        <div role="radiogroup" aria-labelledby="who-starts" className="flex flex-col gap-2">
          {opts.map((o) => {
            const on = o === sel;
            const m = meta[o];
            return (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setSel(o)}
                className={cn("flex items-center gap-3 px-3.5 py-3 rounded-[16px] bg-surface-deep border-2 text-left text-cream", on ? "" : "border-transparent")}
                style={on ? { borderColor: GOLD } : undefined}
              >
                <span className="w-5.5 h-5.5 rounded-pill shrink-0 flex items-center justify-center border-2" style={{ borderColor: on ? GOLD : "#6e6e6a" }}>
                  <span className="w-2.5 h-2.5 rounded-pill" style={{ background: on ? GOLD : "transparent" }} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 font-body font-bold text-[15px]">
                    {m.title}
                    {m.beta && pill}
                  </span>
                  <span className="block mt-0.5 font-body text-xs text-muted">{m.desc}</span>
                </span>
              </button>
            );
          })}
        </div>

</section>

      {children}

      <button type="button" onClick={start} className="mt-auto h-14.5 rounded-lg flex items-center justify-center gap-2.5 font-heading font-extrabold text-xl tracking-[0.05em] uppercase" style={{ backgroundColor: GOLD, color: "#111" }}>
        {meta[sel].cta}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>

      {open === "chwazi" && <FingerPicker onClose={() => setOpen(null)} doneLabel={S.startGame} onDone={() => then(S.chwaziDone)} />}
    </>
  );
}
