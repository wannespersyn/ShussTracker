/**
 * Active crew look
 *
 * The theme and mama/reset wording of the crew the viewer last picked
 * (crew cookie), for the app shell and the dictionary. Falls back to
 * Leberschuss when no crew was picked or the cookie is not a crew id.
 *
 * Exports: getActiveLook
 * Data: getCrewLook (cross-request cache, no DB hit on a normal navigation).
 */
import { cache } from "react";
import { getRememberedCrewId } from "@/lib/active-crew";
import { getCrewLook, type CrewLook } from "@/lib/db/crew-insights";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_LOOK: CrewLook = { theme: "leberschuss", centerZone: "mama", xmas: true };

export const getActiveLook = cache(async (): Promise<CrewLook> => {
  const crewId = await getRememberedCrewId();
  if (!crewId || !UUID.test(crewId)) return DEFAULT_LOOK;
  return getCrewLook(crewId).catch(() => DEFAULT_LOOK);
});
