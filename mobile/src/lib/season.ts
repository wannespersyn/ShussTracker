/**
 * Christmas season (shared)
 *
 * Re-exports the website's lib/season.ts (1 Dec – 6 Jan window, Christmas
 * Wrapped dates) so shared logic imported via @shared (which asks for
 * "@/lib/season") resolves inside the app too.
 */
export * from "../../../lib/season";
