/**
 * App-admin sidebar links (Overview, Users, Crews, Feedback, Camera access)
 * with the active page highlighted and the count of new feedback.
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { AdminIcon } from "@/components/admin/AdminIcon";

const LINKS = [
  ["/admin", "overview", "Overview"],
  ["/admin/users", "users", "Users"],
  ["/admin/crews", "crews", "Crews"],
  ["/admin/feedback", "feedback", "Feedback"],
  ["/admin/camera", "camera", "Camera access"],
] as const;

export function AdminNavLinks({ newFeedback }: Readonly<{ newFeedback: number }>) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1.5">
      {LINKS.map(([href, icon, label]) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn("h-10.5 px-3 rounded-[10px] flex items-center gap-3 text-[15px]", active ? "bg-gold/10 text-gold font-bold" : "text-soft font-medium hover:text-cream")}
          >
            <AdminIcon name={icon} />
            {label}
            {icon === "feedback" && newFeedback > 0 && (
              <span className="ml-auto h-5 min-w-5 px-1.5 rounded-full bg-red text-white text-[11px] font-bold inline-flex items-center justify-center">{newFeedback}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
