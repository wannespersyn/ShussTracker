/**
 * TournamentTv
 *
 * The TV screen of a live tournament (canvas rij 6 "Toernooi – TV-scherm"):
 * header with LIVE, name and progress, then switches by itself between
 * Matches (a tile per mat), Poules (W / L / M per poule) and Knock-out (the
 * bracket), with a progress bar per screen and "Up next" at the bottom;
 * right of it a QR code to the public follow page when the public link is on.
 * Seconds per screen = the tournament's tvRotateSec (null = no switching;
 * the screen tabs can be clicked). Client component; data comes from the
 * server page, which refreshes every 5 s.
 *
 * Exports: TournamentTv
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { LiveMatch, TournamentLive } from "@/lib/db/tournament-live";
import { knockoutRoundName } from "@/lib/tournament/bracket";

type View = "matches" | "poules" | "ko";
const LABEL: Record<View, string> = { matches: "Matches", poules: "Poules", ko: "Knock-out" };
const ROUND: Record<string, string> = { final: "FINAL", semi: "SEMI-FINALS", quarter: "QUARTER-FINALS" };

const name = (live: TournamentLive, id: string | null) => (id ? (live.teams.find((t) => t.id === id)?.label ?? "Team") : null);
const pouleLabel = (live: TournamentLive, m: LiveMatch) => (m.pouleId ? (live.poules.find((p) => p.id === m.pouleId)?.label ?? "") : "");

function Check() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-label="won" role="img">
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  );
}

function Mama({ n }: Readonly<{ n: number }>) {
  if (!n) return null;
  return <span className="flex-none h-6 px-2.5 rounded-xl bg-red/15 text-red text-sm font-bold inline-flex items-center">{n}M</span>;
}

function MatsView({ live, now }: Readonly<{ live: TournamentLive; now: number }>) {
  const cols = Math.min(5, Math.max(2, Math.ceil(live.plan.mats.length / 2)));
  return (
    <div className="absolute inset-0 grid gap-3.5" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridAutoRows: "1fr" }}>
      {live.plan.mats.map((v) => {
        const m = live.matches.find((x) => x.id === v.matchId);
        const busy = v.state !== "free" && m;
        const mins = m?.calledAt ? Math.max(0, Math.round((now - new Date(m.calledAt).getTime()) / 60000)) : 0;
        return (
          <div
            key={v.mat}
            className={cn(
              "px-4.5 py-4 rounded-[18px] bg-surface-raised border-[1.5px] flex flex-col justify-center gap-1.5 min-w-0",
              v.state === "playing" ? "border-gold" : "border-line",
              v.state === "free" && "opacity-60",
            )}
          >
            <div className="flex items-center gap-2">
              <span className="font-heading font-extrabold text-xl tracking-[0.06em]">MAT {v.mat}</span>
              {busy && <span className="text-sm text-muted">{pouleLabel(live, m)}</span>}
              <span className="flex-1" />
              {v.state === "done" && <span className="text-sm font-bold text-mint">DONE</span>}
              {v.state === "playing" && (
                <span className="text-sm font-bold text-gold inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-gold" />
                  {mins} MIN
                </span>
              )}
              {v.state === "free" && <span className="text-sm font-bold text-muted">FREE</span>}
            </div>
            {busy ? (
              <>
                {[
                  [m.a, m.mamasA],
                  [m.b, m.mamasB],
                ].map(([id, n], i) => (
                  <div key={i} className="contents">
                    {i === 1 && <span className="text-sm text-muted">vs</span>}
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={cn("flex-1 min-w-0 font-heading font-extrabold text-[26px] leading-tight uppercase truncate", m.winner && m.winner !== id ? "text-muted" : "text-cream")}>
                        {name(live, id as string)}
                      </span>
                      <Mama n={n as number} />
                      {m.winner === id && (
                        <span className="text-mint flex">
                          <Check />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <span className="text-base leading-snug text-muted">{v.nextMatchId ? "Next match coming" : "No match ready"}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PoulesView({ live }: Readonly<{ live: TournamentLive }>) {
  const through = live.settings.teamsThrough;
  return (
    <div className="absolute inset-0 flex flex-col gap-3.5">
      <div className="flex-1 grid gap-4.5 items-start" style={{ gridTemplateColumns: `repeat(${Math.min(4, live.poules.length)}, 1fr)` }}>
        {live.poules.map((p) => (
          <div key={p.id} className="px-5 py-4 rounded-[20px] bg-surface-raised border border-line min-w-0">
            <div className="flex gap-1 text-sm font-bold tracking-widest text-muted pb-2.5">
              <span className="flex-1 font-heading font-extrabold text-2xl tracking-[0.04em] text-cream">POULE {p.label}</span>
              <span className="w-9 text-center">W</span>
              <span className="w-9 text-center">L</span>
              <span className="w-9 text-center">M</span>
            </div>
            {p.standings.map((r) => (
              <div key={r.id} className="flex items-center gap-1 py-3 border-t border-line">
                <span className={cn("w-1.25 h-6.5 rounded-sm mr-2", r.rank <= through ? "bg-gold" : "bg-transparent")} />
                <span className="flex-1 min-w-0 text-xl font-bold truncate">{name(live, r.id)}</span>
                <span className="w-9 text-center font-heading font-extrabold text-[26px]">{live.settings.rankBy === "points" ? r.points : r.wins}</span>
                <span className="w-9 text-center font-heading font-extrabold text-[26px] text-muted">{r.losses}</span>
                <span className="w-9 text-center font-heading font-extrabold text-[26px] text-red">{r.mamas}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <span className="text-[17px] text-muted">
        Top {through} of each poule go to the knock-out · {live.settings.rankBy === "points" ? "W = points · " : ""}M = mamas
      </span>
    </div>
  );
}

function KoView({ live }: Readonly<{ live: TournamentLive }>) {
  const ko = live.matches.filter((m) => m.bracket === "winners");
  const rounds = [...new Set(ko.map((m) => m.round))].sort((a, b) => a - b);
  const champion = name(live, live.champion);
  const label = (m: LiveMatch) => (m.status === "confirmed" ? "done" : m.status === "called" || m.status === "playing" ? "playing" : m.status === "entered" ? "waiting" : "up next");
  return (
    <div className="absolute inset-0 flex gap-6">
      {rounds.map((r) => {
        const ms = ko.filter((m) => m.round === r).sort((a, b) => a.slot - b.slot);
        return (
          <div key={r} className="flex-1 min-w-0 flex flex-col gap-2">
            <span className="font-heading font-extrabold text-xl tracking-[0.06em] text-soft">{ROUND[knockoutRoundName(ms.length)] ?? `ROUND ${r}`}</span>
            <div className="flex-1 flex flex-col justify-around gap-3">
              {ms.map((m) => (
                <div key={m.id} className="flex flex-col gap-1">
                  <span className="text-sm font-bold tracking-[0.06em] uppercase text-muted">{m.mat ? `Mat ${m.mat} · ${label(m)}` : label(m)}</span>
                  <div className="rounded-[14px] border-[1.5px] border-line-strong bg-surface-raised overflow-hidden">
                    {[
                      [m.a, m.mamasA],
                      [m.b, m.mamasB],
                    ].map(([id, n], i) => (
                      <div key={i} className={cn("h-10.5 flex items-center gap-2 px-3.5", i === 1 && "border-t border-line", m.winner && m.winner === id && "bg-gold/10")}>
                        <span className={cn("flex-1 min-w-0 text-[19px] font-bold truncate", !id && "text-muted font-medium", m.winner && m.winner !== id && "text-muted")}>
                          {name(live, id as string | null) ?? "To be decided"}
                        </span>
                        {n ? <span className="text-[15px] font-bold text-red">{n as number}M</span> : null}
                        {m.winner === id && id && (
                          <span className="text-mint flex">
                            <Check />
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <div className="flex-[0.9] min-w-0 flex flex-col gap-2">
        <span className="font-heading font-extrabold text-xl tracking-[0.06em] text-soft">CHAMPION</span>
        <div className="flex-1 flex items-center">
          <div className={cn("w-full h-35 rounded-[18px] border-[1.5px] flex flex-col items-center justify-center gap-2", champion ? "border-gold bg-gold/10" : "border-dashed border-line-strong")}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gold" aria-hidden="true">
              <path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6" />
            </svg>
            <span className={cn("text-lg", champion ? "font-heading font-extrabold text-3xl uppercase" : "text-muted")}>{champion ?? "To be decided"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** `qrSvg`: the QR code (SVG markup from the server) for the public link, or null.
 * `framed`: fill the parent instead of the screen (the scaled public page). */
