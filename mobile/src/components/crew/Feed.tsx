/**
 * Feed
 *
 * The crew feed, built to the design (CrewFeed): the latest night ("Tonight"
 * / "Last night" / its date) with a row of highlight cards (surprise, new
 * record, mama king), chips with games, players and the MVP; then a card
 * per game (winners with avatars, the time, Elo won; the losers with Elo
 * lost; the mat photo; chips for mamas and a surprise; reactions: fire,
 * rematch); the MVP and mama-king tiles; a card per crew record
 * set that night; "This week" with who climbed or dropped (Elo, trend line,
 * places); and "Earlier": one row per older night, which opens Sessions.
 *
 * Data: CrewFeed (GET /api/v1/crews/{crewId}/feed), the crew's sessions and
 *       players (GET /api/v1/crews/{crewId}); reactions via
 *       POST /api/v1/games/{id}/reactions.
 */
import { intlLocale } from "@/lib/i18n";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { api, apiUrl, authHeaders } from "@/api/client";
import type { CrewFeed, CrewRecord, FeedGame, PlayerInsight, ReactionTally, RecordKind, SessionInsight } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { EmptyState } from "@/components/EmptyState";
import { colors, fonts, goldA } from "@/theme";

const STREAK = colors.streak;
const FLAME_BG = colors.flameBg;
const UP_BG = colors.upBg;
const DOWN_BG = colors.downBg;
const AV = ["#5b7cfa", "#d0628a", "#c98a1e", "#3f9e8c", "#8a63d2", "#cf7b4a", "#4a8fd0", "#7a8f3a", "#b0567a", "#5f9a6a", "#9a6a4a", "#4f6fae"];
const first = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const initials = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase() || n.slice(0, 2).toUpperCase();
const avColor = (n: string) => AV[[...n].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % AV.length];

function Icon({ d, size = 14, color, fill, children, sw = 2 }: { d?: string; size?: number; color: string; fill?: boolean; children?: React.ReactNode; sw?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? color : "none"} stroke={fill ? "none" : color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      {d ? <Path d={d} /> : children}
    </Svg>
  );
}
const I = {
  flame: "M12 3c1 3.6 4.6 5.3 4.6 10a4.6 4.6 0 0 1-9.2 0c0-2.8 1.8-3.8 1.8-6.3.9.9 1.8 1.8 2.8 1.8 0-1.8-.9-3.6 0-5.5z",
  flameFill: "M12.6 2.2c.4 3.1 2.3 4.7 4 6.5 1.6 1.7 2.9 3.6 2.9 6.3a7.5 7.5 0 0 1-15 0c0-3.1 1.6-5 3.2-6.3.1 1.6.8 2.9 2 3.6-.3-3.9 1-7.5 2.9-10.1Z",
  bubble: "M12 3c5 0 9 3.4 9 7.8s-4 7.8-9 7.8c-1 0-2-.1-2.9-.4L4.6 20.4c-.6.3-1.2-.3-1-.9l1.1-3.6C3.6 14.5 3 12.7 3 10.8 3 6.4 7 3 12 3Z",
  cup: "M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8",
  plus: "M12 7.5v9M7.5 12h9",
  bolt: "M13 3 5 13.5h6L10 21l8-10.5h-6z",
  camera: "M4 8h3l1.6-2.5h6.8L17 8h3v11H4z",
  trend: "M4 16.5 9.5 11l3.5 3.5L20 7.5M15 7.5h5v5",
  rematch: "M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5",
};
const Target = ({ size = 14, color }: { size?: number; color: string }) => (
  <Icon size={size} color={color}>
    <Circle cx={12} cy={12} r={8} />
    <Circle cx={12} cy={12} r={3.2} />
  </Icon>
);
const People = ({ color }: { color: string }) => (
  <Icon color={color}>
    <Circle cx={9} cy={8.5} r={3.2} />
    <Path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M16 5.3a3.2 3.2 0 0 1 0 6.2M18.2 14.8c1.6.7 2.6 2.2 2.8 4.7" />
  </Icon>
);
const Games = ({ size = 14, color }: { size?: number; color: string }) => (
  <Icon size={size} color={color}>
    <Circle cx={12} cy={12} r={8.5} />
    <Path d={I.plus} />
  </Icon>
);

function Avatar({ name, overlap }: { name: string; overlap?: boolean }) {
  return (
    <View style={[styles.av, { backgroundColor: avColor(name) }, overlap && { marginLeft: -8 }]}>
      <Text style={styles.avText}>{initials(name)}</Text>
    </View>
  );
}

