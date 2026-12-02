/**
 * Crew feed — Route: /crews/[crewId]/feed
 *
 * What happened lately, one night at a time: the night's highlight on top
 * (end-of-year badge, upset, broken streak, new crew record or the MVP;
 * lib/feed-highlights.ts)
 * with quick reactions, then one card with every game of that night
 * (winners first, Elo gained). A "this week" card shows who climbed or
 * dropped; older nights fold into one line each.
 */
import { intlLocale } from "@/lib/i18n/config";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession, requireGroupMember } from "@/lib/db/authz";
import { getCrewActivityFeed, type FeedGame } from "@/lib/db/activity";
import { getCrew, getCrewHistory, getCrewInsights } from "@/lib/db/crew-insights";
import { crewRecords, type RecordEvent } from "@/lib/records";
import { gameResult, nightHighlights, type Highlight } from "@/lib/feed-highlights";
import { seasonBadgeEvents } from "@/lib/season-badges";
import { getLocale, getT } from "@/lib/i18n/server";
import { format } from "@/lib/i18n";
import { firstName, nightKey, type InsightGame, type InsightPlayerRef, type SessionInsight } from "@/lib/insights";
import { cn } from "@/lib/cn";
import { Kicker, MoveChip, Screen, TextTabs } from "@/components/v2";
import { ReactionIcon } from "@/components/game/ReactionIcon";
import { QuickReactions } from "@/components/feed/QuickReactions";
import { ChevronRightIcon } from "@/components/ui/icons";
import { hasBeta } from "@/lib/db/beta";
import { seasonFor } from "@/lib/wrapped";
import { WrappedBanner } from "@/components/beta/WrappedBanner";

type T = Awaited<ReturnType<typeof getT>>;

/** Nights shown in full; older ones fold into one line each. */
const OPEN_NIGHTS = 2;
/** Games shown per night before "show more". */
const FIRST_GAMES = 3;
/** Movers need this many games, so a lucky newcomer doesn't top "this week". */
const MOVER_MIN_GAMES = 10;

const names = (ps: InsightPlayerRef[]) => ps.map((p) => firstName(p.name)).join(" & ");

export default async function CrewFeedPage({ params }: Readonly<{ params: Promise<{ crewId: string }> }>) {
  const { crewId } = await params;
  const session = await requireSession();
  const userId = session.user.id;
  try {
    await requireGroupMember(userId, crewId);
  } catch {
    notFound();
  }
  const group = await getCrew(crewId);
  if (!group) notFound();

  const [feed, insights, history, t, locale] = await Promise.all([
    getCrewActivityFeed(crewId, userId, 40),
    getCrewInsights(crewId),
    getCrewHistory(crewId),
    getT(),
    getLocale(),
  ]);
  const dayFmt = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const nightLabel = (night: string) => dayFmt.format(new Date(`${night}T12:00:00Z`)).toUpperCase();

  const histById = new Map(history.games.map((g) => [g.id, g]));
  const nights: string[] = [];
  const gamesByNight = new Map<string, FeedGame[]>();
  for (const g of feed) {
    const night = nightKey(g.playedAt);
    if (!gamesByNight.has(night)) {
      nights.push(night);
      gamesByNight.set(night, []);
    }
    gamesByNight.get(night)!.push(g);
  }
  const highlights = nightHighlights(
    history.games,
    insights.gameElo,
    crewRecords(history.games),
    insights.sessions,
    new Set(nights.slice(0, OPEN_NIGHTS)),
    seasonBadgeEvents(history.games),
  );
  const person = new Map(history.members.map((m) => [m.id, firstName(m.name)]));
  for (const g of history.games) for (const tm of g.teams) for (const pl of tm.players) if (!person.has(pl.id)) person.set(pl.id, firstName(pl.name));
  const who = (id: string | null) => (id ? (person.get(id) ?? t.more.player) : "");
  const movers = insights.players
    .filter((p) => p.games >= MOVER_MIN_GAMES && p.move !== 0)
    .sort((a, b) => Math.abs(b.move) - Math.abs(a.move) || b.move - a.move)
    .slice(0, 3);

  return (
    <Screen className="gap-3">
      <header className="h-11 flex items-center">
        <h1 className="font-display font-extrabold text-[34px] uppercase truncate">{group.name}</h1>
      </header>
      {(await hasBeta(userId, "wrapped")) && <WrappedBanner variant="feed" season={seasonLabel(t)} />}
      <TextTabs
        tabs={[
          { href: `/crews/${crewId}`, label: t.crew.leaderboard, active: false },
          { href: `/crews/${crewId}/feed`, label: t.crew.feed, active: true },
          { href: `/crews/${crewId}/sessions`, label: t.crew.sessions, active: false },
        ]}
      />

      {nights.length === 0 && <p className="font-body text-sm text-muted">{t.feed.empty}</p>}

      {nights.slice(0, OPEN_NIGHTS).map((night, i) => {
        const hl = highlights.get(night);
        const s = insights.sessions.find((x) => x.night === night);
        const hlGame = hl && hl.kind !== "mvp" ? hl.gameId : null;
        const games = (gamesByNight.get(night) ?? []).filter((g) => g.id !== hlGame);
        return (
          <div key={night} className="flex flex-col gap-3">
            <Kicker className={i > 0 ? "mt-2" : undefined}>{nightLabel(night)}</Kicker>
            {hl && <HighlightCard hl={hl} feedGame={hlGame ? feed.find((g) => g.id === hlGame) : undefined} crewId={crewId} night={night} who={who} t={t} />}
            {(games.length > 0 || s) && <NightCard night={night} games={games} session={s} histById={histById} gameElo={insights.gameElo} crewId={crewId} t={t} />}
            {i === 0 && movers.length > 0 && (
              <section aria-label={t.feed.week} className="flex flex-col gap-2 px-3.5 py-3 rounded-[18px] bg-surface-deep border border-line">
                <span className="font-heading font-bold text-[15px] tracking-[0.1em] uppercase">{t.feed.week}</span>
                {movers.map((p) => (
                  <Link key={p.userId} href={`/players/${p.userId}`} className="flex items-center gap-2.5 min-h-9 text-cream">
                    <span className="flex-1 min-w-0 font-body font-semibold text-sm truncate">{firstName(p.name)}</span>
                    <span className="font-body text-xs text-muted tabular-nums">
                      {format(t.feed.climbedSub, { from: p.elo - p.eloWeek, to: p.elo })}
                    </span>
                    <MoveChip move={p.move} />
                  </Link>
                ))}
              </section>
            )}
          </div>
        );
      })}

      {nights.slice(OPEN_NIGHTS).map((night) => {
        const s = insights.sessions.find((x) => x.night === night);
        return (
          <Link
            key={night}
            href={`/crews/${crewId}/sessions?night=${night}`}
            className="flex items-center gap-3 px-3.5 py-3 rounded-[16px] bg-surface-deep border border-line text-cream"
          >
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="font-heading font-bold text-[15px] tracking-[0.06em] uppercase truncate">{nightLabel(night)}</span>
              <span className="font-body text-xs text-muted truncate">
                {s?.mvp ? format(t.feed.olderMeta, { g: s.games, name: firstName(s.mvp.name) }) : s ? format(t.feed.nightMeta, { g: s.games, p: s.players }) : ""}
              </span>
            </span>
            <ChevronRightIcon className="w-4 h-4 text-muted" />
          </Link>
        );
      })}
    </Screen>
  );
}

