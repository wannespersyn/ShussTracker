/**
 * Log tab — Route: /log
 *
 * Logs a game in the selected crew (components/log/LogGame.tsx), refreshes
 * the crew screens and shows the "saved" screen with everyone's new Elo;
 * "View game" there opens the new game. Opening the tab syncs games that
 * were kept on the phone while offline (lib/pending-games.ts). `?teams=` (a rematch)
 * preloads the teams. The crew dropdown is on the players step.
 *
 * Data: GET /api/v1/crews/{crewId} for the roster, Elo and duo records.
 */
import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCrew } from "@/lib/crew";
import { useQuery } from "@/lib/useQuery";
import type { CrewDetail } from "@/api/types";
import { CenterState, ErrorState } from "@/components/ui";
import { NoCrew } from "@/components/crew/NoCrew";
import { LogGame } from "@/components/log/LogGame";
import { syncPendingGames } from "@/lib/pending-games";
import { colors } from "@/theme";

export default function LogTab() {
  const { crew, version, invalidate } = useCrew();
  const { teams } = useLocalSearchParams<{ teams?: string }>();
  const q = useQuery<CrewDetail>(crew ? `/crews/${crew.id}` : null, version);

  // Games kept on the phone while offline go out as soon as the tab opens.
  useEffect(() => {
    void syncPendingGames().then((n) => n > 0 && invalidate());
  }, [invalidate]);

  if (!crew) return <NoCrew />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <LogGame
        key={`${q.data.crew.id}:${teams ?? ""}`}
        detail={q.data}
        crewSwitch
        doneScreen
        onLogged={invalidate}
        presetPlayerIds={teams ? teams.split(",") : undefined}
        onSaved={(gameId) => {
          if (teams) router.setParams({ teams: undefined });
          router.push({ pathname: "/game/[id]", params: { id: gameId } });
        }}
      />
    </SafeAreaView>
  );
}
