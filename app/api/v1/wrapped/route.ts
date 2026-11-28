/**
 * GET /api/v1/wrapped?crewId=&edition=year|xmas&year=YYYY
 *
 * Shuss Wrapped (v2, lib/wrapped-v2.ts) for the signed-in player in one
 * crew: `{ ready: true, data }`, or `{ ready: false, reason: "not_open",
 * opensAt }` before it opens, or `{ ready: false, reason: "few_games",
 * games, need }`. For crew members only. No beta flag. `&preview=1` skips the
 * opening date on a local dev server (never in production).
 */
import { api, ApiError, notFound } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupMember } from "@/lib/db/authz";
import { getWrappedV2 } from "@/lib/db/wrapped-v2";
import { getT } from "@/lib/i18n/server";

export const GET = api(async (req) => {
  const userId = await requireApiUser(req);
  const url = new URL(req.url);
  const crewId = url.searchParams.get("crewId") ?? "";
  const edition = url.searchParams.get("edition");
  const year = Number(url.searchParams.get("year"));
  if (!crewId || (edition !== "year" && edition !== "xmas") || !Number.isInteger(year) || year < 2020 || year > 2100) {
    throw new ApiError(400, "bad_request", "crewId, edition and year are required");
  }
  await requireGroupMember(userId, crewId);
  const res = await getWrappedV2(userId, crewId, edition, year, await getT(), new Date(), url.searchParams.get("preview") === "1");
  if (!res) throw notFound();
  return res;
});
