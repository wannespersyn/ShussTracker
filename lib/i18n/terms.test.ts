/**
 * Game terms tests
 *
 * "mama" wording becomes "reset" for BeerToss crews, case and plural kept.
 */
import { describe, expect, it } from "vitest";
import { resetWording, withCenterZone } from "@/lib/i18n/terms";
import { en } from "@/lib/i18n/dictionaries/en";
import { nl } from "@/lib/i18n/dictionaries/nl";

describe("resetWording", () => {
  it.each([
    ["Most mamas", "Most resets"],
    ["Meeste mama's", "Meeste resets"],
    ["MAMA!", "RESET!"],
    ["MAMA'S", "RESETS"],
    ["Mama in de mat", "Reset in de mat"],
    ["mama-animatie", "reset-animatie"],
    ["{mama} mama", "{mama} reset"],
  ])("%s → %s", (a, b) => {
    expect(resetWording(a)).toBe(b);
  });
  it("leaves other words alone", () => {
    expect(resetWording("mamamia and grandmama")).toBe("mamamia and grandmama");
  });
});

describe("withCenterZone", () => {
  it("returns the same dictionary for mama crews", () => {
    expect(withCenterZone(en, "mama")).toBe(en);
    expect(withCenterZone(en, undefined)).toBe(en);
  });
  it("rewrites values, never keys, and caches", () => {
    const r = withCenterZone(nl, "reset");
    expect(Object.keys(r.mat)).toEqual(Object.keys(nl.mat));
    expect(r.mat.spotMama).toBe("reset");
    expect(withCenterZone(nl, "reset")).toBe(r);
    const values: string[] = [];
    const walk = (v: unknown): void => {
      if (typeof v === "string") values.push(v);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(withCenterZone(en, "reset"));
    expect(values.filter((v) => /\bmamas?\b/i.test(v.replace(/\{\w+\}/g, "")))).toEqual([]);
  });
});
