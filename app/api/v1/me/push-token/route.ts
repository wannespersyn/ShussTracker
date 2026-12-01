/**
 * /api/v1/me/push-token
 *
 * POST   → `{ token, platform: "ios" | "android" }` registers this device's
 *          Expo push token; the request language (Accept-Language) is stored
 *          so notifications arrive in it.
 *          Returns `{ muted }`: the kinds this device turned off.
 * PATCH  → `{ token, muted: PushKind[] }` sets them (Notification settings:
 *          badges, games, tournaments, crew, wrapped).
 * DELETE → `{ token }` unregisters it (e.g. notifications turned off).
 */
import { api, oneOf, readJson, str } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { getAppPushMuted, PUSH_KINDS, removeAppPushToken, saveAppPushToken, setAppPushMuted, type PushKind } from "@/lib/push";
import { getLocale } from "@/lib/i18n/server";

export const POST = api(async (req) => {
  const userId = await requireApiUser(req);
  const body = await readJson(req);
  const token = str(body, "token", 300);
  await saveAppPushToken(userId, token, oneOf(body, "platform", ["ios", "android"] as const), await getLocale());
  return { muted: (await getAppPushMuted(userId, token)) ?? [] };
});

export const PATCH = api(async (req) => {
  const userId = await requireApiUser(req);
  const body = await readJson(req);
  const raw = Array.isArray(body.muted) ? body.muted : [];
  const muted = raw.filter((k): k is PushKind => typeof k === "string" && (PUSH_KINDS as readonly string[]).includes(k));
  const token = str(body, "token", 300);
  await setAppPushMuted(userId, token, muted);
  return { muted: (await getAppPushMuted(userId, token)) ?? [] };
});

export const DELETE = api(async (req) => {
  const userId = await requireApiUser(req);
  await removeAppPushToken(userId, str(await readJson(req), "token", 300));
});
