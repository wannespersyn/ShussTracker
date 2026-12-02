/**
 * Achievements — Route: /achievements?userId=&crewId=&tab=badges|board
 *
 * The achievements view of the design (Me / profiel → Achievements), for
 * you or another player in one crew. Two tabs:
 *  - Badges: the Christmas card on top (1 Dec – 6 Jan, closed card through
 *    January; components/profile/XmasCard.tsx), unlocked / 48 with the
 *    badge points and rank, the three latest unlocked, "Almost there"
 *    (closest three, with a progress ring) and "See all 48 badges" grouped
 *    by the design's sections (3 per row, a short last row stays
 *    left-aligned). Every tile shows what the badge is worth.
 *  - Leaderboard: the crew's badge points board (crew-only), a podium for
 *    the top three then the rest with their badge count and best badge;
 *    the crew pill switches crew.
 * Tapping a badge opens its sheet: rarity tier, what it takes, when it was
 * unlocked or the progress, its points (also on the tier pill: "Epic · 50 pt")
 * and the % of all players who have it.
 * No badge yet (your own view): the design's empty state (Badges – nog geen
 * badges) with a button to all badges.
 *
 * Your own Badges tab has scope chips (design: Achievements): "All crews"
 * (default with 2+ crews: a badge counts when got in any crew; points stay
 * per crew) or one crew; crews in the crew list order (favourites first, with a star).
 *
 * Data: GET /api/v1/crews/{crewId}/badges?userId=, GET /api/v1/me/badges (all crews)
 */
import { intlLocale } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import type { Badge, BadgeCat, CrewBadges, MyBadges } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { FavStar } from "@/components/FavStar";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { BottomSheet, ListOption } from "@/components/BottomSheet";
import { BadgeIcon, TIER_COLOR } from "@/components/profile/BadgeIcon";
import { cardVisible, XmasCardView } from "@/components/profile/XmasCard";
import { ErrorState, Skeleton } from "@/components/ui";
import { colors, fonts } from "@/theme";

const POINTS = { common: 10, rare: 25, epic: 50, legendary: 100, mythic: 200, christmas: 50, shame: 0 } as const;
const CATS: BadgeCat[] = ["streak", "days", "form", "games", "mama", "social", "shame", "xmas", "card"];

