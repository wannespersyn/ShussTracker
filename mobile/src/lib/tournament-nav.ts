/**
 * Tournament links to the web
 *
 * The TV screen (/tv/{id}) and the laptop admin (/organise/{id}/…) are web
 * pages; the app opens them in the in-app browser, signed in through a
 * one-time link from POST /web-link (no separate web login). If that call
 * fails the plain page opens (it then asks to sign in).
 *
 * Exports: openTv, openLaptop
 */
import * as WebBrowser from "expo-web-browser";
import { api, apiUrl } from "@/api/client";

async function openSignedIn(path: string) {
  let url = apiUrl(path);
  try {
    url = (await api<{ url: string }>("/web-link", { method: "POST", body: { path } })).url;
  } catch {
    // offline or an older server: the page itself asks to sign in
  }
  await WebBrowser.openBrowserAsync(url);
}

export const openTv = (id: string) => void openSignedIn(`/tv/${id}`);
export const openLaptop = (id: string, page: "" | "schedule" | "results" | "teams" | "settings" = "") => void openSignedIn(`/organise/${id}${page ? `/${page}` : ""}`);
