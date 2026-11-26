/**
 * Camera (beta) — Route: /camera
 *
 * Test page for shot tracking with the camera above the mat (CameraLab).
 * Invite-only: players an admin granted the camera (lib/db/camera-access.ts).
 */
import { requireSession } from "@/lib/db/authz";
import { canUseCamera } from "@/lib/db/camera-access";
import { getT } from "@/lib/i18n/server";
import { CameraNoAccess } from "@/components/camera/CameraNoAccess";
import { CameraLab } from "@/components/camera/CameraLab";

export const metadata = { title: "Camera · Shussapp" };

export default async function CameraPage() {
  const session = await requireSession();
  if (!(await canUseCamera(session.user.id))) return <CameraNoAccess t={await getT()} />;
  return <CameraLab />;
}
