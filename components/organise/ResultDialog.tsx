/**
 * ResultDialog
 *
 * "Enter result" / "Edit" for organisers on the laptop: pick the match (when
 * there is more than one option), the winner and each team's mamas, then
 * save through the server action. Shows the action's refusal (e.g. the next
 * knock-out match already started).
 *
 * Exports: ResultDialog, ResultValue, ResultOption
 */
"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/components/organise/ActionButton";

type Side = { id: string; name: string };
export type ResultValue = { winnerEntrantId: string; mamasA: number; mamasB: number };
export type ResultOption = { matchId: string; label: string; a: Side; b: Side; initial?: ResultValue };

export function ResultDialog({
  title,
  options,
  save,
  trigger,
  variant = "ghost",
  size = "md",
}: Readonly<{ title: string; options: ResultOption[]; save: (matchId: string, r: ResultValue) => Promise<ActionResult>; trigger: ReactNode; variant?: "ghost" | "fill"; size?: "sm" | "md" }>) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pick, setPick] = useState(options[0]?.matchId ?? "");
  const opt = options.find((o) => o.matchId === pick) ?? options[0];
  const [winner, setWinner] = useState(opt?.initial?.winnerEntrantId ?? "");
  const [mamas, setMamas] = useState<[number, number]>([opt?.initial?.mamasA ?? 0, opt?.initial?.mamasB ?? 0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!opt) return null;
  const { a, b } = opt;

  const counter = (i: 0 | 1, side: Side) => (
    <div className="flex items-center gap-3">
      <span className="flex-1 text-sm text-muted">Mamas · {side.name}</span>
      <button
        type="button"
        aria-label={`One mama less for ${side.name}`}
        onClick={() => setMamas((m) => (i ? [m[0], Math.max(0, m[1] - 1)] : [Math.max(0, m[0] - 1), m[1]]))}
        className="w-9 h-9 rounded-[10px] bg-chip font-bold"
      >
        −
      </button>
      <span className="w-6 text-center font-heading font-extrabold text-xl">{mamas[i]}</span>
      <button
        type="button"
        aria-label={`One mama more for ${side.name}`}
        onClick={() => setMamas((m) => (i ? [m[0], m[1] + 1] : [m[0] + 1, m[1]]))}
        className="w-9 h-9 rounded-[10px] bg-chip font-bold"
      >
        +
      </button>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          ref.current?.showModal();
        }}
        className={cn(
          "font-bold inline-flex items-center gap-2 whitespace-nowrap",
          size === "sm" ? "h-8.5 px-3 text-[13px] rounded-[10px]" : "h-10.5 px-4 text-sm rounded-xl",
          variant === "fill" ? "bg-amber text-ink" : "border border-line-strong text-cream",
        )}
      >
        {trigger}
      </button>
      <dialog ref={ref} aria-label={title} className="m-auto w-[420px] max-w-[92vw] rounded-[18px] bg-surface-raised text-cream border border-line p-0 backdrop:bg-black/60">
        <form
          method="dialog"
          className="p-5 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!winner) return setError("Pick who won");
            start(async () => {
              const r = await save(opt.matchId, { winnerEntrantId: winner, mamasA: mamas[0], mamasB: mamas[1] });
              if (r && r.error) setError(r.error);
              else ref.current?.close();
            });
          }}
        >
          <h2 className="font-bold text-lg">{title}</h2>
          {options.length > 1 && (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold tracking-[0.08em] uppercase text-muted">Match</span>
              <select
                value={pick}
                onChange={(e) => {
                  const next = options.find((o) => o.matchId === e.target.value);
                  setPick(e.target.value);
                  setWinner(next?.initial?.winnerEntrantId ?? "");
                  setMamas([next?.initial?.mamasA ?? 0, next?.initial?.mamasB ?? 0]);
                }}
                className="h-11 px-3 rounded-xl bg-chip text-cream"
              >
                {options.map((o) => (
                  <option key={o.matchId} value={o.matchId}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-bold tracking-[0.08em] uppercase text-muted pb-2">Who won?</legend>
            {[a, b].map((s) => (
              <label key={s.id} className={cn("h-12 px-4 rounded-xl border flex items-center gap-3 cursor-pointer", winner === s.id ? "border-gold bg-gold/10" : "border-line-strong")}>
                <input type="radio" name="winner" value={s.id} checked={winner === s.id} onChange={() => setWinner(s.id)} className="accent-[var(--color-gold)]" />
                <span className="font-bold">{s.name}</span>
              </label>
            ))}
          </fieldset>
          {counter(0, a)}
          {counter(1, b)}
          {error && (
            <span role="alert" className="text-sm text-red">
              {error}
            </span>
          )}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => ref.current?.close()} className="h-10.5 px-4 rounded-xl border border-line-strong font-bold text-sm">
              Cancel
            </button>
            <button type="submit" disabled={pending} className="h-10.5 px-4 rounded-xl bg-amber text-ink font-bold text-sm disabled:opacity-60">
              Save result
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
