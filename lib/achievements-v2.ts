import type { DuoInsight, PlayerInsight, SessionInsight } from "@/lib/insights";
import { firstName } from "@/lib/insights";
import { format, type Dictionary } from "@/lib/i18n";
import type { RuleProgress } from "@/lib/badge-rules";

/* v2 achievements: 18 badges in four categories, each with progress, all
 * derived from the crew insights (so they always agree with the other
 * screens), plus the 21 new badges of v2.1 when `ctx.rules` is given
 * (lib/badge-rules.ts). Copy comes from the active dictionary (`t.ach`). */

export type AchievementCat = "streak" | "games" | "shots" | "social";
export type AchievementIcon = "flame" | "bolt" | "crown" | "star" | "target";
export type AchievementV2 = {
  id: string;
  cat: AchievementCat;
  name: string;
  desc: string;
  icon: AchievementIcon;
  have: number;
  need: number;
  got: boolean;
};

export function achievementsFor(
  p: PlayerInsight,
  ctx: { duos: DuoInsight[]; sessions: SessionInsight[]; reactions: number; crewName: string; now: Date; rules?: Record<string, RuleProgress> },
  t: Dictionary,
): AchievementV2[] {
  const a = t.ach;
  const myDuos = ctx.duos.filter((d) => d.a.id === p.userId || d.b.id === p.userId);
  const bestDuo = [...myDuos].sort((a, b) => b.bestWinStreak - a.bestWinStreak)[0];
  const partner = bestDuo ? (bestDuo.a.id === p.userId ? bestDuo.b : bestDuo.a) : null;

  // Most mama in the crew over a finished calendar month (a tie counts for
  // everyone on top). Once won it stays won: count the months you topped.
  const chug = chugMonths(ctx.sessions, p.userId, ctx.now);

  const best = p.bestWinStreak;
  const list: Omit<AchievementV2, "got">[] = [
    { id: "hot-hand", cat: "streak", name: a.hotHand, desc: a.hotHandDesc, icon: "flame", have: best, need: 3 },
    { id: "on-a-roll", cat: "streak", name: a.onARoll, desc: a.onARollDesc, icon: "flame", have: best, need: 5 },
    { id: "unstoppable", cat: "streak", name: a.unstoppable, desc: format(a.unstoppableDesc, { b: best }), icon: "bolt", have: best, need: 10 },
    {
      id: "untouchable-duo",
      cat: "streak",
      name: a.untouchable,
      desc: partner ? format(a.untouchableDescPartner, { name: firstName(partner.name), n: bestDuo!.bestWinStreak }) : a.untouchableDesc,
      icon: "crown",
      have: bestDuo?.bestWinStreak ?? 0,
      need: 8,
    },
    { id: "streak-breaker", cat: "streak", name: a.streakBreaker, desc: a.streakBreakerDesc, icon: "target", have: p.feats.streakBreaks, need: 1 },
    { id: "comeback", cat: "streak", name: a.comeback, desc: a.comebackDesc, icon: "star", have: p.feats.comeback ? 1 : 0, need: 1 },
    { id: "first-flick", cat: "games", name: a.firstFlick, desc: a.firstFlickDesc, icon: "star", have: p.games, need: 1 },
    { id: "regular", cat: "games", name: a.regular, desc: a.regularDesc, icon: "star", have: p.games, need: 10 },
    { id: "veteran", cat: "games", name: a.veteran, desc: a.veteranDesc, icon: "star", have: p.games, need: 50 },
    { id: "legend", cat: "games", name: a.legend, desc: a.legendDesc, icon: "crown", have: p.games, need: 100 },
    { id: "sharpshooter", cat: "shots", name: a.sharpshooter, desc: a.sharpshooterDesc, icon: "target", have: p.feats.maxMamaGame, need: 3 },
    { id: "dead-eye", cat: "shots", name: a.deadEye, desc: a.deadEyeDesc, icon: "target", have: p.feats.maxMamaNight, need: 5 },
    { id: "red-zone", cat: "shots", name: a.redZone, desc: a.redZoneDesc, icon: "target", have: p.mama, need: 25 },
    { id: "first-kruip", cat: "games", name: a.firstKruip, desc: a.firstKruipDesc, icon: "target", have: p.kruipen, need: 1 },
    { id: "kruip-king", cat: "games", name: a.kruipKing, desc: format(a.kruipKingDesc, { crew: ctx.crewName }), icon: "crown", have: p.feats.kruipKing ? 1 : 0, need: 1 },
    { id: "chug", cat: "shots", name: a.chug, desc: format(a.chugDesc, { crew: ctx.crewName }), icon: "crown", have: chug, need: 1 },
    { id: "mvp", cat: "social", name: a.mvp, desc: a.mvpDesc, icon: "star", have: p.feats.mvpNights, need: 1 },
    { id: "crowd", cat: "social", name: a.crowd, desc: a.crowdDesc, icon: "flame", have: ctx.reactions, need: 50 },
  ];
  // v2.1: names and rules per id (t.ach.<camelCase id> / <id>Desc).
  if (ctx.rules) {
    const text = a as unknown as Record<string, string>;
    for (const [id, r] of Object.entries(ctx.rules)) {
      const key = id.replace(/-(\w)/g, (_m, c: string) => c.toUpperCase());
      list.push({ id, cat: "games", name: text[key] ?? id, desc: format(text[`${key}Desc`] ?? "", { crew: ctx.crewName }), icon: "star", have: r.have, need: r.need });
    }
  }
  return list.map((x) => ({ ...x, got: x.have >= x.need }));
}

/** Finished months (by night, Brussels) in which `userId` had the most mama
 * of the crew, ties included. The running month doesn't count yet. */
export function chugMonths(sessions: Pick<SessionInsight, "night" | "lines">[], userId: string, now: Date): number {
  return chugMonthList(sessions, userId, now).length;
}

/** The finished months (YYYY-MM) in which `userId` was Mama of the Month. */
export function chugMonthList(sessions: Pick<SessionInsight, "night" | "lines">[], userId: string, now: Date): string[] {
  const current = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit" }).format(now);
  const byMonth = new Map<string, Map<string, number>>();
  for (const s of sessions) {
    const month = s.night.slice(0, 7);
    if (month >= current) continue;
    const m = byMonth.get(month) ?? new Map<string, number>();
    for (const l of s.lines) m.set(l.userId, (m.get(l.userId) ?? 0) + l.mama);
    byMonth.set(month, m);
  }
  const won: string[] = [];
  for (const [month, m] of byMonth) {
    const mine = m.get(userId) ?? 0;
    if (mine > 0 && mine === Math.max(...m.values())) won.push(month);
  }
  return won;
}

export const ACHIEVEMENT_ICON_PATH: Record<AchievementIcon, string> = {
  flame: "M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 2 0-2-1-4 0-6z",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  crown: "M3 8l4 4 5-7 5 7 4-4-2 11H5z",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
};
