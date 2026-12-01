/**
 * QueueList
 *
 * The schedule queue on the laptop: numbered matches with "Ready · Mat 1" or
 * "Waits for …", dragged to change the order (saved through the bound
 * server action), the first `visible` shown with "+ n more" to unfold.
 */
"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import type { ActionResult } from "@/components/organise/ActionButton";

export type QueueRow = { id: string; a: string; b: string; poule: string; status: string; ready: boolean };

export function QueueList({ rows, visible = 8, save }: Readonly<{ rows: QueueRow[]; visible?: number; save: (ids: string[]) => Promise<ActionResult> }>) {
  const [order, setOrder] = useState(rows);
  const [dragId, setDragId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  // Follow the server when it changes (refresh every 5 s), unless dragging.
  const key = rows.map((r) => r.id + r.status).join();
  const [seen, setSeen] = useState(key);
  if (key !== seen && !dragId) {
    setSeen(key);
    setOrder(rows);
  }

  const move = (from: string, to: string) => {
    if (from === to) return;
    const next = [...order];
    const i = next.findIndex((r) => r.id === from);
    const [item] = next.splice(i, 1);
    next.splice(
      next.findIndex((r) => r.id === to),
      0,
      item,
    );
    setOrder(next);
    start(async () => {
      const r = await save(next.map((x) => x.id));
      if (r && r.error) {
        setError(r.error);
        setOrder(rows);
      }
    });
  };

  const shown = all ? order : order.slice(0, visible);
  return (
    <div className="flex flex-col">
      {error && (
        <span role="alert" className="text-xs text-red px-4 pb-2">
          {error}
        </span>
      )}
      <ol className="flex flex-col">
        {shown.map((r, i) => (
          <li
            key={r.id}
            draggable
            onDragStart={() => setDragId(r.id)}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragId) move(dragId, r.id);
              setDragId(null);
            }}
            className={cn("flex items-center gap-3 px-4 py-3 border-t border-line first:border-t-0 cursor-grab", dragId === r.id && "opacity-50")}
          >
            <span className="text-muted" aria-hidden="true">
              <OrganiseIcon name="grip" size={16} />
            </span>
            <span className="w-5 text-sm font-bold text-muted">{i + 1}</span>
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="font-semibold text-[15px] truncate">
                {r.a} <span className="text-muted font-medium">vs</span> {r.b}
              </span>
              <span className={cn("text-xs", r.ready ? "text-mint font-bold" : "text-muted")}>{r.status}</span>
            </span>
            <span className="text-xs text-muted whitespace-nowrap">{r.poule}</span>
            <span className="sr-only">
              <button type="button" disabled={i === 0} onClick={() => move(r.id, order[Math.max(0, order.indexOf(r) - 1)].id)}>
                Move up
              </button>
            </span>
          </li>
        ))}
      </ol>
      {!all && order.length > visible && (
        <button type="button" onClick={() => setAll(true)} className="mx-4 mt-2 h-10 rounded-xl border border-line-strong text-sm font-bold">
          + {order.length - visible} more
        </button>
      )}
    </div>
  );
}
