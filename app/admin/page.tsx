/**
 * App admin › Overview — Route: /admin
 *
 * Design: canvas rij 9 "App-admin – overzicht". Five KPIs (players, crews,
 * games today, Crew Pro, a Crew Pro revenue estimate), games per day over
 * 14 days, the newest players, and cards to new feedback and camera access.
 */
import { requireAdmin } from "@/lib/admin";
import { getAdminOverview } from "@/lib/db/admin";
import { AdminCard, AdminHeader, AdminIcon, GhostButton, Initials, shortAgo } from "@/components/admin/AdminUi";
import { cn } from "@/lib/cn";

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

function Kpi({ value, label, sub }: Readonly<{ value: string; label: string; sub: string }>) {
  return (
    <AdminCard className="flex-[1_1_160px] px-5 py-4.5 flex flex-col gap-1">
      <span className="font-heading font-extrabold text-[34px] leading-none">{value}</span>
      <span className="text-[13px] text-muted">{label}</span>
      <span className="text-xs font-bold text-mint">{sub}</span>
    </AdminCard>
  );
}

export default async function AdminOverviewPage() {
  await requireAdmin();
  const o = await getAdminOverview();
  const today = o.days.at(-1)?.n ?? 0;
  const yesterday = o.days.at(-2)?.n ?? 0;
  const max = Math.max(1, ...o.days.map((d) => d.n));
  const fbTotal = (o.feedback.bug ?? 0) + (o.feedback.idea ?? 0) + (o.feedback.other ?? 0);
  const fbParts = (
    [
      ["bug", "bug", "bugs"],
      ["idea", "idea", "ideas"],
      ["other", "other", "other"],
    ] as const
  )
    .filter(([k]) => (o.feedback[k] ?? 0) > 0)
    .map(([k, one, many]) => `${o.feedback[k]} ${o.feedback[k] === 1 ? one : many}`)
    .join(" · ");

  return (
    <>
      <AdminHeader title="Overview" sub="Shussapp · last 14 days" />

      <div className="flex flex-wrap gap-4">
        <Kpi value={String(o.players)} label="Players" sub={`+${o.playersWeek} this week`} />
        <Kpi value={String(o.crews)} label="Crews" sub={`+${o.crewsWeek} this week`} />
        <Kpi value={String(today)} label="Games today" sub={today > 0 && today >= o.bestDay ? "best day so far" : `${yesterday} yesterday`} />
        <Kpi value={String(o.founding + o.paid)} label="Crew Pro" sub={`${o.founding} founding · ${o.paid} paid`} />
        <Kpi value={`€${o.proEstimate}`} label="Revenue this month" sub="Crew Pro · estimate" />
      </div>

      <div className="flex flex-wrap gap-4 items-stretch">
        <AdminCard className="flex-[1.6_1_420px] px-5 py-4.5 flex flex-col gap-3.5">
          <h2 className="font-bold text-[17px]">Games per day</h2>
          <div className="h-50 flex gap-2.5 items-end" role="img" aria-label={`Games per day: ${o.days.map((d) => d.n).join(", ")}`}>
            {o.days.map((d, i) => (
              <div key={d.day} className="flex-1 h-full flex flex-col justify-end gap-1.5 items-center" title={`${d.day}: ${d.n}`}>
                <div className={cn("w-full rounded-t-md rounded-b-[2px]", i === o.days.length - 1 ? "bg-gold" : "bg-chip")} style={{ height: `${Math.max(4, Math.round((d.n / max) * 170))}px` }} />
                <span className="text-[11px] text-muted">{WEEKDAY[new Date(`${d.day}T12:00:00Z`).getUTCDay()]}</span>
              </div>
            ))}
          </div>
        </AdminCard>
        <AdminCard className="flex-[1_1_300px] px-5 py-4.5">
          <h2 className="font-bold text-[17px]">New players</h2>
          <div className="mt-2">
            {o.newPlayers.map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-2.75 border-t border-line">
                <Initials name={p.name} />
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-[15px] font-semibold truncate">{p.name ?? "—"}</span>
                  <span className="text-xs text-muted truncate">{p.crew ? (p.made_it ? `${p.crew} · new crew` : `joined ${p.crew}`) : "no crew yet"}</span>
                </span>
                <span className="text-[13px] text-muted">{shortAgo(p.created_at, o.now)}</span>
              </div>
            ))}
          </div>
        </AdminCard>
      </div>

      <div className="flex flex-wrap gap-4">
        <AdminCard className="flex-[1_1_320px] px-5 py-4.5 flex items-center gap-3.5">
          <span className="text-red">
            <AdminIcon name="feedback" size={22} />
          </span>
          <span className="flex-1 flex flex-col">
            <span className="font-bold text-base">{fbTotal === 1 ? "1 new feedback message" : `${fbTotal} new feedback messages`}</span>
            <span className="text-[13px] text-muted">{fbParts || "Inbox is empty"}</span>
          </span>
          <GhostButton href="/admin/feedback">Open</GhostButton>
        </AdminCard>
        <AdminCard className="flex-[1_1_320px] px-5 py-4.5 flex items-center gap-3.5">
          <span className="text-gold">
            <AdminIcon name="camera" size={22} />
          </span>
          <span className="flex-1 flex flex-col">
            <span className="font-bold text-base">{o.cameraUsers === 1 ? "1 player has camera access" : `${o.cameraUsers} players have camera access`}</span>
            <span className="text-[13px] text-muted">Invite only · their throws become training data</span>
          </span>
          <GhostButton href="/admin/camera">Manage</GhostButton>
        </AdminCard>
      </div>
    </>
  );
}
