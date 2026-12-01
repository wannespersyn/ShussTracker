/**
 * "On this page" list for Privacy & terms (web): jumps to a section and
 * marks the one you're reading in bold.
 */
"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

export function LegalToc({ items }: Readonly<{ items: { id: string; label: string }[] }>) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const onScroll = () => {
      let current = items[0]?.id;
      for (const { id } of items) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < 140) current = id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [items]);
  return (
    <>
      {items.map(({ id, label }) => (
        <a key={id} href={`#${id}`} aria-current={id === active ? "location" : undefined} className={cn("text-[15px]", id === active ? "font-bold text-cream" : "font-medium text-muted hover:text-cream")}>
          {label}
        </a>
      ))}
    </>
  );
}
