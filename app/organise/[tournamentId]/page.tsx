/**
 * Tournament organiser › Overview — Route: /organise/[tournamentId]
 *
 * Design: canvas rij 6 "Toernooi-admin (laptop) – overzicht". Header with
 * Pause and Call next (n), four stats, the mats as a 5 × 2 grid, results
 * waiting for confirmation and the queue with who waits for a free opponent.
 * Server component; refreshed by the layout every 5 s.
 */
import { AdminCard, AdminHeader } from "@/components/admin/AdminUi";
import { ActionButton } from "@/components/organise/ActionButton";
import { ConfirmRow, MatTile } from "@/components/organise/MatCards";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import { SectionTitle, StatTile, matLine, plural, pouleOf, queueLine, teamName, waitingLine } from "@/components/organise/OrganiseUi";
import { callNextAction, setPausedAction, startKnockoutAction } from "./actions";
import { loadOrganise } from "./load";

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short" });

export default async function OrganiseOverviewPage({ params }: Readonly<{ params: Promise<{ tournamentId: string }> }>) {
  const live = await loadOrganise(params);
  const { now } = live;
  const co = live.organisers.filter((o) => o.role === "co").length;
  const sub = [
    DAY.format(new Date(live.createdAt)),
    plural(live.teams.length, "team"),
    live.poules.length ? plural(live.poules.length, "poule") : null,
    plural(live.settings.mats, "mat"),
    live.settings.planning === "next_free_mat" ? "next free mat" : "fixed rounds",
    co ? plural(co, "co-organiser") : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const callable = live.plan.callable.length;
  const toConfirm = live.matches.filter((m) => m.status === "entered");
  const queue = live.plan.queue.slice(0, 6);
  const poulesDone = live.stage === "poules" && live.poules.every((p) => p.played === p.total) && live.matches.filter((m) => m.bracket === "poule").every((m) => m.status === "confirmed");
  const waiting = waitingLine(live);

  return (
    <>
      <AdminHeader title={live.name} sub={sub}>
        {live.status !== "completed" && (
          <ActionButton action={setPausedAction.bind(null, live.id, live.status !== "paused")}>
            <OrganiseIcon name={live.status === "paused" ? "play" : "pause"} size={16} />
            {live.status === "paused" ? "Resume" : "Pause"}
          </ActionButton>
        )}
        {poulesDone ? (
          <ActionButton variant="fill" action={startKnockoutAction.bind(null, live.id)} confirm="Start the knock-out with these poule standings?">
            <OrganiseIcon name="next" size={16} />
            Start knock-out
          </ActionButton>
        ) : (
          <ActionButton variant="fill" action={callNextAction.bind(null, live.id, undefined)}>
            <OrganiseIcon name="next" size={16} />
            Call next{callable ? ` (${callable})` : ""}
          </ActionButton>
        )}
      </AdminHeader>

      <div className="flex flex-wrap gap-4">
        <StatTile value={`${live.stats.played} / ${live.stats.total}`} label="Matches played" />
        <StatTile value={`${live.stats.matsInUse} / ${live.stats.mats}`} label="Mats in use" />
        <StatTile value={live.stats.avgGameMin === null ? "–" : `${live.stats.avgGameMin} min`} label="Average game" />
        <StatTile value={String(live.stats.mamas)} label="Mamas so far" />
      </div>

      <section className="flex flex-col gap-2.5">
        <SectionTitle title={`Now · ${plural(live.settings.mats, "mat")}`} sub={matLine(live)} />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
          {live.plan.mats.map((mat) => (
            <MatTile key={mat.mat} live={live} mat={mat} now={now} />
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-4 items-start">
        <AdminCard className="flex-[1.3_1_420px] px-5 py-4 flex flex-col gap-3">
          <h2 className="font-bold text-[17px]">To confirm · {toConfirm.length}</h2>
          {toConfirm.length ? (
            toConfirm.map((m) => <ConfirmRow key={m.id} live={live} m={m} now={now} />)
          ) : (
            <span className="text-sm text-muted">Nothing waiting. Results appear here until the other team confirms.</span>
          )}
        </AdminCard>

        <AdminCard className="flex-[1_1_320px] px-5 py-4 flex flex-col gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="font-bold text-[17px] flex-1">Queue</h2>
            <span className="text-[13px] text-muted">Starts on the first free mat</span>
          </div>
          {queue.length === 0 && <span className="text-sm text-muted">The queue is empty.</span>}
          {queue.map((q) => {
            const m = live.matches.find((x) => x.id === q.matchId)!;
            return (
              <div key={q.matchId} className="flex items-center gap-3">
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="font-semibold text-[15px] truncate">
                    {teamName(live, m.a)} <span className="text-muted font-medium">vs</span> {teamName(live, m.b)}
                  </span>
                  <span className="text-xs text-muted">{pouleOf(live, m)}</span>
                </span>
                <span className={q.ready ? "text-xs font-bold text-mint uppercase" : "text-xs text-muted text-right"}>{q.ready && q.mat ? `Mat ${q.mat}` : queueLine(live, q.matchId)}</span>
              </div>
            );
          })}
          {waiting && <span className="text-[13px] leading-snug text-muted">{waiting}</span>}
        </AdminCard>
      </div>
    </>
  );
}
