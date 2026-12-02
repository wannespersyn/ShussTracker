/**
 * Push notifications (app side, design PushNotifications – rij 8)
 *
 * Asks permission, gets this device's Expo push token and registers it with
 * the backend (POST /api/v1/me/push-token, which answers the kinds this
 * device muted) — the request language is stored with it, so pushes arrive
 * in the app's language. Registers the action buttons per category (one
 * action, two for badges: Show badge / Share) in that language, and routes
 * taps and actions to the right screen. The token is kept so sign-out can
 * unregister the device and Notification settings can change its kinds.
 *
 * Exports: usePushNotifications, openNotificationUrl, storedPushToken, registerPush, setPushMuted,
 *          PushKind, PUSH_KINDS
 * Notes: remote push needs a development / store build with an EAS project
 * id — in Expo Go or without a project id, registration is silently skipped.
 * The badge picture shows on Android only (iOS would need a service extension).
 */
import { useEffect } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";
import { en } from "@i18n/dictionaries/en";
import { nl } from "@i18n/dictionaries/nl";
import { de } from "@i18n/dictionaries/de";
import { api } from "@/api/client";

const KEY = "shussapp.pushToken";

export const PUSH_KINDS = ["badges", "games", "tournaments", "crew", "wrapped"] as const;
export type PushKind = (typeof PUSH_KINDS)[number];

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export const storedPushToken = () => SecureStore.getItemAsync(KEY).catch(() => null);

/** Action buttons per category (lib/push.ts PushCategory on the server). */
async function setCategories(locale: string) {
  const n = ({ nl, de } as Record<string, typeof en>)[locale]?.notif ?? en.notif;
  const one = (identifier: string, buttonTitle: string) => ({ identifier, buttonTitle, options: { opensAppToForeground: true } });
  await Promise.all([
    Notifications.setNotificationCategoryAsync("badge", [one("open", n.showBadge), one("share", n.share)]),
    Notifications.setNotificationCategoryAsync("tournament", [one("schedule", n.showSchedule)]),
    Notifications.setNotificationCategoryAsync("game", [one("open", n.showGame)]),
    Notifications.setNotificationCategoryAsync("crew", [one("open", n.openCrew)]),
    Notifications.setNotificationCategoryAsync("season", [one("open", n.showLeaderboard)]),
    Notifications.setNotificationCategoryAsync("wrapped", [one("open", n.openWrapped)]),
  ]);
}

/** Registers this device; returns its muted kinds, or null when push isn't
 * possible (simulator, Expo Go, permission refused). Asks permission only
 * when `ask` is set. */
export async function registerPush(locale: string, ask = true): Promise<PushKind[] | null> {
  if (!Device.isDevice) return null;
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", { name: "Shussapp", importance: AndroidImportance.HIGH, lightColor: "#BC162F" });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted" && ask) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;

  await setCategories(locale).catch(() => {});
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const res = await api<{ muted?: PushKind[] }>("/me/push-token", { method: "POST", body: { token, platform: Platform.OS === "ios" ? "ios" : "android" } });
  await SecureStore.setItemAsync(KEY, token);
  return res?.muted ?? [];
}

export async function setPushMuted(muted: PushKind[]): Promise<PushKind[] | null> {
  const token = await storedPushToken();
  if (!token) return null;
  const res = await api<{ muted: PushKind[] }>("/me/push-token", { method: "PATCH", body: { token, muted } });
  return res.muted;
}

/** Pushes link to website paths; open the matching screen. `action` is the
 * tapped button (categories above), or the default tap. Also used by the
 * notifications inbox (app/notifications.tsx). */
export function openNotificationUrl(url: unknown, action?: string) {
  if (typeof url !== "string") return;
  const [path, query = ""] = url.split("?");
  const q = Object.fromEntries(new URLSearchParams(query));
  let m: RegExpExecArray | null;
  if ((m = /^\/game\/([\w-]+)/.exec(path))) return router.push({ pathname: "/game/[id]", params: { id: m[1] } });
  if ((m = /^\/tournaments\/([\w-]+)/.exec(path))) {
    return action === "schedule" ? router.push({ pathname: "/tournaments/[id]/live", params: { id: m[1] } }) : router.push({ pathname: "/tournaments/[id]", params: { id: m[1] } });
  }
  if (path === "/achievements") return router.push({ pathname: "/achievements", params: { crewId: q.crewId, badge: q.badge, ...(action === "share" ? { share: "1" } : {}) } });
  // Someone joined your crew: that crew's leaderboard, not the member list.
  if ((m = /^\/crews\/([\w-]+)/.exec(path))) return router.navigate({ pathname: "/crew", params: { crewId: m[1], section: "board", at: String(Date.now()) } });
  if (path === "/crews") return router.push("/(tabs)/crew");
  if (path === "/wrapped") return router.push({ pathname: "/wrapped", params: { edition: q.edition, year: q.year } });
}

const actionOf = (r: Notifications.NotificationResponse) => (r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? undefined : r.actionIdentifier);

/** Registers this device while signed in (again when the language changes)
 * and routes notification taps. Mount once inside the signed-in area. */
export function usePushNotifications(signedIn: boolean, locale: string) {
  useEffect(() => {
    if (signedIn) registerPush(locale).catch(() => {});
  }, [signedIn, locale]);

  useEffect(() => {
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      openNotificationUrl(last.notification.request.content.data?.url, actionOf(last));
      Notifications.clearLastNotificationResponse();
    }
    const sub = Notifications.addNotificationResponseReceivedListener((r) => openNotificationUrl(r.notification.request.content.data?.url, actionOf(r)));
    return () => sub.remove();
  }, []);
}
