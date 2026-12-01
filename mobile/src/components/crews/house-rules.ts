/**
 * House rules count
 *
 * How many house rules a crew has on, for "House rules · N on" in Crew
 * settings: jokers, ad fundum after empty rounds, extra throw from the box,
 * upside-down caps ×2 and mama in the middle.
 */
import type { Ruleset } from "@shared/rules";

export function activeHouseRules(r: Ruleset): number {
  return [r.jokers > 0, r.emptyRoundsForAll !== null, r.shootingBoxBonus, r.upsideDownDoubles, r.centerZone === "mama"].filter(Boolean).length;
}
