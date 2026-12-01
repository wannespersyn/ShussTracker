/**
 * SettingsForm
 *
 * Tournament settings on the laptop (canvas rij 6 "Toernooi-admin –
 * instellingen"): format, poules and knock-out, ranking + points,
 * tie-breakers (drag), who enters scores, organisers, shot logging,
 * planning + mats, team names, rules, time limit and the crew leaderboard.
 * Edits stay local until "Save changes" (only changed keys are sent);
 * organisers are added/removed at once.
 *
 * Exports: SettingsForm
 */
"use client";

import { useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { TournamentSettings } from "@/lib/tournament/settings";
import type { PouleTiebreak } from "@/lib/tournament/standings";
import { OrganiseIcon } from "@/components/organise/OrganiseIcon";
import type { ActionResult } from "@/components/organise/ActionButton";

type Rules = NonNullable<TournamentSettings["rules"]>;
type Person = { userId: string; name: string; role?: "owner" | "co" };

const TB_LABEL: Record<PouleTiebreak, string> = { h2h: "Head to head", mamas: "Mamas", played: "Fewest games played" };
const FORMATS = [
  ["poules_ko", "Poules + knock-out", "Groups first, then semis and a final."],
  ["single_elim", "Knock-out", "A bracket from the first round."],
  ["round_robin", "Round robin", "Everyone plays everyone."],
] as const;

function Card({ id, title, sub, children }: Readonly<{ id?: string; title: string; sub?: string; children: ReactNode }>) {
  return (
    <section id={id} className="rounded-[18px] bg-surface-raised border border-line px-5 py-4.5 flex flex-col gap-0.5 scroll-mt-6">
      <h2 className="font-bold text-lg">{title}</h2>
      {sub && <span className="text-[13px] text-muted mb-2">{sub}</span>}
      {children}
    </section>
  );
}

function Radio({ name, checked, onChange, title, sub, disabled }: Readonly<{ name: string; checked: boolean; onChange: () => void; title: string; sub?: string; disabled?: boolean }>) {
  return (
    <label className={cn("flex items-start gap-3 py-3 border-t border-line", disabled ? "opacity-60" : "cursor-pointer")}>
      <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} className="mt-0.5 w-5 h-5 accent-[var(--color-gold)]" />
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{title}</span>
        {sub && <span className="text-[13px] text-muted">{sub}</span>}
      </span>
    </label>
  );
}

function Toggle({ on, set, title, sub }: Readonly<{ on: boolean; set: (v: boolean) => void; title: string; sub?: string }>) {
  return (
    <div className="flex items-center gap-3 py-3 border-t border-line">
      <span className="flex-1 flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{title}</span>
        {sub && <span className="text-[13px] text-muted">{sub}</span>}
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={title} onClick={() => set(!on)} className={cn("flex-none w-11 h-6.5 rounded-full relative", on ? "bg-amber" : "bg-chip")}>
        <span className={cn("absolute top-[3px] w-5 h-5 rounded-full bg-white", on ? "right-[3px]" : "left-[3px]")} />
      </button>
    </div>
  );
}

function Stepper({ value, set, min, max, title, sub }: Readonly<{ value: number; set: (v: number) => void; min: number; max: number; title: string; sub?: string }>) {
  return (
    <div className="flex items-center gap-3 py-3 border-t border-line">
      <span className="flex-1 flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{title}</span>
        {sub && <span className="text-[13px] text-muted">{sub}</span>}
      </span>
      <span className="inline-flex items-center gap-2">
        <button type="button" aria-label={`Less: ${title}`} disabled={value <= min} onClick={() => set(value - 1)} className="w-7.5 h-7.5 rounded-lg bg-chip font-bold disabled:opacity-40">
          −
        </button>
        <span className="w-7 text-center font-heading font-extrabold text-lg">{value}</span>
        <button type="button" aria-label={`More: ${title}`} disabled={value >= max} onClick={() => set(value + 1)} className="w-7.5 h-7.5 rounded-lg bg-chip font-bold disabled:opacity-40">
          +
        </button>
      </span>
    </div>
  );
}

