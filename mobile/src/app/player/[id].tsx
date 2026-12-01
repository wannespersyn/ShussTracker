/**
 * Player screen — Route: /player/[id]
 *
 * Another player's profile, built to the design (Me / profiel, someone else's view):
 * components/profile/ProfileScreen.tsx with a back button and "You vs …"
 * with Compare. Opened from the leaderboard, the home top 3 and the feed.
 * Only players who share a crew with you.
 *
 * Data: GET /api/v1/players/{id}
 */
import { useLocalSearchParams } from "expo-router";
import { ProfileScreen } from "@/components/profile/ProfileScreen";

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileScreen userId={id} />;
}