function HighlightCard({
  hl,
  feedGame,
  crewId,
  night,
  who,
  t,
}: Readonly<{ hl: Highlight; feedGame: FeedGame | undefined; crewId: string; night: string; who: (id: string | null) => string; t: T }>) {
  const F = t.feed;
  const recordTitle: Record<RecordEvent["kind"], string> = {
    streak: F.recStreak,
    mamaGame: F.recMamaGame,
    mamaLeader: F.recMamaLeader,
    kruipLeader: F.recKruipLeader,
  };
  const tag = { badge: t.xbadge.feedTag, upset: F.hlUpset, streak: F.hlStreak, record: F.hlRecord, mvp: F.hlMvp }[hl.kind];
  const href = hl.kind === "mvp" ? `/crews/${crewId}/sessions?night=${night}` : `/game/${hl.gameId}`;
  const title =
    hl.kind === "badge"
      ? t.xbadge[hl.badge]
      : hl.kind === "upset" || hl.kind === "streak"
      ? names(hl.winners)
      : hl.kind === "record"
        ? who(hl.record.userId)
        : firstName(hl.name);
  const sub =
    hl.kind === "badge"
      ? `${names(hl.players)} · ${t.xbadge.feedSub}`
      : hl.kind === "upset"
      ? `${F.hlUpsetSub} · ${format(F.against, { b: names(hl.losers) })}`
      : hl.kind === "streak"
        ? format(F.hlStreakSub, { name: firstName(hl.broken.name), n: hl.n })
        : hl.kind === "record"
          ? `${format(recordTitle[hl.record.kind], { name: who(hl.record.userId), n: hl.record.value })} · ${
              hl.record.previous > 0 ? format(F.recPrev, { name: who(hl.record.previousHolder), n: hl.record.previous }) : F.recPrevNone
            }`
          : format(F.hlMvpSub, { w: hl.wins, d: `${hl.eloDelta >= 0 ? "▲" : "▼"}${Math.abs(hl.eloDelta)}` });
  const gain = hl.kind === "upset" || hl.kind === "streak" ? hl.gain : 0;

  return (
    <section aria-label={tag} className="flex flex-col gap-3 p-4 rounded-[20px] border border-gold bg-[linear-gradient(160deg,rgba(255,182,39,0.12),transparent_70%)]">
      <Link href={href} className="flex flex-col gap-2 text-cream">
        <span className="self-start px-2 py-1 rounded-sm bg-amber text-ink font-heading font-extrabold text-[13px] tracking-[0.1em] uppercase">{tag}</span>
        <span className="font-display font-extrabold text-[28px] leading-none uppercase">{title}</span>
        <span className="flex items-center justify-between gap-3">
          <span className="font-body text-sm text-soft">{sub}</span>
          {gain > 0 && <span className="shrink-0 font-display font-bold text-xl text-mint">{format(F.eloGain, { n: gain })}</span>}
        </span>
      </Link>
      {feedGame && (
        <div className="flex items-center gap-2 flex-wrap">
          <QuickReactions gameId={feedGame.id} initial={feedGame.reactions} />
          <Link href={`/game/${feedGame.id}`} className="ml-auto h-9 px-3 rounded-pill border border-line-strong text-soft flex items-center font-heading font-bold text-sm">
            {format(F.comments, { n: feedGame.commentCount })}
          </Link>
        </div>
      )}
    </section>
  );
}

