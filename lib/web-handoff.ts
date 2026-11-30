/**
 * App → web handoff
 *
 * Lets the app open a web page (the TV screen, the laptop admin) already
 * signed in, without a separate web login: the app asks for a one-time
 * code (2 minutes), the in-app browser opens /auth/app?code=…, and that
 * route turns it into a normal web session and redirects. Codes live in
 * Auth.js' verification_token table (hashed, identifier `handoff|user|path`).
 *
 * Exports: HANDOFF_PATH, createHandoff, consumeHandoff, webSessionCookie
 * Notes: only tournament pages can be opened this way (HANDOFF_PATH).
 */
import { createHash, randomBytes } from "node:crypto";
import { and, eq, like } from "drizzle-orm";
import { db } from "@/lib/db";
import { sessions, verificationTokens } from "@/lib/db/schema";

const LIFETIME_MS = 2 * 60 * 1000;
const WEB_SESSION_MS = 30 * 24 * 3600 * 1000;
const PREFIX = "handoff|";

/** The pages a handoff may open. */
export const HANDOFF_PATH = /^\/(tv|organise)\/[A-Za-z0-9_-]{1,64}(\/(schedule|results|teams|settings))?$/;

const hash = (code: string) => createHash("sha256").update(code).digest("hex");

/** A one-time code for `userId` to open `path` (must match HANDOFF_PATH). */
export async function createHandoff(userId: string, path: string): Promise<string> {
  if (!HANDOFF_PATH.test(path)) throw new Error("path not allowed");
  const code = randomBytes(24).toString("base64url");
  await db.insert(verificationTokens).values({ identifier: `${PREFIX}${userId}|${path}`, token: hash(code), expires: new Date(Date.now() + LIFETIME_MS) });
  return code;
}

/** Uses up a code: a fresh web session for its user + where to go, or null. */
export async function consumeHandoff(code: string): Promise<{ sessionToken: string; expires: Date; path: string } | null> {
  if (!code || code.length > 100) return null;
  const [row] = await db
    .delete(verificationTokens)
    .where(and(eq(verificationTokens.token, hash(code)), like(verificationTokens.identifier, `${PREFIX}%`)))
    .returning();
  if (!row || row.expires.getTime() < Date.now()) return null;
  const [, userId, path] = row.identifier.split("|");
  if (!userId || !path || !HANDOFF_PATH.test(path)) return null;
  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + WEB_SESSION_MS);
  await db.insert(sessions).values({ sessionToken, userId, expires });
  return { sessionToken, expires, path };
}

/** Auth.js' session cookie name (the __Secure- one on https). */
export const webSessionCookie = (https: boolean) => (https ? "__Secure-authjs.session-token" : "authjs.session-token");
