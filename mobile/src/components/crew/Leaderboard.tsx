/**
 * Leaderboard
 *
 * The Crew tab's board, built to the design (Crew, CrewElo): from 1 Dec to
 * 6 Jan a Christmas / All-time switch with the Christmas banner; the
 * Players / Duos switch, an info button when sorting on Elo or the Wilson
 * rate (BoardInfoSheet), and a "Sort" dropdown (Elo, win rate, Wilson rate,
 * wins, games, mamas). The table: rank (Christmas hat on #1 in December),
 * name with this week's move (Elo only), streak / record chips, a tag
 * (most-played duo, guest) and the last 5 as dots, then a second column
 * that follows the sort and Elo or mamas last. Your row has an accent bar.
 * On the Elo board players who moved slide from their old place. Below it
 * "+ Invite" and "+ Add guest".
 *
 * Exports: Leaderboard
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { router } from "expo-router";
import type { CrewDetail, DuoInsight, PlayerInsight } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { wilsonLowerBound } from "@/lib/ranking";
import { PressableScale, XmasHat } from "@/components/ui";
import { BoardInfoSheet } from "@/components/crew/BoardInfo";
import { colors, fonts, goldA } from "@/theme";

export type Metric = "elo" | "winrate" | "wilson" | "wins" | "games" | "mama";
const METRICS: Metric[] = ["elo", "winrate", "wilson", "wins", "games", "mama"];
const LOSS = colors.loss;
const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

type Row = {
  key: string;
  name: string;
  me: boolean;
  guest: boolean;
  games: number;
  wins: number;
  pct: number;
  wilson: number;
  mama: number;
  elo: number;
  move: number;
  form: ("W" | "L")[];
  streak: number;
  best: number;
  tag: string;
  open: () => void;
};

const ROW_H = 57;
/** Slides a row from its place last week to its place now (700 ms after 300 ms); risers glow green. */
function RankSlide({ move, children }: { move: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const y = useSharedValue(reduced ? 0 : move * ROW_H);
  const glow = useSharedValue(0);
  useEffect(() => {
    if (reduced || move === 0) return;
    y.set(withDelay(300, withTiming(0, { duration: 700, easing: Easing.bezier(0.2, 0.8, 0.2, 1) })));
    if (move > 0) glow.set(withDelay(300, withSequence(withTiming(1, { duration: 400 }), withTiming(0, { duration: 1000 }))));
  }, [glow, move, reduced, y]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }],
    backgroundColor: `rgba(127,224,168,${(0.14 * Math.min(1, Math.max(0, glow.get()))).toFixed(3)})`,
  }));
  return <Animated.View style={[{ zIndex: move > 0 ? 2 : 1 }, style]}>{children}</Animated.View>;
}

function Flame({ color }: { color: string }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24">
      <Path d="M12 2c1.2 4.4 5.5 6.4 5.5 12a5.5 5.5 0 0 1-11 0c0-3.4 2.2-4.6 2.2-7.6 1.1 1.1 2.2 2.2 3.3 2.2 0-2.2-1.1-4.4 0-6.6z" fill={color} />
    </Svg>
  );
}

