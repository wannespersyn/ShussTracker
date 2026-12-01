/**
 * OrganiseNav
 *
 * Sidebar links of the organiser pages (Overview, Schedule, Results, Teams,
 * Settings) with the active page highlighted, as in the TAdmin artboards.
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";

const LINKS = [
  ["", "overview", "Overview"],
  ["/schedule", "schedule", "Schedule"],
  ["/results", "results", "Results"],
  ["/teams", "teams", "Teams"],
  ["/settings", "settings", "Settings"],
] as const;

export function OrganiseNav({ base }: Readonly<{ base: string }>) {
  const path = usePathname();
  return (
    <nav aria-label="Tournament" className="flex flex-col gap-1.5">
      {LINKS.map(([suffix, icon, label]) => {
        const href = base + suffix;
        const active = suffix === "" ? path === base : path.startsWith(href);
        return (
          <Link
            key={icon}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("h-10.5 px-3 rounded-[10px] flex items-center gap-3 text-[15px]", active ? "bg-gold/10 text-gold font-bold" : "text-soft font-medium hover:text-cream")}
          >
            <OrganiseIcon name={icon} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
