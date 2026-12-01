/**
 * Game permissions
 *
 * Who may delete a logged game and who may correct its kruip afterwards.
 */
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { gameTeams, users } from "@/lib/db/schema";
import { isAdminEmail } from "@/lib/admin";
import { isCrewAdmin } from "@/lib/db/crew-roles";

/** Crew admin: the owner, a crew admin or an app admin (lib/db/crew-roles.ts).
 * May delete the crew's tournaments (brackets and Americano / Mexicano) with
 * all their games. Re-exported here for existing callers. */
export { isCrewAdmin };

/** Who may delete a game: whoever logged it, a crew admin, or an app admin. */
export async function canDeleteGame(game: { createdBy: string; groupId: string | null }, userId: string) {
  if (game.createdBy === userId) return true;
  if (game.groupId) return isCrewAdmin(game.groupId, userId);
  const me = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { email: true } });
  return isAdminEmail(me?.email);
}

/** Who may correct a game's kruip after logging: its players, plus whoever
 * may delete the game (logger, crew admin, app admin). */
export async function canEditKruip(game: { id: string; createdBy: string; groupId: string | null }, userId: string) {
  const played = await db.query.gameTeams.findMany({ where: eq(gameTeams.gameId, game.id), with: { players: { columns: { userId: true } } } });
  if (played.some((tm) => tm.players.some((p) => p.userId === userId))) return true;
  return canDeleteGame(game, userId);
}
