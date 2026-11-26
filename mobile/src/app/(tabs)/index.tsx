/**
 * Home tab — Route: /
 *
 * The signed-in player's dashboard in the selected crew, like the website's
 * /home: header with the crew dropdown and a gear to Settings; crew rank
 * (with this week's places), Elo and this week's change, win % / games /
 * mamas and the last 10 (with a highlight: win streak, mama king or places
 * up); the big Log a game button; the Christmas board banner (1 Dec – 6 Jan);
 * the last session and the crew's top 3. On a win streak of 3+ the screen
 * turns "on fire" (flame card, hotter colours with the celebrations beta,
 * who's chasing you) and hides the session and top 3, as on the web.
 * Last 10 opens your profile (Me), the last session the crew's nights, the
 * top 3 the leaderboard (a row: that player). Pull to refresh.
 *
 * Data: GET /api/v1/crews/{crewId}
 */
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import type { CrewDetail } from "@/api/types";
import { streakTier } from "@shared/streak-tier";
import { Avatar, Card, CenterState, ErrorState, FormStrip, Kicker, Txt } from "@/components/ui";
import { CrewSwitcher } from "@/components/CrewSwitcher";
import { NoCrew } from "@/components/crew/NoCrew";
import { colors, fonts } from "@/theme";

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export default function Home() {
  const { t, locale } = useT();
  const { me } = useAuth();
  const { crew, version } = useCrew();
  const q = useQuery<CrewDetail>(crew ? `/crews/${crew.id}` : null, version);

  const header = (
    <View style={styles.header}>
      <Txt style={styles.brand}>SHUSSAPP</Txt>
      <View style={styles.headerRight}>
        <CrewSwitcher showSingle />
        <Pressable
          onPress={() => router.push("/settings")}
          accessibilityRole="button"
          accessibilityLabel={t.settings.title}
          hitSlop={6}
          style={({ pressed }) => [styles.gear, pressed && { opacity: 0.7 }]}
        >
          <SymbolView name="gearshape" size={18} weight="regular" tintColor={colors.cream} fallback={<Txt style={{ fontSize: 17 }}>⚙</Txt>} />
        </Pressable>
      </View>
    </View>
  );

  if (!crew) return <NoCrew />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;

  const { insights, season } = q.data;
  const userId = me?.user.id;
  const ranked = insights.players.filter((p) => p.games > 0);
  const mine = insights.players.find((p) => p.userId === userId);
  const last = insights.sessions[0];
  const myLine = last?.lines.find((l) => l.userId === userId);
  const mamaLeader = [...ranked].sort((a, b) => b.mama - a.mama)[0];

  const onFire = !!mine?.streak && mine.streak.kind === "W" && mine.streak.n >= 3;
  const heat = onFire && mine?.streak && me?.beta.features.celebrations ? streakTier(mine.streak.n) : null;
  const fireTitle = heat ? [t.home.onFire, t.beta.celebrate.tierHot, t.beta.celebrate.tierBlue, t.beta.celebrate.tierLegend][heat.level] : t.home.onFire;
  const chasers = ranked
    .filter((p) => p.userId !== userId)
    .slice(0, 2)
    .map((p) => first(p.name));
  const highlight =
    mine?.streak && mine.streak.kind === "W" && mine.streak.n >= 3
      ? format(t.home.winStreak, { n: mine.streak.n })
      : mine && mamaLeader && mamaLeader.userId === mine.userId && mine.mama > 0
        ? format(t.home.mamaKing, { crew: crew.name })
        : mine && mine.move > 0
          ? format(t.home.placesUp, { n: mine.move })
          : null;

  const night = (n: string) =>
    new Intl.DateTimeFormat(locale === "nl" ? "nl-BE" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
      .format(new Date(`${n}T12:00:00Z`))
      .toUpperCase()
      .replace(".", "")
      .split(" ");

  const sessionLine = !last
    ? ""
    : last.mvp && last.mvp.userId === userId
      ? myLine && myLine.mama > 0
        ? format(t.home.youMvpMama, { w: last.mvp.wins, m: myLine.mama })
        : format(t.home.youMvp, { w: last.mvp.wins })
      : myLine
        ? format(t.home.youPlayed, { w: myLine.wins, g: myLine.games })
        : last.mvp
          ? format(t.home.mvpWas, { name: first(last.mvp.name), w: last.mvp.wins })
          : "";

  const goCrew = (section: "board" | "sessions") => router.navigate({ pathname: "/crew", params: { section, at: String(Date.now()) } });

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.gold} />}
      >
        {header}

        {onFire && mine?.streak && (
          <View style={[styles.fire, { backgroundColor: heat?.flame ?? "#ff7a2f" }]} accessibilityLabel={t.home.onFire}>
            <Text style={{ fontSize: 52 }}>🔥</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fireTitle, { color: heat?.onFlame ?? "#160a04" }]}>{fireTitle}</Text>
              <Text style={[styles.fireSub, { color: heat?.onFlame ?? "#160a04" }]}>{format(t.home.onFireSub, { n: mine.streak.n, b: mine.bestWinStreak })}</Text>
            </View>
          </View>
        )}

        {!mine || mine.games === 0 ? (
          <Card style={{ alignItems: "center", paddingVertical: 28, gap: 8 }}>
            <Txt v="display" style={{ textAlign: "center" }}>
              {t.home.noGamesTitle}
            </Txt>
            <Txt style={{ color: colors.muted, textAlign: "center", maxWidth: 280 }}>{t.home.noGamesBody}</Txt>
          </Card>
        ) : (
          <Pressable onPress={() => router.navigate("/me")} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.85 }}>
            <Card raised style={styles.hero}>
              <View style={styles.heroRow}>
                <View style={{ gap: 2 }}>
                  <Kicker>{onFire ? t.home.crewRankShort : format(t.home.crewRank, { y: new Date().getFullYear() })}</Kicker>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                    <Txt style={[styles.rank, onFire && { fontSize: 60, lineHeight: 60 }]}>#{mine.rank}</Txt>
                    {!onFire && (
                      <Txt style={styles.of}>
                        {format(t.home.of, { n: ranked.length })}
                        {mine.move !== 0 ? ` · ${mine.move > 0 ? "▲" : "▼"}${Math.abs(mine.move)}` : ""}
                      </Txt>
                    )}
                  </View>
                </View>
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <Kicker>{t.home.elo}</Kicker>
                  <Txt style={styles.elo}>{mine.elo}</Txt>
                  {mine.eloWeek !== 0 && (
                    <Txt style={{ color: mine.eloWeek > 0 ? colors.mint : colors.red, fontFamily: fonts.headSemi, fontSize: 13 }}>
                      {format(t.home.thisWeek, { d: `${mine.eloWeek > 0 ? "▲" : "▼"} ${Math.abs(mine.eloWeek)}` })}
                    </Txt>
                  )}
                </View>
              </View>

              {!onFire && (
                <View style={styles.stats}>
                  <Stat label={t.home.winPct} value={`${mine.winPct}%`} />
                  <Stat label={t.home.games} value={mine.games} />
                  <Stat label={t.home.mama} value={mine.mama} tone={colors.red} />
                </View>
              )}

              <View style={{ gap: 6 }}>
                {!onFire && (
                  <View style={styles.cardHead}>
                    <Txt style={styles.small}>{t.home.last10}</Txt>
                    {highlight && <Txt style={styles.highlight}>{`🔥 ${highlight}`}</Txt>}
                  </View>
                )}
                <FormStrip form={mine.form} hot={onFire && mine.streak ? mine.streak.n : 0} />
              </View>
            </Card>
          </Pressable>
        )}

        <Pressable
          onPress={() => router.navigate("/log")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.log, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.logText}>{onFire ? t.home.keepGoing : `+  ${t.home.logGame}`}</Text>
        </Pressable>

        {onFire && chasers.length > 0 && (
          <View style={styles.chasers}>
            <Text style={{ fontSize: 16, color: colors.gold }}>⚠</Text>
            <Txt style={{ flex: 1, fontSize: 13, lineHeight: 18 }}>
              {format(t.home.chasers, { names: chasers.join(chasers.length > 1 ? t.home.and : "") })}{" "}
              <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 13 }}>{t.ach.streakBreaker}</Txt>.
            </Txt>
          </View>
        )}

        {season && (
          <Pressable onPress={() => goCrew("board")} style={({ pressed }) => [styles.xmas, pressed && { opacity: 0.8 }]}>
            <Text style={{ fontSize: 22, color: colors.gold }}>❄</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.xmasTitle}>{season.daysLeft > 0 ? format(t.crew.xmasBanner, { n: season.daysLeft }) : t.crew.xmasBannerLast}</Text>
              <Txt style={{ fontSize: 12, color: colors.soft }}>{t.crew.xmasBannerSub}</Txt>
            </View>
            <Chevron />
          </Pressable>
        )}

        {last && !onFire && (
          <Pressable onPress={() => goCrew("sessions")} style={({ pressed }) => [styles.session, pressed && { opacity: 0.8 }]}>
            <View style={styles.dateTile}>
              <Text style={styles.dateMonth}>{night(last.night)[1]}</Text>
              <Text style={styles.dateDay}>{night(last.night)[0]}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Kicker>{format(t.home.lastSession, { n: last.games })}</Kicker>
              <Txt v="bodySemi" numberOfLines={1}>
                {sessionLine}
              </Txt>
            </View>
            <Chevron />
          </Pressable>
        )}

        {ranked.length > 0 && !onFire && (
          <View style={{ gap: 6 }}>
            <View style={styles.cardHead}>
              <Kicker>{format(t.home.top3, { crew: crew.name })}</Kicker>
              <Pressable onPress={() => goCrew("board")} hitSlop={8}>
                <Txt style={styles.seeAll}>{t.common.seeAll}</Txt>
              </Pressable>
            </View>
            {ranked.slice(0, 3).map((p) => {
              const isMe = p.userId === userId;
              return (
                <Pressable
                  key={p.userId}
                  onPress={() => router.push({ pathname: "/player/[id]", params: { id: p.userId } })}
                  style={({ pressed }) => [styles.topRow, isMe && styles.topMe, pressed && { opacity: 0.7 }]}
                >
                  <Txt style={styles.topRank}>{p.rank}</Txt>
                  <Avatar name={p.name} size={30} />
                  <Txt v="bodySemi" style={{ flex: 1 }} numberOfLines={1}>
                    {first(p.name)}
                    {isMe ? ` (${t.common.you.toLowerCase()})` : ""}
                  </Txt>
                  <Txt style={styles.topElo}>{p.elo}</Txt>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <View style={styles.stat}>
      <Txt style={styles.small}>{label}</Txt>
      <Txt style={[styles.statValue, tone ? { color: tone } : null]}>{value}</Txt>
    </View>
  );
}

function Chevron() {
  return <Txt style={{ color: colors.muted, fontSize: 20, lineHeight: 20 }}>›</Txt>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, gap: 12, paddingBottom: 40 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", height: 44 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  gear: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineStrong },
  brand: { fontFamily: fonts.headBold, fontSize: 22, letterSpacing: 1.3, color: colors.cream },
  fire: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: 22 },
  fireTitle: { fontFamily: fonts.display, fontSize: 44, lineHeight: 44, textTransform: "uppercase" },
  fireSub: { fontFamily: fonts.headBold, fontSize: 17, letterSpacing: 0.6, textTransform: "uppercase" },
  hero: { gap: 14 },
  heroRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  rank: { fontFamily: fonts.display, fontSize: 64, lineHeight: 64, color: colors.gold },
  of: { fontFamily: fonts.headSemi, fontSize: 15, color: colors.muted },
  elo: { fontFamily: fonts.display, fontSize: 34, color: colors.cream, lineHeight: 36 },
  stats: { flexDirection: "row", borderRadius: 12, overflow: "hidden", backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  stat: { flex: 1, paddingVertical: 10, paddingHorizontal: 12, gap: 2, borderRightWidth: 1, borderRightColor: colors.line },
  statValue: { fontFamily: fonts.display, fontSize: 26, color: colors.cream },
  small: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 0.9, textTransform: "uppercase", color: colors.muted },
  highlight: { fontFamily: fonts.headBold, fontSize: 14, textTransform: "uppercase", color: colors.gold },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  log: { height: 56, borderRadius: 16, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  logText: { fontFamily: fonts.display, fontSize: 20, letterSpacing: 1.2, textTransform: "uppercase", color: colors.ink },
  chasers: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, backgroundColor: colors.deep, borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(255,182,39,0.4)" },
  xmas: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.gold, backgroundColor: "rgba(255,182,39,0.08)" },
  xmasTitle: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 1.4, textTransform: "uppercase", color: colors.gold },
  session: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  dateTile: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" },
  dateMonth: { fontFamily: fonts.bodyBold, fontSize: 10, color: colors.muted },
  dateDay: { fontFamily: fonts.display, fontSize: 20, lineHeight: 22, color: colors.cream },
  seeAll: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.gold },
  topRow: { flexDirection: "row", alignItems: "center", gap: 12, height: 48, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.deep, borderWidth: 1, borderColor: "rgba(243,241,234,0.06)" },
  topMe: { backgroundColor: colors.raised, borderColor: "rgba(255,182,39,0.35)" },
  topRank: { width: 22, fontFamily: fonts.display, fontSize: 20, color: colors.muted },
  topElo: { fontFamily: fonts.display, fontSize: 20, color: colors.cream },
});
