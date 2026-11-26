/**
 * Camera live (beta) — Route: /camera/live
 *
 * Live shot tracking with the phone fixed above the mat (CameraLive).
 * Invite-only: players an admin granted the camera (lib/db/camera-access.ts).
 */
import { requireSession } from "@/lib/db/authz";
import { canUseCamera } from "@/lib/db/camera-access";
import { getT } from "@/lib/i18n/server";
import { CameraNoAccess } from "@/components/camera/CameraNoAccess";
import { CameraLive } from "@/components/camera/CameraLive";
import { getActiveCrew } from "@/lib/active-crew";

export const metadata = { title: "Camera live · Shussapp" };

export default async function CameraLivePage() {
  const session = await requireSession();
  if (!(await canUseCamera(session.user.id))) return <CameraNoAccess t={await getT()} />;
  const { crews, crew } = await getActiveCrew(session.user.id);
  return <CameraLive crews={crews.map((c) => ({ id: c.id, name: c.name }))} initialCrewId={crew?.id} />;
}
