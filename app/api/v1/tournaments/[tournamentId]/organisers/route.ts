/**
 * /api/v1/tournaments/[tournamentId]/organisers
 *
 * POST   `{ userId }` → add a co-organiser (a crew member with an account).
 * DELETE `{ userId }` → remove one (not the owner).
 * Organisers only.
 */
import { api, readJson, str } from "@/lib/api/http";
import { liveCall, requireTournamentUser } from "@/lib/api/tournament";
import { setOrganiser } from "@/lib/db/tournament-live";

type Ctx = { params: Promise<{ tournamentId: string }> };

const handler = (add: boolean) =>
  api<Ctx>(async (req, { params }) => {
    const { tournamentId } = await params;
    const { userId } = await requireTournamentUser(req, tournamentId);
    const target = str(await readJson(req), "userId", 60);
    await liveCall(() => setOrganiser(tournamentId, userId, target, add));
  });

export const POST = handler(true);
export const DELETE = handler(false);
