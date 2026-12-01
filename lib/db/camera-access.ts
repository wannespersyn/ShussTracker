/**
 * Camera access
 *
 * The camera logger produces training data, so it is invite-only: an app
 * admin grants it to players they trust (Admin › Camera). Admins
 * (ADMIN_EMAILS) can always use it.
 *
 * Exports: canUseCamera, setCameraAccess, cameraAccessList, findUserByEmail
 */
import { cache } from "react";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { isAdminEmail } from "@/lib/admin";

/** One read per request. */
export const canUseCamera = cache(async (userId: string): Promise<boolean> => {
  const row = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { cameraAccess: true, email: true } });
  return !!row && (row.cameraAccess || isAdminEmail(row.email));
});

export async function setCameraAccess(userId: string, on: boolean) {
  await db.update(users).set({ cameraAccess: on }).where(eq(users.id, userId));
}

/** Everyone who was granted the camera, by name. */
export async function cameraAccessList() {
  return db.query.users.findMany({
    where: eq(users.cameraAccess, true),
    columns: { id: true, name: true, email: true },
    orderBy: asc(users.name),
  });
}

/** A signed-up (non-guest) user by email, case-insensitive. */
export async function findUserByEmail(email: string) {
  return db.query.users.findFirst({
    where: sql`lower(${users.email}) = ${email.trim().toLowerCase()}`,
    columns: { id: true, name: true, email: true, isGuest: true },
  });
}
