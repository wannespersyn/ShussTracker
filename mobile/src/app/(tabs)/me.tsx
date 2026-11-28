/**
 * Me tab — Route: /me
 *
 * Your own player profile, built to the design (Me / profiel, "me"):
 * components/profile/ProfileScreen.tsx. Settings (name, language, crews,
 * help, beta, sign out, account deletion) sit behind the gear in its
 * header (/settings).
 *
 * Data: GET /api/v1/players/{myId}
 */
import { useAuth } from "@/auth/AuthProvider";
import { CenterState } from "@/components/ui";
import { ProfileScreen } from "@/components/profile/ProfileScreen";

export default function MeTab() {
  const { me } = useAuth();
  if (!me) return <CenterState />;
  return <ProfileScreen userId={me.user.id} tab />;
}
