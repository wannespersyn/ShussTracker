/**
 * App admin › Camera access — Route: /admin/camera
 *
 * Design: canvas rij 9 "App-admin – camera-toegang", without the Requests
 * block (there is no way to ask for access in the app; decided 27 nov).
 * Give a signed-up player access by email; the list shows who has it,
 * their crew, games logged with the camera and when they last used it.
 */
import { requireAdmin } from "@/lib/admin";
import { getCameraUsers } from "@/lib/db/admin";
import { AdminCard, AdminHeader, FillButton, TableHead } from "@/components/admin/AdminUi";
import { grantCameraAction, setCameraAction } from "../actions";

const LABEL = "text-xs font-bold tracking-[0.08em] uppercase text-muted";

export default async function AdminCameraPage({ searchParams }: Readonly<{ searchParams: Promise<{ missing?: string }> }>) {
  await requireAdmin();
  const { missing } = await searchParams;
  const users = await getCameraUsers();
  const month = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Brussels" });

  return (
    <>
      <AdminHeader title="Camera access" sub="Only people you trust: their throws become training data." />

      <span className={LABEL}>Give access</span>
      <AdminCard className="px-5 py-4.5 flex flex-col gap-2">
        <form action={grantCameraAction} className="flex flex-wrap items-center gap-3">
          <input
            name="email"
            type="email"
            required
            placeholder="Email of a signed-up player"
            aria-label="Email of a signed-up player"
            className="flex-1 min-w-[240px] h-10.5 px-3.5 rounded-xl bg-chip text-sm text-cream placeholder:text-muted outline-none"
          />
          <FillButton>Give access</FillButton>
        </form>
        {missing && (
          <p role="alert" className="text-sm text-red">
            No signed-up player with {missing}.
          </p>
        )}
      </AdminCard>

      <span className={LABEL}>Has access · {users.length}</span>
      <AdminCard className="overflow-x-auto">
        <div className="min-w-[640px]">
          <TableHead>
            <span className="flex-1">Player</span>
            <span className="w-50">Crew</span>
            <span className="w-35">Games logged</span>
            <span className="w-35">Last used</span>
            <span className="w-14" />
          </TableHead>
          {users.map((u) => (
            <div key={u.id} className="flex items-center gap-4 px-4 py-3 border-t border-line text-[15px]">
              <span className="flex-1 min-w-0 font-semibold truncate">{u.name ?? "—"}</span>
              <span className="w-50 text-soft truncate">{u.crew ?? "—"}</span>
              <span className="w-35 font-heading font-extrabold text-lg">{u.games}</span>
              <span className="w-35 text-[13px] text-muted">{u.last_used ? month.format(u.last_used) : "never"}</span>
              <form action={setCameraAction.bind(null, u.id, false)} className="w-14">
                <button type="submit" className="text-[13px] font-semibold text-red">
                  Revoke
                </button>
              </form>
            </div>
          ))}
          {users.length === 0 && <p className="px-4 py-6 border-t border-line text-sm text-muted">Nobody has camera access yet.</p>}
        </div>
      </AdminCard>
    </>
  );
}