export function TournamentTv({ live, crewName, qrSvg = null, framed = false }: Readonly<{ live: TournamentLive; crewName: string; qrSvg?: string | null; framed?: boolean }>) {
  const views: View[] = ["matches", ...(live.poules.length ? (["poules"] as const) : []), ...(live.matches.some((m) => m.bracket === "winners") ? (["ko"] as const) : [])];
  const seconds = live.settings.tvRotateSec;
  const [rot, setRot] = useState<{ view: View; t0: number }>(() => ({ view: "matches", t0: Date.now() }));
  const [now, setNow] = useState(() => Date.now());
  const current = views.includes(rot.view) ? rot.view : "matches";
  const t0 = rot.t0;
  const cfg = useRef({ views, seconds });
  useEffect(() => {
    cfg.current = { views, seconds };
  });

  // One clock: ticks every 250 ms and moves to the next screen when its time is up.
  useEffect(() => {
    const id = setInterval(() => {
      const n = Date.now();
      setNow(n);
      const { views: vs, seconds: sec } = cfg.current;
      if (!sec || vs.length < 2) return;
      setRot((r) => {
        if (n - r.t0 < sec * 1000) return r;
        const cur = vs.includes(r.view) ? r.view : "matches";
        return { view: vs[(vs.indexOf(cur) + 1) % vs.length], t0: n };
      });
    }, 250);
    return () => clearInterval(id);
  }, []);

  const progress = seconds ? Math.min(1, (now - t0) / (seconds * 1000)) : 1;
  const upNext = live.plan.queue.slice(0, 3).map((q) => {
    const m = live.matches.find((x) => x.id === q.matchId)!;
    const a = name(live, m.a) ?? "?";
    const b = name(live, m.b) ?? "?";
    return q.ready && q.mat ? `Mat ${q.mat} · ${a} vs ${b}` : `${a} vs ${b}`;
  });
  const stage = live.stage === "finished" ? "finished" : live.stage === "knockout" ? "knock-out" : live.stage === "poules" ? "poules" : live.format === "round_robin" ? "round robin" : "knock-out";

  return (
    <div className={cn(framed ? "h-full w-full" : "h-screen w-screen", "overflow-hidden bg-surface text-cream font-body px-10 py-7 flex flex-col gap-5")}>
      <header className="flex items-center gap-4 flex-wrap">
        {live.status === "completed" ? (
          <span className="h-8 px-3.5 rounded-2xl bg-mint/15 text-mint text-[15px] font-extrabold tracking-widest inline-flex items-center">FINISHED</span>
        ) : live.status === "paused" ? (
          <span className="h-8 px-3.5 rounded-2xl bg-gold/15 text-gold text-[15px] font-extrabold tracking-widest inline-flex items-center">PAUSED</span>
        ) : (
          <span className="h-8 px-3.5 rounded-2xl bg-red/15 text-red text-[15px] font-extrabold tracking-widest inline-flex items-center gap-2">
            <span className="w-2.25 h-2.25 rounded-full bg-red" />
            LIVE
          </span>
        )}
        <h1 className="font-heading font-extrabold text-[44px] leading-none uppercase">{live.name}</h1>
        <span className="text-[19px] text-muted">
          {crewName} · {stage} · {live.stats.played} of {live.stats.total} played
        </span>
        <span className="flex-1" />
        {views.length > 1 && (
          <nav aria-label="Screens" className="flex gap-2.5">
            {views.map((v) => (
              <button key={v} type="button" onClick={() => setRot({ view: v, t0: Date.now() })} aria-current={current === v ? "true" : undefined} className="w-30 flex flex-col gap-1.5 text-left">
                <span className="h-1.25 rounded-sm bg-chip overflow-hidden">
                  <span className="block h-full bg-gold" style={{ width: current === v ? `${progress * 100}%` : views.indexOf(v) < views.indexOf(current) ? "100%" : "0%" }} />
                </span>
                <span className={cn("text-sm", current === v ? "font-bold text-cream" : "text-muted")}>{LABEL[v]}</span>
              </button>
            ))}
          </nav>
        )}
      </header>

      <div className="relative flex-1">
        {current === "matches" && <MatsView live={live} now={now} />}
        {current === "poules" && <PoulesView live={live} />}
        {current === "ko" && <KoView live={live} />}
      </div>

      <footer className="flex items-center gap-3.5 text-lg">
        <span className="font-bold tracking-widest text-gold">UP NEXT</span>
        <span className="flex-1 min-w-0 text-soft truncate">
          {upNext.length ? `${upNext.join("  ·  ")}  ·  then on the first free mat` : live.status === "completed" ? "That’s it. Thanks for playing!" : "Waiting for the next matches"}
        </span>
        {qrSvg && (
          <>
            <span className="w-px self-stretch bg-line" />
            <span className="flex flex-col items-end leading-[1.15]">
              <span className="font-bold text-[17px]">Follow live</span>
              <span className="text-[15px] text-muted">Scan with your phone</span>
            </span>
            {/* Server-generated by the qrcode package, no user input in it. */}
            <span
              role="img"
              aria-label={`QR code to follow ${live.name} live`}
              className="flex-none p-1.25 rounded-lg bg-white flex [&>svg]:w-15 [&>svg]:h-15"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          </>
        )}
      </footer>
    </div>
  );
}
