/**
 * Chwazi
 *
 * Teams by fingers on the screen (design: Chwazi). Everyone puts one finger
 * down; each gets a pulsing ring that follows it. Once all fingers are down
 * and still, an accent ring fills (1.5 s) and the teams are drawn: every
 * ring turns cream (A) or the crew colour (B, yellow, blue for BeerToss) and
 * lifts a little. A sheet then asks who had the crew colour; pick them and
 * "Use these teams". Two teams (1v1 or 2v2).
 *
 * Exports: Chwazi
 */
import { useEffect, useRef, useState } from "react";
import { Modal, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, ZoomIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Svg, { Circle, Path } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { colors, fonts, goldA, isBeertoss } from "@/theme";

const HOLD_MS = 1500;
const CIRC = 2 * Math.PI * 38;
const COL = [colors.cream, colors.gold];
const COL_FG = [colors.surface, colors.ink];
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Finger = { id: string; x: number; y: number };

function Ring({ f, team, holding }: { f: Finger; team: number | undefined; holding: boolean }) {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  const fill = useSharedValue(0);
  useEffect(() => {
    if (!reduced && team === undefined) pulse.set(withRepeat(withTiming(1.08, { duration: 700, easing: Easing.inOut(Easing.ease) }), -1, true));
    else pulse.set(withTiming(1, { duration: 150 }));
  }, [pulse, reduced, team]);
  useEffect(() => {
    fill.set(holding ? withTiming(1, { duration: HOLD_MS, easing: Easing.linear }) : 0);
  }, [fill, holding]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const arc = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - fill.get()) }));
  const done = team !== undefined;
  return (
    <Animated.View
      pointerEvents="none"
      entering={ZoomIn.duration(200)}
      style={[{ position: "absolute", left: f.x - 48, top: f.y - 48 - (done ? 60 : 0), width: 96, height: 96 }, style]}
    >
      <Svg width={96} height={96} viewBox="0 0 96 96">
        <Circle cx={48} cy={48} r={38} fill={done ? COL[team] : goldA(0.1)} stroke={done ? COL[team] : colors.gold} strokeWidth={3} />
        {holding && (
          <AnimatedCircle cx={48} cy={48} r={38} fill="none" stroke={colors.gold} strokeWidth={5} strokeLinecap="round" strokeDasharray={CIRC} animatedProps={arc} transform="rotate(-90 48 48)" />
        )}
      </Svg>
      {done && <Text style={[styles.tag, { color: COL_FG[team] }]}>{"AB".charAt(team)}</Text>}
    </Animated.View>
  );
}

