/**
 * Poules
 *
 * Splitting teams into poules and building each poule's round robin
 * (everyone plays everyone once). With an odd number of teams one team sits
 * out every round, which is why the standings show P (played).
 *
 * Exports: pouleLabel, splitIntoPoules, roundRobin, pouleMatchCount,
 *          maxConcurrentMatches, PouleMatch
 * Data: plain ids in, pairings out — no DB access.
 */

/** "A", "B", … "Z", "AA", … */
export function pouleLabel(i: number): string {
  let n = i;
  let out = "";
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/** Deals teams (in seed order) over `count` poules: 1→A, 2→B, …, so poule
 * sizes differ by at most one. */
export function splitIntoPoules<T>(teams: T[], count: number): T[][] {
  const n = Math.max(1, Math.min(count, teams.length || 1));
  const out: T[][] = Array.from({ length: n }, () => []);
  teams.forEach((t, i) => out[i % n].push(t));
  return out;
}

export type PouleMatch = { round: number; a: string; b: string };

/** Round robin by the circle method: n−1 rounds for an even n, n rounds
 * (one team out per round) for an odd n. Rounds start at 1. */
export function roundRobin(teams: string[]): { matches: PouleMatch[]; byes: string[][] } {
  if (teams.length < 2) return { matches: [], byes: teams.length ? [[...teams]] : [] };
  const ring: (string | null)[] = teams.length % 2 ? [...teams, null] : [...teams];
  const n = ring.length;
  const matches: PouleMatch[] = [];
  const byes: string[][] = [];
  for (let r = 0; r < n - 1; r++) {
    const out: string[] = [];
    for (let i = 0; i < n / 2; i++) {
      const x = ring[i];
      const y = ring[n - 1 - i];
      if (x === null || y === null) {
        const lone = x ?? y;
        if (lone) out.push(lone);
        continue;
      }
      // Swap sides every other round so nobody is always "team A".
      matches.push(r % 2 ? { round: r + 1, a: y, b: x } : { round: r + 1, a: x, b: y });
    }
    byes.push(out);
    // Keep the first slot fixed, rotate the rest one step.
    ring.splice(1, 0, ring.pop()!);
  }
  return { matches, byes };
}

/** Matches in all poules together (4 poules of 5 → 40). */
export function pouleMatchCount(sizes: number[]): number {
  return sizes.reduce((s, n) => s + (n * (n - 1)) / 2, 0);
}

/** Most matches that can run at once (4 poules of 5 → 8, 5 poules of 4 → 10). */
export function maxConcurrentMatches(sizes: number[], mats: number): number {
  return Math.min(
    mats,
    sizes.reduce((s, n) => s + Math.floor(n / 2), 0),
  );
}
