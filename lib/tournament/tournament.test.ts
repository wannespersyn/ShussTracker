/**
 * Tests for lib/tournament: poules, standings, mat planner, knock-out seats
 * and the result-confirmation rules, checked against the Winter Cup demo
 * (20 teams, 4 poules of 5, 10 mats).
 */
import { describe, expect, it } from "vitest";
import { knockoutFirstRound, knockoutRoundName } from "./bracket";
import { canConfirmResult, canEnterResult, isOverdue, needsConfirmation } from "./confirm";
import { planMats, type PlanMatch } from "./planner";
import { maxConcurrentMatches, pouleLabel, pouleMatchCount, roundRobin, splitIntoPoules } from "./poules";
import { rankWithChain } from "./rank";
import { parseSettingsPatch, SettingsError, suggestPoules } from "./settings";
import { matchPoints, parsePouleTiebreaks, pouleStandings, type RankingSettings } from "./standings";

const WINS: RankingSettings = { rankBy: "wins", pointsWin: 3, pointsLoss: 0, mamaBonus: true, mamaBonusMax: 2, tiebreaks: ["h2h", "mamas", "played"] };

describe("poules", () => {
  it("labels A … Z, AA", () => {
    expect([0, 1, 25, 26].map(pouleLabel)).toEqual(["A", "B", "Z", "AA"]);
  });

  it("deals 20 teams over 4 poules of 5", () => {
    const p = splitIntoPoules(
      Array.from({ length: 20 }, (_, i) => i),
      4,
    );
    expect(p.map((x) => x.length)).toEqual([5, 5, 5, 5]);
    expect(p[0].slice(0, 2)).toEqual([0, 4]);
  });

  it("round robin of 5: 10 matches in 5 rounds, everyone plays everyone once, one out per round", () => {
    const { matches, byes } = roundRobin(["a", "b", "c", "d", "e"]);
    expect(matches).toHaveLength(10);
    expect(new Set(matches.map((m) => m.round)).size).toBe(5);
    const pairs = new Set(matches.map((m) => [m.a, m.b].sort().join("")));
    expect(pairs.size).toBe(10);
    expect(byes.every((b) => b.length === 1)).toBe(true);
    expect(new Set(byes.flat()).size).toBe(5);
    for (const r of [1, 2, 3, 4, 5]) {
      const teams = matches.filter((m) => m.round === r).flatMap((m) => [m.a, m.b]);
      expect(new Set(teams).size).toBe(teams.length);
    }
  });

  it("round robin of 4: 3 rounds, no byes", () => {
    const { matches, byes } = roundRobin(["a", "b", "c", "d"]);
    expect(matches).toHaveLength(6);
    expect(byes.flat()).toEqual([]);
  });

  it("Winter Cup: 40 matches, max 8 at once on 10 mats; 5 poules of 4 fill all 10", () => {
    expect(pouleMatchCount([5, 5, 5, 5])).toBe(40);
    expect(maxConcurrentMatches([5, 5, 5, 5], 10)).toBe(8);
    expect(maxConcurrentMatches([4, 4, 4, 4, 4], 10)).toBe(10);
  });
});

describe("rankWithChain", () => {
  it("uses the next key only for items still tied, then keeps input order", () => {
    const items = [
      { id: "a", x: 1, y: 1 },
      { id: "b", x: 2, y: 0 },
      { id: "c", x: 1, y: 2 },
      { id: "d", x: 1, y: 2 },
    ];
    expect(rankWithChain(items, [(i) => i.x, (i) => i.y]).map((i) => i.id)).toEqual(["b", "c", "d", "a"]);
  });
});

