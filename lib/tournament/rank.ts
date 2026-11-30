/**
 * Ranking with a tie-break chain
 *
 * Generic "sort by a key, then break ties with the next key" helper used by
 * poule standings and Americano/Mexicano standings. Every key can look at
 * the group it is breaking (needed for head to head, which only counts the
 * matches between the tied teams).
 *
 * Exports: rankWithChain, RankKey
 * Notes: higher values rank first; return a negated value for "fewer is better".
 */

/** Scores one item inside the group of items that are still tied. */
export type RankKey<T> = (item: T, tiedGroup: T[]) => number;

/** Sorts `items` by the keys in order. Ties left after the last key keep the
 * input order (pass items in seed order for a stable result). */
export function rankWithChain<T>(items: T[], keys: RankKey<T>[]): T[] {
  const order = new Map(items.map((x, i) => [x, i]));
  const rec = (group: T[], k: number): T[] => {
    if (group.length < 2 || k >= keys.length) return [...group].sort((a, b) => order.get(a)! - order.get(b)!);
    const key = keys[k];
    const scored = group.map((x) => ({ x, v: key(x, group) }));
    const values = [...new Set(scored.map((s) => s.v))].sort((a, b) => b - a);
    return values.flatMap((v) =>
      rec(
        scored.filter((s) => s.v === v).map((s) => s.x),
        k + 1,
      ),
    );
  };
  return rec(items, 0);
}