export default function AchievementsScreen() {
  const params = useLocalSearchParams<{ userId?: string; crewId?: string; tab?: string; badge?: string; share?: string; scope?: string }>();
  const { t, locale } = useT();
  const b = t.bdg;
  const { me } = useAuth();
  const { crew: active, crews, isFav } = useCrew();
  const [crewId, setCrewId] = useState(params.crewId || active?.id || "");
  const [tab, setTab] = useState<"badges" | "board">(params.tab === "board" ? "board" : "badges");
  const [all, setAll] = useState(false);
  const [sel, setSel] = useState<Badge | null>(null);
  const [crewSheet, setCrewSheet] = useState(false);
  const userId = params.userId || me?.user.id || "";
  const q = useQuery<CrewBadges>(crewId ? `/crews/${crewId}/badges?userId=${userId}&lang=${locale}` : null);
  const isMe = userId === me?.user.id;
  // Your own badges: over all crews (default with 2+ crews) or one crew. The leaderboard is always one crew.
  const [scope, setScope] = useState<"all" | "crew">((params.scope === "all" || !params.crewId) && crews.length > 1 ? "all" : "crew");
  const useAll = isMe && scope === "all" && tab === "badges";
  const allQ = useQuery<MyBadges>(useAll ? `/me/badges?lang=${locale}` : null);
  const src = useAll ? allQ : q;

  // From a "New badge" push: open that badge (and the share sheet for "Share").
  // Opening happens while rendering (React's "adjust state on change"); sharing is a side effect.
  const [opened, setOpened] = useState(false);
  if (!opened && params.badge && q.data) {
    setOpened(true);
    const hit = q.data.badges.find((x) => x.id === params.badge);
    if (hit) setSel(hit);
  }
  const shared = useRef(false);
  useEffect(() => {
    if (shared.current || params.share !== "1" || !sel || sel.id !== params.badge) return;
    shared.current = true;
    void Share.share({ message: format(t.notif.shareBadge, { name: sel.name, desc: sel.desc }) }).catch(() => {});
  }, [sel, params.share, params.badge, t]);
  const loc = intlLocale(locale);
  const dateFmt = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short" });
  const longFmt = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric" });

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t.common.back} hitSlop={4} style={styles.round}>
        <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M15 6l-6 6 6 6" />
        </Svg>
      </Pressable>
      <Text style={styles.headTitle}>{b.title}</Text>
      <View style={{ width: 36 }} />
    </View>
  );

  if (src.error && !src.data) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={{ paddingHorizontal: 16 }}>{header}</View>
        <ErrorState error={src.error} onRetry={src.reload} />
      </SafeAreaView>
    );
  }
  const d: CrewBadges | undefined = useAll
    ? allQ.data
      ? { crew: { id: "all", name: b.allCrews }, badges: allQ.data.badges, got: allQ.data.got, total: allQ.data.total, points: allQ.data.points, rank: 0, board: [], card: allQ.data.card }
      : undefined
    : (q.data ?? undefined);
  const latest = d
    ? d.badges
        .filter((x) => x.got && x.at)
        .sort((x, y) => (y.at ?? "").localeCompare(x.at ?? ""))
        .slice(0, 3)
    : [];
  const almost = d
    ? d.badges
        .filter((x) => !x.got && x.have > 0 && x.tier !== "shame")
        .sort((x, y) => y.have / y.need - x.have / x.need)
        .slice(0, 3)
    : [];
  const podium = d ? [d.board[1], d.board[0], d.board[2]] : [];

  if (d && isMe && d.got === 0 && !all) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={styles.emptyHead}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t.common.back} hitSlop={2} style={styles.emptyBack}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <Path d="m15 5-7 7 7 7" />
            </Svg>
          </Pressable>
          <Text style={styles.emptyHeadTitle}>{b.title}</Text>
        </View>
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M8.5 9.5 6 3h4l2 4.5L14 3h4l-2.5 6.5" />
              <Circle cx={12} cy={15} r={6} />
              <Path d="m12 12.2.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" />
            </Svg>
          </View>
          <Text style={styles.emptyTitle}>{b.emptyTitle}</Text>
          <Text style={styles.emptyBody}>{format(b.emptyBody, { a: t.ach.firstFlick, b: t.ach.hotHand })}</Text>
          <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={styles.emptyCta}>
            <Text style={styles.emptyCtaText}>{b.emptyCta}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 14 }}>
        {header}
        <View style={styles.seg} accessibilityRole="tablist">
          {(["badges", "board"] as const).map((k) => {
            const on = tab === k;
            return (
              <Pressable
                key={k}
                onPress={() => {
                  setTab(k);
                  setAll(false);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                hitSlop={{ top: 4, bottom: 4 }}
                style={[styles.segBtn, on && { backgroundColor: colors.raised }]}
              >
                <Text style={[styles.segText, on && { color: colors.cream }]}>{k === "badges" ? b.tabBadges : b.tabBoard}</Text>
              </Pressable>
            );
          })}
        </View>

        {!d ? (
          <View style={{ gap: 12 }}>
            <Skeleton style={{ width: 160, height: 48 }} />
            <Skeleton style={{ height: 150, borderRadius: 22 }} />
            <Skeleton style={{ height: 200, borderRadius: 22 }} />
          </View>
        ) : tab === "badges" ? (
          <>
            {isMe && crews.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={b.scopeA11y} contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}>
                {[{ id: "all", name: b.allCrews }, ...crews].map((c) => {
                  const on = c.id === "all" ? scope === "all" : scope === "crew" && c.id === crewId;
                  return (
                    <Pressable
                      key={c.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      hitSlop={{ top: 5, bottom: 5 }}
                      onPress={() => {
                        if (c.id === "all") return setScope("all");
                        setScope("crew");
                        setCrewId(c.id);
                      }}
                      style={[styles.scope, on && { backgroundColor: colors.fill }]}
                    >
                      {c.id !== "all" && isFav(c.id) && <FavStar on size={12} color={on ? colors.onFill : colors.soft} />}
                      <Text style={[styles.scopeText, on && { color: colors.onFill }]}>{c.name}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <View style={styles.summary}>
              <View>
                <Text style={styles.bigNum}>
                  {d.got}
                  <Text style={styles.bigOf}>{` / ${d.total}`}</Text>
                </Text>
                <Text style={[styles.muted13, { marginTop: 6 }]}>{useAll ? format(b.acrossCrews, { n: allQ.data?.crews ?? 0 }) : b.unlocked}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.points}>{useAll ? format(b.crewsN, { n: allQ.data?.crews ?? 0 }) : format(b.pt, { n: d.points })}</Text>
                <Text style={[styles.muted13, { marginTop: 6 }]}>
                  {useAll ? b.perCrewPoints : format(b.rankIn, { r: d.rank, crew: d.crew.name })}
                </Text>
              </View>
            </View>

            {!all ? (
              <>
                {cardVisible(d.card) && <XmasCardView card={d.card} badges={d.badges} onOpen={setSel} />}
                {latest.length > 0 && (
                  <>
                    <Text style={styles.section}>{b.latest}</Text>
                    <View style={styles.latest}>
                      {(latest.length === 3 ? [latest[1], latest[0], latest[2]] : latest).map((x) => (
                        <Pressable key={x.id} onPress={() => setSel(x)} style={[styles.latestItem, x === latest[0] && { flex: 1.3 }]}>
                          <BadgeIcon id={x.id} cat={x.cat} tier={x.tier} got size={x === latest[0] ? 84 : 66} />
                          <Text style={styles.latestName} numberOfLines={2}>
                            {x.name}
                          </Text>
                          <Text style={styles.muted12}>{x.at ? dateFmt.format(new Date(x.at)) : ""}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                )}
                {almost.length > 0 && (
                  <>
                    <Text style={styles.section}>{b.almost}</Text>
                    <View style={styles.card}>
                      {almost.map((x, i) => (
                        <Pressable key={x.id} onPress={() => setSel(x)} style={[styles.almostRow, i < almost.length - 1 && { borderBottomWidth: 1 }]}>
                          <BadgeIcon id={x.id} cat={x.cat} tier={x.tier} got={false} size={40} />
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={styles.rowTitle}>{x.name}</Text>
                            <Text style={styles.muted12}>{format(b.toGo, { n: x.need - x.have })}</Text>
                          </View>
                          <Ring pct={x.have / x.need} label={`${x.have}/${x.need}`} />
                        </Pressable>
                      ))}
                    </View>
                  </>
                )}
                <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={styles.outline}>
                  <Text style={styles.outlineText}>{format(b.seeAll, { n: d.total })}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={[styles.section, { flex: 1, paddingTop: 0, marginTop: 0 }]}>{b.allBadges}</Text>
                  <Pressable onPress={() => setAll(false)} hitSlop={{ top: 7, bottom: 7 }} style={styles.close}>
                    <Text style={styles.closeText}>{b.close}</Text>
                  </Pressable>
                </View>
                {CATS.map((c) => {
                  const list = d.badges.filter((x) => x.cat === c);
                  if (!list.length) return null;
                  return (
                    <View key={c} style={{ gap: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "baseline", paddingHorizontal: 4, paddingTop: 6 }}>
                        <Text style={styles.rowTitle}>{b.cat[c]}</Text>
                        <Text style={[styles.muted12, { marginLeft: "auto" }]}>{format(b.catCount, { a: list.filter((x) => x.got).length, b: list.length })}</Text>
                      </View>
                      <View style={styles.grid}>
                        {list.map((x) => (
                          <Pressable key={x.id} onPress={() => setSel(x)} style={styles.tile}>
                            <BadgeIcon id={x.id} cat={x.cat} tier={x.tier} got={x.got} size={64} />
                            <Text style={styles.tileName} numberOfLines={2}>
                              {x.name}
                            </Text>
                            <Text style={styles.muted12} numberOfLines={1} adjustsFontSizeToFit>
                              {x.got ? format(b.pt, { n: POINTS[x.tier] }) : `${x.have} / ${x.need} · ${format(b.pt, { n: POINTS[x.tier] })}`}
                            </Text>
                            {!x.got && (
                              <View style={styles.tileBar}>
                                <View style={{ width: `${Math.round((x.have / x.need) * 100)}%`, height: 3, borderRadius: 2, backgroundColor: colors.gold }} />
                              </View>
                            )}
                          </Pressable>
                        ))}
                        {/* Fill the last row so tiles stay left-aligned instead of spreading out. */}
                        {Array.from({ length: (3 - (list.length % 3)) % 3 }, (_, i) => (
                          <View key={`pad-${i}`} style={styles.tilePad} />
                        ))}
                      </View>
                    </View>
                  );
                })}
              </>
            )}
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable onPress={() => setCrewSheet(true)} hitSlop={{ top: 4, bottom: 4 }} style={styles.crewPill}>
                <Text style={styles.crewPillText} numberOfLines={1}>
                  {d.crew.name}
                </Text>
                <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M6 9l6 6 6-6" />
                </Svg>
              </Pressable>
              {isMe && d.rank > 0 && <Text style={styles.muted13}>{format(b.youreOf, { r: d.rank, n: d.board.length })}</Text>}
            </View>
            {d.board.length > 0 && (
              <View style={styles.podium}>
                {podium.map((r, i) =>
                  r ? (
                    <View key={r.userId} style={[styles.podCol, i === 1 && { flex: 1.3 }]}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {r.me ? b.you : r.name}
                      </Text>
                      <Text style={styles.muted12}>{format(b.pt, { n: r.points })}</Text>
                      <View
                        style={[
                          styles.pedestal,
                          { height: i === 1 ? 64 : i === 0 ? 44 : 32 },
                          i === 1 ? { backgroundColor: colors.gold } : i === 0 ? { backgroundColor: colors.chip } : { backgroundColor: colors.tint },
                        ]}
                      >
                        <Text style={[styles.pedNum, i === 1 ? { color: colors.ink } : i === 0 ? { color: colors.soft } : { color: colors.gold }]}>
                          {i === 1 ? 1 : i === 0 ? 2 : 3}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View key={i} style={styles.podCol} />
                  ),
                )}
              </View>
            )}
            <View>
              {d.board.map((r, i) => (
                <View key={r.userId} style={[styles.boardRow, r.me && { backgroundColor: colors.tint, borderRadius: 12 }]}>
                  <Text style={styles.boardRank}>{i + 1}</Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.rowTitle, r.me && { fontFamily: fonts.bodyBold }]} numberOfLines={1}>
                      {r.me ? b.you : r.name}
                    </Text>
                    <Text style={styles.muted12} numberOfLines={1}>
                      {format(r.best ? b.boardLine : b.boardLineNone, { n: r.got, best: r.best ?? "" })}
                    </Text>
                  </View>
                  <Text style={styles.boardPts}>
                    {r.points}
                    <Text style={[styles.muted12, { fontFamily: fonts.bodySemi }]}>{" pt"}</Text>
                  </Text>
                </View>
              ))}
            </View>
            <Text style={[styles.muted12, { lineHeight: 17, paddingHorizontal: 6 }]}>{b.boardNote}</Text>
          </>
        )}
      </ScrollView>

      <BottomSheet open={crewSheet} onClose={() => setCrewSheet(false)} title={b.boardOf}>
        <View>
          {crews.map((c) => (
            <ListOption
              key={c.id}
              label={c.name}
              on={c.id === crewId}
              meta={c.id === crewId ? t.s3.selected : undefined}
              onPress={() => {
                setCrewId(c.id);
                setCrewSheet(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>

      <BottomSheet open={!!sel} onClose={() => setSel(null)}>
        {sel && (
          <View style={{ alignItems: "center", gap: 8 }}>
            <BadgeIcon id={sel.id} cat={sel.cat} tier={sel.tier} got={sel.got} size={140} />
            <Text style={[styles.tier, { color: TIER_COLOR[sel.tier], backgroundColor: `${TIER_COLOR[sel.tier]}26` }]}>{format(b.tierPts, { t: b.tier[sel.tier], p: POINTS[sel.tier] })}</Text>
            <Text style={styles.selName}>{sel.name}</Text>
            <Text style={[styles.muted13, { fontSize: 15, color: colors.soft, textAlign: "center" }]}>{sel.desc}</Text>
            <Text style={[styles.rowTitle, { marginTop: 4, textAlign: "center" }]}>
              {sel.got
                ? sel.at
                  ? format(b.unlockedOn, { d: longFmt.format(new Date(sel.at)), p: POINTS[sel.tier] })
                  : format(b.unlockedPts, { p: POINTS[sel.tier] })
                : format(b.progress, { h: sel.have, n: sel.need, p: POINTS[sel.tier] })}
            </Text>
            <Text style={styles.muted13}>{format(b.rarity, { p: sel.rarity })}</Text>
          </View>
        )}
      </BottomSheet>
    </SafeAreaView>
  );
}

function Ring({ pct, label }: { pct: number; label: string }) {
  const c = 2 * Math.PI * 24;
  return (
    <View style={{ width: 54, height: 54, alignItems: "center", justifyContent: "center" }}>
      <Svg width={54} height={54} viewBox="0 0 54 54" style={StyleSheet.absoluteFill}>
        <Circle cx={27} cy={27} r={24} fill="none" stroke={colors.chip} strokeWidth={3.5} />
        <Circle
          cx={27}
          cy={27}
          r={24}
          fill="none"
          stroke={colors.gold}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={`${(pct * c).toFixed(1)} ${c.toFixed(1)}`}
          transform="rotate(-90 27 27)"
        />
      </Svg>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.cream }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { height: 44, marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  headTitle: { flex: 1, textAlign: "center", fontFamily: fonts.display, fontSize: 22, lineHeight: 24, letterSpacing: 0.4, color: colors.cream, textTransform: "uppercase" },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  seg: { flexDirection: "row", padding: 4, borderRadius: 22, backgroundColor: colors.chip },
  segBtn: { flex: 1, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  segText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
  summary: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 4, paddingTop: 4 },
  bigNum: { fontFamily: fonts.headBold, fontSize: 48, lineHeight: 50, color: colors.cream },
  bigOf: { fontSize: 22, color: colors.muted },
  points: { fontFamily: fonts.headBold, fontSize: 30, lineHeight: 32, color: colors.gold },
  muted12: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  muted13: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  section: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.soft, paddingHorizontal: 4, paddingTop: 6 },
  latest: { flexDirection: "row", alignItems: "flex-end", gap: 6, paddingTop: 16, paddingHorizontal: 8, paddingBottom: 18, borderRadius: 22, backgroundColor: colors.raised },
  latestItem: { flex: 1, alignItems: "center", gap: 4, paddingBottom: 10 },
  latestName: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 16, color: colors.cream, textAlign: "center" },
  card: { borderRadius: 22, backgroundColor: colors.raised, paddingHorizontal: 14, paddingVertical: 4 },
  almostRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, borderBottomColor: colors.line },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  outline: { height: 48, borderRadius: 16, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  outlineText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  close: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: colors.chip, justifyContent: "center" },
  closeText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  tile: { width: "32%", alignItems: "center", gap: 5, paddingTop: 12, paddingHorizontal: 6, paddingBottom: 10, borderRadius: 18, backgroundColor: colors.raised },
  tilePad: { width: "32%" },
  tileName: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 15, color: colors.cream, textAlign: "center" },
  tileBar: { width: "70%", height: 3, borderRadius: 2, backgroundColor: colors.chip },
  scope: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.chip, flexDirection: "row", alignItems: "center", gap: 5 },
  scopeText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.soft },
  crewPill: {
    height: 36,
    maxWidth: 220,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.raised,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  crewPillText: { flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  podium: { flexDirection: "row", alignItems: "flex-end", paddingTop: 8, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  podCol: { flex: 1, alignItems: "center", gap: 4 },
  pedestal: { width: 72, marginTop: 4, borderTopLeftRadius: 12, borderTopRightRadius: 12, alignItems: "center", paddingTop: 6 },
  pedNum: { fontFamily: fonts.display, fontSize: 24 },
  boardRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  boardRank: { width: 20, fontFamily: fonts.headBold, fontSize: 16, color: colors.muted },
  boardPts: { fontFamily: fonts.headBold, fontSize: 20, color: colors.cream },
  tier: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: "hidden", fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.9, textTransform: "uppercase" },
  emptyHead: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 8 },
  emptyBack: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  emptyHeadTitle: { flex: 1, fontFamily: fonts.display, fontSize: 24, lineHeight: 26, letterSpacing: 0.5, color: colors.cream, textTransform: "uppercase" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingBottom: 120, gap: 10 },
  emptyIcon: { width: 84, height: 84, borderRadius: 26, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.5, color: colors.cream, textTransform: "uppercase", textAlign: "center" },
  emptyBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: "center" },
  emptyCta: { alignSelf: "stretch", height: 52, marginTop: 14, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  emptyCtaText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  selName: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: 0.5, color: colors.cream, textTransform: "uppercase", textAlign: "center" },
});
