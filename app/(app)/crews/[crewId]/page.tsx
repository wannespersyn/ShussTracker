/**
 * Crew leaderboard — players sorted on a metric the crew picks (Elo, win
 * rate, wins, games or mamas; members can switch, remembered per crew) or
 * duos, plus tournaments, guests and crew links. The title is a crew
 * dropdown (2+ crews); next to Add guest the owner gets Invite (share).
 * From 1 Dec to 6 Jan it also
 * has a Christmas board where only that season's games count (lib/season.ts).
 */
import { intlLocale } from "@/lib/i18n/config";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireGroupMember, requireSession } from "@/lib/db/authz";
import { getCrew, getCrewInsights, getCrewSeasonInsights, getUserCrews } from "@/lib/db/crew-insights";
import { getCrewGuests } from "@/lib/db/guests";
import { getCrewEvents } from "@/lib/db/crew-events";
import { getLiveCameras } from "@/lib/db/camera";
import { CrewEventRow, NewEventButtons } from "@/components/crews/CrewEvents";
import { removeGuestAction } from "./guests/actions";
import { leaveCrew } from "@/app/(app)/crews/actions";
import { getLocale, getT } from "@/lib/i18n/server";
import { format } from "@/lib/i18n";
import { firstName, type DuoInsight, type PlayerInsight } from "@/lib/insights";
import { cn } from "@/lib/cn";
import { wilsonLowerBound } from "@/lib/ranking";
import { isPro } from "@/lib/plan";
import { ConfirmForm } from "@/components/ui";
import { AddGuestDialog } from "@/components/crews/AddGuestDialog";
import { CrewSwitcher } from "@/components/crews/CrewSwitcher";
import { ShareButton } from "@/components/game/ShareButton";
import { CrewKickstart, KICKSTART_GAMES } from "@/components/crews/CrewKickstart";
import { SettingsIcon } from "@/components/ui/icons";
import { Chip, FormDots, IconButton, Kicker, MoveChip, Screen, SegmentLinks, TextTabs } from "@/components/v2";
import { boardMetricCookie, gameRulesChosen, isBoardMetric, parseBoardSettings, sortPlayers, type BoardMetric } from "@/lib/board";
import { daysLeft, xmasSeasonAt, xmasWrappedOpen } from "@/lib/season";
import { ChevronRightIcon } from "@/components/ui/icons";
import { RememberBoardMetric } from "@/components/crews/RememberBoardMetric";
import { crewIsPro } from "@/lib/db/pro";
import { ProPill } from "@/components/pro/ProLock";
import { Snowflake, XmasHat } from "@/components/xmas/Xmas";

const GRID = "grid grid-cols-[28px_minmax(0,1fr)_56px_46px_54px] gap-1.5 items-center";

