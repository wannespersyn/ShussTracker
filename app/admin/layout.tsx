/**
 * App admin — layout for /admin/*
 *
 * Desktop dashboard for app admins (ADMIN_EMAILS), English only. Design:
 * canvas rij 9 "App-admin – …": sidebar with Overview, Users, Crews,
 * Feedback (new count) and Camera access. Everyone else gets a 404.
 */
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/admin";
import { countNewFeedback } from "@/lib/db/admin";
import { AdminShell } from "@/components/admin/AdminUi";

export const metadata = { title: "Admin · Shussapp" };

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = await requireAdmin();
  const newFeedback = await countNewFeedback();
  const first = (session.user.name ?? "Admin").split(" ")[0];
  return (
    <AdminShell adminName={first} newFeedback={newFeedback}>
      {children}
    </AdminShell>
  );
}
