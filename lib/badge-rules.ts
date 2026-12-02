/**
 * Badge rules v2.1
 *
 * The 21 new non-Christmas badges of badges v2.1 (design rij 5, 2 Dec) and
 * the Christmas card (5 challenges + Christmas Star), worked out from one
 * crew's games. Crew-level data (results per game, who was #1 by Elo after
 * each game, month-end #1s) is built once (`crewRuleData`); then each
 * player's progress is cheap (`rulesFor`, `christmasCard`).
 *
 * Rules (shussapp-badges-plan.md): days in a row = nights (lib/insights
 * nightKey) after each other; months = Brussels months of the night; #1 =
 * highest Elo of the crew (players with a game, ties count for everyone on
 * top); Crew Killer = beat every other non-guest player with a game (crew of
 * 8+); Christmas card = the season of 1 Dec – 6 Jan (lib/season), Three Kings
 * only from 1 Jan.
 *
 * Exports: RuleProgress, CrewRuleData, crewRuleData, rulesFor, CardRow,
 *          XmasCard, CARD_IDS, christmasCard, longestRun
 * Notes: pure. Ratings are rebuilt from `gameElo` (deltas per game), so they
 *        match the crew insights.
 */
import { ELO_BASE } from "@/lib/elo";
import { nightKey, type InsightGame } from "@/lib/insights";
import { wilsonLowerBound } from "@/lib/ranking";
import { xmasSeasonFor } from "@/lib/season";

export type RuleProgress = { have: number; need: number };

/** One counted game from one player's side. */
type Played = { game: InsightGame; at: Date; night: string; won: boolean; mama: number; partners: string[]; opponents: string[] };

export type CrewRuleData = {
  now: Date;
  /** The crew's games, oldest first. */
  games: InsightGame[];
  /** Counted games per player, oldest first. */
  byPlayer: Map<string, Played[]>;
  names: Map<string, string>;
  /** Non-guest players with at least one counted game. */
  regulars: Set<string>;
  /** Per finished month with games (YYYY-MM): the #1(s) at its end. */
  monthKings: Map<string, Set<string>>;
  /** Longest unbroken spell as #1, in days, per player. */
  kingDays: Map<string, number>;
};

const DAY = 86_400_000;
const monthFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit" });

/** Next calendar day / month of a YYYY-MM-DD / YYYY-MM key. */
const nextDay = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + DAY).toISOString().slice(0, 10);
const nextMonth = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};

/** Longest run of keys that follow each other (`next`), from a sorted unique list. */
export function longestRun(keys: string[], next: (k: string) => string): number {
  let best = 0;
  let cur = 0;
  let prev: string | null = null;
  for (const k of keys) {
    cur = prev !== null && next(prev) === k ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = k;
  }
  return best;
}

function counted(g: InsightGame) {
  const teams = g.teams.filter((t) => t.rank != null && t.players.length > 0);
  return teams.length < 2 ? null : teams;
}

export function crewRuleData(rawGames: InsightGame[], gameElo: Record<string, Record<string, number>>, now: Date): CrewRuleData {
  const games = [...rawGames].sort((a, b) => a.playedAt.getTime() - b.playedAt.getTime());
  const byPlayer = new Map<string, Played[]>();
  const names = new Map<string, string>();
  const regulars = new Set<string>();
  const rating = new Map<string, number>();
  const monthKings = new Map<string, Set<string>>();
  const kingDays = new Map<string, number>();
  const kingSince = new Map<string, number>();
  const current = monthFmt.format(now);
  let tops = new Set<string>();

  const topNow = () => {
    let max = -Infinity;
    for (const r of rating.values()) max = Math.max(max, r);
    return new Set([...rating].filter(([, r]) => r === max).map(([id]) => id));
  };
  const closeKing = (id: string, at: number) => {
    const since = kingSince.get(id);
    if (since == null) return;
    kingDays.set(id, Math.max(kingDays.get(id) ?? 0, Math.floor((at - since) / DAY)));
    kingSince.delete(id);
  };

  for (let i = 0; i < games.length; i++) {
    const g = games[i];
    const teams = counted(g);
    if (!teams) continue;
    const best = Math.min(...teams.map((t) => t.rank!));
    const night = nightKey(g.playedAt);
    for (const team of teams) {
      for (const p of team.players) {
        names.set(p.id, p.name);
        if (!p.isGuest) regulars.add(p.id);
        const list = byPlayer.get(p.id) ?? [];
        list.push({
          game: g,
          at: g.playedAt,
          night,
          won: team.rank === best,
          mama: p.mama,
          partners: team.players.filter((x) => x.id !== p.id).map((x) => x.id),
          opponents: teams.filter((t) => t !== team).flatMap((t) => t.players.map((x) => x.id)),
        });
        byPlayer.set(p.id, list);
        rating.set(p.id, (rating.get(p.id) ?? ELO_BASE) + (gameElo[g.id]?.[p.id] ?? 0));
      }
    }
    // #1 after this game: open / close spells.
    const t = g.playedAt.getTime();
    const next = topNow();
    for (const id of tops) if (!next.has(id)) closeKing(id, t);
    for (const id of next) if (!tops.has(id)) kingSince.set(id, t);
    tops = next;
    // Month-end #1: after the last game of a finished month.
    const month = night.slice(0, 7);
    const following = games[i + 1] ? nightKey(games[i + 1].playedAt).slice(0, 7) : null;
    if (month < current && following !== month) monthKings.set(month, new Set(tops));
  }
  for (const id of tops) closeKing(id, now.getTime());
  return { now, games, byPlayer, names, regulars, monthKings, kingDays };
}

