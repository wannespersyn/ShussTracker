/**
 * Organiser building blocks
 *
 * Shell (sidebar with the live tournament card, links, "Open TV screen"),
 * section titles, stat tiles and text helpers shared by the laptop pages
 * for organisers (canvas rij 6 "Toernooi-admin – …", desktop, English).
 *
 * Exports: OrganiseShell, StatTile, SectionTitle, teamName, teamPlayers,
 *          pouleOf, minutesAgo, stageLine, matLine, queueLine, waitingLine
 * Notes: all texts come from the live read model (lib/db/tournament-live.ts).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import type { LiveMatch, TournamentLive } from "@/lib/db/tournament-live";
import { OrganiseNav } from "@/components/organise/OrganiseNav";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import { AdminCard } from "@/components/admin/AdminUi";

export function OrganiseShell({ live, crewName, children }: Readonly<{ live: TournamentLive; crewName: string; children: ReactNode }>) {
  const base = `/organise/${live.id}`;
  return (
    <div className="min-h-screen bg-surface text-cream font-body flex flex-wrap">
      <aside className="flex-[1_1_248px] max-w-[248px] px-4 py-6 border-r border-line flex flex-col gap-1.5">
        <span className="font-heading font-extrabold text-2xl px-3 pb-1">SHUSSAPP</span>
        <span className="text-[13px] text-muted px-3 pb-4.5">{crewName} · organiser</span>
        <div className="p-3 rounded-xl bg-surface-raised border border-line mb-3 flex flex-col gap-1">
          <LiveBadge live={live} />
          <span className="font-bold text-base">{live.name}</span>
          <span className="text-xs text-muted">{stageLine(live)}</span>
        </div>
        <OrganiseNav base={base} />
        <span className="flex-1" />
        <Link href={`/tv/${live.id}`} target="_blank" className="h-10.5 px-3 rounded-[10px] border border-line-strong flex items-center gap-3 text-[15px] font-semibold">
          <OrganiseIcon name="tv" />
          Open TV screen
        </Link>
      </aside>
      <main className="flex-[999_1_640px] min-w-0 px-9 py-7 flex flex-col gap-5.5">{children}</main>
    </div>
  );
}

/** One colour for LIVE everywhere (red tint + red text/dot). */
export function LiveBadge({ live }: Readonly<{ live: TournamentLive }>) {
  if (live.status === "completed") return <span className="text-xs font-extrabold tracking-widest text-mint">FINISHED</span>;
  if (live.status === "paused") return <span className="text-xs font-extrabold tracking-widest text-gold">PAUSED</span>;
  return (
    <span className="flex items-center gap-1.5">
      <span className="w-2 h-2 rounded-full bg-red" />
      <span className="text-xs font-extrabold tracking-widest text-red">LIVE</span>
    </span>
  );
}

export function StatTile({ value, label }: Readonly<{ value: string; label: string }>) {
  return (
    <AdminCard className="flex-[1_1_160px] px-5 py-4 flex flex-col gap-1">
      <span className="font-heading font-extrabold text-[32px] leading-none">{value}</span>
      <span className="text-[13px] text-muted">{label}</span>
    </AdminCard>
  );
}

export function SectionTitle({ title, sub }: Readonly<{ title: string; sub?: string }>) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <h2 className="font-bold text-[17px] flex-1">{title}</h2>
      {sub && <span className="text-[13px] text-muted">{sub}</span>}
    </div>
  );
}

// --- text helpers ----------------------------------------------------------

export const teamName = (live: TournamentLive, id: string | null) => (id ? (live.teams.find((t) => t.id === id)?.label ?? "Team") : "To be decided");

export function teamPlayers(live: TournamentLive, id: string) {
  const t = live.teams.find((x) => x.id === id);
  return t ? t.players.map((p) => p.name).join(" & ") : "";
}

export const pouleOf = (live: TournamentLive, m: Pick<LiveMatch, "pouleId" | "bracket">) =>
  m.pouleId ? `Poule ${live.poules.find((p) => p.id === m.pouleId)?.label ?? ""}` : m.bracket === "third_place" ? "Third place" : "Knock-out";

export function minutesAgo(iso: string | null, now: number) {
  if (!iso) return 0;
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
}

/** "Poules · 18 of 40 played" / "Knock-out · …" / "Finished". */
export function stageLine(live: TournamentLive) {
  if (live.stage === "finished") return "Finished";
  if (live.stage === "knockout") {
    const ko = live.matches.filter((m) => m.bracket !== "poule");
    return `Knock-out · ${ko.filter((m) => m.winner).length} of ${ko.length} played`;
  }
  return `${live.stage === "poules" ? "Poules" : "Live"} · ${live.stats.played} of ${live.stats.total} played`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "6 playing · 2 done · 2 free · 4 poules of 5 = max 8 matches at once" */
export function matLine(live: TournamentLive, withHint = true) {
  const st = live.plan.mats;
  const parts = [`${st.filter((m) => m.state === "playing").length} playing`, `${st.filter((m) => m.state === "done").length} done`, `${st.filter((m) => m.state === "free").length} free`];
  const sizes = [...new Set(live.poules.map((p) => p.teams.length))];
  if (withHint && live.stage === "poules" && sizes.length === 1 && live.stats.maxConcurrent < live.stats.mats) {
    parts.push(`${live.poules.length} poules of ${sizes[0]} = max ${live.stats.maxConcurrent} matches at once`);
  }
  return parts.join(" · ");
}

/** Why a queued match waits: "Ready · Mat 1", "Waits for Mama Mia · Mat 2", "Waits for Mat 2 + Mat 6". */
export function queueLine(live: TournamentLive, matchId: string) {
  const q = live.plan.queue.find((x) => x.matchId === matchId);
  if (!q) return "";
  if (live.plan.blocked === "paused") return "Paused";
  if (q.ready && q.mat) return `Ready · Mat ${q.mat}`;
  if (!q.waitsFor.length) return "Waits for a free mat";
  if (q.waitsFor.some((w) => w.team === null)) return "Waits for an earlier match";
  if (q.waitsFor.length === 2) return `Waits for ${q.waitsFor.map((w) => `Mat ${w.mat}`).join(" + ")}`;
  const w = q.waitsFor[0];
  return `Waits for ${teamName(live, w.team)} · Mat ${w.mat}`;
}

/** "Waiting for a free opponent: Gastjes (B), Wervelwind (D). They start as soon as …" */
export function waitingLine(live: TournamentLive) {
  const ids = live.plan.waitingForOpponent;
  if (!ids.length) return null;
  const names = ids.map((id) => {
    const p = live.poules.find((x) => x.teams.includes(id));
    return p ? `${teamName(live, id)} (${p.label})` : teamName(live, id);
  });
  return `Waiting for a free opponent: ${names.join(", ")}. They start as soon as a team from their ${live.stage === "poules" ? "poule" : "bracket"} finishes.`;
}

export { plural };
