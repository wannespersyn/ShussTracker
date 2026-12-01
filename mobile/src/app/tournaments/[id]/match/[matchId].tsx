/**
 * Play a tournament match — Route: /tournaments/[id]/match/[matchId]
 *
 * TResult's "Play it on the mat instead" (and every match when shot logging
 * is required): the log flow with both teams locked in. Saving enters the
 * result like TResult does; mamas come from the logged throws. With
 * confirmation on, the other team then confirms it (TConfirm).
 *
 * Data: GET /api/v1/tournaments/{id}/live + /crews/{crewId},
 *       POST /api/v1/tournaments/{id}/matches/{matchId}
 */
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { teamMap, teamName } from "@/lib/tournament-view";
import { useQuery } from "@/lib/useQuery";
import { useTournamentLive } from "@/lib/useTournamentLive";
import { CenterState, ErrorState } from "@/components/ui";
import { Header } from "@/components/Header";
import { LogGame } from "@/components/log/LogGame";
import type { Team } from "@/lib/teams";
import { colors } from "@/theme";

export default function PlayMatch() {
  const { id, matchId } = useLocalSearchParams<{ id: string; matchId: string }>();
  const { version, invalidate } = useCrew();
  const { live, error, reload } = useTournamentLive(id);
  const cq = useQuery<CrewDetail>(live ? `/crews/${live.groupId}` : null, version);

  const err = error ?? cq.error;
  if (err && !(live && cq.data)) return <ErrorState error={err} onRetry={() => (error ? reload() : cq.reload())} />;
  if (!live || !cq.data) return <CenterState />;

  const match = live.matches.find((m) => m.id === matchId);
  if (!match?.a || !match.b || match.winner) return <CenterState title="—" />;
  const teams = teamMap(live);
  const lockedTeams: Team[] = [match.a, match.b].map((tid) => {
    const team = teams.get(tid)!;
    return { id: team.id, label: teamName(team, live), players: team.players.map((p) => ({ id: p.id, name: p.name })) };
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <Header title={live.name} />
      <LogGame
        detail={cq.data}
        lockedTeams={lockedTeams}
        submit={async (result) => {
          const winner = result.teams.find((x) => x.finalRank === 1)!;
          const res = await api<{ gameId: string }>(`/tournaments/${id}/matches/${matchId}`, {
            method: "POST",
            body: { winnerEntrantId: winner.id, shotsByPlayer: result.shotsByPlayer, kruip: result.teams.some((x) => x.finalRank !== 1 && x.kruip) },
          });
          return res.gameId;
        }}
        onSaved={() => {
          invalidate();
          router.back();
        }}
      />
    </SafeAreaView>
  );
}
