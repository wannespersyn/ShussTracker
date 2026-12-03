/**
 * Christmas season (shared)
 *
 * Re-exports the website's lib/season.ts (1 Dec – 6 Jan window, Christmas
 * Wrapped dates) so shared logic imported via @shared (which asks for
 * "@/lib/season") resolves inside the app too.
 * Notes: the shared file reads `XMAS_START` when called; the app gets it from
 *        `EXPO_PUBLIC_XMAS_START` (mobile/.env). Expo only inlines EXPO_PUBLIC_*
 *        inside mobile/, so it's copied over here.
 */
const early = process.env.EXPO_PUBLIC_XMAS_START;
if (early && !process.env.XMAS_START) {
  try {
    process.env.XMAS_START = early;
  } catch {
    // process.env read-only: the season starts on 1 Dec as usual.
  }
}

// Store screenshots without Christmas: EXPO_PUBLIC_XMAS_OFF=1 in mobile/.env.
if (process.env.EXPO_PUBLIC_XMAS_OFF === "1") {
  try {
    process.env.XMAS_OFF = "1";
  } catch {
    // read-only: season stays on.
  }
}

export * from "../../../lib/season";