export default async function CrewPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ crewId: string }>; searchParams: Promise<{ view?: string; p?: string; m?: string }> }>) {
  const [{ crewId }, { view, p: periodParam, m: metricParam }] = await Promise.all([params, searchParams]);
  const session = await requireSession();
  const userId = session.user.id;

  try {
    await requireGroupMember(userId, crewId);
  } catch {
    notFound();
  }

  const group = await getCrew(crewId);
  if (!group) notFound();

  const [insights, guests, events, cameras, t, locale, myCrews] = await Promise.all([
    getCrewInsights(crewId),
    getCrewGuests(crewId),
    getCrewEvents(crewId, { limit: 12 }),
    getLiveCameras(crewId),
    getT(),
    getLocale(),
    getUserCrews(userId),
  ]);
  const isOwner = group.createdBy === userId;
  const isAdmin = isOwner || myCrews.find((c) => c.id === crewId)?.role === "admin";
  const board = parseBoardSettings(group.rules);
  const season = board.xmas ? xmasSeasonAt() : null;
  const pro = await crewIsPro(crewId);
  const xmasBoard = season !== null && pro && periodParam !== "all";
  const remembered = (await cookies()).get(boardMetricCookie(crewId))?.value;
  const metric: BoardMetric = isBoardMetric(metricParam) ? metricParam : isBoardMetric(remembered) ? remembered : board.metric;
  const boardInsights = xmasBoard && season ? await getCrewSeasonInsights(crewId, season) : insights;
  const sorted = sortPlayers(boardInsights.players, metric, board.minGames);
  const query = (o: { p?: string; m?: string; view?: string }) => {
    const q = new URLSearchParams();
    const pv = o.p ?? (season ? (xmasBoard ? "xmas" : "all") : undefined);
    if (pv === "all") q.set("p", "all");
    if (o.m) q.set("m", o.m);
    if (o.view) q.set("view", o.view);
    const str = q.toString();
    return `/crews/${crewId}${str ? `?${str}` : ""}`;
  };
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "shussapp.vercel.app"}`;
  const showDuos = view === "duos";
  const ranked = insights.players.filter((p) => p.games > 0);
  const eventDate = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "Europe/Brussels" });
  const since = insights.firstGameAt
    ? new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(insights.firstGameAt).replace("Sept", "Sep")
    : null;

  // Rotating crews rarely repeat a duo 5 times: only drop one-off pairings
  // when there are enough repeat duos to fill the board.
  const minDuoGames = boardInsights.duos.filter((d) => d.games >= 2).length >= 5 ? 2 : 1;
  const duos = boardInsights.duos
    .filter((d) => d.games >= minDuoGames)
    .sort((a, b) => wilsonLowerBound(b.wins, b.games) - wilsonLowerBound(a.wins, a.games) || b.games - a.games);
  const recordStreak = Math.max(0, ...boardInsights.duos.map((d) => d.bestWinStreak));
  const mostPlayed = Math.max(0, ...boardInsights.duos.map((d) => d.games));
  const metricLabel: Record<BoardMetric, string> = {
    elo: t.crew.metricElo,
    winrate: t.crew.metricWinrate,
    wins: t.crew.metricWins,
    games: t.crew.metricGames,
    mama: t.crew.metricMama,
  };
  const left = season ? daysLeft(season) : 0;

  return (
    <Screen>
      <header className="flex flex-col gap-1.5">
        <div className="flex justify-between items-center h-11 gap-2">
          <CrewSwitcher
            variant="title"
            crews={myCrews}
            currentId={crewId}
            currentName={group.name}
            next="/crews/:crewId"
            label={t.home.switchCrew}
            allLabel={t.crews.title}
          />
          <div className="flex items-center gap-2 shrink-0">
            {group.plan === "founding" && isPro(group) && (
              <span className="flex items-center gap-1.5 h-[32px] px-2.5 rounded-sm border border-gold text-gold font-heading font-bold text-[13px] tracking-[0.1em] uppercase">
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
                </svg>
                {t.crew.founding}
              </span>
            )}
            {isAdmin && (
              <IconButton href={`/crews/${crewId}/manage`} label={t.crew.manage}>
                <SettingsIcon />
              </IconButton>
            )}
          </div>
        </div>
        <div className="flex justify-between items-center gap-2">
          <span className="font-body text-[13px] text-muted truncate">
            {format(t.crew.meta, { p: ranked.length, g: insights.totalGames })}
            {since && ` · ${format(t.crew.since, { d: since })}`}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && group.inviteCode && (
              <ShareButton
                label={t.app.invite}
                title={format(t.manage.shareTitle, { crew: group.name })}
                copiedLabel={t.game.copied}
                url={`${origin}/crews/join?code=${group.inviteCode}`}
                cta={`+ ${t.app.invite}`}
                className="shrink-0 h-9 px-3 rounded-pill bg-amber text-ink font-heading font-bold text-[13px] tracking-[0.06em] uppercase flex items-center"
              />
            )}
            <AddGuestDialog crewId={crewId} crewName={group.name} />
          </div>
        </div>
      </header>

      {insights.totalGames < KICKSTART_GAMES && (
        <CrewKickstart
          t={t}
          crewId={crewId}
          isOwner={isAdmin}
          rulesSet={gameRulesChosen(group.rules)}
          players={insights.players.length}
          games={insights.totalGames}
        />
      )}

      <TextTabs
        tabs={[
          { href: `/crews/${crewId}`, label: t.crew.leaderboard, active: true },
          { href: `/crews/${crewId}/feed`, label: t.crew.feed, active: false },
          { href: `/crews/${crewId}/sessions`, label: t.crew.sessions, active: false },
        ]}
      />

      {cameras.map((c) => (
        <Link key={c.id} href={`/camera/view/${c.id}`} className="flex items-center gap-3 px-4 py-3 rounded-[16px] bg-surface-deep border border-red/50">
          <span className="w-2.5 h-2.5 rounded-full bg-red animate-pulse" aria-hidden="true" />
          <span className="flex-1 font-heading font-extrabold text-sm tracking-[0.06em]">{format(c.calibrating ? t.camLive.crewCardCal : t.camLive.crewCard, { name: c.name })}</span>
          <span aria-hidden="true" className="text-gold text-lg">→</span>
        </Link>
      ))}

      <RememberBoardMetric crewId={crewId} metric={isBoardMetric(metricParam) ? metricParam : null} />

      {season && pro && (
        <SegmentLinks
          options={[
            { href: query({ p: "xmas", m: metricParam, view: showDuos ? "duos" : undefined }), label: t.crew.periodXmas, active: xmasBoard },
            { href: query({ p: "all", m: metricParam, view: showDuos ? "duos" : undefined }), label: t.crew.periodAll, active: !xmasBoard },
          ]}
        />
      )}
      {season && !pro && (
        <Link href={`/crews/${crewId}/pro`} className="flex items-center gap-3 px-3.5 py-3 rounded-[14px] border border-gold/50 text-cream">
          <Snowflake size={20} className="text-gold shrink-0" />
          <span className="flex-1 font-heading font-bold text-[15px] tracking-[0.08em] uppercase">{t.crew.periodXmas}</span>
          <ProPill />
        </Link>
      )}

      {pro && board.xmas && xmasWrappedOpen() && (
          <Link href={`/crews/${crewId}/kerst-wrapped`} className="flex items-center gap-3 px-3.5 py-3 rounded-[16px] bg-amber text-ink">
            <Snowflake size={24} className="shrink-0" />
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="font-heading font-extrabold text-[17px] tracking-[0.06em] uppercase">{t.xwrap.ready}</span>
              <span className="font-body text-xs font-semibold">{t.xwrap.readySub}</span>
            </span>
            <ChevronRightIcon className="w-4 h-4" />
          </Link>
      )}

      {xmasBoard && (
        <>
          <div className="flex items-center gap-3 px-3.5 py-3 rounded-[14px] border border-gold bg-gold/8">
            <Snowflake size={22} className="text-gold shrink-0" />
            <span className="flex flex-col gap-0.5">
              <span className="font-heading font-bold text-[15px] tracking-[0.1em] uppercase text-gold">
                {left > 0 ? format(t.crew.xmasBanner, { n: left }) : t.crew.xmasBannerLast}
              </span>
              <span className="font-body text-xs text-soft">{t.crew.xmasBannerSub}</span>
            </span>
          </div>
        </>
      )}

      <SegmentLinks
        options={[
          { href: query({ m: metricParam }), label: t.crew.players, active: !showDuos },
          { href: query({ m: metricParam, view: "duos" }), label: t.crew.duos, active: showDuos },
        ]}
      />

      {!showDuos && (
        <nav aria-label={t.crew.metricsLabel} className="flex justify-between border-b border-line -mt-1">
          {(["elo", "winrate", "wins", "games", "mama"] as const).map((m) => (
            <Link
              key={m}
              href={query({ m })}
              aria-current={metric === m ? "true" : undefined}
              className={cn(
                "h-11 flex items-center -mb-px border-b-[3px] font-heading font-bold text-[15px] tracking-[0.1em] uppercase",
                metric === m ? "border-gold text-cream" : "border-transparent text-muted",
              )}
            >
              {metricLabel[m]}
            </Link>
          ))}
        </nav>
      )}

      <section className="rounded-[18px] bg-surface-deep border border-line overflow-hidden" aria-label={t.crew.leaderboard}>
        <div className={cn(GRID, "px-3.5 py-2.5 border-b border-line font-heading font-semibold text-[12px] tracking-[0.12em] uppercase text-muted")}>
          <span>#</span>
          <span>{showDuos ? t.crew.colDuo : t.crew.colPlayer}</span>
          <span className={cn("text-right", !showDuos && metric === "wins" && "text-gold")}>{t.crew.colWl}</span>
          <span className={cn("text-right", !showDuos && metric === "winrate" && "text-gold")}>{t.crew.colWin}</span>
          <span className={cn("text-right", !showDuos && (metric === "elo" || metric === "games" || metric === "mama") && "text-gold")}>
            {showDuos ? t.crew.colElo : metric === "games" ? t.crew.colGames : metric === "mama" ? t.crew.colMama : t.crew.colElo}
          </span>
        </div>
        {showDuos ? (
          duos.length === 0 ? (
            <p className="px-3.5 py-4 font-body text-sm text-muted">{t.crew.noDuos}</p>
          ) : (
            duos.map((d, i) => (
              <DuoRow key={d.key} duo={d} index={i} userId={userId} recordStreak={recordStreak} mostPlayed={mostPlayed} t={t} />
            ))
          )
        ) : (
          [...sorted.ranked, ...sorted.unplayed].map((p, i) => (
            <PlayerRow key={p.userId} p={p} index={i} userId={userId} metric={metric} move={sorted.moves.get(p.userId)} hat={xmasBoard && i === 0 && p.games > 0} t={t} />
          ))
        )}
      </section>

      {!showDuos && sorted.low.length > 0 && (
        <section aria-label={format(t.crew.lowTitle, { n: board.minGames })} className="flex flex-col gap-2 -mt-1">
          <Kicker>{format(t.crew.lowTitle, { n: board.minGames })}</Kicker>
          {sorted.low.map((p) => (
            <Link
              key={p.userId}
              href={`/players/${p.userId}`}
              className="flex items-center gap-3 min-h-12 px-3.5 rounded-[14px] border border-dashed border-cream/14 text-muted"
            >
              <span className="w-5 font-display font-extrabold text-lg">–</span>
              <span className="flex-1 min-w-0 font-body font-semibold text-[15px] text-soft truncate">{firstName(p.name)}</span>
              <span className="font-body text-xs">{format(t.crew.lowGames, { g: p.games, n: board.minGames })}</span>
              <span className="w-12 text-right font-display font-bold text-lg">{p.winPct}%</span>
            </Link>
          ))}
        </section>
      )}
      {showDuos && minDuoGames > 1 && <span className="font-body text-xs text-muted -mt-1.5">{format(t.crew.minGames, { n: minDuoGames })}</span>}

      <section aria-label={t.ev.title} className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <Kicker>{t.ev.title}</Kicker>
          {events.length > 0 && (
            <Link href={`/crews/${crewId}/tournaments`} className="py-1.5 font-heading font-bold text-[13px] tracking-[0.1em] text-gold">
              {t.ev.all}
            </Link>
          )}
        </div>
        {[...events.filter((e) => e.live), ...events.filter((e) => !e.live).slice(0, 2)].map((e) => (
          <CrewEventRow key={e.id} e={e} ev={t.ev} date={eventDate.format(e.createdAt)} />
        ))}
        <NewEventButtons crewId={crewId} ev={t.ev} pro={pro} />
      </section>

      <section id="guests" className="flex flex-col gap-2 scroll-mt-4" aria-label={t.common.guest}>
        <Kicker>{t.common.guest}</Kicker>
        {guests.map((g) => (
          <div key={g.id} className="flex items-center gap-3 rounded-md bg-surface-deep border border-line px-3.5 py-2.5">
            <div className="flex-1 min-w-0">
              <div className="font-body font-semibold text-[15px] truncate">{g.name}</div>
              {g.claimToken && (
                <div className="font-body text-xs text-muted">
                  {t.more.claimCode} <span className="font-heading font-bold tracking-[0.12em] text-gold">{g.claimToken}</span>
                </div>
              )}
            </div>
            {g.claimToken && (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(format(t.crew.claimMessage, { name: g.name, crew: group.name, url: `${origin}/claim?code=${g.claimToken}`, code: g.claimToken }))}`}
                target="_blank"
                rel="noreferrer"
                className="h-9 px-3 rounded-pill bg-amber text-ink font-heading font-bold text-xs tracking-[0.06em] uppercase flex items-center"
              >
                {t.crew.sendClaim}
              </a>
            )}
            {isAdmin && (
              <ConfirmForm action={removeGuestAction.bind(null, crewId, g.id)} confirmMessage={format(t.more.removeGuest, { name: g.name })}>
                <button type="submit" className="font-heading font-bold text-xs tracking-[0.1em] uppercase text-red">
                  {t.more.remove}
                </button>
              </ConfirmForm>
            )}
          </div>
        ))}
      </section>

      <div className="flex items-center justify-center gap-5 pt-1">
        {insights.totalGames > 0 && (
          <Link href={`/crews/${crewId}/recap`} className="font-heading font-bold text-xs tracking-[0.1em] uppercase text-gold">
            {t.more.seasonRecap}
          </Link>
        )}
        <Link href="/claim" className="font-heading font-bold text-xs tracking-[0.1em] uppercase text-muted">
          {t.more.claimGuest}
        </Link>
        {!isOwner && (
          <ConfirmForm action={leaveCrew.bind(null, crewId)} confirmMessage={format(t.more.leaveConfirm, { crew: group.name })}>
            <button type="submit" className="font-heading font-bold text-xs tracking-[0.1em] uppercase text-muted">
              {t.more.leaveCrew}
            </button>
          </ConfirmForm>
        )}
      </div>
    </Screen>
  );
}

