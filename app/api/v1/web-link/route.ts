/**
 * POST /api/v1/web-link
 *
 * `{ path }` → `{ url }`: a link that opens a web page signed in as the
 * app's user (TV screen /tv/{id}, laptop admin /organise/{id}/…). The link
 * works once, for 2 minutes. See lib/web-handoff.ts.
 */
import { api, badRequest, readJson, str } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { createHandoff, HANDOFF_PATH } from "@/lib/web-handoff";

export const POST = api(async (req) => {
  const userId = await requireApiUser(req);
  const path = str(await readJson(req), "path", 120);
  if (!HANDOFF_PATH.test(path)) throw badRequest('"path" must be a TV or organise page');
  const code = await createHandoff(userId, path);
  return { url: new URL(`/auth/app?code=${code}`, req.nextUrl).toString() };
});
