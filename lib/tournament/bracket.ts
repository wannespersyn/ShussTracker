/**
 * Knock-out from poules
 *
 * Who meets whom in the first knock-out round after the poules. Poules are
 * paired (A+B, C+D, …) and crossed so a poule winner meets the other poule's
 * runner-up: A1–B2, B1–A2, C1–D2, D1–C2. Falls back to a plain seed list
 * (1st places first) when the poules can't be paired into a full bracket.
 *
 * Exports: knockoutFirstRound, knockoutRoundName, KnockoutSeat, KnockoutStart
 * Data: plain rankings in, pairings out — no DB access.
 */

/** A seat in the first knock-out round: "A1" = winner of poule A. */
export type KnockoutSeat = { label: string; id: string | null };
export type KnockoutStart = { kind: "pairs"; pairs: [KnockoutSeat, KnockoutSeat][] } | { kind: "seeds"; seeds: KnockoutSeat[] };

const isPowerOfTwo = (n: number) => n >= 1 && (n & (n - 1)) === 0;

/** `poules`: each poule's label and its teams best first (from pouleStandings). */
export function knockoutFirstRound(poules: { label: string; ranked: string[] }[], through: number): KnockoutStart {
  const seat = (p: { label: string; ranked: string[] }, pos: number): KnockoutSeat => ({ label: `${p.label}${pos}`, id: p.ranked[pos - 1] ?? null });
  const total = poules.length * through;
  const pairable = poules.length % 2 === 0 && (through === 1 || through % 2 === 0) && isPowerOfTwo(total / 2);

  if (pairable) {
    const pairs: [KnockoutSeat, KnockoutSeat][] = [];
    for (let i = 0; i < poules.length; i += 2) {
      const [x, y] = [poules[i], poules[i + 1]];
      if (through === 1) {
        pairs.push([seat(x, 1), seat(y, 1)]);
        continue;
      }
      for (let k = 1; k <= through / 2; k++) {
        pairs.push([seat(x, k), seat(y, through + 1 - k)]);
        pairs.push([seat(y, k), seat(x, through + 1 - k)]);
      }
    }
    return { kind: "pairs", pairs };
  }

  const seeds: KnockoutSeat[] = [];
  for (let pos = 1; pos <= through; pos++) for (const p of poules) seeds.push(seat(p, pos));
  return { kind: "seeds", seeds };
}

/** Name of a knock-out round by its number of matches (for i18n keys). */
export function knockoutRoundName(matchesInRound: number): "final" | "semi" | "quarter" | `last${number}` {
  if (matchesInRound <= 1) return "final";
  if (matchesInRound === 2) return "semi";
  if (matchesInRound === 4) return "quarter";
  return `last${matchesInRound * 2}`;
}
