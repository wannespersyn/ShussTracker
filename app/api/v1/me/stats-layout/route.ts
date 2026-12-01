/**
 * /api/v1/me/stats-layout
 *
 * GET → the player's own stats page layout (screens of blocks), or
 *       `{ layout: null }` for the default.
 * PUT → `{ layout }` saves it (sanitized; 400 when nothing valid is left;
 *       402 `pro_required` without Crew Pro).
 */
import { api, badRequest, readJson } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { getStatsLayout, saveStatsLayout } from "@/lib/db/stats-layout";
import { ProRequiredError, userHasPro } from "@/lib/db/pro";

export const GET = api(async (req) => ({ layout: await getStatsLayout(await requireApiUser(req)) }));

export const PUT = api(async (req) => {
  const userId = await requireApiUser(req);
  if (!(await userHasPro(userId))) throw new ProRequiredError("deepStats");
  const body = await readJson(req);
  if (!(await saveStatsLayout(userId, body.layout))) throw badRequest("Invalid layout");
  return { layout: await getStatsLayout(userId) };
});