describe("pouleStandings", () => {
  // Poule A of the demo after 12 matches (Dopkes 3–0 · 4 mamas on top).
  const teams = ["dopkes", "swoosh", "kotkings", "dopvangers", "noorderlicht"];
  const r = (a: string, b: string, aWon = true, mamasA = 0, mamasB = 0) => ({ a, b, aWon, mamasA, mamasB });

  it("ranks on wins by default and counts P, W, L, mamas", () => {
    const s = pouleStandings(teams, [r("dopkes", "kotkings", true, 2), r("dopkes", "swoosh", true, 1), r("dopkes", "noorderlicht", true, 1), r("swoosh", "dopvangers")], WINS);
    expect(s[0]).toMatchObject({ id: "dopkes", played: 3, wins: 3, losses: 0, mamas: 4 });
    expect(s[1].id).toBe("swoosh");
  });

  it("equal wins: head to head first", () => {
    const s = pouleStandings(["x", "y"], [r("y", "x", true), r("x", "z"), r("y", "z", false, 0, 0)], { ...WINS, tiebreaks: ["mamas", "h2h", "played"] });
    // x and y both 1 win, 0 mamas → head to head: y beat x.
    expect(s.map((t) => t.id)).toEqual(["y", "x"]);
  });

  it("the organiser's order is followed: mamas before head to head", () => {
    const results = [r("y", "x", true, 0, 2), r("x", "z", true, 1), r("y", "z", false)];
    expect(pouleStandings(["x", "y"], results, WINS).map((t) => t.id)).toEqual(["y", "x"]);
    expect(pouleStandings(["x", "y"], results, { ...WINS, tiebreaks: ["mamas", "h2h", "played"] }).map((t) => t.id)).toEqual(["x", "y"]);
  });

  it("fewest played wins a tie when it comes first", () => {
    const results = [r("x", "z"), r("y", "z"), r("w", "y")];
    const s = pouleStandings(["x", "y"], results, { ...WINS, tiebreaks: ["played", "h2h", "mamas"] });
    expect(s.map((t) => t.id)).toEqual(["x", "y"]);
  });

  it("points: 3 for a win + 1 per mama, capped", () => {
    expect(matchPoints(WINS, true, 1)).toBe(4);
    expect(matchPoints(WINS, true, 5)).toBe(5);
    expect(matchPoints({ ...WINS, mamaBonus: false }, false, 2)).toBe(0);
    const s = pouleStandings(["x", "y"], [r("x", "z", true, 0), r("y", "z", false, 2, 0)], { ...WINS, rankBy: "points", pointsLoss: 1 });
    // x: 3 points; y: 1 + 2 bonus = 3 → tie on points → h2h (none) → mamas: y.
    expect(s.map((t) => [t.id, t.points])).toEqual([
      ["y", 3],
      ["x", 3],
    ]);
  });

  it("parses stored tiebreaks", () => {
    expect(parsePouleTiebreaks("played,foo")).toEqual(["played", "h2h", "mamas"]);
    expect(parsePouleTiebreaks(null)).toEqual(["h2h", "mamas", "played"]);
  });
});

describe("planMats (next free mat)", () => {
  const m = (id: string, a: string | null, b: string | null, status: PlanMatch["status"], mat: number | null, extra: Partial<PlanMatch> = {}): PlanMatch => ({
    id,
    a,
    b,
    status,
    mat,
    queuePos: null,
    calledAt: mat ? 1 : null,
    ...extra,
  });

  // Demo poule A + B: Dopkes–Noorderlicht done on mat 1, Swoosh–Kot Kings on mat 5,
  // Mama Mia–Lucky Lot on mat 2; three mats in total.
  const live = [
    m("a1", "dopkes", "noord", "entered", 1),
    m("b1", "mamamia", "lucky", "playing", 2),
    m("a2", "swoosh", "kotkings", "playing", 5),
    m("q1", "dopvangers", "dopkes", "queued", null, { queuePos: 1 }),
    m("q2", "gastjes", "mamamia", "queued", null, { queuePos: 2 }),
    m("q3", "lucky", "swoosh", "queued", null, { queuePos: 3 }),
  ];

  it("a ready match takes the mat one of its teams just finished on", () => {
    const p = planMats(live, 6, { planning: "next_free_mat" });
    expect(p.queue[0]).toMatchObject({ matchId: "q1", ready: true, mat: 1 });
    expect(p.mats[0]).toMatchObject({ state: "done", matchId: "a1", nextMatchId: "q1" });
    expect(p.callable).toEqual([{ matchId: "q1", mat: 1 }]);
  });

  it("explains what a match waits for", () => {
    const p = planMats(live, 6, { planning: "next_free_mat" });
    expect(p.queue[1]).toMatchObject({ ready: false, waitsFor: [{ team: "mamamia", mat: 2 }] });
    expect(p.queue[2].waitsFor).toEqual([
      { team: "lucky", mat: 2 },
      { team: "swoosh", mat: 5 },
    ]);
    expect(p.waitingForOpponent).toEqual(["gastjes"]);
  });

  it("free mats stay free when nothing is ready", () => {
    const p = planMats(live, 6, { planning: "next_free_mat" });
    expect(p.mats.filter((v) => v.state === "free").map((v) => v.mat)).toEqual([3, 4, 6]);
    expect(p.mats[2].nextMatchId).toBeNull();
  });

  it("a ready match with no done mat of its own goes to the first free mat", () => {
    const p = planMats([m("x", "t1", "t2", "queued", null, { queuePos: 1 }), m("y", "t3", "t4", "queued", null, { queuePos: 2 })], 1, { planning: "next_free_mat" });
    expect(p.callable).toEqual([{ matchId: "x", mat: 1 }]);
    expect(p.queue[1]).toMatchObject({ ready: false, mat: null, waitsFor: [] });
  });

  it("a team can't be called twice at once", () => {
    const p = planMats([m("x", "t1", "t2", "queued", null, { queuePos: 1 }), m("y", "t1", "t3", "queued", null, { queuePos: 2 })], 4, { planning: "next_free_mat" });
    expect(p.callable).toHaveLength(1);
    expect(p.queue[1].waitsFor).toEqual([{ team: "t1", mat: 1 }]);
  });

  it("the last call on a mat is what's on it", () => {
    const p = planMats([m("old", "t1", "t2", "confirmed", 1, { calledAt: 1 }), m("new", "t3", "t4", "playing", 1, { calledAt: 2 })], 1, { planning: "next_free_mat" });
    expect(p.mats[0]).toMatchObject({ state: "playing", matchId: "new" });
  });

  it("unknown knock-out teams wait", () => {
    const p = planMats([m("sf", null, "t1", "queued", null, { queuePos: 1 })], 2, { planning: "next_free_mat" });
    expect(p.queue[0]).toMatchObject({ ready: false, waitsFor: [{ team: null, mat: null }] });
  });

  it("paused: nothing is called", () => {
    const p = planMats(live, 6, { planning: "next_free_mat", paused: true });
    expect(p.callable).toEqual([]);
    expect(p.blocked).toBe("paused");
  });

  it("fixed rounds: the next round waits until the whole round is done", () => {
    const rows = [m("r1a", "t1", "t2", "confirmed", 1, { round: 1 }), m("r1b", "t3", "t4", "playing", 2, { round: 1 }), m("r2a", "t1", "t5", "queued", null, { round: 2, queuePos: 1 })];
    expect(planMats(rows, 3, { planning: "fixed_rounds" }).callable).toEqual([]);
    expect(planMats(rows, 3, { planning: "next_free_mat" }).callable).toEqual([{ matchId: "r2a", mat: 1 }]);
  });
});

