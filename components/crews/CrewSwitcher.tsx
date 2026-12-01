/**
 * CrewSwitcher
 *
 * The crew switcher: a pill (Home header) or the crew's name as the page
 * title (crew page, `variant="title"`). With 2+ crews it opens a dropdown
 * of the viewer's crews (tapping one remembers it as the active crew and
 * goes to `next`, where ":crewId" becomes the picked crew) plus a link to
 * all crews. With one crew the pill links to /crews and the title is plain.
 *
 * Data: the viewer's crews + the current one; posts to switchCrewAction.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { switchCrewAction } from "@/app/(app)/crews/active-crew-actions";
import { ChevronRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

const TITLE = "font-display font-extrabold text-[34px] tracking-[0.02em] uppercase truncate";
const PILL =
  "h-9 px-3 rounded-pill bg-surface-panel border border-line-strong text-cream font-body font-semibold text-[13px] flex items-center gap-1.5 max-w-40";

export function CrewSwitcher({
  crews,
  currentId,
  currentName,
  next,
  label,
  allLabel,
  variant = "pill",
}: Readonly<{
  crews: { id: string; name: string }[];
  currentId: string;
  currentName: string;
  next: string;
  label: string;
  allLabel: string;
  variant?: "pill" | "title";
}>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const title = variant === "title";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (crews.length < 2) {
    if (title) return <h1 className={TITLE}>{currentName}</h1>;
    return (
      <Link href="/crews" aria-label={label} className={PILL}>
        <span className="truncate">{currentName}</span>
        <ChevronRightIcon className="w-3.5 h-3.5 rotate-90 shrink-0" />
      </Link>
    );
  }

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={title ? "flex items-center gap-1.5 min-w-0 max-w-full text-cream" : PILL}
      >
        {title ? <h1 className={TITLE}>{currentName}</h1> : <span className="truncate">{currentName}</span>}
        <ChevronRightIcon
          className={cn("shrink-0 transition-transform", title ? "w-5 h-5 text-muted" : "w-3.5 h-3.5", open ? "-rotate-90" : "rotate-90")}
        />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            "absolute top-11 z-30 min-w-48 max-w-64 p-1.5 rounded-md bg-surface-raised border border-line-strong shadow-xl flex flex-col",
            title ? "left-0" : "right-0",
          )}
        >
          {crews.map((c) => {
            const active = c.id === currentId;
            return (
              <form key={c.id} action={switchCrewAction}>
                <input type="hidden" name="crewId" value={c.id} />
                <input type="hidden" name="next" value={next.replace(":crewId", c.id)} />
                <button
                  type="submit"
                  role="menuitemradio"
                  aria-checked={active}
                  className={cn(
                    "w-full h-10 px-3 rounded-sm flex items-center gap-2 text-left font-heading font-bold text-sm tracking-[0.06em] uppercase",
                    active ? "text-gold bg-cream/5" : "text-soft hover:bg-cream/5",
                  )}
                >
                  <span className="flex-1 truncate">{c.name}</span>
                  {active && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />}
                </button>
              </form>
            );
          })}
          <div className="h-px bg-line my-1" />
          <Link
            href="/crews"
            role="menuitem"
            className="h-10 px-3 rounded-sm flex items-center font-body font-semibold text-[13px] text-muted hover:bg-cream/5"
          >
            {allLabel}
          </Link>
        </div>
      )}
    </div>
  );
}
