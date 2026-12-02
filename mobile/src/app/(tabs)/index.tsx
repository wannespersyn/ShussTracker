/**
 * Home tab — Route: /
 *
 * The signed-in player's dashboard in the selected crew, built to the design
 * (Home, EmptyHome, LoadingHome): header with SHUSSAPP, the crew pill, the
 * bell (opens the notifications inbox; red dot while there are unread ones) and Settings; your standing (season and crew size, rank with the Christmas
 * hat when you're #1 in December, Elo, your Elo over the last 20 games, win
 * %, games, mamas and the last 10); the Christmas board banner (1 Dec – 6
 * Jan) with the Christmas card bar "Deck the tree · crew" under it (crew
 * mama of 24; tap = Achievements); a live tournament or Americano; "Who's chasing you" (you and the
 * players around you, sorted like the crew's leaderboard — the crew's
 * default sort — with a bar and the value of that metric); the last session; and the
 * surprise of the night (an upset from the feed). Cards fade in one after
 * the other. Without games: the empty state; while loading: skeletons.
 * Pull to refresh. Snow at the top in the Christmas look.
 *
 * Data: GET /api/v1/crews/{crewId}, GET /api/v1/crews/{crewId}/feed,
 *       GET /api/v1/me/notifications?count=1 (on every focus)
 */
import { intlLocale } from "@/lib/i18n";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { TreeBar } from "@/components/profile/XmasCard";
import { wilsonLowerBound } from "@/lib/ranking";
import type { CrewDetail, CrewFeed } from "@/api/types";
import { ErrorState, PressableScale, Skeleton, Snow, Sparkline, XmasHat } from "@/components/ui";
import { CrewSwitcher } from "@/components/CrewSwitcher";
import { NoCrew } from "@/components/crew/NoCrew";
import { colors, fonts, goldA, TAB_BAR_SPACE } from "@/theme";

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const LOSS = colors.loss;

function Chevron({ color = colors.muted }: { color?: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 6l6 6-6 6" />
    </Svg>
  );
}

/** Card head: condensed caps label left, a link or chevron right. */
function Head({ label, link }: { label: string; link?: string }) {
  return (
    <View style={styles.head}>
      <Text style={styles.kicker} numberOfLines={1}>
        {label}
      </Text>
      {link ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text style={styles.link}>{link}</Text>
          <Chevron color={colors.gold} />
        </View>
      ) : (
        <Chevron />
      )}
    </View>
  );
}

function Card({ children, onPress, label, style }: { children: ReactNode; onPress: () => void; label?: string; style?: object }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.card, style]}>
      {children}
    </PressableScale>
  );
}

function IconButton({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={styles.iconBtn}>
      {children}
    </PressableScale>
  );
}

/** Pulsing red dot of a live event (still with Reduce Motion). */
function LiveDot() {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduced) p.set(withRepeat(withTiming(1, { duration: 1600 }), -1, false));
  }, [p, reduced]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - p.get()), transform: [{ scale: 1 + 1.6 * p.get() }] }));
  return (
    <View style={{ width: 8, height: 8 }}>
      <Animated.View style={[styles.liveDot, ring]} />
      <View style={styles.liveDot} />
    </View>
  );
}

const SNOW_ARM = "M12 12V2.8M9.2 3.6 12 6.4l2.8-2.8";

