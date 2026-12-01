/**
 * Crew Pro
 *
 * Pro is per crew. Founding crews (there before v2) get it free until
 * 1 March 2027; others subscribe on the web (Stripe) or in the app
 * (App Store / Google Play via RevenueCat). Admins can gift it.
 *
 * What Pro unlocks: tournaments and Americano / Mexicano, deep stats (own
 * stats screens, head-to-head), Wrapped and the Christmas leaderboard,
 * game photos, and crews bigger than FREE_MAX_PLAYERS.
 *
 * Exports: PlanInfo, isPro, ProFeature, PRO_FEATURES, FREE_MAX_PLAYERS,
 *          FOUNDING_UNTIL, proGatesOn
 * Notes: pure. Set PRO_GATES=off (env) to unlock everything, e.g. while
 *        testing or if billing is down.
 */
export type PlanInfo = { plan: "free" | "founding" | "pro"; proUntil: Date | null };

export type ProFeature = "tournaments" | "deepStats" | "wrapped" | "photos" | "bigCrew";
export const PRO_FEATURES: ProFeature[] = ["tournaments", "deepStats", "wrapped", "photos", "bigCrew"];

/** Members (guests included) a free crew can have. */
export const FREE_MAX_PLAYERS = 30;
export const FOUNDING_UNTIL = new Date("2027-02-28T23:00:00Z");

export function proGatesOn(): boolean {
  return process.env.PRO_GATES !== "off";
}

export function isPro(info: PlanInfo, now: Date = new Date()): boolean {
  if (info.plan === "free") return false;
  return !info.proUntil || info.proUntil.getTime() > now.getTime();
}