type T = Awaited<ReturnType<typeof getT>>;

function PlayerRow({
  p,
  index,
  userId,
  metric,
  move,
  hat,
  t,
}: Readonly<{ p: PlayerInsight; index: number; userId: string; metric: BoardMetric; move: number | undefined; hat: boolean; t: T }>) {
  const isMe = p.userId === userId;
  const played = p.games > 0;
  const lead = "text-right font-display font-extrabold text-[19px] tabular-nums text-cream";
  const rest = "text-right font-display font-semibold text-[17px] tabular-nums text-soft";
  const last = metric === "games" ? p.games : metric === "mama" ? p.mama : p.elo;
  return (
    <Link
      href={`/players/${p.userId}`}
      className={cn(
        GRID,
        "min-h-12 px-3.5 py-1 border-b border-cream/5 text-cream",
        isMe && "bg-surface-raised shadow-[inset_3px_0_0_var(--color-gold)]",
      )}
    >
      <span className={cn("relative font-display font-extrabold text-lg", index === 0 && played ? "text-gold" : "text-muted")}>
        {played ? index + 1 : "–"}
        {hat && <XmasHat width={24} className="absolute -top-2.5 -left-1" />}
      </span>
      <span className="flex flex-col min-w-0">
        <span className="font-body font-semibold text-[15px] truncate">{firstName(p.name)}</span>
        <span className="flex items-center gap-1.25 mt-0.75 overflow-hidden">
          {played && move !== undefined && <MoveChip move={move} />}
          {p.isGuest && <Chip tone="guest">{t.common.guest.toUpperCase()}</Chip>}
          <FormDots form={p.form.slice(-5)} />
        </span>
      </span>
      <span className={metric === "wins" ? lead : rest}>{played ? `${p.wins}–${p.losses}` : "—"}</span>
      <span className={metric === "winrate" ? lead : rest}>{played ? `${p.winPct}%` : ""}</span>
      <span className={metric === "elo" || metric === "games" || metric === "mama" ? lead : rest}>{last}</span>
    </Link>
  );
}