function NightCard({
  night,
  games,
  session,
  histById,
  gameElo,
  crewId,
  t,
}: Readonly<{
  night: string;
  games: FeedGame[];
  session: SessionInsight | undefined;
  histById: Map<string, InsightGame>;
  gameElo: Record<string, Record<string, number>>;
  crewId: string;
  t: T;
}>) {
  const F = t.feed;
  const rows = games.map((g) => <GameRow key={g.id} game={g} hist={histById.get(g.id)} gameElo={gameElo} t={t} />);
  return (
    <section className="rounded-[18px] bg-surface-deep border border-line overflow-hidden">
      <Link href={`/crews/${crewId}/sessions?night=${night}`} className="flex items-center justify-between gap-3 px-3.5 py-3 border-b border-line text-cream">
        <span className="font-heading font-bold text-[15px] tracking-[0.08em] uppercase">
          {format(F.nightMeta, { g: session?.games ?? games.length, p: session?.players ?? 0 })}
        </span>
        {session?.mvp && (
          <span className="px-2.5 py-1 rounded-pill bg-gold/14 text-gold font-heading font-bold text-[13px] tracking-[0.06em] uppercase">
            {format(F.mvpChip, { name: firstName(session.mvp.name), w: session.mvp.wins })}
          </span>
        )}
      </Link>
      {rows.slice(0, FIRST_GAMES)}
      {rows.length > FIRST_GAMES && (
        <details className="group">
          <summary className="list-none cursor-pointer h-12 flex items-center justify-center font-heading font-bold text-sm tracking-[0.1em] uppercase text-gold group-open:hidden">
            {format(F.moreGames, { n: rows.length - FIRST_GAMES })}
          </summary>
          {rows.slice(FIRST_GAMES)}
        </details>
      )}
    </section>
  );
}

function GameRow({ game, hist, gameElo, t }: Readonly<{ game: FeedGame; hist: InsightGame | undefined; gameElo: Record<string, Record<string, number>>; t: T }>) {
  const res = hist ? gameResult(hist, gameElo) : null;
  const winners = res ? names(res.winners) : (game.teams[0]?.playerNames ?? []).map(firstName).join(" & ");
  const losers = res ? names(res.losers) : game.teams.slice(1).flatMap((x) => x.playerNames).map(firstName).join(" & ");
  const reacted = game.reactions.filter((r) => r.count > 0);
  return (
    <Link href={`/game/${game.id}`} className="flex items-center gap-3 px-3.5 py-2.5 border-b border-cream/5 last:border-b-0 text-cream">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-gold)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
        <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
        <path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6" />
      </svg>
      <span className="flex-1 min-w-0 flex flex-col">
        <span className="font-body font-bold text-[15px] truncate">{winners}</span>
        <span className="font-body text-xs text-muted truncate">
          {format(t.feed.against, { b: losers })}
          {game.mama > 0 && ` · ${format(t.feed.mamaN, { n: game.mama })}`}
        </span>
      </span>
      {reacted.length > 0 && (
        <span className="flex items-center gap-1.5 text-soft">
          {reacted.slice(0, 2).map((r) => (
            <span key={r.reaction} className={cn("flex items-center gap-0.5 font-heading font-bold text-xs", r.reactedByMe && "text-gold")}>
              <ReactionIcon reaction={r.reaction} className="w-3.5 h-3.5" />
              {r.count}
            </span>
          ))}
        </span>
      )}
      {res && res.gain > 0 && <span className="w-9 text-right font-display font-bold text-[17px] text-mint">+{res.gain}</span>}
    </Link>
  );
}

function seasonLabel(t: T) {
  const sz = seasonFor(new Date());
  return format(sz.half === "autumn" ? t.beta.wrapped.seasonAutumn : t.beta.wrapped.seasonSpring, { year: sz.year });
}
