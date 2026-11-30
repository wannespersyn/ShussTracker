/**
 * TvFrame
 *
 * Shows a 1280 × 720 TV screen scaled to fit the window (the public follow
 * page on a phone or laptop): letterboxed on the app's dark background,
 * larger than 1:1 on a big screen.
 *
 * Exports: TvFrame
 */
"use client";

import { useEffect, useState, type ReactNode } from "react";

const W = 1280;
const H = 720;

export function TvFrame({ children }: Readonly<{ children: ReactNode }>) {
  const [scale, setScale] = useState<number | null>(null);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div className="h-dvh w-screen overflow-hidden bg-surface flex items-center justify-center">
      <div style={{ width: W * (scale ?? 1), height: H * (scale ?? 1), visibility: scale === null ? "hidden" : "visible" }}>
        <div style={{ width: W, height: H, transform: `scale(${scale ?? 1})`, transformOrigin: "top left" }}>{children}</div>
      </div>
    </div>
  );
}