function Chip({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.chip}>
      {icon}
      <Text style={styles.chipText}>{label}</Text>
    </View>
  );
}

/** Fire and (for games) rematch, as 40 px pills. */
function Reactions({ gameId, initial, rematch }: { gameId: string; initial: ReactionTally[]; rematch?: () => void }) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const [tally, setTally] = useState(initial);
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const fire = tally.find((r) => r.reaction === "fire") ?? { reaction: "fire" as const, count: 0, reactedByMe: false };
  async function toggle() {
    if (!reduced) pop.set(withSequence(withTiming(1.25, { duration: 120 }), withTiming(1, { duration: 130 })));
    void Haptics.selectionAsync().catch(() => {});
    const base = tally.some((r) => r.reaction === "fire") ? tally : [...tally, { reaction: "fire" as const, count: 0, reactedByMe: false }];
    setTally(base.map((r) => (r.reaction === "fire" ? { ...r, reactedByMe: !r.reactedByMe, count: r.count + (r.reactedByMe ? -1 : 1) } : r)));
    const res = await api<{ reactions: ReactionTally[] }>(`/games/${gameId}/reactions`, { method: "POST", body: { reaction: "fire" } }).catch(() => null);
    setTally(res ? res.reactions : initial);
  }
  return (
    <View style={styles.reactions}>
      <PressableScale onPress={() => void toggle()} accessibilityRole="button" accessibilityLabel={format(t.feed2.fire, { n: fire.count })} accessibilityState={{ selected: fire.reactedByMe }} style={[styles.react, { backgroundColor: FLAME_BG }]}>
        <Animated.View style={popStyle}>
          <Icon d={I.flameFill} size={18} color={STREAK} fill />
        </Animated.View>
        <Text style={[styles.reactText, { color: STREAK }]}>{fire.count}</Text>
      </PressableScale>
      {rematch && (
        <PressableScale onPress={rematch} accessibilityRole="button" style={[styles.react, { marginLeft: "auto", backgroundColor: goldA(0.1) }]}>
          <Icon d={I.rematch} size={16} color={colors.gold} sw={2.8} />
          <Text style={[styles.reactText, { color: colors.gold }]}>{t.feed2.rematch}</Text>
        </PressableScale>
      )}
    </View>
  );
}

