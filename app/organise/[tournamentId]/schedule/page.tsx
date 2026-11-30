/**
 * Tournament organiser › Schedule — Route: /organise/[tournamentId]/schedule
 *
 * Design: canvas rij 6 "Toernooi-admin – schema". Left: every mat now (Call
 * next / Result). Right: the queue, dragged to change the order, with
 * "Ready · Mat n" or what each match waits for. Planning + Add break on top.
 * Server component; refreshed by the layout every 5 s.
 */
import Link from "next/link";
import { AdminCard, AdminHeader } from "@/components/admin/AdminUi";
import { BreakButton } from "@/components/organise/BreakButton";
import { MatRow } from "@/components/organise/MatCards";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import { QueueList, type QueueRow } from "@/components/organise/QueueList";
import { SectionTitle, matLine, plural, pouleOf, queueLine, teamName, waitingLine } from "@/components/organise/OrganiseUi";
import { addBreakAction, reorderQueueAction } from "../actions";
import { loadOrganise } from "../load";

export default async function OrganiseSchedulePage({ params }: Readonly<{ params: Promise<{ tournamentId: string }> }>) {
  const live = await loadOrganise(params);
  const { now } = live;
  const nextFree = live.settings.planning === "next_free_mat";
  const rows: QueueRow[] = live.plan.queue.map((q) => {
    const m = live.matches.find((x) => x.id === q.matchId)!;
    return { id: m.id, a: teamName(live, m.a), b: teamName(live, m.b), poule: pouleOf(live, m), status: queueLine(live, m.id), ready: q.ready };
  });
  const freeMats = live.plan.mats.filter((m) => m.state === "free" && !m.nextMatchId).map((m) => m.mat);
  const sizes = [...new Set(live.poules.map((p) => p.teams.length))];
  const hint =
    live.stage === "poules" && freeMats.length && live.stats.maxConcurrent < live.stats.mats && sizes.length === 1
      ? `Mat ${freeMats[0]}${freeMats.length > 1 ? `–${freeMats.at(-1)}` : ""} ${freeMats.length > 1 ? "stay" : "stays"} free: ${live.poules.length} poules of ${sizes[0]} = max ${live.stats.maxConcurrent} matches at once. Smaller poules fill more mats (Settings → Poules).`
      : null;
  const waiting = waitingLine(live);

  return (
    <>
      <AdminHeader
        title="Schedule"
        sub={`${nextFree ? "Next free mat · a match starts as soon as a mat and both teams are free" : "Fixed rounds · everyone waits until the round is done"} · ${live.stats.played} of ${live.stats.total} played`}
      >
        <Link href={`/organise/${live.id}/settings#planning`} className="h-10.5 px-4 rounded-xl border border-line-strong font-bold text-sm inline-flex items-center gap-2">
          <OrganiseIcon name="schedule" size={16} />
          Planning: {nextFree ? "next free mat" : "fixed rounds"}
        </Link>
        <BreakButton add={addBreakAction.bind(null, live.id)} />
      </AdminHeader>

      <div className="flex flex-wrap gap-4 items-start">
        <section className="flex-[1.2_1_460px] flex flex-col gap-2.5">
          <SectionTitle title={`Now · ${plural(live.settings.mats, "mat")}`} sub={matLine(live, false)} />
          <AdminCard className="flex flex-col">
            {live.plan.mats.map((mat) => (
              <MatRow key={mat.mat} live={live} mat={mat} now={now} />
            ))}
          </AdminCard>
          {hint && <span className="text-[13px] leading-snug text-muted">{hint}</span>}
        </section>

        <section className="flex-[1_1_380px] flex flex-col gap-2.5">
          <SectionTitle title={`Queue · ${rows.length} left`} sub="Drag to change the order" />
          <AdminCard className="flex flex-col py-1">
            <span className="px-4 pt-2 text-xs text-muted">Starts on the first free mat</span>
            {rows.length ? <QueueList rows={rows} save={reorderQueueAction.bind(null, live.id)} /> : <span className="px-4 py-3 text-sm text-muted">The queue is empty.</span>}
          </AdminCard>
          {waiting && <span className="text-[13px] leading-snug text-muted">{waiting}</span>}
        </section>
      </div>
    </>
  );
}
