/**
 * Tournament view helpers
 *
 * Pure helpers the tournament screens share on top of the live read model:
 * team names (team name or players, per the "Team names" setting), poule
 * letters, knock-out rounds and their names, "Winner QF 3" placeholders,
 * A1/B2 seats, minutes on the mat, ordinals and the "4 poules of 5" line.
 *
 * Exports: teamName, playersOf, teamMap, pouleLabelOf, koRounds, koRoundTitle,
 *          koRoundLower, placeholder, seatLabel, minutesSince, ordinal,
 *          splitLine, maxAtOnce, tiebreakLine, myNextMatch, nextMatchLine, matchesOf,
 *          stageLine
 */
import { knockoutRoundName } from "@shared/tournament/bracket";
import { maxConcurrentMatches, splitIntoPoules } from "@shared/tournament/poules";
import type { LiveMatch, LiveTeam, TournamentLive } from "@/lib/db/tournament-live";
import { format, type Dictionary } from "@/lib/i18n";

type L = Dictionary["tl"];

export const playersOf = (team: LiveTeam) => `${team.players[0].name} & ${team.players[1].name}`;

/** What the schedule shows for a team: its name, or its players when names are off / not set. */
export function teamName(team: LiveTeam | null | undefined, live: TournamentLive, tbd = "—"): string {
  if (!team) return tbd;
  return live.settings.teamNames !== "off" && team.name ? team.name : playersOf(team);
}

export const teamMap = (live: TournamentLive) => new Map(live.teams.map((x) => [x.id, x]));

export const pouleLabelOf = (live: TournamentLive, pouleId: string | null) => live.poules.find((p) => p.id === pouleId)?.label ?? "";

/** Knock-out matches by round (winners bracket), plus third place and the old double-elimination parts. */
export function koRounds(live: TournamentLive) {
  const by = (bracket: string) => {
    const ms = live.matches.filter((m) => m.bracket === bracket);
    const rounds = [...new Set(ms.map((m) => m.round))].sort((a, b) => a - b);
    return rounds.map((r) => ms.filter((m) => m.round === r).sort((a, b) => a.slot - b.slot));
  };
  return {
    winners: by("winners"),
    losers: by("losers"),
    grandFinal: live.matches.find((m) => m.bracket === "grand_final") ?? null,
    third: live.matches.find((m) => m.bracket === "third_place") ?? null,
  };
}

export function koRoundTitle(matchesInRound: number, L: L): string {
  const k = knockoutRoundName(matchesInRound);
  return k === "final" ? L.rFinal : k === "semi" ? L.rSemi : k === "quarter" ? L.rQuarter : format(L.rLast, { n: matchesInRound * 2 });
}
export function koRoundLower(matchesInRound: number, L: L): string {
  const k = knockoutRoundName(matchesInRound);
  return k === "final" ? L.rFinalL : k === "semi" ? L.rSemiL : k === "quarter" ? L.rQuarterL : format(L.rLastL, { n: matchesInRound * 2 });
}
const abbr = (matchesInRound: number, L: L) => {
  const k = knockoutRoundName(matchesInRound);
  return k === "semi" ? L.abbrS : k === "quarter" ? L.abbrQ : `${L.abbrR}${matchesInRound * 2}`;
};

/** "Winner QF 3" for an empty seat in a later round (a ← slot 2s, b ← slot 2s+1 of the round before). */
export function placeholder(m: LiveMatch, side: "a" | "b", rounds: LiveMatch[][], L: L): string {
  if (m.bracket === "third_place") {
    const semis = rounds[rounds.length - 2];
    return format(L.loserOf, { r: abbr(semis?.length ?? 2, L), n: side === "a" ? 1 : 2 });
  }
  const ri = rounds.findIndex((r) => r.some((x) => x.id === m.id));
  if (ri <= 0) return L.tbd;
  const prev = rounds[ri - 1];
  return format(L.winnerOf, { r: abbr(prev.length, L), n: m.slot * 2 + (side === "a" ? 1 : 2) });
}

