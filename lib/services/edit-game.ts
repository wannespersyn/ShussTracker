/**
 * Editing a logged game
 *
 * Fix a game after the fact: who finished where, each player's mamas (games
 * logged without the mat only: a mat game's mamas come from its throws) and
 * kruip for losing teams. Allowed for whoever may delete the game (logger,
 * crew owner, admin); not for tournament or Americano games, whose
 * schedule depends on the result. Elo and stats are computed from the
 * games, so they follow on the next read.
 *
 * Exports: editGameAs, EditGameInput
 */
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { runAtomic } from "@/lib/db/batch";
import { gameTeams, rotationGames, shots, tournamentMatches } from "@/lib/db/schema";
import { ForbiddenError } from "@/lib/db/authz";
import { canDeleteGame } from "@/lib/db/game-permissions";
import { badRequest } from "@/lib/api/http";
import { requireGameAccess } from "@/lib/services/games";

export type EditGameInput = {
  /** gameTeamId → finishing place (1 = won); every team, places 1..n once each. */
  ranks: Record<string, number>;
  /** userId → mamas; games without the mat only. */
  mamas?: Record<string, number>;
  /** gameTeamId → kruip; losing teams only. */
  kruip?: Record<string, boolean>;
};

export async function editGameAs(gameId: string, userId: string, input: EditGameInput): Promise<{ groupId: string | null }> {
  const game = await requireGameAccess(gameId, userId);
  if (!(await canDeleteGame(game, userId))) throw new ForbiddenError();
  const [match, slot] = await Promise.all([
    db.query.tournamentMatches.findFirst({ where: eq(tournamentMatches.gameId, gameId), columns: { id: true } }),
    db.query.rotationGames.findFirst({ where: eq(rotationGames.gameId, gameId), columns: { id: true } }),
  ]);
  if (match || slot) throw new ForbiddenError("Tournament and Americano games can't be edited");

  const teams = await db.query.gameTeams.findMany({ where: eq(gameTeams.gameId, gameId), with: { players: true } });
  const ranks = teams.map((t) => input.ranks[t.id]);
  if (ranks.some((r) => !Number.isInteger(r)) || new Set(ranks).size !== teams.length || ranks.some((r) => r < 1 || r > teams.length)) {
    throw badRequest("Send a place 1..n for every team, each once");
  }

  const onMat = game.matA1Corner !== null;
  const players = teams.flatMap((t) => t.players);
  const mamaFor = input.mamas ?? {};
  for (const [uid, n] of Object.entries(mamaFor)) {
    if (!players.some((p) => p.userId === uid)) throw badRequest("Unknown player");
    if (!Number.isInteger(n) || n < 0 || n > 20) throw badRequest("Mamas must be 0–20");
  }
  if (onMat && Object.keys(mamaFor).length) throw badRequest("A game on the mat keeps the mamas from its throws");

  const rows = Object.keys(mamaFor).map((uid) => players.find((p) => p.userId === uid)!.id);
  await runAtomic((x) => [
    ...teams.map((t) => {
      const rank = input.ranks[t.id];
      const kruip = rank > 1 && (input.kruip?.[t.id] ?? t.kruip);
      return x.update(gameTeams).set({ finalRank: rank, kruip }).where(eq(gameTeams.id, t.id));
    }),
    ...(rows.length ? [x.delete(shots).where(and(inArray(shots.gameTeamPlayerId, rows), eq(shots.fieldHit, "mama"), eq(shots.defense, false)))] : []),
    ...Object.entries(mamaFor)
      .filter(([, n]) => n > 0)
      .map(([uid, n]) => {
        const gtp = players.find((p) => p.userId === uid)!.id;
        return x.insert(shots).values(Array.from({ length: n }, () => ({ gameTeamPlayerId: gtp, fieldHit: "mama" as const })));
      }),
  ]);
  return { groupId: game.groupId };
}