describe("knockoutFirstRound", () => {
  const poules = ["A", "B", "C", "D"].map((label) => ({ label, ranked: [`${label}1`, `${label}2`, `${label}3`] }));

  it("Winter Cup: A1–B2, B1–A2, C1–D2, D1–C2", () => {
    const k = knockoutFirstRound(poules, 2);
    expect(k.kind).toBe("pairs");
    if (k.kind !== "pairs") return;
    expect(k.pairs.map(([x, y]) => `${x.label}-${y.label}`)).toEqual(["A1-B2", "B1-A2", "C1-D2", "D1-C2"]);
    expect(k.pairs[0][0].id).toBe("A1");
  });

  it("one through: A1–B1, C1–D1", () => {
    const k = knockoutFirstRound(poules, 1);
    expect(k.kind === "pairs" && k.pairs.map(([x, y]) => `${x.label}-${y.label}`)).toEqual(["A1-B1", "C1-D1"]);
  });

  it("3 poules can't be crossed: seeds, winners first", () => {
    const k = knockoutFirstRound(poules.slice(0, 3), 2);
    expect(k.kind === "seeds" && k.seeds.map((s) => s.label)).toEqual(["A1", "B1", "C1", "A2", "B2", "C2"]);
  });

  it("round names", () => {
    expect([1, 2, 4, 8].map(knockoutRoundName)).toEqual(["final", "semi", "quarter", "last16"]);
  });
});

describe("result confirmation", () => {
  const match = { a: ["tuur", "mila"], b: ["vic", "ines"] };
  const player = (userId: string) => ({ userId, isOrganiser: false, inTournament: true });
  const organiser = { userId: "lars", isOrganiser: true, inTournament: true };

  it("who may enter", () => {
    expect(canEnterResult("players", player("tuur"), match)).toBe(true);
    expect(canEnterResult("players", player("lena"), match)).toBe(false);
    expect(canEnterResult("everyone", player("lena"), match)).toBe(true);
    expect(canEnterResult("organisers", player("tuur"), match)).toBe(false);
    expect(canEnterResult("organisers", organiser, match)).toBe(true);
    expect(canEnterResult("players", { ...player("tuur"), isGuest: true }, match)).toBe(false);
  });

  it("the other team confirms, organisers always can", () => {
    expect(needsConfirmation("players", player("tuur"))).toBe(true);
    expect(needsConfirmation("players", organiser)).toBe(false);
    expect(needsConfirmation("everyone", player("tuur"))).toBe(false);
    expect(canConfirmResult(player("vic"), match, "tuur")).toBe(true);
    expect(canConfirmResult(player("mila"), match, "tuur")).toBe(false);
    expect(canConfirmResult(organiser, match, "tuur")).toBe(true);
  });

  it("an organiser decides after 10 minutes", () => {
    expect(isOverdue(0, 9 * 60_000)).toBe(false);
    expect(isOverdue(0, 10 * 60_000)).toBe(true);
  });
});

describe("settings", () => {
  it("keeps only valid keys that are present", () => {
    expect(parseSettingsPatch({ mats: 10, rankBy: "points", tiebreaks: ["played"], foo: 1 })).toEqual({ mats: 10, rankBy: "points", tiebreaks: ["played", "h2h", "mamas"] });
    expect(parseSettingsPatch({ timeLimitMin: 20, finalBestOf: 3 })).toEqual({ timeLimitMin: 20, finalBestOf: 3 });
  });

  it("rejects bad values", () => {
    expect(() => parseSettingsPatch({ mats: 0 })).toThrow(SettingsError);
    expect(() => parseSettingsPatch({ planning: "whenever" })).toThrow(SettingsError);
    expect(() => parseSettingsPatch({ timeLimitMin: 25 })).toThrow(SettingsError);
  });

  it("suggests poules that keep the mats busy", () => {
    expect(suggestPoules(20, 10)).toBe(5);
    expect(suggestPoules(20, 8)).toBe(4);
    expect(suggestPoules(3, 2)).toBe(1);
  });
});
