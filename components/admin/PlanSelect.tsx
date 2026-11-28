/**
 * Plan picker in the app admin's Crews table: Free / Founding Pro / Pro
 * (gift). Looks like the plan label from the design and saves on change.
 */
"use client";

import { cn } from "@/lib/cn";

const OPTIONS = [
  ["free", "Free"],
  ["founding", "Founding Pro"],
  ["gift", "Pro (gift)"],
] as const;

export function PlanSelect({ value, crew, action }: Readonly<{ value: "free" | "founding" | "gift"; crew: string; action: (formData: FormData) => void | Promise<void> }>) {
  return (
    <form action={action}>
      <select
        name="plan"
        defaultValue={value}
        aria-label={`Plan for ${crew}`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className={cn(
          "appearance-none bg-transparent pr-5 text-[13px] font-bold cursor-pointer outline-none bg-no-repeat bg-[right_center] bg-[length:12px]",
          "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239aa19c' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]",
          value === "free" ? "text-muted" : "text-gold",
        )}
      >
        {OPTIONS.map(([v, label]) => (
          <option key={v} value={v} className="bg-surface-raised text-cream">
            {label}
          </option>
        ))}
      </select>
    </form>
  );
}
