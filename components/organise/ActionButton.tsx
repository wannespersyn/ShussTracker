/**
 * ActionButton
 *
 * A button that runs a server action (bound to its arguments), shows a busy
 * state and, when the action refuses ("Only organisers…", "The next match
 * has already started"), the reason under the button.
 *
 * Exports: ActionButton, ActionResult
 */
"use client";

import { useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ActionResult = { error?: string } | void;

const STYLE = { fill: "bg-amber text-ink border-0", ghost: "bg-transparent text-cream border border-line-strong", danger: "bg-transparent text-red border border-red/40" } as const;

export function ActionButton({
  action,
  children,
  variant = "ghost",
  size = "md",
  label,
  confirm,
  className,
}: Readonly<{
  action: () => Promise<ActionResult>;
  children: ReactNode;
  variant?: keyof typeof STYLE;
  size?: "sm" | "md";
  /** Accessible name when the button shows an icon only. */
  label?: string;
  /** Asks first (e.g. "Start the knock-out now?"). */
  confirm?: string;
  className?: string;
}>) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className={cn("inline-flex flex-col items-end gap-1", className)}>
      <button
        type="button"
        aria-label={label}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const r = await action();
            if (r && r.error) setError(r.error);
          });
        }}
        className={cn(
          "rounded-xl font-bold inline-flex items-center gap-2 disabled:opacity-60 whitespace-nowrap",
          size === "sm" ? "h-8.5 px-3 text-[13px] rounded-[10px]" : "h-10.5 px-4 text-sm",
          STYLE[variant],
        )}
      >
        {children}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red max-w-60 text-right">
          {error}
        </span>
      )}
    </span>
  );
}
