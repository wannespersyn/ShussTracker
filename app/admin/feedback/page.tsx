/**
 * App admin › Feedback — Route: /admin/feedback?s=new|planned|done|all&id=…
 *
 * Design: canvas rij 9 "App-admin – feedback". Inbox of the in-app form
 * (New / Planned / Done / All) and the selected message: text, screenshot,
 * app info, reply by email, mark as planned or done.
 */
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { type FeedbackFilter, getAdminFeedback, getFeedbackItem, parseAppInfo } from "@/lib/db/admin";
import { AdminCard, AdminHeader, FillButton, GhostButton } from "@/components/admin/AdminUi";
import { cn } from "@/lib/cn";
import { setFeedbackStatusAction } from "../actions";

const FILTERS: [FeedbackFilter, string][] = [
  ["new", "New"],
  ["planned", "Planned"],
  ["done", "Done"],
  ["all", "All"],
];
const TYPE: Record<string, string> = { bug: "Bug", idea: "Idea", other: "Other" };
const STATUS: Record<string, string> = { new: "New", under_review: "Under review", planned: "Planned", in_progress: "In progress", done: "Done", declined: "Declined" };

function TypeChip({ type, big }: Readonly<{ type: string; big?: boolean }>) {
  return (
    <span className={cn("flex-none rounded-full font-bold inline-flex items-center", big ? "h-6 px-2.5 text-xs" : "h-5.5 px-2 text-[11px]", type === "bug" ? "bg-red text-white" : "bg-chip text-soft")}>
      {TYPE[type] ?? type}
    </span>
  );
}

function when(d: Date) {
  const tz = "Europe/Brussels";
  const day = (x: Date) => x.toLocaleDateString("en-GB", { timeZone: tz });
  const time = d.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
  const now = new Date();
  if (day(d) === day(now)) return `today ${time}`;
  if (day(d) === day(new Date(now.getTime() - 86400000))) return `yesterday ${time}`;
  return `${d.toLocaleDateString("en-GB", { timeZone: tz, day: "numeric", month: "short" })} ${time}`;
}

export default async function AdminFeedbackPage({ searchParams }: Readonly<{ searchParams: Promise<{ s?: string; id?: string }> }>) {
  await requireAdmin();
  const { s, id } = await searchParams;
  const filter: FeedbackFilter = FILTERS.some(([k]) => k === s) ? (s as FeedbackFilter) : "new";
  const [items, newItems] = await Promise.all([getAdminFeedback(filter), filter === "new" ? null : getAdminFeedback("new")]);
  const newCount = (newItems ?? items).length;
  const selected = (id && (items.find((f) => f.id === id) ?? (await getFeedbackItem(id)))) || items[0] || null;
  const href = (extra: { s?: FeedbackFilter; id?: string }) => {
    const sp = new URLSearchParams();
    const f = extra.s ?? filter;
    if (f !== "new") sp.set("s", f);
    if (extra.id) sp.set("id", extra.id);
    const q = sp.toString();
    return q ? `/admin/feedback?${q}` : "/admin/feedback";
  };
  const info = selected ? parseAppInfo(selected.app_info) : null;

  return (
    <>
      <AdminHeader title="Feedback" sub={`From the in-app form · ${newCount} new`}>
        <nav aria-label="Status" className="flex p-[3px] gap-[3px] rounded-[10px] bg-chip">
          {FILTERS.map(([k, label]) => (
            <Link
              key={k}
              href={href({ s: k })}
              aria-current={k === filter ? "page" : undefined}
              className={cn("h-8.5 px-3.5 rounded-lg inline-flex items-center text-[13px]", k === filter ? "bg-surface-raised font-bold text-cream" : "font-medium text-muted hover:text-cream")}
            >
              {label}
            </Link>
          ))}
        </nav>
      </AdminHeader>

      <div className="flex flex-wrap gap-4.5 items-start">
        <AdminCard className="flex-[1_1_380px] min-w-0 overflow-hidden">
          {items.map((f, i) => {
            const fi = parseAppInfo(f.app_info);
            const meta = [f.user_name ?? "Former player", fi?.device, fi?.version].filter(Boolean).join(" · ");
            return (
              <Link
                key={f.id}
                href={href({ id: f.id })}
                aria-current={selected?.id === f.id ? "true" : undefined}
                className={cn("flex gap-3 px-4 py-3.5 text-cream hover:text-cream", i > 0 && "border-t border-line", selected?.id === f.id && "bg-gold/10")}
              >
                <TypeChip type={f.type} />
                <span className="flex-1 min-w-0 flex flex-col gap-[3px]">
                  <span className="text-sm font-semibold leading-[1.35] line-clamp-2">{f.text}</span>
                  <span className="text-xs text-muted truncate">{meta}</span>
                </span>
                <span className="text-xs text-muted">{STATUS[f.status] ?? f.status}</span>
              </Link>
            );
          })}
          {items.length === 0 && <p className="px-4 py-6 text-sm text-muted">Nothing here.</p>}
        </AdminCard>

        {selected && (
          <AdminCard className="flex-[1.2_1_440px] min-w-0 px-5 py-4.5 flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <TypeChip type={selected.type} big />
              <span className="text-[13px] text-muted">{[selected.user_name ?? "Former player", selected.crew, when(selected.created_at)].filter(Boolean).join(" · ")}</span>
            </div>
            <p className="text-lg font-semibold leading-[1.4] whitespace-pre-line">{selected.text}</p>
            {selected.screenshot_url ? (
              <a href={selected.screenshot_url} target="_blank" rel="noreferrer" className="block rounded-[14px] overflow-hidden bg-chip">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={selected.screenshot_url} alt="Screenshot" className="block w-full max-h-[420px] object-contain" />
              </a>
            ) : (
              <div className="h-15 rounded-[14px] bg-chip flex items-center justify-center text-sm text-muted">No screenshot</div>
            )}
            <div className="grid grid-cols-2 gap-2.5 text-[13px]">
              <span className="text-muted">
                Version
                <br />
                <b className="text-cream">{info?.version ?? "—"}</b>
              </span>
              <span className="text-muted">
                Device
                <br />
                <b className="text-cream">{info ? [info.device, info.os].filter(Boolean).join(" · ") : "—"}</b>
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5 mt-1">
              {selected.user_email && <GhostButton href={`mailto:${selected.user_email}?subject=${encodeURIComponent("Your Shussapp feedback")}`}>Reply by email</GhostButton>}
              {selected.status !== "planned" && (
                <form action={setFeedbackStatusAction.bind(null, selected.id)}>
                  <input type="hidden" name="status" value="planned" />
                  <GhostButton type="submit">Mark as planned</GhostButton>
                </form>
              )}
              {selected.status !== "done" && (
                <form action={setFeedbackStatusAction.bind(null, selected.id)}>
                  <input type="hidden" name="status" value="done" />
                  <FillButton>Done</FillButton>
                </form>
              )}
            </div>
          </AdminCard>
        )}
      </div>
    </>
  );
}