export function Feed({
  data,
  sessions,
  players,
  onNight,
  crewId,
}: {
  data: CrewFeed;
  sessions: SessionInsight[];
  players: PlayerInsight[];
  onNight: (night: string) => void;
  crewId: string;
}) {
  const { t, locale } = useT();
  const F = t.feed2;
  const [now] = useState(() => Date.now());
  const lang = intlLocale(locale);
  const night = data.nights[0];
  const session = night ? sessions.find((s) => s.night === night.night) : undefined;
  const dateOf = (n: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...o, timeZone: "UTC" }).format(new Date(`${n}T12:00:00Z`));
  const today = new Date(now - 6 * 3600e3).toISOString().slice(0, 10);
  const yesterday = new Date(now - 30 * 3600e3).toISOString().slice(0, 10);
  const title = !night ? "" : night.night === today ? F.tonight : night.night === yesterday ? F.lastNight : dateOf(night.night, { weekday: "long", day: "numeric", month: "long" });
  const time = (iso: string) => new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const byId = new Map(data.games.map((g) => [g.id, g]));
  const recTitle: Record<RecordKind, string> = { streak: F.recStreak, mamaGame: F.recMamaGame, mamaLeader: F.recMamaLeader, kruipLeader: F.recKruipLeader };
  const records: CrewRecord[] = night ? data.records.filter((r) => new Date(new Date(r.at).getTime() - 6 * 3600e3).toISOString().slice(0, 10) === night.night) : [];
  const hl = night?.highlight ?? null;
  const upsetId = hl && hl.kind === "upset" ? hl.gameId : null;

  // The night's games, the highlight's own game first.
  const nightGames: { id: string; winners: string; losers: string; mama: number; gain: number; reactions: ReactionTally[]; commentCount: number }[] = [];
  if (hl && hl.gameId && (hl.kind === "upset" || hl.kind === "streak")) {
    nightGames.push({ id: hl.gameId, winners: hl.winners, losers: hl.kind === "upset" ? hl.losers : "", mama: byId.get(hl.gameId)?.mama ?? 0, gain: hl.gain, reactions: hl.reactions ?? [], commentCount: hl.commentCount ?? 0 });
  }
  for (const g of night?.games ?? []) nightGames.push(g);

  const highlights: { key: string; tone: "streak" | "gold" | "red"; label: string; text: string; onPress: () => void }[] = [];
  if (hl && hl.kind === "upset") highlights.push({ key: "upset", tone: "streak", label: F.surprise, text: format(F.beat, { a: hl.winners, b: hl.losers }), onPress: () => router.push({ pathname: "/game/[id]", params: { id: hl.gameId } }) });
  if (hl && hl.kind === "streak") highlights.push({ key: "streak", tone: "streak", label: F.surprise, text: format(F.streakBroken, { a: hl.winners, b: hl.broken }), onPress: () => router.push({ pathname: "/game/[id]", params: { id: hl.gameId } }) });
  for (const r of records) highlights.push({ key: `rec-${r.kind}`, tone: "gold", label: F.newRecord, text: `${first(r.name ?? "")} · ${r.value} ${recTitle[r.kind]}`, onPress: () => router.push({ pathname: "/game/[id]", params: { id: r.gameId } }) });
  if (session?.mamaKings) highlights.push({ key: "mama", tone: "red", label: F.mamaKing, text: format(F.mamaKingLine, { name: session.mamaKings.names.map(first).join(" & "), n: session.mamaKings.count }), onPress: () => onNight(night!.night) });

  const rematch = (g: FeedGame | undefined) =>
    g && g.teams.every((x) => x.playerIds?.length) ? () => router.navigate({ pathname: "/log", params: { teams: g.teams.flatMap((x) => x.playerIds).join(",") } }) : undefined;

  if (!night && data.older.length === 0) {
    // Design: EmptyFeed.
    return (
      <EmptyState
        icon={
          <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5.5 1-8.5Z" />
          </Svg>
        }
        title={t.empty2.feedTitle}
        body={t.empty2.feedBody}
        cta={t.empty2.logGame}
        onCta={() => router.navigate("/log")}
        second={t.empty2.invitePlayers}
        onSecond={() => router.push({ pathname: "/crews/[id]/invite", params: { id: crewId } })}
      />
    );
  }

  const earlier = [...data.nights.slice(1).map((n) => ({ night: n.night, session: n.session })), ...data.older];

  return (
    <View style={{ gap: 14 }}>
      {night && (
        <>
          <View style={styles.headRow}>
            <Text style={styles.h2}>{title}</Text>
            <Text style={styles.muted}>{dateOf(night.night, { weekday: "short", day: "numeric", month: "short" })}</Text>
          </View>

          {highlights.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>
              {highlights.map((h) => {
                const c = h.tone === "streak" ? STREAK : h.tone === "gold" ? colors.gold : colors.red;
                const bg = h.tone === "streak" ? FLAME_BG : h.tone === "gold" ? goldA(0.1) : DOWN_BG;
                return (
                  <PressableScale key={h.key} onPress={h.onPress} accessibilityRole="button" style={[styles.hlCard, h.tone === "streak" && { borderColor: STREAK }]}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <View style={[styles.hlIcon, { backgroundColor: bg }]}>{h.tone === "streak" ? <Icon d={I.flame} color={c} /> : h.tone === "gold" ? <Icon d={I.cup} color={c} /> : <Target color={c} />}</View>
                      <Text style={styles.hlLabel}>{h.label}</Text>
                    </View>
                    <Text numberOfLines={2} style={styles.hlText}>
                      {h.text}
                    </Text>
                  </PressableScale>
                );
              })}
            </ScrollView>
          )}

          {night.session && (
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              <Chip icon={<Games color={colors.muted} />} label={night.session.games === 1 ? F.gameOne : format(F.gamesN, { n: night.session.games })} />
              <Chip icon={<People color={colors.muted} />} label={format(F.playersN, { n: night.session.players })} />
              {night.session.mvp && <Chip icon={<Icon d={I.cup} color={colors.muted} />} label={format(F.mvp, { name: first(night.session.mvp.name) })} />}
            </View>
          )}

          {nightGames.map((g) => {
            const full = byId.get(g.id);
            return (
              <View key={g.id} style={styles.card}>
                <Pressable onPress={() => router.push({ pathname: "/game/[id]", params: { id: g.id } })} style={{ gap: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flexDirection: "row" }}>
                      {g.winners.split(" & ").map((n, i) => (
                        <Avatar key={n + i} name={n} overlap={i > 0} />
                      ))}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={styles.name}>
                        {g.winners}
                      </Text>
                      {full && <Text style={styles.muted}>{format(F.wonAt, { time: time(full.playedAt) })}</Text>}
                    </View>
                    {g.gain > 0 && (
                      <View style={[styles.delta, { backgroundColor: UP_BG }]}>
                        <Text style={[styles.deltaText, { color: colors.mint }]}>{`+${g.gain}`}</Text>
                      </View>
                    )}
                  </View>
                  {g.losers ? (
                    <View style={styles.against}>
                      <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.soft }}>
                        {format(F.against, { b: g.losers })}
                      </Text>
                      {g.gain > 0 && <Text style={[styles.deltaText, { color: colors.red }]}>{`−${g.gain}`}</Text>}
                    </View>
                  ) : null}
                  {full?.photoPath && (
                    <View style={styles.photo}>
                      <Image source={{ uri: apiUrl(full.photoPath), headers: authHeaders() }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={F.matPhoto} />
                      <View style={styles.photoTag}>
                        <Icon d={I.camera} size={13} color="#ffffff" />
                        <Text style={{ fontFamily: fonts.body, fontSize: 12, color: "#ffffff" }}>{F.matPhoto}</Text>
                      </View>
                    </View>
                  )}
                  {(g.mama > 0 || g.id === upsetId) && (
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {g.mama > 0 && <Chip icon={<Target color={colors.muted} />} label={g.mama === 1 ? F.mamaOne : format(F.mamasN, { n: g.mama })} />}
                      {g.id === upsetId && <Chip icon={<Icon d={I.bolt} color={colors.muted} />} label={F.surprise} />}
                    </View>
                  )}
                </Pressable>
                <Reactions gameId={g.id} initial={g.reactions} rematch={rematch(full)} />
              </View>
            );
          })}

          {session && (session.mvp || session.mamaKings) && (
            <View style={{ flexDirection: "row", gap: 10 }}>
              {session.mvp && (
                <PressableScale onPress={() => onNight(night.night)} accessibilityRole="button" style={styles.tile}>
                  <View style={styles.tileHead}>
                    <View style={[styles.tileIcon, { backgroundColor: goldA(0.1) }]}>
                      <Icon d={I.cup} size={16} color={colors.gold} />
                    </View>
                    <Text style={styles.muted}>{F.mvpLabel}</Text>
                  </View>
                  <Text style={styles.name}>{first(session.mvp.name)}</Text>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                    <Text style={styles.big}>{session.mvp.wins}</Text>
                    <Text style={styles.muted}>{format(session.mvp.wins === 1 ? F.winsOne : F.winsElo, { d: `${session.mvp.eloDelta >= 0 ? "+" : "−"}${Math.abs(session.mvp.eloDelta)}` })}</Text>
                  </View>
                </PressableScale>
              )}
              {session.mamaKings && (
                <PressableScale onPress={() => onNight(night.night)} accessibilityRole="button" style={styles.tile}>
                  <View style={styles.tileHead}>
                    <View style={[styles.tileIcon, { backgroundColor: DOWN_BG }]}>
                      <Target size={16} color={colors.red} />
                    </View>
                    <Text style={styles.muted}>{F.mamaKing}</Text>
                  </View>
                  <Text numberOfLines={1} style={styles.name}>
                    {session.mamaKings.names.map(first).join(" & ")}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                    <Text style={[styles.big, { color: colors.red }]}>{session.mamaKings.count}</Text>
                    <Text style={styles.muted}>{F.mamasTonight}</Text>
                  </View>
                </PressableScale>
              )}
            </View>
          )}

          {records.map((r) => (
            <View key={`${r.kind}-${r.at}`} style={styles.card}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Avatar name={r.name ?? "?"} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{first(r.name ?? "")}</Text>
                  <Text style={styles.muted}>{F.setRecord}</Text>
                </View>
                <View style={[styles.tileIcon, { backgroundColor: goldA(0.1) }]}>
                  <Icon d={I.cup} size={16} color={colors.gold} />
                </View>
              </View>
              <View style={styles.recordBox}>
                <Text style={styles.recordN}>{r.value}</Text>
                <View style={{ gap: 2 }}>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream }}>{recTitle[r.kind]}</Text>
                  <Text style={styles.muted}>{r.previous > 0 ? format(F.oldRecord, { name: first(r.previousName ?? ""), n: r.previous }) : F.firstRecord}</Text>
                </View>
              </View>
            </View>
          ))}
        </>
      )}

      {data.movers.length > 0 && (
        <View style={styles.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={[styles.tileIcon, { backgroundColor: UP_BG }]}>
              <Icon d={I.trend} size={16} color={colors.mint} />
            </View>
            <Text style={[styles.name, { flex: 1 }]}>{F.thisWeek}</Text>
            <Pressable onPress={() => router.navigate({ pathname: "/crew", params: { section: "board", at: String(Date.now()) } })} hitSlop={10}>
              <Text style={styles.link}>{F.leaderboard}</Text>
            </Pressable>
          </View>
          {data.movers.slice(0, 5).map((m) => {
            const p = players.find((x) => x.userId === m.userId);
            const up = m.move > 0;
            const hist = (p?.eloHistory ?? []).slice(-6).map((h) => h.elo);
            const lo = Math.min(...hist);
            const hi = Math.max(...hist);
            const pts = hist.map((v, i) => `${(i / Math.max(1, hist.length - 1)) * 60},${18 - ((v - lo) / (hi - lo || 1)) * 16}`).join(" ");
            const c = up ? colors.mint : colors.red;
            return (
              <Pressable key={m.userId} onPress={() => router.push({ pathname: "/player/[id]", params: { id: m.userId } })} style={styles.mover}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream }}>{first(m.name)}</Text>
                  {p && <Text style={styles.muted}>{format(F.eloN, { n: p.elo })}</Text>}
                </View>
                {hist.length > 1 && (
                  <Svg width={60} height={20} viewBox="0 0 60 20">
                    <Polyline points={pts} fill="none" stroke={c} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
                  </Svg>
                )}
                <View style={[styles.place, { backgroundColor: up ? UP_BG : DOWN_BG }]}>
                  <Svg width={8} height={8} viewBox="0 0 10 10">
                    <Path d={up ? "M5 1.5 9 8.5H1z" : "M5 8.5 1 1.5h8z"} fill={c} />
                  </Svg>
                  <Text style={[styles.deltaText, { fontSize: 12, color: c }]}>{Math.abs(m.move)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {earlier.length > 0 && (
        <>
          <View style={[styles.headRow, { paddingTop: 6 }]}>
            <Text style={styles.h2}>{F.earlier}</Text>
            <Pressable onPress={() => onNight(earlier[0].night)} hitSlop={10}>
              <Text style={styles.link}>{F.sessions}</Text>
            </Pressable>
          </View>
          {earlier.map((o) => (
            <PressableScale key={o.night} onPress={() => onNight(o.night)} accessibilityRole="button" style={styles.older}>
              <View style={styles.dateTile}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted }}>{dateOf(o.night, { month: "short" }).replace(".", "").toUpperCase()}</Text>
                <Text style={{ fontFamily: fonts.display, fontSize: 19, color: colors.cream }}>{dateOf(o.night, { day: "numeric" })}</Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream }}>{format(F.night, { day: dateOf(o.night, { weekday: "long" }).replace(/^\w/, (x) => x.toUpperCase()) })}</Text>
                {o.session && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Games size={12} color={colors.muted} />
                      <Text style={styles.muted}>{o.session.games === 1 ? F.gameOne : format(F.gamesN, { n: o.session.games })}</Text>
                    </View>
                    {o.session.mvp && (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <Icon d={I.cup} size={12} color={colors.muted} />
                        <Text style={styles.muted}>{format(F.mvp, { name: first(o.session.mvp.name) })}</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            </PressableScale>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  h2: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.cream },
  muted: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  link: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.gold },
  hlCard: { width: 168, height: 96, padding: 12, borderRadius: 16, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, justifyContent: "space-between" },
  hlIcon: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  hlLabel: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  hlText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 17, color: colors.soft },
  chip: { height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontFamily: fonts.body, fontSize: 13, color: colors.soft },
  card: { gap: 12, padding: 14, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  av: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.deep },
  avText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.soft },
  name: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  delta: { height: 24, paddingHorizontal: 8, borderRadius: 8, justifyContent: "center" },
  deltaText: { fontFamily: fonts.bodyBold, fontSize: 13 },
  against: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surface },
  photo: { height: 150, borderRadius: 12, overflow: "hidden", backgroundColor: colors.raised, justifyContent: "flex-end", padding: 10 },
  photoTag: { alignSelf: "flex-start", height: 24, paddingHorizontal: 8, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.55)", flexDirection: "row", alignItems: "center", gap: 5 },
  reactions: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  react: { height: 40, paddingHorizontal: 14, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 7 },
  reactText: { fontFamily: fonts.bodyBold, fontSize: 15 },
  tile: { flex: 1, gap: 10, padding: 14, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  tileHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tileIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  big: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, color: colors.cream },
  recordBox: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 12, backgroundColor: goldA(0.1) },
  recordN: { fontFamily: fonts.display, fontSize: 48, lineHeight: 48, color: colors.gold },
  mover: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 },
  place: { minWidth: 36, height: 22, paddingHorizontal: 7, borderRadius: 7, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 },
  older: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  dateTile: { width: 42, height: 42, borderRadius: 11, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" },
});
