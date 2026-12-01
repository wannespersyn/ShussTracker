/**
 * Tournament organiser › Results — Route: /organise/[tournamentId]/results
 *
 * Design: canvas rij 6 "Toernooi-admin – resultaten". Every result with who
 * entered it and its status (Waiting / Confirmed / Edited by …), filter
 * chips per poule + "Waiting", Export CSV and Enter result. The Points
 * column only shows when the poules rank by points.
 * Query: ?poule=<id> · ?waiting=1 · ?all=1. Server component.
 */
import Link from "next/link";
import { AdminCard, AdminHeader, TableHead } from "@/components/admin/AdminUi";
import { ConfirmRow, resultDialog } from "@/components/organise/MatCards";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import { ResultDialog } from "@/components/organise/ResultDialog";
import { pouleOf, teamName } from "@/components/organise/OrganiseUi";
import { cn } from "@/lib/cn";
import { matchPoints } from "@/lib/tournament/standings";
import { enterResultAction } from "../actions";
import { loadOrganise } from "../load";

const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const PAGE = 9;

export default async function OrganiseResultsPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ tournamentId: string }>; searchParams: Promise<{ poule?: string; waiting?: string; all?: string }> }>) {
  const live = await loadOrganise(params);
  const q = await searchParams;
  const { now } = live;
  const base = `/organise/${live.id}/results`;
  const byPoints = live.settings.rankBy === "points";

  const decided = live.matches.filter((m) => m.winner && m.a && m.b && m.gameId).sort((x, y) => (y.endedAt ?? "").localeCompare(x.endedAt ?? ""));
  const waiting = decided.filter((m) => m.status === "entered");
  const filtered = q.waiting ? waiting : q.poule ? decided.filter((m) => m.pouleId === q.poule) : decided;
  const shown = q.all ? filtered : filtered.slice(0, PAGE);
  const onMats = live.matches.filter((m) => (m.status === "called" || m.status === "playing") && m.a && m.b);

  const chip = (href: string, label: string, active: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("h-9 px-3.5 rounded-full text-sm font-semibold inline-flex items-center", active ? "bg-gold/10 text-gold" : "bg-chip text-soft")}
    >
      {label}
    </Link>
  );

  return (
    <>
      <AdminHeader title="Results" sub={`${live.stats.played} of ${live.stats.total} played · every result with who entered it. Edits are logged.`}>
        <a href={`/organise/${live.id}/export`} className="h-10.5 px-4 rounded-xl border border-line-strong font-bold text-sm inline-flex items-center gap-2">
          <OrganiseIcon name="download" size={16} />
          Export CSV
        </a>
        {onMats.length > 0 && (
          <ResultDialog
            title="Enter result"
            variant="fill"
            options={onMats.map((m) => {
              const a = { id: m.a!, name: teamName(live, m.a) };
              const b = { id: m.b!, name: teamName(live, m.b) };
              return { matchId: m.id, label: `${m.mat ? `Mat ${m.mat} · ` : ""}${a.name} vs ${b.name}`, a, b };
            })}
            save={enterResultAction.bind(null, live.id, live.groupId)}
            trigger={
              <>
                <OrganiseIcon name="plus" size={16} />
                Enter result
              </>
            }
          />
        )}
      </AdminHeader>

      <nav aria-label="Filter results" className="flex flex-wrap gap-2">
        {live.poules.length > 0 && chip(base, "All poules", !q.poule && !q.waiting)}
        {live.poules.map((p) => chip(`${base}?poule=${p.id}`, `Poule ${p.label}`, q.poule === p.id))}
        {chip(`${base}?waiting=1`, `Waiting · ${waiting.length}`, !!q.waiting)}
      </nav>

      {q.waiting && waiting.length > 0 && (
        <div className="flex flex-col gap-2">
          {waiting.map((m) => (
            <ConfirmRow key={m.id} live={live} m={m} now={now} />
          ))}
        </div>
      )}

      <AdminCard className="flex flex-col">
        <TableHead>
          <span className="w-36">Mat · poule</span>
          <span className="flex-1">Result</span>
          <span className="w-16">Mamas</span>
          {byPoints && <span className="w-16">Points</span>}
          <span className="w-24">Entered by</span>
          <span className="w-14">Time</span>
          <span className="w-32">Status</span>
          <span className="w-16" />
        </TableHead>
        {shown.length === 0 && <span className="px-4 py-4 text-sm text-muted">No results yet.</span>}
        {shown.map((m) => {
          const aWon = m.winner === m.a;
          const [w, l] = aWon ? [m.a, m.b] : [m.b, m.a];
          const [mw, ml] = aWon ? [m.mamasA, m.mamasB] : [m.mamasB, m.mamasA];
          return (
            <div key={m.id} className="flex items-center gap-4 px-4 py-3 border-t border-line text-sm">
              <span className="w-36 text-muted">
                {m.mat ? `Mat ${m.mat} · ` : ""}
                {pouleOf(live, m)}
              </span>
              <span className="flex-1 min-w-0 truncate">
                <span className="font-bold">{teamName(live, w)}</span> <span className="text-muted">beat</span> {teamName(live, l)}
              </span>
              <span className="w-16 font-heading font-bold text-base">
                {mw} – {ml}
              </span>
              {byPoints && (
                <span className="w-16 font-heading font-bold text-base">
                  {matchPoints(live.settings, true, mw)} – {matchPoints(live.settings, false, ml)}
                </span>
              )}
              <span className="w-24 truncate">{m.enteredBy?.name ?? "–"}</span>
              <span className="w-14 text-muted">{m.endedAt ? TIME.format(new Date(m.endedAt)) : ""}</span>
              <span className={cn("w-32 text-xs font-bold", m.status === "entered" ? "text-gold" : m.editedBy ? "text-soft" : "text-mint")}>
                {m.status === "entered" ? "Waiting" : m.editedBy ? `Edited by ${m.editedBy}` : "Confirmed"}
              </span>
              <span className="w-16 flex justify-end">{resultDialog(live, m, "edit")}</span>
            </div>
          );
        })}
        {!q.all && filtered.length > PAGE && (
          <div className="flex items-center gap-3 px-4 py-3 border-t border-line text-sm text-muted">
            <span className="flex-1">
              Showing {PAGE} of {filtered.length}
            </span>
            <Link href={`${base}?${new URLSearchParams({ ...(q.poule ? { poule: q.poule } : {}), ...(q.waiting ? { waiting: "1" } : {}), all: "1" })}`} className="font-bold text-gold">
              Show all
            </Link>
          </div>
        )}
      </AdminCard>
    </>
  );
}
