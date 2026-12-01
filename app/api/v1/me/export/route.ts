/**
 * GET /api/v1/me/export
 *
 * Settings › Download your data (GDPR): everything we keep about the
 * signed-in user as one JSON file (see lib/db/export.ts).
 */
import { api, ApiError } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { exportUserData } from "@/lib/db/export";
import { getT } from "@/lib/i18n/server";

export const GET = api(async (req) => {
  const userId = await requireApiUser(req);
  const data = await exportUserData(userId, await getT());
  if (!data) throw new ApiError(401, "unauthorized", "Not signed in");
  return data;
});
