/**
 * Tournament API helpers
 *
 * Shared by the /api/v1/tournaments/[id]/* routes: resolves the signed-in
 * crew member for a tournament (404 for anyone else, so ids can't be
 * probed) and turns LiveError / SettingsError into API errors.
 *
 * Exports: requireTournamentUser, liveCall, parseShots
 */
import { eq } from "drizzle-orm";
import { ApiError, badRequest, notFound } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { db } from "@/lib/db";
import { requireGroupMember } from "@/lib/db/authz";
import type { FieldHit, ShotInput } from "@/lib/db/games";
import { tournaments } from "@/lib/db/schema";
import { LiveError } from "@/lib/db/tournament-live";
import { SettingsError } from "@/lib/tournament/settings";

/** The signed-in user, who must be in the tournament's crew. */
export async function requireTournamentUser(req: Request, tournamentId: string): Promise<{ userId: string; groupId: string }> {
  const userId = await requireApiUser(req);
  const [t] = await db.select({ groupId: tournaments.groupId }).from(tournaments).where(eq(tournaments.id, tournamentId)).limit(1);
  if (!t) throw notFound();
  await requireGroupMember(userId, t.groupId).catch(() => {
    throw notFound();
  });
  return { userId, groupId: t.groupId };
}

const STATUS: Record<string, number> = { not_found: 404, forbidden: 403 };

/** Runs a lib/db/tournament-live call, mapping its errors to 4xx. */
export async function liveCall<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof LiveError) throw new ApiError(STATUS[e.code] ?? 409, e.code, e.message);
    if (e instanceof SettingsError) throw badRequest(e.message);
    throw e;
  }
}

const HITS: FieldHit[] = ["1", "2", "3", "mama", "mama_out", "miss"];

/** Optional `shotsByPlayer` (mat logger), shape-checked; players are checked later. */
export function parseShots(raw: unknown): ShotInput[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw badRequest('"shotsByPlayer" must be a list');
  if (raw.length > 400) throw badRequest("Too many shots");
  return raw.map((s) => {
    const shot = s as { playerId?: unknown; fieldHit?: unknown; defense?: unknown };
    if (typeof shot.playerId !== "string") throw badRequest("Every shot needs a playerId");
    if (typeof shot.fieldHit !== "string" || !HITS.includes(shot.fieldHit as FieldHit)) throw badRequest('"fieldHit" must be 1, 2, 3, mama, mama_out or miss');
    return { playerId: shot.playerId, fieldHit: shot.fieldHit as FieldHit, defense: shot.defense === true };
  });
}
