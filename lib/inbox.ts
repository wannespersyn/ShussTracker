/**
 * Notifications inbox
 *
 * The in-app list behind the bell (design: Notifications): every push is
 * also stored here per user, in the user's language (the newest device's),
 * whether or not that kind is muted on a phone. Opening the inbox marks
 * everything read; items can be deleted one by one or all at once, and are
 * dropped after 30 days.
 *
 * Exports: InboxItem, INBOX_DAYS, storeInbox, listInbox, inboxUnread,
 *          markInboxRead, deleteInboxItem, clearInbox
 */
import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { appPushTokens, inboxItems, pushSubscriptions } from "@/lib/db/schema";
import { DEFAULT_LOCALE } from "@/lib/i18n/config";

export const INBOX_DAYS = 30;
const LIMIT = 100;

export type InboxItem = { id: string; kind: string; title: string; body: string; url: string; createdAt: string; read: boolean };

const cutoff = () => new Date(Date.now() - INBOX_DAYS * 24 * 3600 * 1000);

/** One copy per user; `forLocale` builds the text in a language. */
export async function storeInbox(userIds: string[], kind: string, forLocale: (locale: string) => { title: string; body: string; url: string }) {
  if (userIds.length === 0) return;
  const [apps, webs] = await Promise.all([
    db.select({ userId: appPushTokens.userId, locale: appPushTokens.locale, at: appPushTokens.createdAt }).from(appPushTokens).where(inArray(appPushTokens.userId, userIds)),
    db.select({ userId: pushSubscriptions.userId, locale: pushSubscriptions.locale, at: pushSubscriptions.createdAt }).from(pushSubscriptions).where(inArray(pushSubscriptions.userId, userIds)),
  ]);
  const newest = new Map<string, { locale: string; at: Date }>();
  for (const d of [...apps, ...webs]) {
    const cur = newest.get(d.userId);
    if (!cur || d.at > cur.at) newest.set(d.userId, { locale: d.locale, at: d.at });
  }
  const rows = userIds.map((userId) => {
    const p = forLocale(newest.get(userId)?.locale ?? DEFAULT_LOCALE);
    return { userId, kind, title: p.title.slice(0, 200), body: p.body.slice(0, 500), url: p.url.slice(0, 500) };
  });
  await db.insert(inboxItems).values(rows);
}

/** Newest first (max 100); drops the user's items older than 30 days first. */
export async function listInbox(userId: string): Promise<{ items: InboxItem[]; unread: number }> {
  await db.delete(inboxItems).where(and(eq(inboxItems.userId, userId), lt(inboxItems.createdAt, cutoff())));
  const rows = await db.select().from(inboxItems).where(eq(inboxItems.userId, userId)).orderBy(desc(inboxItems.createdAt)).limit(LIMIT);
  const items = rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, url: r.url, createdAt: r.createdAt.toISOString(), read: r.readAt != null }));
  return { items, unread: items.filter((i) => !i.read).length };
}

export async function inboxUnread(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(inboxItems)
    .where(and(eq(inboxItems.userId, userId), isNull(inboxItems.readAt), sql`${inboxItems.createdAt} >= ${cutoff()}`));
  return row?.n ?? 0;
}

export async function markInboxRead(userId: string) {
  await db.update(inboxItems).set({ readAt: new Date() }).where(and(eq(inboxItems.userId, userId), isNull(inboxItems.readAt)));
}

/** Only the owner's own item. */
export async function deleteInboxItem(userId: string, id: string) {
  await db.delete(inboxItems).where(and(eq(inboxItems.id, id), eq(inboxItems.userId, userId)));
}

export async function clearInbox(userId: string) {
  await db.delete(inboxItems).where(eq(inboxItems.userId, userId));
}