function DuoRow({
  duo,
  index,
  userId,
  recordStreak,
  mostPlayed,
  t,
}: Readonly<{ duo: DuoInsight; index: number; userId: string; recordStreak: number; mostPlayed: number; t: T }>) {
  const mine = duo.a.id === userId || duo.b.id === userId;
  const partner = duo.a.id === userId ? duo.b : duo.a;
  const href = mine ? `/duos?with=${partner.id}` : `/players/${duo.a.id}`;
  return (
    <Link
      href={href}
      className={cn(
        GRID,
        "min-h-12 px-3.5 py-1 border-b border-cream/5 text-cream",
        mine && "bg-surface-raised shadow-[inset_3px_0_0_var(--color-gold)]",
      )}
    >
      <span className={cn("font-display font-extrabold text-lg", index === 0 ? "text-gold" : "text-muted")}>{index + 1}</span>
      <span className="flex flex-col min-w-0">
        <span className="font-body font-semibold text-[15px] truncate">
          {firstName(duo.a.name)} & {firstName(duo.b.name)}
        </span>
        <span className="flex items-center gap-1.25 mt-0.75 overflow-hidden">
          {duo.bestWinStreak === recordStreak && recordStreak >= 3 && <Chip tone="hot">{format(t.crew.record, { n: recordStreak })}</Chip>}
          {duo.games === mostPlayed && <Chip tone="info">{t.crew.mostPlayed.toUpperCase()}</Chip>}
        </span>
      </span>
      <span className="text-right font-display font-semibold text-[17px] tabular-nums">
        {duo.wins}–{duo.losses}
      </span>
      <span className="text-right font-display font-semibold text-[17px] text-soft">{duo.winPct}%</span>
      <span className="text-right font-display font-extrabold text-[19px] tabular-nums">{duo.duoElo}</span>
    </Link>
  );
}
