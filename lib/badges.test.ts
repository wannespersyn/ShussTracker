/**
 * Tests for lib/badges.ts — merging someone's badges over several crews.
 */
import { describe, expect, it } from "vitest";
import { mergeBadges, type Badge } from "@/lib/badges";

const b = (id: string, over: Partial<Badge> = {}): Badge => ({
  id,
  cat: "games",
  tier: "common",
  name: id,
  desc: "",
  have: 0,
  need: 10,
  got: false,
  rarity: 5,
  at: null,
  ...over,
});

describe("mergeBadges", () => {
  it("counts a badge got in any crew, with the earliest unlock", () => {
    const out = mergeBadges([
      [b("a", { got: true, have: 10, at: "2026-05-01" }), b("x")],
      [b("a", { got: true, have: 10, at: "2026-03-01" }), b("x", { have: 4 })],
    ]);
    expect(out.find((x) => x.id === "a")).toMatchObject({ got: true, at: "2026-03-01" });
    expect(out.find((x) => x.id === "x")).toMatchObject({ got: false, have: 4, at: null });
  });

  it("ignores the unlock date of a crew where it isn't got", () => {
    const out = mergeBadges([[b("a", { at: "2026-01-01" })], [b("a", { got: true, at: "2026-06-01" })]]);
    expect(out[0]).toMatchObject({ got: true, at: "2026-06-01" });
  });

  it("returns nothing for no crews and keeps one crew as is", () => {
    expect(mergeBadges([])).toEqual([]);
    const one = [b("a", { got: true, at: "2026-01-01" })];
    expect(mergeBadges([one])).toEqual(one);
  });
});
