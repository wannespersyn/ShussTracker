/**
 * Tournament — Route: /tournaments/[id]
 *
 * Opens a tournament on the screen that fits the viewer (canvas rij 6):
 * finished with a champion → TWinner; organiser → TOrganiser; in a team →
 * TMyTeam; anyone else in the crew → TSpectator. Each links on to the full
 * schedule / poules / knock-out (/tournaments/[id]/live). Old tournaments
 * without a champion (round robin) open the live screen.
 *
 * Data: GET /api/v1/tournaments/{id}/live (every 8 s while running)
 */
import { Redirect, useLocalSearchParams } from "expo-router";
import { useTournamentLive } from "@/lib/useTournamentLive";
import { CenterState, ErrorState } from "@/components/ui";
import { MyTeamView } from "@/components/tournament/MyTeamView";
import { OrganiserView } from "@/components/tournament/OrganiserView";
import { SpectatorView } from "@/components/tournament/SpectatorView";
import { WinnerView } from "@/components/tournament/WinnerView";

export default function TournamentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { live, error, refreshing, reload, act, busy } = useTournamentLive(id);

  if (error && !live) return <ErrorState error={error} onRetry={reload} />;
  if (!live) return <CenterState />;
  const props = { live, act, busy, refreshing, reload: () => void reload() };
  if (live.stage === "finished") return live.champion ? <WinnerView live={live} /> : <Redirect href={{ pathname: "/tournaments/[id]/live", params: { id: live.id } }} />;
  if (live.viewer.isOrganiser) return <OrganiserView {...props} />;
  if (live.viewer.teamId) return <MyTeamView {...props} />;
  return <SpectatorView {...props} />;
}
