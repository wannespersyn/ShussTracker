/**
 * Admin actions
 *
 * Server actions for the internal dashboard: feedback status and who may
 * use the invite-only camera. Admins only (ADMIN_EMAILS).
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findUserByEmail, setCameraAccess } from "@/lib/db/camera-access";
import { requireAdmin } from "@/lib/admin";
import { setFeedbackStatus } from "@/lib/db/feedback";
import { feedbackStatusEnum } from "@/lib/db/schema";

type Status = (typeof feedbackStatusEnum.enumValues)[number];

export async function setFeedbackStatusAction(id: string, formData: FormData) {
  await requireAdmin();
  const status = String(formData.get("status"));
  if (!(feedbackStatusEnum.enumValues as readonly string[]).includes(status)) return;
  await setFeedbackStatus(id, status as Status);
  revalidatePath("/admin");
  revalidatePath("/feedback");
}

/** Gives a signed-up player the (invite-only) camera, by email. */
export async function grantCameraAction(formData: FormData) {
  await requireAdmin();
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  const user = await findUserByEmail(email);
  if (!user || user.isGuest) redirect(`/admin?view=camera&missing=${encodeURIComponent(email)}`);
  await setCameraAccess(user.id, true);
  revalidatePath("/admin");
}

export async function revokeCameraAction(userId: string) {
  await requireAdmin();
  await setCameraAccess(userId, false);
  revalidatePath("/admin");
}
