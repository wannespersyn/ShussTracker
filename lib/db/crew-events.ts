/**
 * Crew events
 *
 * One list of a crew's tournaments of both kinds — fixed-duo brackets and
 * Americano / Mexicano rotations — newest first, with who won the finished
 * ones (live tournaments also carry their progress for the Events hub).
 * Used by the crew page and the crew's tournaments page.
 */
import { getGroupTournaments, getTournament, type TournamentFormat } from "@/lib/db/tournaments";
import { getGroupRotations, getRotation } from "@/lib/db/rotations";
import { getTournamentLive } from "@/lib/db/tournament-live";
import type { RotationMode } from "@/lib/rotation";

export type CrewEvent = {
  kind: "bracket" | "rotation";
  id: string;
  href: string;
  name: string;
  format: TournamentFormat | RotationMode;
  live: boolean;
  createdAt: Date;
  /** Winner's name(s) once it's finished. */
  champion: string | null;
  players: number;
  /** Live tournaments only (Events hub card): "Tournament · 10 mats", "Poules · 18 of 40 played · 20 teams". */
  progress?: { mats: number; teams: number; played: number; total: number; stage: "poules" | "knockout" | "bracket" | "finished" };
};

const first = (n: string | null | undefined) => (n ?? "").trim().split(/\s+/)[0] || "—";

export async function getCrewEvents(groupId: string, opts: { limit?: number } = {}): Promise<CrewEvent[]> {
  const [brackets, rotations] = await Promise.all([getGroupTournaments(groupId), getGroupRotations(groupId)]);
  const all = [
    ...brackets.map((b) => ({ kind: "bracket" as const, id: b.id, createdAt: b.createdAt })),
    ...rotations.map((r) => ({ kind: "rotation" as const, id: r.id, createdAt: r.createdAt })),
  ]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, opts.limit ?? 30);

  const out = await Promise.all(
    all.map(async (e): Promise<CrewEvent | null> => {
      if (e.kind === "bracket") {
        const t = await getTournament(e.id);
        if (!t) return null;
        const live = t.status !== "completed" ? await getTournamentLive(t.id, null) : null;
        return {
          kind: "bracket",
          id: t.id,
          href: `/tournaments/${t.id}`,
          name: t.name,
          format: t.format,
          live: t.status !== "completed",
          createdAt: e.createdAt,
          champion: t.championEntrant?.names ?? null,
          players:
            new Set(
              [...t.winnersRounds, ...t.losersRounds, ...t.roundRobinRounds, ...(t.grandFinal ? [[t.grandFinal]] : [])]
                .flat()
                .flatMap((m) => [m.entrantA?.id, m.entrantB?.id])
                .filter(Boolean),
            ).size * 2,
          ...(live ? { progress: { mats: live.stats.mats, teams: live.teams.length, played: live.stats.played, total: live.stats.total, stage: live.stage } } : {}),
        };
      }
      const r = await getRotation(e.id);
      if (!r) return null;
      const champ = r.status === "completed" ? r.standings.find((s) => s.games > 0) : undefined;
      return {
        kind: "rotation",
        id: r.id,
        href: `/americano/${r.id}`,
        name: r.name,
        format: r.mode,
        live: r.status !== "completed",
        createdAt: e.createdAt,
        champion: champ ? first(r.players.find((p) => p.id === champ.userId)?.name) : null,
        players: r.players.length,
      };
    }),
  );
  return out.filter((x): x is CrewEvent => !!x);
}
