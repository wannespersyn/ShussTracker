/**
 * LogDone
 *
 * The "saved" screen after logging a game (design: Log a game → done).
 * The check pops with a ring, the title rises in, each player's Elo row
 * slides in one after the other and counts up from the old rating to the
 * new one (800 ms), with a success haptic. Reduce Motion shows the end
 * state straight away. Buttons: rematch (same teams) and new game; the ✕ calls onClose.
 *
 * Exports: LogDone, eloDeltas
 */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Svg, { Path } from "react-native-svg";
import { ELO_BASE, ELO_K } from "@/lib/elo";
import { format, useT } from "@/lib/i18n";
import { PressableScale, Txt } from "@/components/ui";
import { colors, fonts } from "@/theme";

export type DoneRow = {
  id: string;
  name: string;
  before: number;
  delta: number;
  won: boolean;
};

/** Elo change per player for a two-team game, as lib/elo.ts computes it:
 * team rating = average, both partners get the team's delta. */
export function eloDeltas(teams: { ids: string[]; won: boolean }[], ratings: Record<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  if (teams.length !== 2) return out;
  const avg = (ids: string[]) => ids.reduce((s, id) => s + (ratings[id] ?? ELO_BASE), 0) / Math.max(1, ids.length);
  const [a, b] = teams;
  const ea = 1 / (1 + 10 ** ((avg(b.ids) - avg(a.ids)) / 400));
  const da = Math.round(ELO_K * ((a.won ? 1 : 0) - ea));
  a.ids.forEach((id) => out.set(id, da));
  b.ids.forEach((id) => out.set(id, -da));
  return out;
}

const easeOut = (x: number) => 1 - (1 - x) ** 3;

function Ring() {
  const reduced = useReducedMotion();
  const p = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) p.set(withDelay(80, withTiming(1, { duration: 700 })));
  }, [p, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - p.get()),
    transform: [{ scale: 0.6 + 1.3 * p.get() }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.ring, style]} />;
}

export function LogDone({
  winner,
  crew,
  rows,
  onRematch,
  onNew,
  onClose,
}: {
  winner: string;
  crew: string;
  rows: DoneRow[];
  onRematch?: () => void;
  onNew: () => void;
  /** The ✕: leave the done screen (Log tab → the crew leaderboard). Falls back to onNew. */
  onClose?: () => void;
}) {
  const { t } = useT();
  const reduced = useReducedMotion();
  const [pr, setPr] = useState(reduced ? 1 : 0);

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (reduced) return;
    let raf = 0;
    const start = Date.now() + 300;
    const tick = () => {
      const x = Math.min(1, Math.max(0, (Date.now() - start) / 800));
      setPr(easeOut(x));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const enter = (delay: number) => (reduced ? undefined : FadeInDown.delay(delay).duration(300));

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <PressableScale onPress={onClose ?? onNew} accessibilityRole="button" accessibilityLabel={t.common.close} hitSlop={3} style={styles.close}>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path d="M6 6l12 12M18 6L6 18" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" />
          </Svg>
        </PressableScale>
        <Txt style={styles.headTitle}>{t.logDone.savedTitle}</Txt>
        <View style={{ width: 38 }} />
      </View>
      <View style={styles.hero}>
        <View style={styles.checkWrap}>
          <Ring />
          <Animated.View entering={reduced ? undefined : ZoomIn.springify().damping(12)} style={styles.check}>
            <Svg width={34} height={34} viewBox="0 0 24 24" fill="none">
              <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={colors.mint} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        </View>
        <Animated.View entering={enter(120)} style={{ alignItems: "center", gap: 6 }}>
          <Txt style={styles.title}>{format(t.logDone.won, { name: winner })}</Txt>
          <Txt style={styles.sub}>
            {format(rows.length ? t.logDone.saved : t.logDone.savedNoElo, {
              crew,
            })}
          </Txt>
        </Animated.View>
      </View>

      {rows.length > 0 && (
        <View style={styles.list}>
          {rows.map((r, i) => {
            const d = Math.round(r.delta * pr);
            return (
              <Animated.View key={r.id} entering={enter(300 + i * 70)} style={[styles.row, i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.line }]}>
                <Txt numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 14 }}>
                  {r.name}
                </Txt>
                <Txt style={styles.elo}>{`${r.before + d} Elo`}</Txt>
                <View
                  style={[
                    styles.delta,
                    {
                      backgroundColor: r.delta >= 0 ? colors.upBg : colors.downBg,
                    },
                  ]}
                >
                  <Txt style={[styles.deltaText, { color: r.delta >= 0 ? colors.mint : colors.redPale }]}>{`${r.delta >= 0 ? "+" : "−"}${Math.abs(d)}`}</Txt>
                </View>
              </Animated.View>
            );
          })}
        </View>
      )}

      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {onRematch && (
          <PressableScale onPress={onRematch} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.gold }]}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5" />
              <Path d="M20 4v4.5h-4.5" />
              <Path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5" />
              <Path d="M4 20v-4.5h4.5" />
            </Svg>
            <Txt style={[styles.btnText, { color: colors.ink }]}>{t.logDone.rematch}</Txt>
          </PressableScale>
        )}
        <PressableScale onPress={onNew} accessibilityRole="button" style={[styles.btn, { backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.lineStrong }]}>
          <Txt style={styles.btnText}>{t.logDone.newGame}</Txt>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 16, paddingBottom: 8, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  close: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.lineStrong },
  headTitle: { flex: 1, textAlign: "center", fontFamily: fonts.display, fontSize: 21, letterSpacing: 0.4, textTransform: "uppercase", color: colors.cream },
  btn: { flex: 1, height: 54, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  btnText: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  hero: { alignItems: "center", gap: 14, paddingTop: 30 },
  checkWrap: {
    width: 84,
    height: 84,
    alignItems: "center",
    justifyContent: "center",
  },
  check: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.upBg, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: colors.mint },
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 34, textTransform: "uppercase", textAlign: "center" },
  sub: { fontSize: 14, color: colors.soft, textAlign: "center" },
  list: { alignSelf: "stretch", borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 4, marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, height: 46 },
  elo: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  delta: { width: 44, height: 22, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  deltaText: { fontFamily: fonts.bodyBold, fontSize: 12 },
});
