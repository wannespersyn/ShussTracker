/**
 * Shuss Wrapped — Route: /wrapped?crewId=&edition=year|xmas&year=
 *
 * The story of the design (Shuss Wrapped, Year / Christmas): up to ten
 * full-screen slides that play by themselves (6 s each, bars on top) —
 * intro, games played (per month or busiest nights), win % with the Elo
 * curve, mama count, partner in crime, nemesis + victim, longest win
 * streak, badges unlocked, your spot in the crew (podium) and the share
 * card with Share / Watch again. Tap the right of the screen for the next
 * slide, the left for the previous one. Slides without data (no partner,
 * no nemesis, …) are skipped. Not open yet → when it opens; too few games
 * → how many more. Without params: the selected crew and its latest
 * edition (Christmas from 1 Dec, else last year's). ?preview=1 (development
 * builds) asks the API to skip the opening date.
 *
 * Data: GET /api/v1/wrapped?crewId=&edition=&year=
 */
import { intlLocale } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Animated, { FadeIn, FadeInDown, ZoomIn, useAnimatedStyle, useSharedValue, withTiming, Easing, cancelAnimation, runOnJS } from "react-native-reanimated";
import Svg, { Path, SvgXml } from "react-native-svg";
import { CAP_FLYING, CAP_TOP_WHITE } from "@/components/wrapped-caps";
import type { WrappedEdition, WrappedV2, WrappedV2Resp } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { latestXmasSeason } from "@/lib/season";
import { BadgeIcon } from "@/components/profile/BadgeIcon";
import { CenterState, ErrorState } from "@/components/ui";
import { colors, fonts } from "@/theme";

const INK = "#0b0d0c";
const CREAM = "#f3f1ea";
const BG: Record<WrappedEdition, string[]> = {
  year: [INK, "#ffbf2e", CREAM, "#e3101e", "#2b2357", "#0f3d2e", "#ffbf2e", INK, "#e3101e", INK],
  xmas: ["#0f3d2e", CREAM, CREAM, "#c40d19", "#2b2357", "#0f3d2e", CREAM, INK, "#c40d19", INK],
};
const FG = [CREAM, INK, INK, "#ffffff", CREAM, CREAM, INK, CREAM, "#ffffff", CREAM];
const SLIDE_MS = 6000;
type SlideKey = "intro" | "games" | "won" | "mama" | "partner" | "nemesis" | "streak" | "badges" | "spot" | "share";
const ORDER: SlideKey[] = ["intro", "games", "won", "mama", "partner", "nemesis", "streak", "badges", "spot", "share"];

