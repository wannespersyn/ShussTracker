/**
 * /api/v1/tournaments/[tournamentId]/matches/[matchId]
 *
 * POST  → enter a result (TResult): `{ winnerEntrantId, mamasByPlayer? |
 *         mamasA?, mamasB?, shotsByPlayer?, kruip? }`. Who may: the
 *         tournament's scoreEntry setting. Logs the game at once; with
 *         "players in the match" it waits for the other team (status
 *         "entered"), otherwise it counts and the winner moves on.
 *         Returns `{ gameId, status }`.
 * PATCH → organiser edits a result (same body); logged as an edit. In the
 *         knock-out only while the next match hasn't started (409 too_late).
 */
import { after } from "next/server";
import { api, readJson, str } from "@/lib/api/http";
import { liveCall, parseShots, requireTournamentUser } from "@/lib/api/tournament";
import { editResult, enterResult, type ResultInput } from "@/lib/db/tournament-live";
import { expireCrew } from "@/lib/cache-tags";
import { notifyGameLogged } from "@/lib/notify";

type Ctx = { params: Promise<{ tournamentId: string; matchId: string }> };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

function resultInput(body: Record<string, unknown>): ResultInput {
  const byPlayer = body.mamasByPlayer;
  return {
    winnerEntrantId: str(body, "winnerEntrantId", 60),
    mamasByPlayer:
      byPlayer && typeof byPlayer === "object" && !Array.isArray(byPlayer)
        ? Object.fromEntries(Object.entries(byPlayer as Record<string, unknown>).map(([k, v]) => [k, num(v) ?? 0]))
        : undefined,
    mamasA: num(body.mamasA),
    mamasB: num(body.mamasB),
    shotsByPlayer: parseShots(body.shotsByPlayer),
    kruip: body.kruip === true,
  };
}

export const POST = api<Ctx>(async (req, { params }) => {
  const { tournamentId, matchId } = await params;
  const { userId, groupId } = await requireTournamentUser(req, tournamentId);
  const input = resultInput(await readJson(req));
  const out = await liveCall(() => enterResult(tournamentId, matchId, userId, input));
  expireCrew(groupId);
  after(() => notifyGameLogged(out.gameId, userId).catch(() => {}));
  return Response.json(out, { status: 201 });
});

export const PATCH = api<Ctx>(async (req, { params }) => {
  const { tournamentId, matchId } = await params;
  const { userId, groupId } = await requireTournamentUser(req, tournamentId);
  const input = resultInput(await readJson(req));
  await liveCall(() => editResult(tournamentId, matchId, userId, input));
  expireCrew(groupId);
});
