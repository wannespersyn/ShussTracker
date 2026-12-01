/**
 * Leaderboard settings
 *
 * What a crew's player leaderboard is sorted on ("metric"), the minimum
 * games for the win-rate board, and whether the crew shows the Christmas
 * look and leaderboard. Stored inside the crew's `group.rules` JSON under
 * `board` and `xmas`, next to (not inside) the game rules.
 *
 * Exports: BoardMetric, BOARD_METRICS, BoardSettings, DEFAULT_BOARD,
 *          parseBoardSettings, sortPlayers, SortedBoard, gameRulesChosen,
 *          boardMetricCookie
 * Notes: pure, shared by the web app and the API.
 */
import { wilsonLowerBound } from "@/lib/ranking";

export type BoardMetric = "elo" | "winrate" | "wins" | "games" | "mama";
export const BOARD_METRICS: BoardMetric[] = ["elo", "winrate", "wins", "games", "mama"];
export const isBoardMetric = (v: unknown): v is BoardMetric => typeof v === "string" && (BOARD_METRICS as string[]).includes(v);

export type BoardSettings = {
  /** What everyone sees first; members can switch for themselves. */
  metric: BoardMetric;
  /** Win-rate board: players with fewer games are listed apart, below. */
  minGames: number;
  /** Christmas look + Christmas leaderboard during 1 Dec – 6 Jan. */
  xmas: boolean;
};

export const DEFAULT_BOARD: BoardSettings = { metric: "elo", minGames: 5, xmas: true };
export const MIN_GAMES_RANGE = { min: 1, max: 30 } as const;

/** Reads the board settings out of the crew's stored rules JSON. */
export function parseBoardSettings(rawRules: unknown): BoardSettings {
  const r = rawRules !== null && typeof rawRules === "object" ? (rawRules as Record<string, unknown>) : {};
  const b = r.board !== null && typeof r.board === "object" ? (r.board as Record<string, unknown>) : {};
  const min = typeof b.minGames === "number" && Number.isInteger(b.minGames) ? b.minGames : DEFAULT_BOARD.minGames;
  return {
    metric: isBoardMetric(b.metric) ? b.metric : DEFAULT_BOARD.metric,
    minGames: Math.min(MIN_GAMES_RANGE.max, Math.max(MIN_GAMES_RANGE.min, min)),
    xmas: typeof r.xmas === "boolean" ? r.xmas : DEFAULT_BOARD.xmas,
  };
}

type BoardPlayer = { userId: string; elo: number; eloWeek: number; games: number; wins: number; mama: number; move: number };

export type SortedBoard<P> = {
  /** Sorted players with games (and, for win rate, enough games). */
  ranked: P[];
  /** Win rate only: players below the minimum, most games first. */
  low: P[];
  /** Players without games. */
  unplayed: P[];
  /** Places climbed over the last 7 days, per user, where the metric has a
   * history (Elo and win rate); empty for the others. */
  moves: Map<string, number>;
};

/** Sorts a crew's players on a metric. Ties fall back to Elo, then games.
 * Win rate sorts on the Wilson lower bound, so a lucky 2–0 doesn't beat a
 * steady 20–10. */
export function sortPlayers<P extends BoardPlayer>(players: P[], metric: BoardMetric, minGames: number): SortedBoard<P> {
  const played = players.filter((p) => p.games > 0);
  const unplayed = players.filter((p) => p.games === 0);
  const tie = (a: P, b: P) => b.elo - a.elo || b.games - a.games;
  const moves = new Map<string, number>();

  if (metric === "winrate") {
    const ranked = played.filter((p) => p.games >= minGames);
    const low = played.filter((p) => p.games < minGames).sort((a, b) => b.games - a.games || tie(a, b));
    // insights.players is already in Wilson order with its own weekly move.
    const sorted = [...ranked].sort((a, b) => wilsonLowerBound(b.wins, b.games) - wilsonLowerBound(a.wins, a.games) || tie(a, b));
    for (const p of sorted) moves.set(p.userId, p.move);
    return { ranked: sorted, low, unplayed, moves };
  }

  const value: Record<Exclude<BoardMetric, "winrate">, (p: P) => number> = {
    elo: (p) => p.elo,
    wins: (p) => p.wins,
    games: (p) => p.games,
    mama: (p) => p.mama,
  };
  const ranked = [...played].sort((a, b) => value[metric](b) - value[metric](a) || tie(a, b));
  if (metric === "elo") {
    const before = [...played].sort((a, b) => b.elo - b.eloWeek - (a.elo - a.eloWeek) || b.games - a.games);
    const placeThen = new Map(before.map((p, i) => [p.userId, i]));
    ranked.forEach((p, i) => moves.set(p.userId, (placeThen.get(p.userId) ?? i) - i));
  }
  return { ranked, low: [], unplayed, moves };
}

/** True when the crew picked its game rules (the stored JSON has more than
 * the leaderboard settings kept next to them). */
export function gameRulesChosen(rawRules: unknown): boolean {
  if (rawRules === null || typeof rawRules !== "object") return false;
  return Object.keys(rawRules).some((k) => k !== "board" && k !== "xmas");
}

/** Per-crew cookie holding the sort a member picked for themselves. */
export const boardMetricCookie = (crewId: string) => `board-metric-${crewId}`;
