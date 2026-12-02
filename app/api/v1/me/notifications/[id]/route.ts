/**
 * DELETE /api/v1/me/notifications/{id} — deletes one inbox item (swipe left).
 * Only your own; an unknown id is a no-op.
 */
import { api } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { deleteInboxItem } from "@/lib/inbox";

export const DELETE = api(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const userId = await requireApiUser(req);
  const { id } = await ctx.params;
  if (/^[0-9a-f-]{36}$/i.test(id)) await deleteInboxItem(userId, id);
});