/** "A1" = winner of poule A, for teams in the first knock-out round. */
export function seatLabel(live: TournamentLive, teamId: string | null): string | null {
  if (!teamId) return null;
  for (const p of live.poules) {
    const row = p.standings.find((s) => s.id === teamId);
    if (row) return `${p.label}${row.rank}`;
  }
  return null;
}

export const minutesSince = (iso: string | null, now = Date.now()) => (iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000)) : 0);

export const ordinal = (n: number, L: L) => (n === 1 ? L.ord1 : n === 2 ? L.ord2 : n === 3 ? L.ord3 : format(L.ordN, { n }));

/** "4 poules of 5" / "4 poules of 4–5" for `teams` teams in `poules` poules. */
export function splitLine(teams: number, poules: number, L: L): { line: string; sizes: number[] } {
  const sizes = splitIntoPoules(
    Array.from({ length: teams }, (_, i) => i),
    Math.max(1, poules),
  ).map((p) => p.length);
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);
  const line = sizes.length === 1 ? format(L.split1, { s: max }) : min === max ? format(L.split, { p: sizes.length, s: max }) : format(L.splitMixed, { p: sizes.length, min, max });
  return { line, sizes };
}
export const maxAtOnce = (sizes: number[], mats: number) => maxConcurrentMatches(sizes, mats);

export function tiebreakLine(live: TournamentLive, L: L): string {
  const word = { h2h: L.tbH2h, mamas: L.tbMamas, played: L.tbPlayed };
  return live.settings.tiebreaks.map((k) => word[k]).join(L.then);
}

/** A team's matches, in play order (poules by round, then knock-out). */
export function matchesOf(live: TournamentLive, teamId: string): LiveMatch[] {
  const order = (m: LiveMatch) => (m.bracket === "poule" ? 0 : 1000) + m.round;
  return live.matches.filter((m) => m.a === teamId || m.b === teamId).sort((x, y) => order(x) - order(y) || x.slot - y.slot);
}

/** The team's current or next match without a result. */
export const myNextMatch = (live: TournamentLive, teamId: string) => matchesOf(live, teamId).find((m) => !m.winner);

/** Where a team's next match stands: "Mat 2 · your mat is free", "Mat 2 · after the current match (~6 min)", "In the queue · …". */
export function nextMatchLine(live: TournamentLive, next: LiveMatch, L: L): string {
  if ((next.status === "called" || next.status === "playing") && next.mat) return format(next.status === "playing" ? L.nextPlaying : L.nextGo, { mat: next.mat });
  const q = live.plan.queue.find((x) => x.matchId === next.id);
  if (!q?.ready || !q.mat) return L.nextQueued;
  const occupant = live.plan.mats.find((v) => v.mat === q.mat);
  if (occupant?.state === "free") return format(L.nextGo, { mat: q.mat });
  const busy = occupant?.matchId ? live.matches.find((x) => x.id === occupant.matchId) : undefined;
  const left = live.stats.avgGameMin && busy && occupant?.state === "playing" ? Math.max(1, live.stats.avgGameMin - minutesSince(busy.startedAt ?? busy.calledAt)) : null;
  return left ? format(L.nextAfter, { mat: q.mat, min: left }) : format(L.nextAfterNoTime, { mat: q.mat });
}

/** Header line under the name: "Live · poules · 18 of 40 played", "Knock-out · quarter-finals", … */
export function stageLine(live: TournamentLive, L: L): string {
  const n = { played: live.stats.played, total: live.stats.total };
  if (live.stage === "finished") return L.subDone;
  if (live.status === "paused") return format(L.subPaused, n);
  if (live.stage === "poules") return format(L.subPoules, n);
  if (live.stage === "knockout") {
    const current = koRounds(live).winners.find((r) => r.some((m) => !m.winner));
    return format(L.subKo, { round: current ? koRoundLower(current.length, L) : L.rKoL });
  }
  return format(L.subBracket, n);
}
