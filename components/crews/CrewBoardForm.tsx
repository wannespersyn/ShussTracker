/**
 * CrewBoardForm
 *
 * "Leaderboard" and "End of year" on the manage-crew screen: the default
 * sort everyone sees first, the minimum games for the win-rate board, and
 * whether the crew gets the Christmas look and board (1 Dec – 6 Jan).
 *
 * Data: saves through setCrewBoardAction (owner only, validated server-side).
 */
"use client";

import { useState, useTransition } from "react";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/cn";
import { BOARD_METRICS, MIN_GAMES_RANGE, type BoardMetric, type BoardSettings } from "@/lib/board";
import { setCrewBoardAction } from "@/app/(app)/crews/[crewId]/manage/actions";

const same = (a: BoardSettings, b: BoardSettings) => a.metric === b.metric && a.minGames === b.minGames && a.xmas === b.xmas;

export function CrewBoardForm({ crewId, initial }: Readonly<{ crewId: string; initial: BoardSettings }>) {
  const { t } = useT();
  const M = t.manage;
  const [board, setBoard] = useState<BoardSettings>(initial);
  const [saved, setSaved] = useState<BoardSettings>(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = !same(board, saved);
  const label: Record<BoardMetric, string> = {
    elo: t.crew.metricElo,
    winrate: t.crew.metricWinrate,
    wins: t.crew.metricWins,
    games: t.crew.metricGames,
    mama: t.crew.metricMama,
  };
  const setMin = (n: number) => setBoard((b) => ({ ...b, minGames: Math.min(MIN_GAMES_RANGE.max, Math.max(MIN_GAMES_RANGE.min, n)) }));

  function save() {
    setError(false);
    startTransition(async () => {
      try {
        setSaved(await setCrewBoardAction(crewId, board));
      } catch {
        setError(true);
      }
    });
  }

  return (
    <section aria-labelledby="crew-board" className="flex flex-col gap-3.5 p-3.5 rounded-[18px] bg-surface-deep border border-line">
      <h2 id="crew-board" className="font-heading font-bold text-[13px] tracking-[0.12em] uppercase text-muted">
        {M.boardTitle}
      </h2>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="font-body font-semibold text-[14px]">{M.boardMetric}</legend>
        <p className="font-body text-xs text-muted leading-snug mb-1">{M.boardMetricSub}</p>
        <div className="grid grid-cols-3 gap-1.5">
          {BOARD_METRICS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={board.metric === m}
              onClick={() => setBoard((b) => ({ ...b, metric: m }))}
              className={cn(
                "min-h-10 px-2 py-1.5 rounded-sm border font-body font-semibold text-[13px] leading-tight",
                board.metric === m ? "bg-amber text-ink border-transparent" : "bg-surface-panel border-line-strong text-cream",
              )}
            >
              {label[m]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <span className="flex flex-col gap-0.5">
          <span className="font-body font-semibold text-[14px]">{M.boardMinGames}</span>
          <span className="font-body text-xs text-muted leading-snug">{M.boardMinGamesSub}</span>
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <button type="button" aria-label={M.boardLess} onClick={() => setMin(board.minGames - 1)} className="w-11 h-11 rounded-md border border-line-strong bg-surface-panel text-cream text-xl">
            −
          </button>
          <span className="w-9 text-center font-display font-extrabold text-2xl tabular-nums" aria-live="polite">
            {board.minGames}
          </span>
          <button type="button" aria-label={M.boardMore} onClick={() => setMin(board.minGames + 1)} className="w-11 h-11 rounded-md border border-line-strong bg-surface-panel text-cream text-xl">
            +
          </button>
        </span>
      </div>

      <div className="h-px bg-line" />
      <h3 className="font-heading font-bold text-[13px] tracking-[0.12em] uppercase text-muted">{M.xmasTitle}</h3>
      <label className="flex items-start justify-between gap-3 cursor-pointer">
        <span className="flex flex-col gap-0.5">
          <span className="font-body font-semibold text-[14px]">{M.xmasToggle}</span>
          <span className="font-body text-xs text-muted leading-snug">{M.xmasToggleSub}</span>
        </span>
        <input
          type="checkbox"
          checked={board.xmas}
          onChange={(e) => setBoard((b) => ({ ...b, xmas: e.target.checked }))}
          className="mt-1 w-5 h-5 accent-(--color-gold) shrink-0"
        />
      </label>

      <button type="button" onClick={save} disabled={!dirty || pending} className="h-11 rounded-md bg-amber text-ink font-body font-bold text-sm disabled:opacity-50">
        {pending ? t.mat.saving : dirty ? M.boardSave : M.boardSaved}
      </button>
      {error && (
        <p role="alert" className="font-body text-xs text-red-pale">
          {t.rules.saveFailed}
        </p>
      )}
    </section>
  );
}
