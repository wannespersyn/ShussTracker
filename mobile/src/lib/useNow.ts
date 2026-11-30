/**
 * useNow
 *
 * Returns the current time (ms) and refreshes it on an interval, so screens
 * can show "in 5 min" style labels without calling Date.now() during render.
 *
 * Exports: useNow
 */
import { useEffect, useState } from "react";

export function useNow(ms = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}
