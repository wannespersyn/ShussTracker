/**
 * GET /api/v1/crews/[crewId]/feed?limit=25
 *
 * The crew's recent games, newest first, with comment counts and reaction
 * tallies, plus the crew records set in that window (newest first, with
 * names). `photoPath` is relative to the API host (private photos go
 * through /api/game-photo, which accepts the bearer token). Members only.
 *
 * Also the website's night-by-night feed, ready to draw (same rules as
 * app/(app)/crews/[crewId]/feed/page.tsx):
 * - `nights`: the 2 latest nights in full — the night's highlight
 *   (badge, upset, broken streak, record or MVP; lib/feed-highlights.ts,
 *   first names resolved), its session meta and every game with winners,
 *   losers and the winners' Elo gain (the highlight's game left out);
 * - `older`: one line per older night (games, players, MVP name);
 * - `movers`: "this week" climbers/droppers (10+ games, biggest move first).
 */
import { api } from "@/lib/api/http";
import { requireApiUser } from "@/lib/api/session";
import { requireGroupMember } from "@/lib/db/authz";
import { getCrewActivityFeed } from "@/lib/db/activity";
import { photoSrc } from "@/lib/photo";
import { getCrewHistory, getCrewInsights } from "@/lib/db/crew-insights";
import { crewRecords } from "@/lib/records";
import { firstName, nightKey, type InsightPlayerRef } from "@/lib/insights";
import { gameResult, nightHighlights, type Highlight } from "@/lib/feed-highlights";
import { seasonBadgeEvents } from "@/lib/season-badges";

type Ctx = { params: Promise<{ crewId: string }> };

/** Nights shown in full; older ones fold into one line each. */
const OPEN_NIGHTS = 2;
/** Movers need this many games, so a lucky newcomer doesn't top "this week". */
const MOVER_MIN_GAMES = 10;

const names = (ps: InsightPlayerRef[]) => ps.map((p) => firstName(p.name)).join(" & ");

export const GET = api<Ctx>(async (req, { params }) => {
  const userId = await requireApiUser(req);
  const { crewId } = await params;
  await requireGroupMember(userId, crewId);
  const limit = Math.min(100, Math.max(1, Number(req.nextUrl.searchParams.get("limit")) || 25));
  const [feed, history, insights] = await Promise.all([getCrewActivityFeed(crewId, userId, limit), getCrewHistory(crewId), getCrewInsights(crewId)]);
  const oldest = feed.at(-1)?.playedAt.getTime() ?? Infinity;
  const person = new Map(history.members.map((m) => [m.id, firstName(m.name)]));
  for (const g of history.games) for (const tm of g.teams) for (const p of tm.players) if (!person.has(p.id)) person.set(p.id, firstName(p.name));
  const who = (id: string | null) => (id ? (person.get(id) ?? null) : null);
  const allRecords = crewRecords(history.games);
  const records = allRecords
    .filter((r) => r.at.getTime() >= oldest)
    .map((r) => ({ ...r, name: who(r.userId), previousName: who(r.previousHolder) }));

  // Night-by-night view, as on the website.
  const nightKeys: string[] = [];
  const byNight = new Map<string, typeof feed>();
  for (const g of feed) {
    const n = nightKey(g.playedAt);
    if (!byNight.has(n)) {
      nightKeys.push(n);
      byNight.set(n, []);
    }
    byNight.get(n)!.push(g);
  }
  const histById = new Map(history.games.map((g) => [g.id, g]));
  const highlights = nightHighlights(
    history.games,
    insights.gameElo,
    allRecords,
    insights.sessions,
    new Set(nightKeys.slice(0, OPEN_NIGHTS)),
    seasonBadgeEvents(history.games),
  );
  const highlightOut = (hl: Highlight) => {
    switch (hl.kind) {
      case "badge":
        return { kind: hl.kind, gameId: hl.gameId, badge: hl.badge, players: names(hl.players) };
      case "upset":
        return { kind: hl.kind, gameId: hl.gameId, winners: names(hl.winners), losers: names(hl.losers), gain: hl.gain };
      case "streak":
        return { kind: hl.kind, gameId: hl.gameId, winners: names(hl.winners), broken: firstName(hl.broken.name), n: hl.n, gain: hl.gain };
      case "record":
        return {
          kind: hl.kind,
          gameId: hl.gameId,
          record: { kind: hl.record.kind, value: hl.record.value, previous: hl.record.previous, name: who(hl.record.userId), previousName: who(hl.record.previousHolder) },
        };
      case "mvp":
        return { kind: hl.kind, gameId: null, name: firstName(hl.name), wins: hl.wins, eloDelta: hl.eloDelta };
    }
  };
  const meta = (night: string) => {
    const s = insights.sessions.find((x) => x.night === night);
    return s ? { games: s.games, players: s.players, mvp: s.mvp ? { name: firstName(s.mvp.name), wins: s.mvp.wins } : null } : null;
  };
  const nights = nightKeys.slice(0, OPEN_NIGHTS).map((night) => {
    const hl = highlights.get(night);
    const hlGame = hl && hl.kind !== "mvp" ? hl.gameId : null;
    const hlFeed = hlGame ? feed.find((g) => g.id === hlGame) : undefined;
    return {
      night,
      session: meta(night),
      highlight: hl ? { ...highlightOut(hl), reactions: hlFeed?.reactions ?? null, commentCount: hlFeed?.commentCount ?? null } : null,
      games: (byNight.get(night) ?? [])
        .filter((g) => g.id !== hlGame)
        .map((g) => {
          const h = histById.get(g.id);
          const res = h ? gameResult(h, insights.gameElo) : null;
          return {
            id: g.id,
            winners: res ? names(res.winners) : (g.teams[0]?.playerNames ?? []).map(firstName).join(" & "),
            losers: res ? names(res.losers) : g.teams.slice(1).flatMap((x) => x.playerNames).map(firstName).join(" & "),
            mama: g.mama,
            gain: res?.gain ?? 0,
            reactions: g.reactions,
            commentCount: g.commentCount,
          };
        }),
    };
  });
  const older = nightKeys.slice(OPEN_NIGHTS).map((night) => ({ night, session: meta(night) }));
  const movers = insights.players
    .filter((p) => p.games >= MOVER_MIN_GAMES && p.move !== 0)
    .sort((a, b) => Math.abs(b.move) - Math.abs(a.move) || b.move - a.move)
    .slice(0, 3)
    .map((p) => ({ userId: p.userId, name: firstName(p.name), move: p.move, from: p.elo - p.eloWeek, to: p.elo }));

  return {
    games: feed.map(({ photoUrl, ...g }) => ({ ...g, photoPath: photoUrl ? photoSrc(g.id, photoUrl) : null })),
    records,
    nights,
    older,
    movers,
  };
});
