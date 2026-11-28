/**
 * App admin › Users — Route: /admin/users
 *
 * Design: canvas rij 9 "App-admin – gebruikers". Signed-up players (no
 * guests) with their crews and a Camera and Beta switch each; search by
 * name or email.
 */
import { requireAdmin, isAdminEmail } from "@/lib/admin";
import { getAdminUsers } from "@/lib/db/admin";
import { AdminCard, AdminHeader, Initials, SearchBox, SwitchButton, TableHead } from "@/components/admin/AdminUi";
import { setBetaAction, setCameraAction } from "../actions";

const LIMIT = 100;

export default async function AdminUsersPage({ searchParams }: Readonly<{ searchParams: Promise<{ q?: string }> }>) {
  await requireAdmin();
  const { q } = await searchParams;
  const query = q?.trim() || undefined;
  const { total, list } = await getAdminUsers(query, LIMIT);

  return (
    <>
      <AdminHeader title="Users" sub={`${total} players · camera and beta per person`}>
        <SearchBox action="/admin/users" q={query} placeholder="Search name or email" />
      </AdminHeader>
      <AdminCard className="overflow-x-auto">
        <div className="min-w-[760px]">
          <TableHead>
            <span className="w-8" />
            <span className="w-[200px]">Player</span>
            <span className="flex-1">Crews</span>
            <span className="w-30 text-center">Camera</span>
            <span className="w-30 text-center">Beta</span>
          </TableHead>
          {list.map((u) => {
            const admin = isAdminEmail(u.email);
            return (
              <div key={u.id} className="flex items-center gap-4 px-4 py-3 border-t border-line">
                <Initials name={u.name} />
                <span className="w-[200px] min-w-0 flex flex-col">
                  <span className="text-[15px] font-semibold truncate">
                    {u.name ?? "—"} {admin && <span className="text-[11px] text-gold">Admin</span>}
                  </span>
                  <span className="text-xs text-muted truncate">{u.email}</span>
                </span>
                <span className="flex-1 min-w-0 text-sm text-soft truncate">{u.crews ?? "—"}</span>
                <form action={setCameraAction.bind(null, u.id, !u.camera)} className="w-30 flex justify-center">
                  <SwitchButton on={u.camera} label={`Camera for ${u.name ?? "player"}`} />
                </form>
                <form action={setBetaAction.bind(null, u.id, !u.beta)} className="w-30 flex justify-center">
                  <SwitchButton on={u.beta} label={`Beta for ${u.name ?? "player"}`} />
                </form>
              </div>
            );
          })}
          {list.length === 0 && <p className="px-4 py-6 border-t border-line text-sm text-muted">No players found{query ? ` for “${query}”` : ""}.</p>}
          {list.length === LIMIT && <p className="px-4 py-3 border-t border-line text-xs text-muted">Showing the newest {LIMIT}. Search to find someone else.</p>}
        </div>
      </AdminCard>
    </>
  );
}
