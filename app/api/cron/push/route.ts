/**
 * GET /api/cron/push — daily (vercel.json, 09:13 UTC): date-bound pushes
 * (season start, Wrapped ready; lib/notify-broadcast.ts). Vercel Cron sends
 * `Authorization: Bearer $CRON_SECRET`; anything else gets 401.
 */
import { runDailyPushes } from "@/lib/notify-broadcast";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json({ sent: await runDailyPushes() });
}
