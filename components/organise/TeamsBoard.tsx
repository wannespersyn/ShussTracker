/**
 * TeamsBoard
 *
 * Teams admin on the laptop: one column per poule with its teams (name +
 * players, "(guest)"), dragged to another poule before the start, and Edit
 * to (re)name a team. Without poules it is a single list. Both changes go
 * through bound server actions; a refusal shows above the board.
 *
 * Exports: TeamsBoard, BoardTeam, BoardPoule
 */
"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import type { ActionResult } from "@/components/organise/ActionButton";

export type BoardTeam = { id: string; name: string | null; players: { name: string; isGuest: boolean }[] };
export type BoardPoule = { id: string | null; label: string; teams: BoardTeam[] };

export function TeamsBoard({
  poules,
  canMove,
  rename,
  move,
}: Readonly<{
  poules: BoardPoule[];
  canMove: boolean;
  rename: (entrantId: string, name: string | null) => Promise<ActionResult>;
  move: (entrantId: string, pouleId: string) => Promise<ActionResult>;
}>) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (r && r.error) setError(r.error);
    });

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <span role="alert" className="text-sm text-red">
          {error}
        </span>
      )}
      <div className={cn("grid gap-4 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]", pending && "opacity-70")}>
        {poules.map((p) => (
          <section
            key={p.id ?? "all"}
            aria-label={p.label}
            onDragOver={(e) => {
              if (!canMove || !p.id) return;
              e.preventDefault();
              setOver(p.id);
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(null);
              if (drag && p.id && !p.teams.some((t) => t.id === drag)) run(() => move(drag, p.id!));
              setDrag(null);
            }}
            className={cn("rounded-[18px] bg-surface-raised border px-4 py-3.5 flex flex-col gap-2", over === p.id ? "border-gold" : "border-line")}
          >
            <div className="flex items-baseline">
              <h2 className="flex-1 font-bold text-[17px]">{p.label}</h2>
              <span className="text-xs text-muted">{p.teams.length} teams</span>
            </div>
            {p.teams.map((t) => (
              <div
                key={t.id}
                draggable={canMove && !!p.id}
                onDragStart={() => setDrag(t.id)}
                onDragEnd={() => setDrag(null)}
                className={cn("flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-surface-deep", canMove && p.id && "cursor-grab", drag === t.id && "opacity-50")}
              >
                {canMove && p.id && (
                  <span className="text-muted" aria-hidden="true">
                    <OrganiseIcon name="grip" size={16} />
                  </span>
                )}
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="font-bold text-[15px] truncate">{t.name ?? t.players.map((x) => x.name).join(" & ")}</span>
                  <span className="text-xs text-muted truncate">
                    {t.players.map((x) => x.name).join(" & ")}
                    {t.players.some((x) => x.isGuest) && " (guest)"}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`Edit the name of ${t.name ?? t.players.map((x) => x.name).join(" & ")}`}
                  onClick={() => {
                    const name = window.prompt("Team name (empty = show the players)", t.name ?? "");
                    if (name === null) return;
                    run(() => rename(t.id, name.trim() || null));
                  }}
                  className="h-8 px-2.5 rounded-lg border border-line-strong text-xs font-bold"
                >
                  Edit
                </button>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
