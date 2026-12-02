/**
 * Profile
 *
 * A player's profile, built to the design (Me / profiel, tweak "me" or
 * other player): header (yours: title "Me" with the settings gear; someone
 * else's: back, their name), avatar with name, "Playing since" and the
 * rank in the crew; on your own profile with 2+ crews the scope chips
 * (Overall · each crew): Overall sums everything over your crews, shows
 * "<n> crews" instead of the rank, Crews instead of Elo in the second strip
 * and the card "Elo per crew" (tap = pick that crew; same order as the
 * crew list, favourites first with a star); two stat strips (games, W–L, win %, mama · Elo this
 * month, best streak, best partner); on someone else's profile "You vs …"
 * with Compare (opens Stats with them compared); nemesis and favourite
 * victim with their last five; on yours the head-to-head card (step
 * through opponents, most played first, or pick one from a sheet with
 * search), the Wrapped card and the achievements rows (badges unlocked →
 * Achievements, badge points and rank in the crew → its leaderboard).
 *
 * Exports: Profile
 * Data: a PlayerProfile from GET /api/v1/players/{id}?crewId=&scope=all (fetched by the caller).
 */
import { intlLocale } from "@/lib/i18n";
import { useMemo, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import type { PlayerProfile, Rival, WrappedRef } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { BottomSheet, ListOption } from "@/components/BottomSheet";
import { colors, fonts, isBeertoss } from "@/theme";
import { useTourTarget } from "@/lib/tour";
import { useCrew } from "@/lib/crew";
import { FavStar } from "@/components/FavStar";

const initials = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

/** The design's per-theme Wrapped card colours. */
const WRAPPED_BG: [string, string] = isBeertoss ? ["#0f3a55", "#15202a"] : ["#3a2a12", "#1d2224"];

/** The design's "linear-gradient(<angle>, <color @ opacity>, transparent <stop>)" over a card.
 * react-native-svg drops the alpha of rgba() stop colours, so colour and opacity go separately. */
function Gradient({ color, opacity = 1, to, angle = "160", stop = 0.7 }: { color: string; opacity?: number; to?: string; angle?: "160" | "135"; stop?: number }) {
  // Drawn in measured pixels (not %) so it always covers the whole card.
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const id = `g${color.replace(/[^a-z0-9]/gi, "")}${(to ?? "").replace(/[^a-z0-9]/gi, "")}${angle}${Math.round(opacity * 100)}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient
              id={id}
              gradientUnits="userSpaceOnUse"
              {...(angle === "135" ? { x1: 0, y1: 0, x2: size.w, y2: size.h } : { x1: size.w * 0.33, y1: 0, x2: size.w * 0.67, y2: size.h })}
            >
              <Stop offset="0" stopColor={color} stopOpacity={opacity} />
              <Stop offset={String(stop)} stopColor={to ?? color} stopOpacity={to ? 1 : 0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}

function RoundButton({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={styles.round}>
      {children}
    </Pressable>
  );
}

const Back = () => (
  <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M15 6l-6 6 6 6" />
  </Svg>
);
const Next = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M9 6l6 6-6 6" />
  </Svg>
);
const Prev = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M15 6l-6 6 6 6" />
  </Svg>
);
const Gear = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={12} cy={12} r={3} />
    <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Svg>
);
const Chevron = () => (
  <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={colors.dimmer} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m9 6 6 6-6 6" />
  </Svg>
);

function Dots({ list, w = 14, h = 6 }: { list: ("W" | "L")[]; w?: number; h?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 3 }}>
      {list.map((r, i) => (
        <View key={i} style={{ width: w, height: h, borderRadius: 3, backgroundColor: r === "W" ? colors.mint : colors.loss }} />
      ))}
    </View>
  );
}

function Strip({ cells }: { cells: { k: string; v: string | number; tone?: string; s?: string }[] }) {
  return (
    <View style={styles.strip}>
      {cells.map((c, i) => (
        <View key={c.k} style={[styles.cell, i > 0 && styles.cellLine]}>
          <Text style={styles.cellKey} numberOfLines={1}>
            {c.k}
          </Text>
          <Text style={[styles.cellVal, c.tone ? { color: c.tone } : null]} numberOfLines={1}>
            {c.v}
          </Text>
          {c.s ? (
            <Text style={styles.cellSub} numberOfLines={1}>
              {c.s}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

type Scope = { value: string; crews: { id: string; name: string }[]; onChange: (v: string) => void };

export function Profile({ data, onBack, scope }: { data: PlayerProfile; onBack?: () => void; scope?: Scope }) {
  const { t, locale } = useT();
  const m = t.me3;
  const { player, stats, crew, extras, badges } = data;
  const tourHead = useTourTarget("me");
  const me = player.isSelf;
  const ov = scope?.value === "all" ? (data.overall ?? null) : null;
  const { isFav } = useCrew();
  // Elo per crew in the crew list's order (favourites first), crews the list doesn't know last.
  const order = scope?.crews.map((c) => c.id) ?? [];
  const eloRows = ov ? [...ov.eloByCrew].sort((a, b) => (order.indexOf(a.crewId) + 1 || 999) - (order.indexOf(b.crewId) + 1 || 999)) : [];
  const name = (player.name ?? t.more.player).trim().split(/\s+/)[0];
  const loc = intlLocale(locale);
  const since = extras?.since ? new Intl.DateTimeFormat(loc, { month: "short", year: "numeric" }).format(new Date(extras.since)) : null;
  const who = me ? m.you : name;
  const [h2h, setH2h] = useState(0);
  const [now] = useState(() => Date.now());
  const [pick, setPick] = useState(false);
  const [q, setQ] = useState("");
  const rivals = useMemo(() => extras?.rivals ?? [], [extras]);
  const hi = Math.min(h2h, Math.max(0, rivals.length - 1));
  const cur: Rival | undefined = rivals[hi];
  const list = useMemo(() => rivals.map((r, i) => ({ r, i })).filter(({ r }) => !q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase())), [rivals, q]);

  // Overall: summed over your crews; else the selected crew.
  const sum = ov ?? stats;
  const top = [
    { k: m.games, v: sum?.games ?? 0 },
    { k: m.wl, v: `${sum?.wins ?? 0}–${sum?.losses ?? 0}` },
    { k: m.winPct, v: `${sum?.winPct ?? 0}%`, tone: colors.gold },
    { k: m.mama, v: sum?.mama ?? 0, tone: colors.red },
  ];
  const second = [
    ov ? { k: m.crews, v: ov.crews } : { k: m.elo, v: stats?.elo ?? 1000, s: extras ? format(m.eloMonth, { d: `${extras.eloMonth >= 0 ? "+" : ""}${extras.eloMonth}` }) : undefined },
    { k: m.bestStreak, v: sum?.bestWinStreak ?? 0, s: format(m.now, { n: sum?.streak?.kind === "W" ? sum.streak.n : 0 }) },
    { k: m.bestPartner, v: extras?.bestPartner?.name ?? "—", s: extras?.bestPartner ? format(m.together, { w: extras.bestPartner.w, l: extras.bestPartner.l }) : undefined },
  ];

  const wr = data.wrapped;
  const openWrapped = (ref: WrappedRef, preview = false) =>
    router.push({ pathname: "/wrapped", params: { edition: ref.edition, year: String(ref.year), crewId: crew?.id ?? "", ...(preview ? { preview: "1" } : {}) } });
  // Development builds: preview this year's editions before they open (the API allows it outside production).
  const previews: WrappedRef[] = __DEV__ ? [{ edition: "xmas", year: wr?.next?.year ?? new Date().getFullYear() }, { edition: "year", year: new Date().getFullYear() }] : [];
  const daysTo = wr?.next ? Math.max(0, Math.ceil((new Date(wr.next.opensAt).getTime() - now) / 86_400_000)) : 0;
  const latest = wr?.open[0];
  const showWrapped = me && wr && (wr.next || latest || previews.length > 0);
  const wrappedTitle = wr?.next || latest?.edition === "xmas" ? m.xmasTitle : format(m.yearTitle, { y: latest?.year ?? "" });
  const editionLabel = (r: WrappedRef) => (r.edition === "xmas" ? format(m.xmasChip, { y: r.year }) : format(m.yearChip, { y: r.year }));

  return (
    <View style={{ gap: 12 }}>
      <View {...(me ? tourHead : {})} style={{ gap: 12 }}>
        <View style={styles.header}>
          {me ? (
            <View style={{ width: 36 }} />
          ) : (
            <RoundButton onPress={onBack ?? (() => router.back())} label={t.common.back}>
              <Back />
            </RoundButton>
          )}
          <Text style={styles.headTitle} numberOfLines={1}>
            {me ? m.title : name}
          </Text>
          {me ? (
            <RoundButton onPress={() => router.push("/settings")} label={t.settings.title}>
              <Gear />
            </RoundButton>
          ) : (
            <View style={{ width: 36 }} />
          )}
        </View>

        <View style={styles.idRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(player.name ?? "?")}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            {since && <Text style={styles.muted13}>{format(m.since, { d: since })}</Text>}
          </View>
          {ov ? (
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.rank}>{ov.crews}</Text>
              <Text style={[styles.muted12, { marginTop: 4 }]}>{m.crewsLower}</Text>
            </View>
          ) : crew && stats && stats.games > 0 && (
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.rank}>{`#${stats.rank}`}</Text>
              <Text style={[styles.muted12, { marginTop: 4 }]} numberOfLines={1}>
                {format(m.inCrew, { crew: crew.name })}
              </Text>
            </View>
          )}
        </View>
      </View>

      {scope && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={m.statsScopeA11y} contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}>
          {[{ id: "all", name: m.overall }, ...scope.crews].map((c) => {
            const on = c.id === scope.value;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                hitSlop={{ top: 5, bottom: 5 }}
                onPress={() => scope.onChange(c.id)}
                style={[styles.scope, on && { backgroundColor: colors.fill }]}
              >
                {c.id !== "all" && isFav(c.id) && <FavStar on size={12} color={on ? colors.onFill : colors.soft} />}
                <Text style={[styles.scopeText, on && { color: colors.onFill }]}>{c.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <Strip cells={top} />
      <Strip cells={second} />

      {ov && ov.eloByCrew.length > 0 && (
        <View style={styles.eloCard}>
          <View style={{ flexDirection: "row", alignItems: "baseline", paddingBottom: 6 }}>
            <Text style={styles.cellKey}>{m.eloPerCrew}</Text>
            <Text style={[styles.muted12, { marginLeft: "auto", color: colors.dimmer }]}>{m.eloPerCrewHint}</Text>
          </View>
          {eloRows.map((e) => (
            <Pressable key={e.crewId} onPress={() => scope?.onChange(e.crewId)} accessibilityRole="button" style={styles.eloRow}>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  {isFav(e.crewId) && <FavStar on size={13} />}
                  <Text style={[styles.eloName, { flexShrink: 1 }]} numberOfLines={1}>
                    {e.name}
                  </Text>
                </View>
                <Text style={styles.muted12}>{format(m.crewRankLine, { r: e.rank, n: e.ranked, g: e.games })}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.eloVal}>{e.elo}</Text>
                <Text style={[styles.muted12, { marginTop: 3, color: e.eloMonth >= 0 ? colors.mint : colors.red }]}>
                  {format(m.eloMonth, { d: `${e.eloMonth >= 0 ? "+" : "−"}${Math.abs(e.eloMonth)}` })}
                </Text>
              </View>
              <Chevron />
            </Pressable>
          ))}
        </View>
      )}

      {!me && extras?.vsViewer && (
        <View style={styles.vsCard}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.cellKey}>{format(m.youVs, { name })}</Text>
            <Text style={styles.vsScore}>{`${extras.vsViewer.w}–${extras.vsViewer.l}`}</Text>
            <Text style={styles.muted12}>{format(m.duo, { w: extras.vsViewer.together.w, l: extras.vsViewer.together.l })}</Text>
          </View>
          <Pressable onPress={() => router.navigate({ pathname: "/stats", params: { cmp: player.id, at: String(Date.now()) } })} accessibilityRole="button" hitSlop={{ top: 2, bottom: 2 }} style={styles.fillBtn}>
            <Text style={styles.fillText}>{m.compare}</Text>
          </Pressable>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={styles.duel}>
          <Gradient color={colors.red} opacity={0.18} />
          <Text style={[styles.cellKey, { color: colors.red }]}>{m.nemesis}</Text>
          <Text style={styles.duelName} numberOfLines={1}>
            {extras?.nemesis?.name ?? "—"}
          </Text>
          <Text style={styles.muted12}>{extras?.nemesis ? format(m.beat, { who, l: extras.nemesis.l, n: extras.nemesis.n }) : m.nobodyYet}</Text>
          {extras?.nemesis && <Dots list={extras.nemesis.last5} />}
        </View>
        <View style={styles.duel}>
          <Gradient color={colors.mint} opacity={0.16} />
          <Text style={[styles.cellKey, { color: colors.mint }]}>{m.victim}</Text>
          <Text style={styles.duelName} numberOfLines={1}>
            {extras?.victim?.name ?? "—"}
          </Text>
          <Text style={styles.muted12}>{extras?.victim ? format(m.won, { who, w: extras.victim.w, n: extras.victim.n }) : m.nobodyYet}</Text>
          {extras?.victim && <Dots list={extras.victim.last5} />}
        </View>
      </View>

      {me && cur && (
        <View style={styles.h2h}>
          <View style={{ flexDirection: "row", alignItems: "baseline" }}>
            <Text style={styles.cellKey}>{m.h2h}</Text>
            <Text style={[styles.muted12, { marginLeft: "auto", color: colors.dimmer }]}>{format(m.h2hPos, { i: hi + 1, n: rivals.length })}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <RoundButton onPress={() => setH2h((hi - 1 + rivals.length) % rivals.length)} label={m.prev}>
              <Prev />
            </RoundButton>
            <Pressable onPress={() => setPick(true)} accessibilityRole="button" hitSlop={{ top: 4, bottom: 4 }} style={styles.oppPill}>
              <Text style={styles.oppText} numberOfLines={1}>{`vs ${cur.name} ▾`}</Text>
            </Pressable>
            <RoundButton onPress={() => setH2h((hi + 1) % rivals.length)} label={m.next}>
              <Next />
            </RoundButton>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.muted13}>{m.you}</Text>
              <Text style={[styles.h2hNum, { color: cur.w >= cur.l ? colors.cream : colors.muted }]}>{cur.w}</Text>
            </View>
            <Text style={[styles.muted13, { color: colors.dimmer }]}>{format(m.nGames, { n: cur.n })}</Text>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text style={styles.muted13} numberOfLines={1}>
                {cur.name}
              </Text>
              <Text style={[styles.h2hNum, { color: cur.l > cur.w ? colors.cream : colors.muted }]}>{cur.l}</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", gap: 2, marginTop: -6 }}>
            <View style={{ width: `${Math.round((cur.w / Math.max(1, cur.n)) * 100)}%`, backgroundColor: colors.gold }} />
            <View style={{ flex: 1, backgroundColor: colors.soft, opacity: 0.5 }} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={styles.muted12}>{m.last5}</Text>
            <Dots list={cur.last5} w={10} h={10} />
            <Text style={[styles.muted12, { marginLeft: "auto" }]} numberOfLines={1}>
              {format(m.mamas, { a: cur.mamaMe, name: cur.name, b: cur.mamaThem })}
            </Text>
          </View>
        </View>
      )}

      {showWrapped && (
        <Pressable onPress={() => latest && !wr!.next && openWrapped(latest)} accessibilityRole="button" style={styles.wrapped}>
          <Gradient color={WRAPPED_BG[0]} to={WRAPPED_BG[1]} angle="135" stop={1} />
          <Svg width={120} height={120} viewBox="0 0 120 120" style={{ position: "absolute", right: -24, top: -20, opacity: 0.22 }}>
            <Circle cx={60} cy={60} r={50} fill="none" stroke="#f6f1e6" strokeWidth={10} />
            <Circle cx={60} cy={60} r={24} fill="#f6f1e6" />
          </Svg>
          <Text style={[styles.cellKey, { color: "#f6f1e6", opacity: 0.75 }]}>{m.wrapped}</Text>
          <Text style={styles.wrappedTitle}>{wrappedTitle}</Text>
          <Text style={styles.wrappedSub}>{wr!.next ? format(m.readyOn, { n: daysTo }) : m.watchNow}</Text>
          {(wr!.open.length > 0 || previews.length > 0) && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
              {wr!.open.slice(0, 4).map((r) => (
                <Pressable key={`${r.edition}${r.year}`} onPress={() => openWrapped(r)} hitSlop={4} style={styles.wrappedChip}>
                  <Text style={styles.wrappedChipText}>{editionLabel(r)}</Text>
                </Pressable>
              ))}
              {previews.map((r) => (
                <Pressable key={`p${r.edition}${r.year}`} onPress={() => openWrapped(r, true)} hitSlop={4} style={[styles.wrappedChip, { borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.4)" }]}>
                  <Text style={styles.wrappedChipText}>{`${editionLabel(r)} · preview`}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </Pressable>
      )}

      {badges && crew && (
        <>
          <Text style={styles.section}>{m.achievements}</Text>
          <View style={styles.rows}>
            <Pressable
              onPress={() => router.push({ pathname: "/achievements", params: badges.perCrew ? { userId: player.id, scope: "all" } : { userId: player.id, crewId: crew.id } })}
              style={[styles.row, { borderBottomWidth: 1 }]}
            >
              <View style={styles.rowIcon}>
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.soft} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M8 4h8v5a4 4 0 0 1-8 0z" />
                  <Path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
                  <Path d="M12 13v4M8.5 20h7" />
                </Svg>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.rowText}>{me ? m.yourAch : format(m.theirAch, { name })}</Text>
                <View style={{ width: 140, height: 3, borderRadius: 2, backgroundColor: colors.chip }}>
                  <View style={{ width: `${Math.round((badges.got / badges.total) * 100)}%`, height: 3, borderRadius: 2, backgroundColor: colors.gold }} />
                </View>
              </View>
              <Text style={styles.rowValue}>{`${badges.got} / ${badges.total}`}</Text>
              <Chevron />
            </Pressable>
            <Pressable onPress={() => router.push({ pathname: "/achievements", params: { userId: player.id, crewId: crew.id, tab: "board" } })} style={styles.row}>
              <View style={styles.rowIcon}>
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.soft} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
                </Svg>
              </View>
              <Text style={[styles.rowText, { flex: 1 }]}>{m.badgePoints}</Text>
              <Text style={styles.rowValue}>{badges.perCrew ? m.perCrew : format(m.pointsRank, { p: badges.points, r: badges.rank })}</Text>
              <Chevron />
            </Pressable>
          </View>
        </>
      )}

      <BottomSheet open={pick} onClose={() => setPick(false)} title={m.h2hWith}>
        <TextInput value={q} onChangeText={setQ} placeholder={m.search} placeholderTextColor={colors.dim} accessibilityLabel={m.search} style={styles.search} />
        <View>
          {list.map(({ r, i }) => (
            <ListOption
              key={r.userId}
              label={r.name}
              meta={`${r.w}–${r.l}`}
              on={i === hi}
              onPress={() => {
                setH2h(i);
                setPick(false);
                setQ("");
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 44, flexDirection: "row", alignItems: "center", gap: 10 },
  headTitle: { flex: 1, textAlign: "center", fontFamily: fonts.display, fontSize: 22, lineHeight: 24, letterSpacing: 0.4, color: colors.cream, textTransform: "uppercase" },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  idRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 4, paddingTop: 4, paddingBottom: 6 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.bodySemi, fontSize: 22, color: colors.soft },
  name: { fontFamily: fonts.bodyBold, fontSize: 24, color: colors.cream },
  rank: { fontFamily: fonts.headBold, fontSize: 34, lineHeight: 36, color: colors.gold },
  muted12: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  muted13: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  strip: { flexDirection: "row", borderRadius: 20, backgroundColor: colors.raised, paddingVertical: 14 },
  cell: { flex: 1, minWidth: 0, gap: 6, paddingHorizontal: 10 },
  cellLine: { borderLeftWidth: 1, borderLeftColor: colors.line },
  cellKey: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 0.9, textTransform: "uppercase", color: colors.muted },
  cellVal: { fontFamily: fonts.headBold, fontSize: 22, lineHeight: 24, color: colors.cream, fontVariant: ["tabular-nums"] },
  cellSub: { fontFamily: fonts.body, fontSize: 12, color: colors.dimmer },
  vsCard: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 20, backgroundColor: colors.raised },
  vsScore: { fontFamily: fonts.headBold, fontSize: 26, lineHeight: 28, color: colors.cream },
  fillBtn: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.gold, justifyContent: "center" },
  fillText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  duel: { flex: 1, gap: 8, padding: 14, borderRadius: 20, overflow: "hidden", backgroundColor: colors.raised },
  duelName: { fontFamily: fonts.bodyBold, fontSize: 22, lineHeight: 24, color: colors.cream },
  h2h: { gap: 14, padding: 16, borderRadius: 22, backgroundColor: colors.raised },
  oppPill: { flex: 1, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  oppText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  h2hNum: { fontFamily: fonts.headBold, fontSize: 44, lineHeight: 46 },
  wrapped: { gap: 6, padding: 18, borderRadius: 22, overflow: "hidden" },
  wrappedTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 28, letterSpacing: 0.5, color: "#f6f1e6", textTransform: "uppercase" },
  wrappedSub: { fontFamily: fonts.body, fontSize: 14, color: "#f6f1e6", opacity: 0.85 },
  wrappedChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.16)" },
  wrappedChipText: { fontFamily: fonts.bodySemi, fontSize: 12, color: "#f6f1e6" },
  section: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.soft, paddingHorizontal: 4, paddingTop: 6, marginTop: 4 },
  rows: { borderRadius: 22, backgroundColor: colors.raised, paddingHorizontal: 14, paddingVertical: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, borderBottomColor: colors.line },
  rowIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  rowText: { fontFamily: fonts.body, fontSize: 15, color: colors.cream },
  rowValue: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  scope: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.chip, flexDirection: "row", alignItems: "center", gap: 5 },
  scopeText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.soft },
  eloCard: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 6, borderRadius: 20, backgroundColor: colors.raised },
  eloRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, borderTopWidth: 1, borderTopColor: colors.line },
  eloName: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  eloVal: { fontFamily: fonts.headBold, fontSize: 22, lineHeight: 24, color: colors.cream, fontVariant: ["tabular-nums"] },
  search: { height: 42, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, color: colors.cream, fontFamily: fonts.body, fontSize: 15 },
});
