/**
 * /api/v1/me/notifications — the notifications inbox (design: Notifications)
 *
 * GET    → `{ items: InboxItem[], unread }` newest first (max 100, last 30 days).
 *          `?count=1` → `{ unread }` only (the dot on the Home bell).
 * POST   → marks everything read (opening the inbox).
 * DELETE → clears the inbox ("Clear all").
 */
import { api } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { clearInbox, inboxUnread, listInbox, markInboxRead } from "@/lib/inbox";

export const GET = api(async (req) => {
  const userId = await requireApiUser(req);
  if (new URL(req.url).searchParams.get("count") === "1") return { unread: await inboxUnread(userId) };
  return listInbox(userId);
});

export const POST = api(async (req) => {
  await markInboxRead(await requireApiUser(req));
});

export const DELETE = api(async (req) => {
  await clearInbox(await requireApiUser(req));
});
