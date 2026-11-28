/**
 * App-admin building blocks — sidebar, page header, cards, switches, search
 * and initials, as in canvas rij 9 "App-admin – …" (desktop, English only).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AdminNavLinks } from "@/components/admin/AdminNavLinks";
import { AdminIcon } from "@/components/admin/AdminIcon";

export { AdminIcon };

export function AdminShell({ adminName, newFeedback, children }: Readonly<{ adminName: string; newFeedback: number; children: ReactNode }>) {
  return (
    <div className="min-h-screen bg-surface text-cream font-body flex flex-wrap">
      <aside className="flex-[1_1_248px] max-w-[248px] px-4 py-6 border-r border-line flex flex-col gap-1.5">
        <span className="font-heading font-extrabold text-2xl px-3 pb-1">SHUSSAPP</span>
        <span className="text-[13px] text-muted px-3 pb-5.5">App admin · {adminName}</span>
        <AdminNavLinks newFeedback={newFeedback} />
      </aside>
      <main className="flex-[999_1_640px] min-w-0 px-9 py-7 flex flex-col gap-5.5">{children}</main>
    </div>
  );
}

export function AdminHeader({ title, sub, children }: Readonly<{ title: string; sub: string; children?: ReactNode }>) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex-1 flex flex-col gap-1">
        <h1 className="font-bold text-[30px] leading-tight">{title}</h1>
        <span className="text-[15px] text-muted">{sub}</span>
      </div>
      {children}
    </div>
  );
}

export function AdminCard({ className, children }: Readonly<{ className?: string; children: ReactNode }>) {
  return <div className={cn("rounded-[18px] bg-surface-raised border border-line", className)}>{children}</div>;
}

/** Column headers of an admin table. */
export function TableHead({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="flex gap-4 px-4 py-3 text-xs font-bold tracking-[0.08em] uppercase text-muted">{children}</div>;
}

export function Initials({ name, size = 32 }: Readonly<{ name: string | null; size?: 32 | 40 }>) {
  const letters = (name ?? "?").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "?";
  return (
    <span className={cn("flex-none bg-chip font-heading font-extrabold flex items-center justify-center", size === 40 ? "w-10 h-10 rounded-xl text-base" : "w-8 h-8 rounded-[10px] text-sm")}>
      {letters}
    </span>
  );
}

/** A switch that submits its form (server action), so it works without JS. */
export function SwitchButton({ on, label, disabled }: Readonly<{ on: boolean; label: string; disabled?: boolean }>) {
  return (
    <button type="submit" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={cn("flex-none w-11 h-6.5 rounded-full relative disabled:opacity-50", on ? "bg-amber" : "bg-chip")}>
      <span className={cn("absolute top-[3px] w-5 h-5 rounded-full bg-white", on ? "right-[3px]" : "left-[3px]")} />
    </button>
  );
}

export function SearchBox({ action, q, placeholder }: Readonly<{ action: string; q?: string; placeholder: string }>) {
  return (
    <form action={action} role="search" className="h-10.5 w-[300px] max-w-full px-3.5 rounded-xl bg-chip text-muted flex items-center gap-2.5">
      <AdminIcon name="search" size={16} />
      <input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className="flex-1 min-w-0 bg-transparent text-sm text-cream placeholder:text-muted outline-none" />
    </form>
  );
}

export function GhostButton({ href, children, type = "button" }: Readonly<{ href?: string; children: ReactNode; type?: "button" | "submit" }>) {
  const cls = "h-10.5 px-4 rounded-xl border border-line-strong bg-transparent text-cream font-bold text-sm inline-flex items-center gap-2 disabled:opacity-50";
  if (href) {
    return href.startsWith("/") ? (
      <Link href={href} className={cls}>
        {children}
      </Link>
    ) : (
      <a href={href} className={cls}>
        {children}
      </a>
    );
  }
  return (
    <button type={type} className={cls}>
      {children}
    </button>
  );
}

export function FillButton({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <button type="submit" className="h-10.5 px-4 rounded-xl bg-amber text-ink font-bold text-sm inline-flex items-center gap-2">
      {children}
    </button>
  );
}

/** "12 min", "3 h", "2 d". */
export function shortAgo(d: Date, now: number) {
  const min = Math.max(0, Math.round((now - d.getTime()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}