export function Chwazi({
  players,
  onClose,
  onDone,
}: {
  /** The players in this game, in any order. */
  players: { id: string; name: string }[];
  onClose: () => void;
  /** Ids of the players who had the crew colour (team B). */
  onDone: (teamB: string[]) => void;
}) {
  const { t } = useT();
  const C = t.chwazi2;
  const n = players.length;
  const need = n / 2;
  const color = isBeertoss ? C.blue : C.yellow;
  const [fingers, setFingers] = useState<Finger[]>([]);
  const [drawn, setDrawn] = useState(false);
  const [teamOf, setTeamOf] = useState<Record<string, number>>({});
  const [picked, setPicked] = useState<string[]>([]);
  const live = useRef<Finger[]>([]);
  useEffect(() => {
    live.current = fingers;
  });
  const key = fingers.map((f) => f.id).join(",");
  const full = fingers.length === n;
  // Holding: every finger is down and the draw hasn't happened yet.
  const stage: "wait" | "hold" | "done" = drawn ? "done" : full ? "hold" : "wait";

  useEffect(() => {
    if (drawn || !full) return;
    const id = setTimeout(() => {
      const ids = live.current.map((f) => f.id).sort(() => Math.random() - 0.5);
      setTeamOf(Object.fromEntries(ids.map((fid, i) => [fid, i < need ? 0 : 1])));
      setDrawn(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, HOLD_MS);
    return () => clearTimeout(id);
    // Restart the hold whenever the set of fingers changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, full]);

  function sync(e: GestureResponderEvent) {
    if (stage === "done") return;
    const touches = e.nativeEvent.touches.slice(0, n).map((tch) => ({ id: String(tch.identifier), x: tch.pageX, y: tch.pageY }));
    setFingers(touches);
  }

  const again = () => {
    setFingers([]);
    setTeamOf({});
    setPicked([]);
    setDrawn(false);
  };
  const ready = picked.length === need;
  const headline = stage === "hold" ? C.hold : fingers.length === 0 ? C.oneFinger : format(C.waiting, { n: n - fingers.length });

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.screen}>
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => stage !== "done"}
          onMoveShouldSetResponder={() => stage !== "done"}
          onResponderGrant={sync}
          onResponderMove={sync}
          onResponderRelease={sync}
          onResponderTerminationRequest={() => false}
        >
          {fingers.map((f) => (
            <Ring key={f.id} f={f} team={teamOf[f.id]} holding={stage === "hold"} />
          ))}
        </View>

        <SafeAreaView pointerEvents="box-none" style={styles.top} edges={["top"]}>
          <View style={styles.header} pointerEvents="box-none">
            <PressableScale onPress={onClose} accessibilityRole="button" accessibilityLabel={t.logDone.close} style={styles.close}>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round">
                <Path d="M6 6l12 12M18 6L6 18" />
              </Svg>
            </PressableScale>
            <Text style={styles.title}>{C.title}</Text>
            <View style={{ width: 38 }} />
          </View>
          {stage !== "done" && (
            <View pointerEvents="none" style={[styles.prompt, { marginTop: fingers.length ? 40 : 250 }]}>
              <Text style={styles.headline}>{headline}</Text>
              <Text style={styles.sub}>{stage === "hold" ? C.drawing : format(C.sub, { p: n })}</Text>
              <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
                {Array.from({ length: n }, (_, i) => (
                  <View key={i} style={[styles.dot, { backgroundColor: i < fingers.length ? colors.gold : colors.chip }]} />
                ))}
              </View>
            </View>
          )}
        </SafeAreaView>

        {stage === "done" && (
          <SafeAreaView edges={["bottom"]} style={styles.sheet}>
            <View style={{ gap: 4 }}>
              <Text style={styles.sheetTitle}>{C.drawn}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.muted }}>{format(C.pickHint, { color })}</Text>
            </View>
            <View style={styles.people}>
              {players.map((p) => {
                const on = picked.includes(p.id);
                return (
                  <PressableScale
                    key={p.id}
                    onPress={() => setPicked((b) => (on ? b.filter((x) => x !== p.id) : b.length < need ? [...b, p.id] : b))}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={[styles.person, on && { borderColor: COL[1], backgroundColor: goldA(0.16) }]}
                  >
                    <View style={[styles.personDot, on ? { backgroundColor: COL[1], borderColor: COL[1] } : null]} />
                    <Text numberOfLines={1} style={styles.personName}>
                      {p.name}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <PressableScale onPress={again} accessibilityRole="button" style={[styles.btn, styles.btnGhost]}>
                <Text style={styles.btnGhostText}>{C.again}</Text>
              </PressableScale>
              <PressableScale
                onPress={() => ready && onDone(picked)}
                disabled={!ready}
                accessibilityRole="button"
                style={[styles.btn, { flex: 2, backgroundColor: ready ? colors.gold : colors.chip }]}
              >
                <Text style={[styles.btnText, { color: ready ? colors.ink : colors.muted }]}>
                  {ready ? C.use : format(need - picked.length === 1 ? C.tapOne : C.tapN, { n: need - picked.length, color })}
                </Text>
              </PressableScale>
            </View>
          </SafeAreaView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  top: { position: "absolute", left: 0, right: 0, top: 0 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 8 },
  close: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontFamily: fonts.display, fontSize: 21, letterSpacing: 0.4, textTransform: "uppercase", color: colors.cream },
  prompt: { alignItems: "center", gap: 6, paddingHorizontal: 32 },
  headline: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream, textAlign: "center" },
  sub: { fontFamily: fonts.body, fontSize: 15, color: colors.muted, textAlign: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tag: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, textAlign: "center", lineHeight: 96, fontFamily: fonts.headBold, fontSize: 28 },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 12, gap: 14, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.raised },
  sheetTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  people: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  person: { width: "48.5%", height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.deep },
  personDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: colors.lineStrong },
  personName: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  btn: { flex: 1, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  btnGhost: { borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep },
  btnGhostText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  btnText: { fontFamily: fonts.bodyBold, fontSize: 16 },
});