/** Progress on the 21 new non-Christmas badges for one player. `chugMonths`
 * = months (YYYY-MM) they were Mama of the Month; `titles` = tournaments won. */
export function rulesFor(data: CrewRuleData, userId: string, extra: { chugMonths: string[]; titles: number }): Record<string, RuleProgress> {
  const list = data.byPlayer.get(userId) ?? [];
  let run = 0;
  let bestWin = 0;
  let lossRun = 0;
  let phoenixReady = false;
  let phoenix = 0;
  let mamaRun = 0;
  let mamaBest = 0;
  let mama = 0;
  let wins = 0;
  const partnerWins = new Map<string, number>();
  const beaten = new Set<string>();
  const nights = new Map<string, { g: number; w: number }>();
  const months = new Map<string, { g: number; w: number }>();
  for (const p of list) {
    if (p.won) {
      run++;
      wins++;
      if (lossRun >= 5) phoenixReady = true;
      lossRun = 0;
      if (phoenixReady) phoenix = Math.max(phoenix, run);
      for (const x of p.partners) partnerWins.set(x, (partnerWins.get(x) ?? 0) + 1);
      for (const x of p.opponents) beaten.add(x);
    } else {
      run = 0;
      lossRun++;
      phoenixReady = false;
    }
    bestWin = Math.max(bestWin, run);
    mama += p.mama;
    mamaRun = p.mama > 0 ? mamaRun + 1 : 0;
    mamaBest = Math.max(mamaBest, mamaRun);
    for (const [map, key] of [
      [nights, p.night],
      [months, p.night.slice(0, 7)],
    ] as const) {
      const v = map.get(key) ?? { g: 0, w: 0 };
      v.g++;
      if (p.won) v.w++;
      map.set(key, v);
    }
  }
  const nightKeys = [...nights.keys()].sort();
  const monthKeys = [...months.keys()].sort();
  const ironMonths = monthKeys.filter((m) => months.get(m)!.g >= 10);
  const bigNight = [...nights.values()].some((n) => n.g >= 8 && n.w / n.g >= 0.8);
  const perfect = Math.max(0, ...[...nights.values()].map((n) => (n.w === n.g ? n.w : 0)));
  const monthForm = [...months.values()].some((m) => m.g >= 20 && m.w / m.g >= 0.7);
  const others = [...data.regulars].filter((id) => id !== userId);
  const need = Math.max(7, others.length);
  const killed = others.filter((id) => beaten.has(id)).length;
  const monthKing = [...data.monthKings.values()].filter((s) => s.has(userId)).length;
  const yes = (b: boolean) => (b ? 1 : 0);

  return {
    juggernaut: { have: bestWin, need: 15 },
    indomitable: { have: bestWin, need: 25 },
    phoenix: { have: phoenix, need: 10 },
    "back-to-back": { have: longestRun(nightKeys, nextDay), need: 3 },
    "five-nights": { have: longestRun(nightKeys, nextDay), need: 5 },
    "full-week": { have: longestRun(nightKeys, nextDay), need: 7 },
    "year-round": { have: longestRun(monthKeys, nextMonth), need: 12 },
    "iron-year": { have: longestRun(ironMonths, nextMonth), need: 12 },
    "big-night": { have: yes(bigNight), need: 1 },
    "month-of-form": { have: yes(monthForm), need: 1 },
    "real-deal": { have: yes(list.length >= 30 && wilsonLowerBound(wins, list.length) >= 0.6), need: 1 },
    "perfect-night": { have: perfect, need: 10 },
    "hall-of-fame": { have: list.length, need: 500 },
    "mama-master": { have: mama, need: 100 },
    "mama-dynasty": { have: longestRun([...extra.chugMonths].sort(), nextMonth), need: 3 },
    "mama-machine": { have: mamaBest, need: 5 },
    "duo-for-life": { have: Math.max(0, ...partnerWins.values()), need: 50 },
    "crew-killer": { have: others.length >= 7 ? killed : Math.min(killed, need - 1), need },
    "month-king": { have: monthKing, need: 3 },
    champion: { have: extra.titles, need: 1 },
    "king-of-crew": { have: data.kingDays.get(userId) ?? 0, need: 90 },
  };
}

/* ---------- Christmas card ---------- */