export default function Home() {
  const { t, locale } = useT();
  const { me } = useAuth();
  const { crew, version } = useCrew();
  const q = useQuery<CrewDetail>(crew ? `/crews/${crew.id}` : null, version);
  const feed = useQuery<CrewFeed>(crew ? `/crews/${crew.id}/feed?limit=10` : null, version);
  const reduced = useReducedMotion();
  const [now] = useState(() => Date.now());
  const H = t.home2;
  // Unread notifications (dot on the bell): refetched each time Home is shown.
  const [focusN, setFocusN] = useState(0);
  useFocusEffect(useCallback(() => setFocusN((n) => n + 1), []));
  const unread = useQuery<{ unread: number }>("/me/notifications?count=1", focusN).data?.unread ?? 0;

  const header = (
    <View style={styles.header}>
      <Text style={styles.brand}>SHUSSAPP</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <CrewSwitcher showSingle />
        <IconButton label={unread > 0 ? format(t.inbox.bellNew, { n: unread }) : H.notifications} onPress={() => router.push("/notifications")}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </Svg>
          {unread > 0 && <View style={styles.bellDot} />}
        </IconButton>
        <IconButton label={H.settings} onPress={() => router.push("/settings")}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <Circle cx={12} cy={12} r={3} />
            <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </Svg>
        </IconButton>
      </View>
    </View>
  );

  if (!crew) return <NoCrew />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;

  if (!q.data) {
    // Design: LoadingHome.
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 14 }}>
          <Skeleton style={{ width: 120, height: 14 }} />
          <Skeleton style={{ width: 190, height: 30 }} />
          <Skeleton style={{ width: "100%", height: 214, borderRadius: 18, marginTop: 10 }} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Skeleton style={{ flex: 1, height: 90, borderRadius: 16 }} />
            <Skeleton style={{ flex: 1, height: 90, borderRadius: 16 }} />
          </View>
          <Skeleton style={{ width: 140, height: 14, borderRadius: 7, marginTop: 10 }} />
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Skeleton style={{ width: 40, height: 40, borderRadius: 12 }} />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton style={{ width: "70%", height: 14 }} />
                <Skeleton style={{ width: "40%", height: 11 }} />
              </View>
            </View>
          ))}
        </View>
      </SafeAreaView>
    );
  }

  const { insights, season } = q.data;
  const userId = me?.user.id;
  // Same order as the crew leaderboard opens with (the crew's default sort; win rate = Wilson), ties on Elo.
  const metric = q.data.crew.board.metric;
  const metricOf = (p: (typeof insights.players)[number]) =>
    metric === "winrate" ? Math.round(wilsonLowerBound(p.wins, p.games) * 100) : metric === "wins" ? p.wins : metric === "games" ? p.games : metric === "mama" ? p.mama : p.elo;
  const ranked = insights.players
    .filter((p) => p.games > 0)
    .sort((a, b) => metricOf(b) - metricOf(a) || b.elo - a.elo)
    .map((p, i) => ({ ...p, rank: i + 1 }));
  const mine = ranked.find((p) => p.userId === userId) ?? insights.players.find((p) => p.userId === userId);

  if (!mine || mine.games === 0) {
    // Design: EmptyHome, plus the normal header so you can still switch crew and reach settings.
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>{header}</View>
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
              <Path d="M17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
            </Svg>
          </View>
          <Text style={styles.emptyTitle}>{H.noGames}</Text>
          <Text style={styles.emptyBody}>{H.noGamesBody}</Text>
          <PressableScale onPress={() => router.navigate("/log")} accessibilityRole="button" style={styles.primary}>
            <Text style={styles.primaryText}>{H.firstGame}</Text>
          </PressableScale>
          <PressableScale onPress={() => router.push({ pathname: "/crews/[id]/invite", params: { id: crew.id } })} accessibilityRole="button" style={styles.ghost}>
            <Text style={styles.ghostText}>{H.inviteMore}</Text>
          </PressableScale>
          <PressableScale onPress={() => router.push({ pathname: "/crews/[id]/add-guest", params: { id: crew.id } })} accessibilityRole="button" style={styles.ghost}>
            <Text style={styles.ghostText}>{t.crew2.addGuest}</Text>
          </PressableScale>
        </View>
      </SafeAreaView>
    );
  }

  const last = insights.sessions[0];
  const myLine = last?.lines.find((l) => l.userId === userId);
  const myMove = last?.movers.find((m) => m.userId === userId);
  const seasonMine = q.data.seasonInsights?.players.find((p) => p.userId === userId && p.games > 0);
  const live = q.data.events.find((e) => e.live);
  const myIdx = ranked.findIndex((p) => p.userId === userId);
  const start = myIdx < 0 ? 0 : Math.max(0, Math.min(myIdx - 1, ranked.length - 3));
  const around = ranked.slice(start, start + 3);
  const top = Math.max(...ranked.map(metricOf), 1);
  const floor = metric === "elo" ? Math.min(...ranked.map((p) => p.elo)) - 150 : 0;
  const upset = feed.data?.nights[0]?.highlight?.kind === "upset" ? feed.data.nights[0].highlight : null;
  const trend = mine.eloHistory.slice(-20).map((h) => h.elo);
  const enter = (i: number) => (reduced ? undefined : FadeInDown.delay(i * 60).duration(280));
  const goCrew = (section: "board" | "sessions") => router.navigate({ pathname: "/crew", params: { section, at: String(Date.now()) } });

  const dateFmt = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const lastDate = last ? dateFmt.format(new Date(`${last.night}T12:00:00Z`)).replace(/\./g, "").replace(",", "") : "";
  const yesterday = new Date(now - 6 * 3600e3 - 24 * 3600e3).toISOString().slice(0, 10);
  const isLastNight = !!last && last.night >= yesterday;
  const form = mine.form.slice(-10);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Snow />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.gold} />}>
        {header}

        <Animated.View entering={enter(0)}>
          <Card onPress={() => router.navigate("/me")} style={{ gap: 14 }}>
            <View style={styles.head}>
              <Text style={styles.kicker}>{format(H.seasonY, { y: new Date().getFullYear() })}</Text>
              <Text style={styles.meta}>{format(H.playersN, { n: ranked.length })}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
                <View>
                  <Text style={styles.rank}>#{mine.rank}</Text>
                  {season && mine.rank === 1 && <XmasHat width={34} style={{ left: 33, top: -10 }} />}
                </View>
                <Text style={styles.unit}>{H.rank}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                <Text style={styles.elo}>{mine.elo}</Text>
                <Text style={styles.unit}>Elo</Text>
              </View>
            </View>
            {trend.length > 1 && <Sparkline values={trend} label={format(H.eloTrend, { n: trend.length, a: trend[0], b: trend[trend.length - 1] })} />}
            <View style={styles.stats}>
              <Stat label={H.win} value={`${mine.winPct}%`} />
              <Stat label={H.games} value={String(mine.games)} />
              <Stat label={H.mamas} value={String(mine.mama)} color={colors.red} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.statLabel}>{H.last10}</Text>
                <View style={{ height: 24, flexDirection: "row", alignItems: "center", gap: 2 }} accessibilityLabel={form.join(" ")}>
                  {form.map((r, i) => (
                    <View key={i} style={{ width: 5, height: 14, borderRadius: 2, backgroundColor: r === "W" ? colors.gold : LOSS }} />
                  ))}
                </View>
              </View>
            </View>
          </Card>
        </Animated.View>

        {season && (
          <Animated.View entering={enter(1)}>
            <PressableScale onPress={() => goCrew("board")} accessibilityRole="button" style={styles.xmas}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                {[0, 60, 120, 180, 240, 300].map((r) => (
                  <Path key={r} d={SNOW_ARM} transform={`rotate(${r} 12 12)`} />
                ))}
              </Svg>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={styles.xmasTitle} numberOfLines={1}>
                  {season.daysLeft > 0 ? format(t.crew.xmasBanner, { n: season.daysLeft }) : t.crew.xmasBannerLast}
                </Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.soft }}>{seasonMine ? format(H.xmasRank, { r: seasonMine.rank }) : t.crew.xmasBannerSub}</Text>
              </View>
              <Chevron />
            </PressableScale>
            {q.data.tree && (
              <View style={{ marginTop: 10 }}>
                <TreeBar tree={q.data.tree} onPress={() => router.push({ pathname: "/achievements", params: { crewId: crew.id } })} />
              </View>
            )}
          </Animated.View>
        )}

        {live && (
          <Animated.View entering={enter(2)}>
            <PressableScale
              onPress={() =>
                live.kind === "rotation" ? router.push({ pathname: "/americano/[id]", params: { id: live.id } }) : router.push({ pathname: "/tournaments/[id]", params: { id: live.id } })
              }
              accessibilityRole="button"
              style={[styles.card, { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 }]}
            >
              <LiveDot />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.kicker} numberOfLines={1}>
                  {format(H.live, { name: live.name })}
                </Text>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream }}>{H.liveSub}</Text>
              </View>
              <Chevron />
            </PressableScale>
          </Animated.View>
        )}

        {ranked.length > 1 && (
          <Animated.View entering={enter(3)}>
            <Card onPress={() => goCrew("board")} label={H.chasing}>
              <Head label={myIdx >= 0 ? H.chasing : format(H.top, { crew: crew.name })} link={H.board} />
              {around.map((p) => {
                const isMe = p.userId === userId;
                const w = Math.max(0.04, Math.min(1, (metricOf(p) - floor) / Math.max(1, top - floor)));
                return (
                  <View key={p.userId} style={styles.chaseRow}>
                    <View style={{ width: 16 }}>
                      <Text style={[styles.chaseRank, { color: isMe || p.rank === 1 ? colors.gold : colors.muted }]}>{p.rank}</Text>
                      {season && p.rank === 1 && <XmasHat width={17} style={{ left: -3, top: -6 }} />}
                    </View>
                    <Text style={styles.chaseName} numberOfLines={1}>
                      {isMe ? H.you : first(p.name)}
                    </Text>
                    <View style={styles.chaseTrack}>
                      <View style={{ width: `${w * 100}%`, height: 4, backgroundColor: isMe ? colors.gold : colors.soft }} />
                    </View>
                    <Text style={styles.chaseElo}>{metricOf(p)}</Text>
                  </View>
                );
              })}
            </Card>
          </Animated.View>
        )}

        {last && (
          <Animated.View entering={enter(4)}>
            <Card onPress={() => goCrew("sessions")}>
              <Head label={isLastNight ? format(H.lastNight, { date: lastDate }) : lastDate} link={H.session} />
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22, color: colors.cream }}>
                    {myLine ? format(H.youWon, { w: myLine.wins, g: myLine.games }) : H.youSat}
                  </Text>
                  <Text style={styles.meta}>
                    {[
                      format(H.meta, { g: last.games }),
                      last.mvp ? format(H.mvp, { name: first(last.mvp.name) }) : null,
                      myMove && myMove.delta !== 0 ? format(myMove.delta > 0 ? H.eloGained : H.eloLost, { n: Math.abs(myMove.delta) }) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                {myLine && myLine.games > 0 && (
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    {Array.from({ length: Math.min(myLine.games, 6) }, (_, k) => {
                      const w = k < myLine.wins;
                      return (
                        <View key={k} style={[styles.wl, { backgroundColor: w ? colors.gold : colors.chip }]}>
                          <Text style={[styles.wlText, { color: w ? colors.ink : colors.muted }]}>{w ? "W" : "L"}</Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            </Card>
          </Animated.View>
        )}

        {upset && (
          <Animated.View entering={enter(5)}>
            <Card onPress={() => upset.gameId && router.push({ pathname: "/game/[id]", params: { id: upset.gameId } })} style={{ gap: 8 }}>
              <Head label={H.surprise} />
              <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.cream }}>
                <Text style={{ fontFamily: fonts.bodySemi }}>{upset.winners}</Text>
                <Text style={{ color: colors.muted }}>{` ${H.beatWord} `}</Text>
                <Text style={{ fontFamily: fonts.bodySemi }}>{upset.losers}</Text>
              </Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.muted }}>
                {`${H.underdogsWon} · `}
                <Text style={{ fontFamily: fonts.bodySemi, color: colors.mint }}>{`+${upset.gain} Elo`}</Text>
              </Text>
            </Card>
          </Animated.View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, color = colors.cream }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 12, paddingBottom: TAB_BAR_SPACE },
  header: { height: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { fontFamily: fonts.headBold, fontSize: 22, letterSpacing: 1.3, color: colors.cream },
  bellDot: { position: "absolute", top: 4, right: 5, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.red, borderWidth: 2, borderColor: colors.deep },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  card: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  head: { height: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kicker: { flexShrink: 1, fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 1.6, textTransform: "uppercase", color: colors.muted },
  link: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.gold },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  rank: { fontFamily: fonts.display, fontSize: 60, lineHeight: 56, color: colors.gold },
  unit: { fontFamily: fonts.headBold, fontSize: 15, color: colors.muted },
  elo: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, color: colors.cream },
  stats: { flexDirection: "row", gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  statLabel: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 0.9, textTransform: "uppercase", color: colors.muted },
  statValue: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24 },
  xmas: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.gold, backgroundColor: goldA(0.1) },
  xmasTitle: { fontFamily: fonts.headBold, fontSize: 14, letterSpacing: 0.6, textTransform: "uppercase", color: colors.gold },
  liveDot: { position: "absolute", width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
  chaseRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 24 },
  chaseRank: { fontFamily: fonts.display, fontSize: 16 },
  chaseName: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  chaseTrack: { width: 84, height: 4, borderRadius: 2, backgroundColor: colors.chip, overflow: "hidden" },
  chaseElo: { width: 44, textAlign: "right", fontFamily: fonts.display, fontSize: 17, color: colors.cream },
  wl: { width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  wlText: { fontFamily: fonts.headBold, fontSize: 12 },
  hi: { fontFamily: fonts.display, fontSize: 32, lineHeight: 34, letterSpacing: 0.6, textTransform: "uppercase", color: colors.cream },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingBottom: TAB_BAR_SPACE, gap: 10 },
  emptyIcon: { width: 84, height: 84, borderRadius: 26, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center", marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.6, textTransform: "uppercase", color: colors.cream, textAlign: "center" },
  emptyBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: "center" },
  primary: { alignSelf: "stretch", height: 52, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", marginTop: 14 },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  ghost: { height: 44, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  ghostText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
});
