/**
 * AddTeamDialog
 *
 * Teams admin "Add team": pick two crew members who aren't in the
 * tournament yet and an optional team name; saved through the bound server
 * action (before the start only).
 */
"use client";

import { useRef, useState, useTransition } from "react";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import type { ActionResult } from "@/components/organise/ActionButton";

export function AddTeamDialog({ players, add }: Readonly<{ players: { id: string; name: string }[]; add: (players: [string, string], name: string | null) => Promise<ActionResult> }>) {
  const ref = useRef<HTMLDialogElement>(null);
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const select = (value: string, set: (v: string) => void, label: string, other: string) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold tracking-[0.08em] uppercase text-muted">{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)} className="h-11 px-3 rounded-xl bg-chip text-cream">
        <option value="">Choose a player</option>
        {players
          .filter((p) => p.id !== other)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
      </select>
    </label>
  );
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className="h-10.5 px-4 rounded-xl bg-amber text-ink font-bold text-sm inline-flex items-center gap-2">
        <OrganiseIcon name="plus" size={16} />
        Add team
      </button>
      <dialog ref={ref} aria-label="Add team" className="m-auto w-[420px] max-w-[92vw] rounded-[18px] bg-surface-raised text-cream border border-line p-0 backdrop:bg-black/60">
        <form
          className="p-5 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!p1 || !p2) return setError("Pick two players");
            start(async () => {
              const r = await add([p1, p2], name.trim() || null);
              if (r && r.error) setError(r.error);
              else {
                setP1("");
                setP2("");
                setName("");
                ref.current?.close();
              }
            });
          }}
        >
          <h2 className="font-bold text-lg">New team</h2>
          {players.length < 2 && <span className="text-sm text-muted">Everyone in the crew already plays. Add guests to the crew first.</span>}
          {select(p1, setP1, "Player 1", p2)}
          {select(p2, setP2, "Player 2", p1)}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold tracking-[0.08em] uppercase text-muted">Team name (optional)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className="h-11 px-3 rounded-xl bg-chip text-cream" />
          </label>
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
              Add team
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
