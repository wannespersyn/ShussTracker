/**
 * Game terms
 *
 * BeerToss crews call the zone at each end "reset" instead of "mama". Rather
 * than a second copy of every string, the dictionary is rewritten once per
 * language: mama → reset, mamas / mama's → resets, keeping the case
 * (Mama, MAMA). Keys are never touched, only the text.
 *
 * Exports: withCenterZone
 * Notes: pure and memoised; shared by the website (getT, root layout) and the
 *        Expo app (I18nProvider).
 */
import type { CenterZone } from "@/lib/rules";

const WORD = /\b(mama)('s|s)?\b/gi;

function caseLike(src: string, word: string): string {
  if (src === src.toUpperCase()) return word.toUpperCase();
  if (src[0] === src[0].toUpperCase()) return word[0].toUpperCase() + word.slice(1);
  return word;
}

/** "mama" → "reset", "mama's"/"mamas" → "resets", case kept. `{placeholders}` stay as they are. */
export function resetWording(text: string): string {
  return text
    .split(/(\{\w+\})/)
    .map((part) => (part.startsWith("{") ? part : part.replace(WORD, (_m: string, base: string, plural: string | undefined) => caseLike(base, plural ? "resets" : "reset"))))
    .join("");
}

function rewrite<T>(value: T): T {
  if (typeof value === "string") return resetWording(value) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewrite(v)])) as T;
  }
  return value;
}

const cache = new WeakMap<object, object>();

/** The dictionary in the crew's words: unchanged for "mama", rewritten (and cached) for "reset". */
export function withCenterZone<D extends object>(dict: D, zone: CenterZone | undefined): D {
  if (zone !== "reset") return dict;
  let out = cache.get(dict) as D | undefined;
  if (!out) {
    out = rewrite(dict);
    cache.set(dict, out);
  }
  return out;
}
