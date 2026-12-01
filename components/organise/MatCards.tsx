/**
 * Mat cards and confirm rows
 *
 * Pieces of the organiser Overview and Schedule (canvas rij 6): a mat tile
 * (done + Call next / playing + minutes / free), a mat row for the schedule
 * list, and a "To confirm" row with Edit + Confirm. Server components; the
 * buttons are bound server actions.
 *
 * Exports: MatTile, MatRow, ConfirmRow, resultDialog, freeMatText
 */
import type { LiveMatch, TournamentLive } from "@/lib/db/tournament-live";
import type { MatView } from "@/lib/tournament/planner";
import { cn } from "@/lib/cn";
import { AdminCard } from "@/components/admin/AdminUi";
import { ActionButton } from "@/components/organise/ActionButton";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import { ResultDialog } from "@/components/organise/ResultDialog";
import { minutesAgo, plural, pouleOf, teamName } from "@/components/organise/OrganiseUi";
import { callNextAction, confirmResultAction, editResultAction, enterResultAction } from "@/app/organise/[tournamentId]/actions";

export function freeMatText(live: TournamentLive) {
  if (!live.plan.queue.length) return "Nothing left to play";
  if (live.plan.blocked === "paused") return "Paused";
  return live.stage === "poules" ? "No match ready · every poule is full" : "No match ready";
}

const mamaText = (m: LiveMatch) => {
  const n = m.mamasA + m.mamasB;
  return n ? ` · ${plural(n, "mama")}` : "";
};

export function resultDialog(live: TournamentLive, m: LiveMatch, kind: "enter" | "edit", size: "sm" | "md" = "sm") {
  const a = { id: m.a!, name: teamName(live, m.a) };
  const b = { id: m.b!, name: teamName(live, m.b) };
  const save = (kind === "enter" ? enterResultAction : editResultAction).bind(null, live.id, live.groupId);
  return (
    <ResultDialog
      title={`${a.name} vs ${b.name}`}
      options={[{ matchId: m.id, label: `${a.name} vs ${b.name}`, a, b, initial: m.winner ? { winnerEntrantId: m.winner, mamasA: m.mamasA, mamasB: m.mamasB } : undefined }]}
      save={save}
      size={size}
      trigger={
        kind === "enter" ? (
          "Result"
        ) : (
          <>
            <OrganiseIcon name="edit" size={16} />
            Edit
          </>
        )
      }
    />
  );
}

/** Overview grid tile (5 × 2 on a laptop). */
export function MatTile({ live, mat, now }: Readonly<{ live: TournamentLive; mat: MatView; now: number }>) {
  const m = live.matches.find((x) => x.id === mat.matchId);
  return (
    <AdminCard className={cn("px-3.5 py-3 flex flex-col gap-1 min-h-27", mat.state === "free" && "border-dashed")}>
      <div className="flex">
        <span className="flex-1 text-xs font-bold tracking-[0.08em] uppercase text-muted">Mat {mat.mat}</span>
        <span className={cn("text-xs font-bold", mat.state === "done" ? "text-mint" : mat.state === "playing" ? "text-gold" : "text-muted")}>
          {mat.state === "done" ? "DONE" : mat.state === "playing" ? `${minutesAgo(m?.calledAt ?? null, now)} MIN` : "FREE"}
        </span>
      </div>
      {m && mat.state !== "free" ? (
        <>
          <span className="font-bold text-base truncate">{teamName(live, m.a)}</span>
          <span className="font-bold text-base truncate">{teamName(live, m.b)}</span>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="flex-1 text-xs text-muted truncate">
              {pouleOf(live, m)}
              {mat.state === "done" && mamaText(m)}
            </span>
            {mat.state === "done" && mat.nextMatchId && (
              <ActionButton size="sm" variant="fill" action={callNextAction.bind(null, live.id, mat.mat)}>
                Call next
              </ActionButton>
            )}
          </div>
        </>
      ) : mat.nextMatchId ? (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-muted">
            Ready: {teamName(live, live.matches.find((x) => x.id === mat.nextMatchId)?.a ?? null)} vs {teamName(live, live.matches.find((x) => x.id === mat.nextMatchId)?.b ?? null)}
          </span>
          <ActionButton size="sm" variant="fill" action={callNextAction.bind(null, live.id, mat.mat)}>
            Call next
          </ActionButton>
        </div>
      ) : (
        <span className="text-[13px] leading-snug text-muted">{freeMatText(live)}</span>
      )}
    </AdminCard>
  );
}

