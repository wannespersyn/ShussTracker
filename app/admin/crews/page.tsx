/**
 * App admin › Crews — Route: /admin/crews
 *
 * Design: canvas rij 9 "App-admin – crews". Every crew with its game,
 * players, games and plan (Founding Pro / Pro / Free); search by name. The
 * admin can change the plan (Free / Founding Pro / Pro as a gift), except
 * for a paid subscription, which the store manages.
 */
import { requireAdmin } from "@/lib/admin";
import { adminPlanChoice, crewPlanLabel, getAdminCrews } from "@/lib/db/admin";
import { PlanSelect } from "@/components/admin/PlanSelect";
import { setCrewPlanAction } from "../actions";
import { AdminCard, AdminHeader, SearchBox, TableHead } from "@/components/admin/AdminUi";
import { cn } from "@/lib/cn";

const GAME: Record<string, string> = { leberschuss: "Leberschuss", beertoss: "BeerToss" };
const fmt = new Intl.NumberFormat("fr-BE");

export default async function AdminCrewsPage({ searchParams }: Readonly<{ searchParams: Promise<{ q?: string }> }>) {
  await requireAdmin();
  const { q } = await searchParams;
  const query = q?.trim() || undefined;
  const crews = await getAdminCrews(query);

  return (
    <>
      <AdminHeader title="Crews" sub={`${crews.length} crews · plan, game and activity`}>
        <SearchBox action="/admin/crews" q={query} placeholder="Search crew name" />
      </AdminHeader>
      <AdminCard className="overflow-x-auto">
        <div className="min-w-[720px]">
          <TableHead>
            <span className="flex-1">Crew</span>
            <span className="w-35">Game</span>
            <span className="w-25 text-center">Players</span>
            <span className="w-25 text-center">Games</span>
            <span className="w-35">Plan</span>
          </TableHead>
          {crews.map((c) => {
            const plan = crewPlanLabel(c);
            const choice = adminPlanChoice(c);
            return (
              <div key={c.id} className="flex items-center gap-4 px-4 py-3.25 border-t border-line text-[15px]">
                <span className="flex-1 min-w-0 font-semibold truncate">{c.name}</span>
                <span className="w-35 text-soft">{GAME[c.game ?? "leberschuss"] ?? "Leberschuss"}</span>
                <span className="w-25 text-center font-heading font-extrabold text-lg">{c.players}</span>
                <span className="w-25 text-center font-heading font-extrabold text-lg">{fmt.format(c.games)}</span>
                <span className="w-35">
                  {choice ? (
                    <PlanSelect key={choice} value={choice} crew={c.name} action={setCrewPlanAction.bind(null, c.id)} />
                  ) : (
                    <span className={cn("text-[13px] font-bold", plan.pro ? "text-gold" : "text-muted")} title={`Paid via ${c.pro_source === "stripe" ? "Stripe" : "App Store / Google Play"}`}>
                      {plan.label} · paid
                    </span>
                  )}
                </span>
              </div>
            );
          })}
          {crews.length === 0 && <p className="px-4 py-6 border-t border-line text-sm text-muted">No crews found{query ? ` for “${query}”` : ""}.</p>}
        </div>
      </AdminCard>
    </>
  );
}