export const CARD_IDS = ["snowball", "reindeer-sleigh", "deck-the-tree", "mistletoe", "three-kings"] as const;
export type CardId = (typeof CARD_IDS)[number];
export type CardRow = { id: CardId; have: number; need: number; got: boolean; at: string | null };
export type XmasCard = {
  year: number;
  /** The five challenges, then Christmas Star (have = challenges done). */
  rows: CardRow[];
  star: { have: number; got: boolean; at: string | null };
  /** Snowball: day of the running run (0 = none) and wins on its last night. */
  snowDay: number;
  snowWins: number;
  /** Mistletoe: partner of the best run so far. */
  mistletoeWith: string | null;
  /** Deck the tree: mama of the whole crew this season, and yours. */
  crewMama: number;
  myMama: number;
  /** Three Kings opens on 1 Jan. */
  kingsFrom: string;
};

/** Your Christmas card for the season whose December is in `year`. */
export function christmasCard(data: CrewRuleData, userId: string, year: number): XmasCard {
  const season = xmasSeasonFor(year);
  const jan1 = season.end.getTime() - 6 * DAY;
  const inSeason = (at: Date) => at.getTime() >= season.start.getTime() && at.getTime() < season.end.getTime();
  const list = (data.byPlayer.get(userId) ?? []).filter((p) => inSeason(p.at));
  const iso = (d: Date) => d.toISOString();
  const rows = new Map<CardId, CardRow>(
    CARD_IDS.map((id) => [id, { id, have: 0, need: id === "three-kings" ? 6 : id === "deck-the-tree" ? 24 : id === "snowball" || id === "reindeer-sleigh" ? 4 : 5, got: false, at: null }]),
  );
  const bump = (id: CardId, have: number, at: Date) => {
    const r = rows.get(id)!;
    r.have = Math.max(r.have, Math.min(have, r.need));
    if (!r.got && have >= r.need) {
      r.got = true;
      r.at = iso(at);
    }
  };

  // Snowball: night k of a run of nights after each other has at least k wins.
  let snowDay = 0;
  let snowWins = 0;
  let prevNight: string | null = null;
  const winsByNight = new Map<string, { w: number; last: Date }>();
  for (const p of list) {
    const v = winsByNight.get(p.night) ?? { w: 0, last: p.at };
    if (p.won) v.w++;
    v.last = p.at;
    winsByNight.set(p.night, v);
  }
  for (const [night, v] of [...winsByNight].sort(([a], [b]) => a.localeCompare(b))) {
    snowDay = Math.min(v.w, prevNight && nextDay(prevNight) === night ? snowDay + 1 : 1);
    snowWins = v.w;
    prevNight = night;
    bump("snowball", snowDay, v.last);
  }

  // Reindeer Sleigh (4 partners won with), Mistletoe (5 in a row with the same partner on one night), Three Kings.
  const winPartners = new Set<string>();
  const kingsPartners = new Set<string>();
  const kingsBeaten = new Set<string>();
  let mist = 0;
  let mistKey = "";
  let mistBest = 0;
  let mistWith: string | null = null;
  let myMama = 0;
  for (const p of list) {
    myMama += p.mama;
    const partner = p.partners.length === 1 ? p.partners[0] : null;
    const key = partner ? `${p.night}|${partner}` : "";
    mist = key && key === mistKey ? mist + 1 : key ? 1 : 0;
    mistKey = key;
    if (mist > mistBest) {
      mistBest = mist;
      mistWith = partner;
    }
    bump("mistletoe", mist, p.at);
    if (p.won) {
      for (const x of p.partners) winPartners.add(x);
      bump("reindeer-sleigh", winPartners.size, p.at);
      if (p.at.getTime() >= jan1) {
        for (const x of p.partners) kingsPartners.add(x);
        for (const x of p.opponents) kingsBeaten.add(x);
        bump("three-kings", Math.min(3, kingsPartners.size) + Math.min(3, kingsBeaten.size), p.at);
      }
    }
  }

  // Deck the tree: the crew's mama this season; you need one of them.
  let crewMama = 0;
  let treeAt: Date | null = null;
  for (const g of data.games) {
    if (!inSeason(g.playedAt) || !counted(g)) continue;
    for (const t of g.teams) for (const p of t.players) crewMama += p.mama;
    if (!treeAt && crewMama >= 24) treeAt = g.playedAt;
  }
  const tree = rows.get("deck-the-tree")!;
  tree.have = Math.min(crewMama, 24);
  if (crewMama >= 24 && myMama > 0) {
    const mine = list.find((p) => p.mama > 0)!.at;
    tree.got = true;
    tree.at = iso(new Date(Math.max(mine.getTime(), treeAt!.getTime())));
  }

  const done = [...rows.values()].filter((r) => r.got);
  const star = {
    have: done.length,
    got: done.length === 5,
    at:
      done.length === 5
        ? done
            .map((r) => r.at!)
            .sort()
            .at(-1)!
        : null,
  };
  return {
    year,
    rows: [...rows.values()],
    star,
    snowDay: prevNight ? snowDay : 0,
    snowWins,
    mistletoeWith: mistWith ? (data.names.get(mistWith) ?? null) : null,
    crewMama,
    myMama,
    kingsFrom: iso(new Date(jan1)),
  };
}
