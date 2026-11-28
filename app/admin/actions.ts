/**
 * Admin actions
 *
 * Server actions for the app admin (canvas rij 9): feedback status, per
 * player the invite-only camera and the beta, and a crew's plan. Admins only
 * (ADMIN_EMAILS).
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findUserByEmail, setCameraAccess } from "@/lib/db/camera-access";
import { setBetaOptIn } from "@/lib/db/beta";
import { requireAdmin } from "@/lib/admin";
import { setFeedbackStatus } from "@/lib/db/feedback";
import { type AdminPlan, setCrewPlan } from "@/lib/db/admin";
import { feedbackStatusEnum } from "@/lib/db/schema";

type Status = (typeof feedbackStatusEnum.enumValues)[number];

const refresh = () => revalidatePath("/admin", "layout");

export async function setFeedbackStatusAction(id: string, formData: FormData) {
  await requireAdmin();
  const status = String(formData.get("status"));
  if (!(feedbackStatusEnum.enumValues as readonly string[]).includes(status)) return;
  await setFeedbackStatus(id, status as Status);
  refresh();
  revalidatePath("/feedback");
}

/** Gives a signed-up player the (invite-only) camera, by email. */
export async function grantCameraAction(formData: FormData) {
  await requireAdmin();
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  const user = await findUserByEmail(email);
  if (!user || user.isGuest) redirect(`/admin/camera?missing=${encodeURIComponent(email)}`);
  await setCameraAccess(user.id, true);
  refresh();
}

/** Users table and Camera access: turn the camera on or off for one player. */
export async function setCameraAction(userId: string, on: boolean) {
  await requireAdmin();
  await setCameraAccess(userId, on);
  refresh();
}

/** Users table: put a player in or out of the beta. */
export async function setBetaAction(userId: string, on: boolean) {
  await requireAdmin();
  await setBetaOptIn(userId, on);
  refresh();
}

/** Crews table: set a crew to Free, Founding Pro or Pro (gift). */
export async function setCrewPlanAction(groupId: string, formData: FormData) {
  await requireAdmin();
  const plan = String(formData.get("plan"));
  if (plan !== "free" && plan !== "founding" && plan !== "gift") return;
  await setCrewPlan(groupId, plan as AdminPlan);
  refresh();
}
