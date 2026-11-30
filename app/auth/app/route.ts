/**
 * GET /auth/app?code=…
 *
 * Where the app's in-app browser lands when it opens the TV screen or the
 * laptop admin: trades the one-time code (lib/web-handoff.ts) for a web
 * session cookie and redirects to the page. A used or expired code goes to
 * /onboarding (sign in with Google as usual).
 */
import { NextResponse, type NextRequest } from "next/server";
import { consumeHandoff, webSessionCookie } from "@/lib/web-handoff";

export async function GET(req: NextRequest) {
  const got = await consumeHandoff(req.nextUrl.searchParams.get("code") ?? "");
  if (!got) return NextResponse.redirect(new URL("/onboarding", req.nextUrl));
  const res = NextResponse.redirect(new URL(got.path, req.nextUrl));
  const https = req.nextUrl.protocol === "https:";
  res.cookies.set(webSessionCookie(https), got.sessionToken, { httpOnly: true, sameSite: "lax", secure: https, path: "/", expires: got.expires });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