export function Leaderboard({ data, userId, xmas, onXmas }: { data: CrewDetail; userId: string | undefined; xmas: boolean; onXmas: (on: boolean) => void }) {
  const { t } = useT();
  const C = t.crew2;
  const [view, setView] = useState<"players" | "duos">("players");
  const [metric, setMetric] = useState<Metric>(data.crew.board.metric === "winrate" ? "wilson" : data.crew.board.metric);
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);
  const [info, setInfo] = useState<"elo" | "wilson" | null>(null);
  const sortRef = useRef<ComponentRef<typeof Pressable>>(null);
  const season = data.season;
  const insights = xmas && data.seasonInsights ? data.seasonInsights : data.insights;
  const isPlayers = view === "players";

  const crewRecord = Math.max(0, ...insights.players.filter((p) => p.games > 0).map((p) => p.bestWinStreak));
  const mostPlayed = Math.max(0, ...insights.duos.map((d) => d.games));
  const fromPlayer = (p: PlayerInsight): Row => ({
    key: p.userId,
    name: first(p.name),
    me: p.userId === userId,
    guest: p.isGuest,
    games: p.games,
    wins: p.wins,
    pct: p.winPct,
    wilson: Math.round(wilsonLowerBound(p.wins, p.games) * 100),
    mama: p.mama,
    elo: p.elo,
    move: p.move,
    form: p.form.slice(-5),
    streak: p.streak?.kind === "W" ? p.streak.n : 0,
    best: p.bestWinStreak,
    tag: p.isGuest ? C.guest : "",
    open: () => router.push({ pathname: "/player/[id]", params: { id: p.userId } }),
  });
  const fromDuo = (d: DuoInsight): Row => {
    const mine = d.a.id === userId || d.b.id === userId;
    const partner = d.a.id === userId ? d.b : d.a;
    return {
      key: d.key,
      name: `${first(d.a.name)} & ${first(d.b.name)}`,
      me: mine,
      guest: false,
      games: d.games,
      wins: d.wins,
      pct: d.winPct,
      wilson: Math.round(wilsonLowerBound(d.wins, d.games) * 100),
      mama: d.mamaA + d.mamaB,
      elo: d.duoElo,
      move: 0,
      form: d.recent.slice(0, 5).reverse().map((r) => (r.won ? "W" : "L")),
      streak: 0,
      best: 0,
      tag: d.games === mostPlayed && mostPlayed > 0 ? C.mostPlayed : "",
      open: () => (mine ? router.push({ pathname: "/duos", params: { with: partner.id } }) : router.push({ pathname: "/player/[id]", params: { id: d.a.id } })),
    };
  };

  // Elo board: places moved since a week ago, from each player's Elo then.
  const placeThen = new Map(
    [...insights.players.filter((p) => p.games > 0)].sort((a, b) => b.elo - b.eloWeek - (a.elo - a.eloWeek) || b.games - a.games).map((p, i) => [p.userId, i]),
  );
  const rows: Row[] = isPlayers ? insights.players.filter((p) => p.games > 0).map(fromPlayer) : insights.duos.filter((d) => d.games > 0).map(fromDuo);
  const key: Record<Metric, (r: Row) => number> = {
    elo: (r) => r.elo,
    winrate: (r) => r.pct * 1000 + r.games,
    wilson: (r) => wilsonLowerBound(r.wins, r.games),
    wins: (r) => r.wins,
    games: (r) => r.games,
    mama: (r) => r.mama,
  };
  rows.sort((a, b) => key[metric](b) - key[metric](a) || b.elo - a.elo);
  if (isPlayers && metric === "elo") rows.forEach((r, i) => (r.move = (placeThen.get(r.key) ?? i) - i));

  const label: Record<Metric, string> = { elo: C.elo, winrate: C.winRate, wilson: C.wilsonRate, wins: C.wins, games: C.games, mama: C.mamas };
  const col2Lead = metric === "winrate" || metric === "wilson" || metric === "wins" || metric === "games";
  const col3Lead = metric === "elo" || metric === "mama";
  const col2Label = metric === "wins" ? C.wins : metric === "games" ? C.games : metric === "wilson" ? C.colWilson : C.colWin;
  const col3Label = metric === "mama" ? C.mamas : C.elo;
  const hasInfo = metric === "elo" || metric === "wilson";
  const gamesLabel = (n: number) => format(n === 1 ? C.gameN : C.gamesN, { n });

  function openSort() {
    sortRef.current?.measureInWindow((x, y, w, h) => setMenu({ top: y + h + 8, right: x + w }));
  }

  return (
    <View style={{ gap: 12 }}>
      {season && data.seasonInsights && (
        <View style={{ gap: 12 }}>
          <View style={styles.seg}>
            {[
              [true, C.christmas],
              [false, C.allTime],
            ].map(([on, l]) => (
              <PressableScale
                key={String(on)}
                onPress={() => onXmas(on as boolean)}
                accessibilityRole="button"
                accessibilityState={{ selected: xmas === on }}
                style={[styles.segBtn, xmas === on && { backgroundColor: colors.gold }]}
              >
                <Text style={[styles.segText, { color: xmas === on ? colors.ink : colors.muted }]}>{l as string}</Text>
              </PressableScale>
            ))}
          </View>
          {xmas && (
            <View style={styles.xmas}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                {[0, 60, 120, 180, 240, 300].map((r) => (
                  <Path key={r} d="M12 12V2.8M9.2 3.6 12 6.4l2.8-2.8" transform={`rotate(${r} 12 12)`} />
                ))}
              </Svg>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.xmasTitle} numberOfLines={1}>
                  {season.daysLeft > 0 ? format(t.crew.xmasBanner, { n: season.daysLeft }) : t.crew.xmasBannerLast}
                </Text>
                <Text style={styles.small}>{C.xmasSub}</Text>
              </View>
            </View>
          )}
        </View>
      )}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <View style={styles.pills}>
          {(["players", "duos"] as const).map((v) => (
            <PressableScale
              key={v}
              onPress={() => setView(v)}
              accessibilityRole="button"
              accessibilityState={{ selected: view === v }}
              style={[styles.pill, view === v && { backgroundColor: colors.gold }]}
            >
              <Text style={[styles.pillText, { color: view === v ? colors.ink : colors.muted }]}>{v === "players" ? C.players : C.duos}</Text>
            </PressableScale>
          ))}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {hasInfo && (
            <PressableScale onPress={() => setInfo(metric === "wilson" ? "wilson" : "elo")} accessibilityRole="button" accessibilityLabel={metric === "wilson" ? C.wilsonInfo : C.eloInfo} style={styles.info}>
              <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={12} r={9} />
                <Path d="M12 11v5M12 8h.01" />
              </Svg>
            </PressableScale>
          )}
          <Pressable ref={sortRef} onPress={openSort} accessibilityRole="button" accessibilityState={{ expanded: !!menu }} style={[styles.sort, menu && { borderColor: colors.gold }]}>
            <Text style={[styles.sortText, { color: colors.muted }]}>{C.sort}</Text>
            <Text style={styles.sortText}>{label[metric]}</Text>
            <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M6 9l6 6 6-6" />
            </Svg>
          </Pressable>
        </View>
      </View>

      <View style={styles.table}>
        <View style={[styles.grid, styles.headRow]}>
          <Text style={[styles.headText, styles.cRank]}>#</Text>
          <Text style={[styles.headText, { flex: 1 }]}>{isPlayers ? C.colPlayer : C.colDuo}</Text>
          <Text style={[styles.headText, styles.c2, { textAlign: "right" }, col2Lead && { color: colors.gold }]}>{col2Label}</Text>
          <Text style={[styles.headText, styles.c3, { textAlign: "right" }, col3Lead && { color: colors.gold }]}>{col3Label}</Text>
        </View>
        {rows.map((r, i) => {
          const showMove = isPlayers && metric === "elo" && r.move !== 0;
          const liveRecord = isPlayers && r.streak >= 3 && r.streak >= crewRecord;
          const onStreak = isPlayers && r.streak >= 3 && r.streak < crewRecord;
          const holdsRecord = isPlayers && r.best > 0 && r.best >= crewRecord && crewRecord >= 3 && r.streak < crewRecord;
          const col2 = metric === "wins" ? String(r.wins) : metric === "games" ? String(r.games) : metric === "wilson" ? String(r.wilson) : `${r.pct}%`;
          const col2Sub = metric === "games" ? `${r.pct}%` : metric === "wilson" ? format(C.pctGames, { p: r.pct, n: r.games }) : gamesLabel(r.games);
          return (
            <RankSlide key={`${r.key}:${metric}:${view}:${xmas}`} move={showMove ? r.move : 0}>
              <Pressable
                onPress={r.open}
                style={({ pressed }) => [styles.grid, styles.row, r.me && { backgroundColor: colors.raised, borderLeftColor: colors.gold }, pressed && { opacity: 0.8 }]}
              >
                <View style={styles.cRank}>
                  <Text style={[styles.rank, { color: i === 0 ? colors.gold : colors.muted }]}>{i + 1}</Text>
                  {season && xmas && i === 0 && <XmasHat width={17} style={{ left: -3, top: -6 }} />}
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text numberOfLines={1} style={styles.name}>
                    {r.name}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    {showMove && (
                      <View
                        accessibilityLabel={format(r.move > 0 ? C.up : C.down, { n: Math.abs(r.move) })}
                        style={[styles.chip, { backgroundColor: r.move > 0 ? colors.upBg : colors.downBg, gap: 3 }]}
                      >
                        <Svg width={8} height={8} viewBox="0 0 10 10">
                          <Path d={r.move > 0 ? "M5 1.5 9 8.5H1z" : "M5 8.5 1 1.5h8z"} fill={r.move > 0 ? colors.mint : colors.red} />
                        </Svg>
                        <Text style={[styles.chipText, { color: r.move > 0 ? colors.mint : colors.red }]}>{Math.abs(r.move)}</Text>
                      </View>
                    )}
                    {liveRecord && (
                      <View style={[styles.chip, { backgroundColor: "#ff7a2f", gap: 3 }]}>
                        <Flame color="#160a04" />
                        <Text style={[styles.chipText, styles.caps, { color: "#160a04" }]}>{format(C.inARowRecord, { n: r.streak })}</Text>
                      </View>
                    )}
                    {onStreak && (
                      <View style={[styles.chip, { backgroundColor: colors.flameBg, gap: 3 }]}>
                        <Flame color={colors.streak} />
                        <Text style={[styles.chipText, styles.caps, { color: colors.streak }]}>{format(C.inARow, { n: r.streak })}</Text>
                      </View>
                    )}
                    {holdsRecord && (
                      <View style={[styles.chip, { backgroundColor: goldA(0.1), gap: 3 }]}>
                        <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                          <Path d="M7 4h10v5a5 5 0 0 1-10 0z" />
                          <Path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8" />
                        </Svg>
                        <Text style={[styles.chipText, styles.caps, { color: colors.gold }]}>{format(C.recordN, { n: r.best })}</Text>
                      </View>
                    )}
                    {r.tag ? (
                      <View style={[styles.chip, { height: 18, borderRadius: 5, backgroundColor: goldA(0.1) }]}>
                        <Text style={[styles.chipText, styles.caps, { fontSize: 11, color: colors.gold }]}>{r.tag}</Text>
                      </View>
                    ) : null}
                    <View style={{ flexDirection: "row", gap: 3 }}>
                      {r.form.map((f, k) => (
                        <View key={k} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: f === "W" ? colors.mint : LOSS }} />
                      ))}
                    </View>
                  </View>
                </View>
                <View style={[styles.c2, { alignItems: "flex-end", gap: 1 }]}>
                  <Text style={[styles.col2, { fontFamily: col2Lead ? fonts.display : fonts.headSemi, color: col2Lead ? colors.cream : colors.soft }]}>{col2}</Text>
                  <Text numberOfLines={1} style={styles.col2Sub}>
                    {col2Sub}
                  </Text>
                </View>
                <Text style={[styles.c3, styles.col3, { color: metric === "mama" ? colors.red : col3Lead ? colors.cream : colors.soft }]}>{metric === "mama" ? r.mama : r.elo}</Text>
              </Pressable>
            </RankSlide>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <PressableScale
          onPress={() => router.push({ pathname: "/crews/[id]/invite", params: { id: data.crew.id } })}
          accessibilityRole="button"
          style={[styles.action, { backgroundColor: colors.gold }]}
        >
          <Text style={[styles.actionText, { color: colors.ink, fontFamily: fonts.bodyBold, fontSize: 13 }]}>{C.invite}</Text>
        </PressableScale>
        <PressableScale
          onPress={() => router.push({ pathname: "/crews/[id]/add-guest", params: { id: data.crew.id } })}
          accessibilityRole="button"
          style={[styles.action, { borderWidth: 1, borderStyle: "dashed", borderColor: colors.lineStrong }]}
        >
          <Text style={styles.actionText}>{C.addGuest}</Text>
        </PressableScale>
      </View>

      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} accessibilityLabel={t.common.close} />
        {menu && (
          <View style={[styles.menu, { top: menu.top, left: menu.right - 180 }]} accessibilityRole="menu">
            {METRICS.map((m) => {
              const on = m === metric;
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    setMetric(m);
                    setMenu(null);
                  }}
                  accessibilityRole="menuitem"
                  accessibilityState={{ checked: on }}
                  style={[styles.menuItem, on && { backgroundColor: goldA(0.1) }]}
                >
                  <Text style={[styles.menuText, { color: on ? colors.gold : colors.soft }]}>{label[m]}</Text>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: on ? colors.gold : "transparent" }} />
                </Pressable>
              );
            })}
          </View>
        )}
      </Modal>
      <BoardInfoSheet kind={info} onClose={() => setInfo(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 14, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  segBtn: { flex: 1, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  segText: { fontFamily: fonts.bodyBold, fontSize: 15 },
  xmas: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.gold, backgroundColor: goldA(0.1) },
  xmasTitle: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 0.6, textTransform: "uppercase", color: colors.gold },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.soft },
  pills: { flexDirection: "row", gap: 2, padding: 3, borderRadius: 999, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  pill: { height: 34, paddingHorizontal: 14, borderRadius: 999, justifyContent: "center" },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 14 },
  info: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  sort: { height: 40, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, flexDirection: "row", alignItems: "center", gap: 6 },
  sortText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  table: { borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  grid: { flexDirection: "row", alignItems: "center", gap: 6 },
  headRow: { height: 38, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  headText: { fontFamily: fonts.headSemi, fontSize: 12, letterSpacing: 1.7, textTransform: "uppercase", color: colors.muted },
  row: { minHeight: 56, paddingVertical: 6, paddingRight: 14, paddingLeft: 11, borderLeftWidth: 3, borderLeftColor: "transparent", borderBottomWidth: 1, borderBottomColor: colors.line },
  cRank: { width: 24 },
  c2: { width: 62 },
  c3: { width: 52 },
  rank: { fontFamily: fonts.display, fontSize: 18 },
  name: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  chip: { height: 20, paddingHorizontal: 6, borderRadius: 6, flexDirection: "row", alignItems: "center" },
  chipText: { fontFamily: fonts.headBold, fontSize: 12, letterSpacing: 0.5 },
  caps: { textTransform: "uppercase" },
  col2: { fontSize: 18, lineHeight: 20 },
  col2Sub: { fontFamily: fonts.body, fontSize: 12, lineHeight: 13, color: colors.muted },
  col3: { textAlign: "right", fontFamily: fonts.display, fontSize: 19 },
  action: { flex: 1, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  actionText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  menu: {
    position: "absolute",
    width: 180,
    padding: 6,
    borderRadius: 12,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  menuItem: { height: 42, paddingHorizontal: 10, borderRadius: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  menuText: { fontFamily: fonts.bodyBold, fontSize: 14 },
});
