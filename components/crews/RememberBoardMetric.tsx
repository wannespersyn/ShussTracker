/**
 * Remember board metric
 *
 * Stores the leaderboard sort a member picked (`?m=` on the crew page) in a
 * per-crew cookie, so the crew page opens on it next time. Renders nothing.
 */
"use client";

import { useEffect } from "react";
import { boardMetricCookie } from "@/lib/board";

export function RememberBoardMetric({ crewId, metric }: Readonly<{ crewId: string; metric: string | null }>) {
  useEffect(() => {
    if (!metric) return;
    document.cookie = `${boardMetricCookie(crewId)}=${encodeURIComponent(metric)}; path=/; max-age=31536000; samesite=lax`;
  }, [crewId, metric]);
  return null;
}
