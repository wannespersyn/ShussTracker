/**
 * BreakButton
 *
 * Schedule "Add break": asks how many minutes, then no match is called
 * until the break is over (bound server action).
 */
"use client";

import { useTransition } from "react";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import type { ActionResult } from "@/components/organise/ActionButton";

export function BreakButton({ add }: Readonly<{ add: (minutes: number) => Promise<ActionResult> }>) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        const n = Number(window.prompt("Break of how many minutes?", "15"));
        if (!Number.isInteger(n) || n < 1 || n > 240) return;
        start(async () => {
          const r = await add(n);
          if (r && r.error) window.alert(r.error);
        });
      }}
      className="h-10.5 px-4 rounded-xl border border-line-strong font-bold text-sm inline-flex items-center gap-2 disabled:opacity-60"
    >
      <OrganiseIcon name="coffee" size={16} />
      Add break
    </button>
  );
}