/** Schedule list row: "Mat 2 · Mama Mia vs Lucky Lot · Poule B · PLAYING · 12 MIN · Result". */
export function MatRow({ live, mat, now }: Readonly<{ live: TournamentLive; mat: MatView; now: number }>) {
  const m = live.matches.find((x) => x.id === mat.matchId);
  return (
    <div className="flex items-center gap-4 px-4 py-3 border-t border-line first:border-t-0">
      <span className="w-14 flex-none text-xs font-bold tracking-[0.08em] uppercase text-muted">Mat {mat.mat}</span>
      {m && mat.state !== "free" ? (
        <span className="flex-1 min-w-0 flex flex-col">
          <span className="font-bold text-[15px] truncate">
            {teamName(live, m.a)} <span className="text-muted font-medium">vs</span> {teamName(live, m.b)}
          </span>
          <span className="text-xs text-muted">{pouleOf(live, m)}</span>
        </span>
      ) : (
        <span className="flex-1 text-sm text-muted">
          {mat.nextMatchId
            ? `Free · ready: ${teamName(live, live.matches.find((x) => x.id === mat.nextMatchId)?.a ?? null)} vs ${teamName(live, live.matches.find((x) => x.id === mat.nextMatchId)?.b ?? null)}`
            : `Free · ${freeMatText(live).split(" · ")[0].toLowerCase()}`}
        </span>
      )}
      <span className={cn("text-xs font-bold whitespace-nowrap", mat.state === "done" ? "text-mint" : mat.state === "playing" ? "text-gold" : "text-muted")}>
        {mat.state === "done" ? "DONE" : mat.state === "playing" ? `PLAYING · ${minutesAgo(m?.calledAt ?? null, now)} MIN` : "FREE"}
      </span>
      {mat.state === "done" && mat.nextMatchId && (
        <ActionButton size="sm" variant="fill" action={callNextAction.bind(null, live.id, mat.mat)}>
          Call next
        </ActionButton>
      )}
      {mat.state === "free" && mat.nextMatchId && (
        <ActionButton size="sm" variant="fill" action={callNextAction.bind(null, live.id, mat.mat)}>
          Call next
        </ActionButton>
      )}
      {mat.state === "playing" && m && m.status !== "entered" && resultDialog(live, m, "enter")}
    </div>
  );
}

/** "Milano beat Brammetjes · 2 mamas" + who entered it, Edit, Confirm. */
export function ConfirmRow({ live, m, now }: Readonly<{ live: TournamentLive; m: LiveMatch; now: number }>) {
  const winner = teamName(live, m.winner);
  const loserId = m.winner === m.a ? m.b : m.a;
  const loser = teamName(live, loserId);
  const ago = minutesAgo(m.endedAt, now);
  return (
    <div className="flex flex-wrap items-center gap-3.5 px-3.5 py-3 rounded-xl bg-gold/10">
      <span className="flex-[1_1_240px] min-w-0 flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">
          {winner} beat {loser}
          {mamaText(m)}
        </span>
        <span className="text-[13px] text-muted">
          Entered by {m.enteredBy?.name ?? "someone"}
          {m.mat ? ` · Mat ${m.mat}` : ""} · {ago < 1 ? "just now" : `${ago} min ago`} ·{" "}
          {m.overdue
            ? "not confirmed in 10 minutes: you decide"
            : `${teamName(live, m.enteredBy && live.teams.find((t) => t.id === m.a)?.players.some((p) => p.id === m.enteredBy!.id) ? m.b : m.a)} haven’t confirmed yet`}
        </span>
      </span>
      {resultDialog(live, m, "edit", "md")}
      <ActionButton variant="fill" action={confirmResultAction.bind(null, live.id, live.groupId, m.id)}>
        <OrganiseIcon name="check" size={16} />
        Confirm
      </ActionButton>
    </div>
  );
}