export default function WrappedScreen() {
  const params = useLocalSearchParams<{ crewId?: string; edition?: string; year?: string; preview?: string }>();
  const { t, locale } = useT();
  const w = t.wr2;
  const { crew } = useCrew();
  const crewId = params.crewId || crew?.id || "";
  const fallback = useMemo(() => {
    const now = new Date();
    const s = latestXmasSeason(now);
    return now >= s.start ? { edition: "xmas" as const, year: s.year } : { edition: "year" as const, year: now.getUTCFullYear() - 1 };
  }, []);
  const edition: WrappedEdition = params.edition === "xmas" || params.edition === "year" ? params.edition : fallback.edition;
  const year = Number(params.year) || fallback.year;
  const q = useQuery<WrappedV2Resp>(crewId ? `/wrapped?crewId=${crewId}&edition=${edition}&year=${year}${params.preview === "1" ? "&preview=1" : ""}` : null);

  if (!crewId) return <CenterState title={t.more.noCrew} />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;
  if (!q.data.ready) {
    const r = q.data;
    return (
      <SafeAreaView style={[styles.fill, { backgroundColor: BG[edition][0] }]} edges={["top", "bottom"]}>
        <TopClose color={CREAM} label={edition === "xmas" ? w.xmasLabel : format(w.yearLabel, { y: year })} />
        <View style={styles.center}>
          <Text style={[styles.kicker, { color: CREAM }]}>{edition === "xmas" ? w.xmasLabel : format(w.yearLabel, { y: year })}</Text>
          {r.reason === "not_open" ? (
            <>
              <Text style={[styles.huge, { color: CREAM, fontSize: 64, textAlign: "center" }]}>{w.soonTitle}</Text>
              <Text style={[styles.line, { color: CREAM, textAlign: "center" }]}>
                {format(w.soonBody, { d: new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", timeZone: "Europe/Brussels" }).format(new Date(r.opensAt)) })}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.huge, { color: CREAM, fontSize: 64, textAlign: "center" }]}>{w.fewTitle}</Text>
              <Text style={[styles.line, { color: CREAM, textAlign: "center" }]}>{format(w.fewBody, { n: r.need - r.games })}</Text>
              <View style={styles.progress}>
                <View style={{ width: `${Math.round((r.games / r.need) * 100)}%`, height: "100%", backgroundColor: "#ffbf2e" }} />
              </View>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }
  return <Story d={q.data.data} />;
}

function TopClose({ color, label }: { color: string; label: string }) {
  const { t } = useT();
  return (
    <View style={styles.top}>
      <Text style={[styles.topLabel, { color }]} numberOfLines={1}>
        {label}
      </Text>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t.common.close} hitSlop={8} style={styles.closeBtn}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round">
          <Path d="M6 6l12 12M18 6 6 18" />
        </Svg>
      </Pressable>
    </View>
  );
}

function Bold({ children }: { children: ReactNode }) {
  return <Text style={{ fontFamily: fonts.bodyBold }}>{children}</Text>;
}

/** "{a} **{b}** {c}" → text with the starred part bold. */
function Rich({ text, style }: { text: string; style: object }) {
  const parts = text.split("**");
  return (
    <Animated.Text entering={FadeInDown.delay(550).duration(600)} style={[styles.line, style]}>
      {parts.map((p, i) => (i % 2 ? <Bold key={i}>{p}</Bold> : p))}
    </Animated.Text>
  );
}

function Story({ d }: { d: WrappedV2 }) {
  const { t, locale } = useT();
  const w = t.wr2;
  const insets = useSafeAreaInsets();
  const loc = intlLocale(locale);
  const longDate = (iso: string) => new Intl.DateTimeFormat(loc, { day: "numeric", month: "long", timeZone: "Europe/Brussels" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso));
  const monthName = (iso: string) => new Intl.DateTimeFormat(loc, { month: "long", timeZone: "Europe/Brussels" }).format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso));
  const monthShort = (i: number) => new Intl.DateTimeFormat(loc, { month: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2026, i, 15)));
  const nightShort = (k: string) => `${Number(k.slice(8, 10))}/${Number(k.slice(5, 7))}`;
  const label = d.edition === "xmas" ? `${w.xmasLabel} · ${d.crewName}` : `${format(w.yearLabel, { y: d.year })} · ${d.crewName}`;

  const slides = ORDER.filter((k) => {
    if (k === "partner") return !!d.partner;
    if (k === "nemesis") return !!(d.nemesis || d.victim);
    if (k === "streak") return !!d.streak;
    if (k === "badges") return d.badges.n > 0;
    return true;
  });
  const n = slides.length;
  const [i, setI] = useState(0);
  const key = slides[i];
  const slot = ORDER.indexOf(key);
  const bg = BG[d.edition][slot];
  const fg = FG[slot];
  const light = bg === CREAM || bg === "#ffbf2e";
  const next = useCallback(() => setI((x) => Math.min(n - 1, x + 1)), [n]);
  const prev = () => setI((x) => Math.max(0, x - 1));

  // The running bar of the current slide; at its end, the next slide.
  const prog = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(prog);
    prog.set(0);
    if (i < n - 1) prog.set(withTiming(1, { duration: SLIDE_MS, easing: Easing.linear }, (done) => done && runOnJS(next)()));
  }, [i, n, next, prog]);
  const barStyle = useAnimatedStyle(() => ({ width: `${(prog.get() * 100).toFixed(2)}%` }));

  const big = (text: string | number, size: number, color?: string) => (
    <Animated.Text entering={ZoomIn.delay(150).duration(600)} style={[styles.huge, { fontSize: size, lineHeight: size * 0.92, color: color ?? fg }]} numberOfLines={3} adjustsFontSizeToFit>
      {text}
    </Animated.Text>
  );
  const kick = (text: string) => (
    <Animated.Text entering={FadeIn.duration(500)} style={[styles.kicker, { color: fg }]}>
      {text}
    </Animated.Text>
  );

  async function share() {
    const lines = [
      `${d.edition === "xmas" ? w.xmasLabel : format(w.yearLabel, { y: d.year })} · ${d.name} · ${d.crewName}`,
      `${d.games} ${w.cardGames} · ${d.winPct}% ${w.cardWon} · ${d.mamas} ${w.cardMamas}${d.streak ? ` · ${d.streak.n} ${w.cardStreak}` : ""}`,
      d.partner ? `${w.cardPartner} ${d.partner.name}` : "",
      d.nemesis ? `${w.cardNemesis} ${d.nemesis.name}` : "",
      format(w.cardRank, { r: d.rank, crew: d.crewName }),
    ].filter(Boolean);
    await Share.share({ message: lines.join("\n") }).catch(() => {});
  }

  let body: ReactNode = null;
  if (key === "intro") {
    body = (
      <>
        <Animated.View entering={FadeInDown.delay(50).duration(1000)} style={{ position: "absolute", right: 30, top: 96 + insets.top - 47 }}>
          <SvgXml xml={CAP_FLYING} width={200} height={166} />
        </Animated.View>
        <View style={[styles.block, { position: "absolute", bottom: 120 }]}>
          {kick(w.kicker)}
          {big(d.edition === "xmas" ? w.introXmas : format(w.introYear, { y: d.year }), 84)}
          <Text style={[styles.line, { color: fg, fontFamily: fonts.bodySemi }]}>{`${d.name} · ${d.crewName}`}</Text>
        </View>
      </>
    );
  } else if (key === "games") {
    const max = Math.max(1, ...d.buckets.map((b) => b.n));
    body = (
      <View style={[styles.block, { marginTop: 140 }]}>
        {kick(w.played)}
        {big(d.games, 170)}
        <Rich text={format(w.playedLine, { n: d.nights, e: d.everyDays.toLocaleString(loc) })} style={{ color: fg }} />
        <View style={{ marginTop: 18, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 5, height: 150 }}>
            {d.buckets.map((b, k) => {
              const topB = b.n === max;
              return (
                <Animated.View key={b.key} entering={FadeInDown.delay(800 + k * 60)} style={{ flex: 1, alignItems: "center", gap: 3 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: INK, opacity: topB ? 1 : 0.6 }}>{b.n}</Text>
                  <View style={{ width: "100%", height: Math.max(8, Math.round((b.n / max) * 124)), borderRadius: 4, backgroundColor: topB ? INK : "rgba(11,13,12,0.28)" }} />
                </Animated.View>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", gap: 5 }}>
            {d.buckets.map((b) => (
              <Text key={b.key} style={{ flex: 1, textAlign: "center", fontFamily: fonts.bodySemi, fontSize: 11, color: INK, opacity: 0.7 }}>
                {d.edition === "year" ? monthShort(Number(b.key)) : nightShort(b.key)}
              </Text>
            ))}
          </View>
          {d.busiest && (
            <Text style={[styles.small, { color: INK }]}>
              {d.edition === "year"
                ? format(w.busiestMonth, { m: monthName(`${d.year}-${String(Number(d.busiest.key) + 1).padStart(2, "0")}-15`), n: d.busiest.n })
                : format(w.busiestNight, { d: longDate(d.busiest.key), n: d.busiest.n })}
            </Text>
          )}
        </View>
      </View>
    );
  } else if (key === "won") {
    const c = d.elo.curve;
    const lo = Math.min(...c);
    const hi = Math.max(...c);
    const path = c.map((v, k) => `${k ? "L" : "M"}${((k / Math.max(1, c.length - 1)) * 320).toFixed(1)} ${(110 - ((v - lo) / Math.max(1, hi - lo)) * 100).toFixed(1)}`).join(" ");
    body = (
      <View style={[styles.block, { marginTop: 170 }]}>
        {kick(w.won)}
        {big(`${d.winPct}%`, 150)}
        <Rich
          text={format(d.elo.peakAt ? w.wonLine : w.wonLineNoPeak, { a: d.elo.start, b: d.elo.end, p: d.elo.peak, m: d.elo.peakAt ? (d.edition === "year" ? monthName(d.elo.peakAt) : longDate(d.elo.peakAt)) : "" })}
          style={{ color: fg }}
        />
        <Animated.View entering={FadeIn.delay(900)} style={{ marginTop: 18 }}>
          <Svg width="100%" height={120} viewBox="0 0 320 120" preserveAspectRatio="none">
            <Path d={path} fill="none" stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
          </Svg>
        </Animated.View>
      </View>
    );
  } else if (key === "mama") {
    body = (
      <>
        <Animated.View entering={FadeInDown.delay(50).duration(1000)} style={{ position: "absolute", right: 24, top: 120 + insets.top - 47 }}>
          <SvgXml xml={CAP_TOP_WHITE} width={170} height={141} />
        </Animated.View>
        <View style={[styles.block, { marginTop: 300 }]}>
          {kick(w.mamaCount)}
          {big(d.mamas, 170)}
          <Rich text={d.bestMamaNight ? format(w.mamaLine, { n: d.bestMamaNight.n, d: longDate(d.bestMamaNight.night) }) : w.mamaLineNone} style={{ color: fg }} />
          {d.mamaRank > 0 && d.mamas > 0 && <Text style={[styles.tag, { color: fg, borderColor: fg }]}>{format(w.inCrew, { r: d.mamaRank, crew: d.crewName })}</Text>}
        </View>
      </>
    );
  } else if (key === "partner" && d.partner) {
    body = (
      <View style={[styles.block, { marginTop: 180 }]}>
        {kick(w.partner)}
        {big(d.partner.name.toUpperCase(), 88)}
        <Rich text={format(w.partnerLine, { g: d.partner.games, p: d.partner.winPct })} style={{ color: fg }} />
        <Animated.View entering={FadeInDown.delay(900)} style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
          {[
            [d.partner.games, w.cardGames],
            [d.partner.wins, w.wins],
            [d.partner.mamas, w.cardMamas],
          ].map(([v, l]) => (
            <View key={String(l)} style={styles.statBox}>
              <Text style={[styles.statNum, { color: fg }]}>{v}</Text>
              <Text style={[styles.small, { color: fg, opacity: 0.8 }]}>{l}</Text>
            </View>
          ))}
        </Animated.View>
      </View>
    );
  } else if (key === "nemesis") {
    body = (
      <View style={[styles.block, { marginTop: 150, gap: 40 }]}>
        {d.nemesis && (
          <View style={{ gap: 12 }}>
            {kick(w.nemesis)}
            {big(d.nemesis.name.toUpperCase(), 104, "#ff6b5b")}
            <Rich text={format(w.nemesisLine, { n: d.nemesis.n })} style={{ color: fg }} />
          </View>
        )}
        {d.victim && (
          <Animated.View entering={FadeInDown.delay(1100)} style={{ gap: 10 }}>
            <Text style={[styles.kicker, { color: fg }]}>{w.victim}</Text>
            <Text style={[styles.huge, { fontSize: 64, lineHeight: 60, color: colors.mint }]}>{d.victim.name.toUpperCase()}</Text>
            <Text style={[styles.line, { color: fg }]}>{format(w.victimLine, { n: d.victim.n })}</Text>
          </Animated.View>
        )}
      </View>
    );
  } else if (key === "streak" && d.streak) {
    body = (
      <View style={[styles.block, { marginTop: 190 }]}>
        {kick(w.streak)}
        {big(d.streak.n, 220)}
        <Rich text={format(w.streakLine, { a: longDate(d.streak.from), b: longDate(d.streak.to) })} style={{ color: fg }} />
        <View style={{ flexDirection: "row", gap: 4, marginTop: 14 }}>
          {Array.from({ length: Math.min(d.streak.n, 20) }).map((_, k) => (
            <Animated.View key={k} entering={ZoomIn.delay(900 + k * 80)} style={{ flex: 1, height: 14, borderRadius: 4, backgroundColor: INK }} />
          ))}
        </View>
      </View>
    );
  } else if (key === "badges") {
    body = (
      <View style={[styles.block, { marginTop: 150 }]}>
        {kick(w.badges)}
        {big(d.badges.n, 150)}
        <Rich text={d.badges.rarest ? format(w.badgesLine, { name: d.badges.rarest.name, p: d.badges.rarest.rarity }) : w.badgesLineNone} style={{ color: fg }} />
        <View style={{ flexDirection: "row", gap: 14, marginTop: 18 }}>
          {d.badges.icons.map((id, k) => (
            <Animated.View key={id} entering={ZoomIn.delay(900 + k * 150)}>
              <BadgeIcon id={id} got size={84} />
            </Animated.View>
          ))}
        </View>
      </View>
    );
  } else if (key === "spot") {
    const pod = [d.podium[1], d.podium[0], d.podium[2]];
    body = (
      <View style={[styles.block, { marginTop: 150 }]}>
        {kick(format(w.spot, { crew: d.crewName }))}
        {big(`#${d.rank}`, 170)}
        <Rich
          text={
            d.rank === 1
              ? format(w.spotFirst, { n: d.of })
              : d.above.length === 1
                ? format(w.spotOne, { n: d.of, name: d.above[0] })
                : format(w.spotMany, { n: d.of, k: d.above.length })
          }
          style={{ color: fg }}
        />
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 24 }}>
          {pod.map((p, k) =>
            p ? (
              <View key={p.name + k} style={{ flex: 1, alignItems: "center", gap: 8 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 17, color: fg }} numberOfLines={1}>
                  {p.name}
                </Text>
                <Animated.View
                  entering={FadeInDown.delay([900, 1300, 600][k])}
                  style={{ alignSelf: "stretch", height: [120, 160, 90][k], borderTopLeftRadius: 14, borderTopRightRadius: 14, paddingTop: 10, alignItems: "center", backgroundColor: ["#ffffff", "rgba(255,255,255,0.75)", "rgba(255,255,255,0.5)"][k] }}
                >
                  <Text style={{ fontFamily: fonts.display, fontSize: 34, color: "#e3101e" }}>{p.rank}</Text>
                </Animated.View>
              </View>
            ) : (
              <View key={k} style={{ flex: 1 }} />
            ),
          )}
        </View>
      </View>
    );
  } else if (key === "share") {
    body = (
      <>
        <Animated.View entering={ZoomIn.delay(100).duration(700)} style={styles.card}>
          <View style={{ gap: 2 }}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {d.edition === "xmas" ? w.cardXmas : format(w.cardYear, { y: d.year })}
            </Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: INK }}>{`${d.name} · ${d.crewName}`}</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 14 }}>
            {[
              [d.games, w.cardGames, INK],
              [`${d.winPct}%`, w.cardWon, INK],
              [d.mamas, w.cardMamas, "#c40d19"],
              [d.streak?.n ?? 0, w.cardStreak, INK],
            ].map(([v, l, c]) => (
              <View key={String(l)} style={{ width: "50%" }}>
                <Text style={[styles.cardNum, { color: String(c) }]}>{v}</Text>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: INK }}>{l}</Text>
              </View>
            ))}
          </View>
          <View style={{ height: 1, backgroundColor: "rgba(0,0,0,0.2)" }} />
          <View style={{ gap: 6 }}>
            {d.partner && (
              <Text style={styles.cardLine}>
                {`${w.cardPartner} `}
                <Bold>{d.partner.name}</Bold>
              </Text>
            )}
            {d.nemesis && (
              <Text style={styles.cardLine}>
                {`${w.cardNemesis} `}
                <Bold>{d.nemesis.name}</Bold>
              </Text>
            )}
            <Text style={styles.cardLine}>
              {`${w.cardRankLabel} `}
              <Bold>{format(w.cardRank, { r: d.rank, crew: d.crewName })}</Bold>
            </Text>
          </View>
        </Animated.View>
        <View style={styles.actions}>
          <Pressable onPress={share} accessibilityRole="button" style={styles.shareBtn}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: INK }}>{w.share}</Text>
          </Pressable>
          <Pressable onPress={() => setI(0)} accessibilityRole="button" style={{ height: 40, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted }}>{w.again}</Text>
          </Pressable>
        </View>
      </>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: bg }]}>
      <Animated.View key={key} entering={FadeIn.duration(350)} style={StyleSheet.absoluteFill}>
        {body}
      </Animated.View>
      {key !== "share" && (
        <>
          <Pressable onPress={prev} accessibilityLabel={w.prev} style={[styles.tap, { top: insets.top + 60, left: 0, width: "30%" }]} />
          <Pressable onPress={next} accessibilityLabel={w.next} style={[styles.tap, { top: insets.top + 60, right: 0, width: "70%" }]} />
        </>
      )}
      <View style={[styles.chrome, { paddingTop: insets.top }]} pointerEvents="box-none">
        <View style={styles.bars}>
          {slides.map((s, k) => (
            <View key={s} style={[styles.bar, { backgroundColor: light ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.3)" }]}>
              {k < i && <View style={[StyleSheet.absoluteFill, { backgroundColor: light ? INK : "#ffffff" }]} />}
              {k === i && <Animated.View style={[{ height: "100%", backgroundColor: light ? INK : "#ffffff" }, i < n - 1 ? barStyle : { width: "100%" }]} />}
            </View>
          ))}
        </View>
        <TopClose color={light ? INK : CREAM} label={label} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 28, gap: 14 },
  chrome: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 10, elevation: 10 },
  bars: { flexDirection: "row", gap: 4, paddingHorizontal: 12, paddingTop: 8 },
  bar: { flex: 1, height: 3, borderRadius: 2, overflow: "hidden" },
  top: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  topLabel: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 13 },
  closeBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  tap: { position: "absolute", bottom: 120 },
  block: { left: 28, right: 28, position: "absolute", gap: 14 },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 15, letterSpacing: 2.1, textTransform: "uppercase" },
  huge: { fontFamily: fonts.display, textTransform: "uppercase" },
  line: { fontFamily: fonts.bodyMedium, fontSize: 21, lineHeight: 28, maxWidth: 320 },
  small: { fontFamily: fonts.bodySemi, fontSize: 13 },
  tag: { alignSelf: "flex-start", marginTop: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1.5, overflow: "hidden", fontFamily: fonts.bodyBold, fontSize: 14 },
  statBox: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.1)" },
  statNum: { fontFamily: fonts.display, fontSize: 34 },
  progress: { width: "80%", height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.2)" },
  card: { position: "absolute", left: 24, right: 24, top: 118, padding: 24, borderRadius: 26, backgroundColor: "#ffbf2e", gap: 14 },
  cardTitle: { fontFamily: fonts.display, fontSize: 26, color: INK },
  cardNum: { fontFamily: fonts.display, fontSize: 48, lineHeight: 50 },
  cardLine: { fontFamily: fonts.body, fontSize: 16, color: INK },
  actions: { position: "absolute", left: 24, right: 24, bottom: 40, gap: 10 },
  shareBtn: { height: 52, borderRadius: 14, backgroundColor: CREAM, alignItems: "center", justifyContent: "center" },
});