function Segments<T extends string | number | null>({ value, set, options }: Readonly<{ value: T; set: (v: T) => void; options: [T, string][] }>) {
  return (
    <div className="inline-flex p-1 rounded-xl bg-chip gap-1">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={value === v}
          onClick={() => set(v)}
          className={cn("h-8.5 px-3.5 rounded-[10px] text-sm font-bold", value === v ? "bg-amber text-ink" : "text-soft")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function SettingsForm({
  tournamentName,
  format,
  started,
  pouleCount,
  initial,
  crewRules,
  crewName,
  organisers,
  candidates,
  save,
  setOrganiser,
}: Readonly<{
  tournamentName: string;
  format: string;
  started: boolean;
  pouleCount: number;
  initial: TournamentSettings;
  crewRules: Rules;
  crewName: string;
  organisers: Person[];
  candidates: Person[];
  save: (patch: Record<string, unknown>) => Promise<ActionResult>;
  setOrganiser: (userId: string, add: boolean) => Promise<ActionResult>;
}>) {
  const start0: TournamentSettings = { ...initial, pouleCount: initial.pouleCount ?? pouleCount };
  const [s, setS] = useState<TournamentSettings>(start0);
  const [base, setBase] = useState<TournamentSettings>(start0);
  const [drag, setDrag] = useState<number | null>(null);
  const [adding, setAdding] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof TournamentSettings>(k: K, v: TournamentSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const rules = s.rules ?? crewRules;
  const setRule = <K extends keyof Rules>(k: K, v: Rules[K]) => set("rules", { ...rules, [k]: v });

  const changed = (Object.keys(s) as (keyof TournamentSettings)[]).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(base[k]));
  const byPoints = s.rankBy === "points";

  const moveTb = (from: number, to: number) => {
    const t = [...s.tiebreaks];
    const [x] = t.splice(from, 1);
    t.splice(to, 0, x);
    set("tiebreaks", t);
  };

  const submit = () =>
    start(async () => {
      setMsg(null);
      const patch = Object.fromEntries(changed.map((k) => [k, s[k]]));
      const r = await save(patch);
      if (r && r.error) setMsg({ ok: false, text: r.error });
      else {
        setBase(s);
        setMsg({ ok: true, text: "Saved. Changes apply from the next match." });
      }
    });

  const runOrganiser = (userId: string, add: boolean) =>
    start(async () => {
      const r = await setOrganiser(userId, add);
      if (r && r.error) setMsg({ ok: false, text: r.error });
      setAdding("");
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4 items-start">
        <div className="flex-[1_1_420px] flex flex-col gap-4">
          <Card title="Format" sub="Changing the format resets the schedule. Start a new tournament for another format.">
            {FORMATS.map(([v, title, sub]) => (
              <Radio key={v} name="format" checked={format === v} onChange={() => {}} title={title} sub={sub} disabled={format !== v} />
            ))}
          </Card>

          {format === "poules_ko" && (
            <Card title="Poules" sub={started ? "The poules are fixed once the first match has been called." : undefined}>
              {started ? (
                <div className="flex items-center gap-3 py-3 border-t border-line">
                  <span className="flex-1 text-[15px] font-semibold">Poules</span>
                  <span className="font-heading font-extrabold text-lg">{pouleCount}</span>
                </div>
              ) : (
                <Stepper value={s.pouleCount ?? pouleCount} set={(v) => set("pouleCount", v)} min={1} max={16} title="Poules" sub="Teams are dealt again when you save" />
              )}
              <Stepper value={s.teamsThrough} set={(v) => set("teamsThrough", v)} min={1} max={8} title="Teams through per poule" sub="Go to the knock-out" />
              <Toggle on={s.thirdPlace} set={(v) => set("thirdPlace", v)} title="Match for 3rd place" />
              <div className="flex items-center gap-3 py-3 border-t border-line">
                <span className="flex-1 text-[15px] font-semibold">Final</span>
                <Segments<1 | 3>
                  value={s.finalBestOf}
                  set={(v) => set("finalBestOf", v)}
                  options={[
                    [1, "1 game"],
                    [3, "Best of 3"],
                  ]}
                />
              </div>
            </Card>
          )}

          <Card title="Ranking" sub="How the poule is ranked. Default: most wins.">
            <div className="flex items-center gap-3 py-3 border-t border-line">
              <span className="flex-1 flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold">Rank by</span>
                <span className="text-[13px] text-muted">Points use the settings below</span>
              </span>
              <Segments<"wins" | "points">
                value={s.rankBy}
                set={(v) => set("rankBy", v)}
                options={[
                  ["wins", "Wins"],
                  ["points", "Points"],
                ]}
              />
            </div>
            <div className={cn(!byPoints && "opacity-50")}>
              <Stepper value={s.pointsWin} set={(v) => set("pointsWin", v)} min={0} max={20} title="Points for a win" />
              <Stepper value={s.pointsLoss} set={(v) => set("pointsLoss", v)} min={0} max={20} title="Points for a loss" />
              <Toggle on={s.mamaBonus} set={(v) => set("mamaBonus", v)} title="Mamas give bonus points" sub="+1 point per mama" />
              <Stepper value={s.mamaBonusMax} set={(v) => set("mamaBonusMax", v)} min={0} max={10} title="Max bonus per match" />
            </div>
            <span className="text-[13px] text-muted pt-1">Only used when you rank by points.</span>
          </Card>

          <Card title="Tiebreakers" sub={`Drag to change the order. Used when ${byPoints ? "points" : "wins"} are equal.`}>
            <ol className="flex flex-col">
              {s.tiebreaks.map((k, i) => (
                <li
                  key={k}
                  draggable
                  onDragStart={() => setDrag(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (drag !== null) moveTb(drag, i);
                    setDrag(null);
                  }}
                  className="flex items-center gap-3 py-3 border-t border-line cursor-grab"
                >
                  <span className="w-6 h-6 rounded-full bg-chip text-xs font-bold inline-flex items-center justify-center">{i + 1}</span>
                  <span className="flex-1 text-[15px] font-semibold">{TB_LABEL[k]}</span>
                  <button type="button" aria-label={`Move ${TB_LABEL[k]} up`} disabled={i === 0} onClick={() => moveTb(i, i - 1)} className="text-muted disabled:opacity-30 px-1">
                    ↑
                  </button>
                  <span className="text-muted" aria-hidden="true">
                    <OrganiseIcon name="grip" size={16} />
                  </span>
                </li>
              ))}
            </ol>
          </Card>

          <Card title="Who can enter scores" sub="Organisers can always edit a result.">
            <Radio name="scores" checked={s.scoreEntry === "organisers"} onChange={() => set("scoreEntry", "organisers")} title="Only organisers" sub="You and your co-organisers." />
            <Radio name="scores" checked={s.scoreEntry === "players"} onChange={() => set("scoreEntry", "players")} title="Players in the match" sub="One team enters, the other team confirms." />
            <Radio name="scores" checked={s.scoreEntry === "everyone"} onChange={() => set("scoreEntry", "everyone")} title="Everyone in the tournament" sub="Fastest, for a relaxed night." />
          </Card>

          <Card title="Organisers" sub="Can change the schedule, teams and results.">
            {organisers.map((o) => (
              <div key={o.userId} className="flex items-center gap-3 py-3 border-t border-line">
                <span className="w-8 h-8 rounded-[10px] bg-chip font-heading font-extrabold text-sm inline-flex items-center justify-center">{o.name.slice(0, 2).toUpperCase()}</span>
                <span className="flex-1 text-[15px] font-semibold">{o.name}</span>
                <span className="text-[13px] text-muted">{o.role === "owner" ? "Owner" : "Co-organiser"}</span>
                {o.role !== "owner" && (
                  <button type="button" aria-label={`Remove ${o.name}`} onClick={() => runOrganiser(o.userId, false)} className="text-muted hover:text-red">
                    <OrganiseIcon name="x" size={16} />
                  </button>
                )}
              </div>
            ))}
            <div className="flex items-center gap-2 pt-3 border-t border-line">
              <select value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Add co-organiser" className="flex-1 h-10.5 px-3 rounded-xl bg-chip text-cream">
                <option value="">+ Add co-organiser</option>
                {candidates.map((c) => (
                  <option key={c.userId} value={c.userId}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!adding || pending}
                onClick={() => runOrganiser(adding, true)}
                className="h-10.5 px-4 rounded-xl border border-line-strong font-bold text-sm disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </Card>
        </div>

        <div className="flex-[1_1_420px] flex flex-col gap-4">
          <Card title="Shot logging" sub="Throw by throw on the mat logger.">
            <Radio name="shots" checked={s.shotLogging === "off"} onChange={() => set("shotLogging", "off")} title="Off" sub="Only the winner and mamas." />
            <Radio name="shots" checked={s.shotLogging === "optional"} onChange={() => set("shotLogging", "optional")} title="Optional" sub="Players choose per match." />
            <Radio name="shots" checked={s.shotLogging === "required"} onChange={() => set("shotLogging", "required")} title="Required" sub="Every match is played on the mat logger." />
          </Card>

          <Card id="planning" title="Planning" sub={`How matches go to the mats. ${s.mats} ${s.mats === 1 ? "mat" : "mats"} at the moment.`}>
            <Stepper value={s.mats} set={(v) => set("mats", v)} min={1} max={20} title="Mats" sub="Matches that play at the same time" />
            <Radio name="planning" checked={s.planning === "fixed_rounds"} onChange={() => set("planning", "fixed_rounds")} title="Fixed rounds" sub="Everyone waits until the round is done." />
            <Radio
              name="planning"
              checked={s.planning === "next_free_mat"}
              onChange={() => set("planning", "next_free_mat")}
              title="Next free mat"
              sub="A match starts as soon as a mat and both teams are free."
            />
          </Card>

          <Card title="Team names" sub="A name shows above the players everywhere, also on the TV.">
            <Radio name="names" checked={s.teamNames === "off"} onChange={() => set("teamNames", "off")} title="Off" sub="Teams show their players." />
            <Radio name="names" checked={s.teamNames === "organisers"} onChange={() => set("teamNames", "organisers")} title="Organisers" sub="You and co-organisers name the teams." />
            <Radio name="names" checked={s.teamNames === "teams"} onChange={() => set("teamNames", "teams")} title="Teams themselves" sub="Each team can set its own name." />
          </Card>

          <Card title="Rules" sub="Start from the crew’s house rules and change them for this tournament.">
            <div className="py-3 border-t border-line">
              <button type="button" onClick={() => set("rules", null)} className="h-10.5 px-4 rounded-xl border border-line-strong font-bold text-sm">
                Use {crewName} house rules
              </button>
            </div>
            <Toggle on={rules.joker} set={(v) => setRule("joker", v)} title="Joker" sub="One per team per game" />
            <div className="flex items-center gap-3 py-3 border-t border-line">
              <span className="flex-1 text-[15px] font-semibold">Ad fundum after empty rounds</span>
              <Segments<number | null>
                value={rules.adFundumAfter}
                set={(v) => setRule("adFundumAfter", v)}
                options={[
                  [null, "Off"],
                  [2, "2"],
                  [3, "3"],
                  [4, "4"],
                  [5, "5"],
                ]}
              />
            </div>
            <Toggle on={rules.extraThrowFromBox} set={(v) => setRule("extraThrowFromBox", v)} title="Extra throw from the box" />
            <div className="flex items-center gap-3 py-3 border-t border-line">
              <span className="flex-1 flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold">Time limit per game</span>
                <span className="text-[13px] text-muted">Not in the official rules. When time is up, the organiser decides.</span>
              </span>
              <Segments<20 | 30 | null>
                value={s.timeLimitMin}
                set={(v) => set("timeLimitMin", v)}
                options={[
                  [null, "Off"],
                  [20, "20 min"],
                  [30, "30 min"],
                ]}
              />
            </div>
          </Card>

          <Card title="Visibility">
            <Toggle on={s.publicLink} set={(v) => set("publicLink", v)} title="Public link" sub="Anyone with the link can follow live. The TV shows it as a QR code." />
            <Toggle on={s.countsForElo} set={(v) => set("countsForElo", v)} title="Count for the crew leaderboard" sub="Elo changes as normal games" />
          </Card>
        </div>
      </div>

      <div className="sticky bottom-0 -mx-9 px-9 py-4 bg-surface/95 border-t border-line flex items-center gap-3 justify-end">
        {msg && (
          <span role={msg.ok ? "status" : "alert"} className={cn("flex-1 text-sm", msg.ok ? "text-mint" : "text-red")}>
            {msg.text}
          </span>
        )}
        <span className="text-[13px] text-muted">{tournamentName}</span>
        <button type="button" disabled={!changed.length || pending} onClick={() => setS(base)} className="h-10.5 px-4 rounded-xl border border-line-strong font-bold text-sm disabled:opacity-50">
          Discard
        </button>
        <button type="button" disabled={!changed.length || pending} onClick={submit} className="h-10.5 px-4 rounded-xl bg-amber text-ink font-bold text-sm disabled:opacity-50">
          Save changes
        </button>
      </div>
    </div>
  );
}
