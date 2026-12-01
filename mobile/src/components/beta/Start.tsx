/**
 * Beta start screens
 *
 * The full-screen "new game" moments from the website's beta, for the app:
 *  - TeamFingers: everyone puts a finger down, Chwazi colours the duos;
 *  - TeamDraw: the drawn teams, with "draw again".
 *
 * Exports: TeamFingers, TeamDraw
 */
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { format, useT } from "@/lib/i18n";
import { colors, fonts } from "@/theme";

const HOLD_MS = 1500;
const BEAT_MS = 1600;
const buzz = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

function Stage({ children, onClose, closeLabel }: { children: React.ReactNode; onClose: () => void; closeLabel: string }) {
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} supportedOrientations={["portrait"]}>
      <View style={styles.stage}>
        {children}
        <Pressable onPress={onClose} accessibilityLabel={closeLabel} style={styles.close} hitSlop={8}>
          <Text style={{ color: colors.cream, fontSize: 16 }}>✕</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

type Finger = { id: string; x: number; y: number; c: string };

/** Team colours: cream and the crew accent (amber, or blue for BeerToss crews); 8-mat adds red and green. */
const TEAM = [colors.cream, colors.gold, "#C8261A", "#C6F04A"];

/** Everyone puts one finger anywhere on the screen; each ring follows its
 * finger. Once exactly `count` fingers hold still, the rings beat and flip to
 * a team colour (duos). No names: who's with who is set afterwards. */
export function TeamFingers({
  count,
  onClose,
  onDone,
  doneLabel,
}: {
  /** Players in the game: Chwazi waits for exactly this many fingers. */
  count: number;
  onClose: () => void;
  onDone: () => void;
  doneLabel: string;
}) {
  const { t } = useT();
  const S = t.beta.start;
  const [fingers, setFingers] = useState<Finger[]>([]);
  const [phase, setPhase] = useState<"wait" | "beat" | "done">("wait");
  const [teamOf, setTeamOf] = useState<Record<string, number>>({});
  const live = useRef<Finger[]>([]);
  useEffect(() => {
    live.current = fingers;
  });
  const key = fingers.map((f) => f.id).join(",");
  const full = fingers.length === count;

  useEffect(() => {
    if (phase !== "wait" || !full) return;
    const id = setTimeout(() => setPhase("beat"), HOLD_MS);
    return () => clearTimeout(id);
  }, [phase, key, full]);
  useEffect(() => {
    if (phase !== "beat") return;
    const id = setTimeout(() => {
      const ids = live.current.map((f) => f.id).sort(() => Math.random() - 0.5);
      setTeamOf(Object.fromEntries(ids.map((fid, i) => [fid, Math.floor(i / 2)])));
      setPhase("done");
      void buzz();
    }, BEAT_MS);
    return () => clearTimeout(id);
  }, [phase]);

  // Every touch event carries all fingers: the rings follow them as they move.
  function sync(e: GestureResponderEvent) {
    if (phase === "done") return;
    const touches = e.nativeEvent.touches.slice(0, count).map((tch) => ({ id: String(tch.identifier), x: tch.pageX, y: tch.pageY, c: colors.muted }));
    if (touches.length !== live.current.length && phase === "beat") setPhase("wait");
    setFingers(touches);
  }

  const title = phase === "done" ? S.teamsAre.toUpperCase() : phase === "beat" ? S.choosing : full ? S.holdStill : S.fingerTeams;
  return (
    <Stage onClose={onClose} closeLabel={S.close}>
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={sync}
        onResponderMove={sync}
        onResponderRelease={sync}
        onResponderTerminationRequest={() => false}
      >
        {fingers.map((f) => {
          const team = teamOf[f.id];
          const c = phase === "done" && team !== undefined ? TEAM[team % TEAM.length] : f.c;
          return (
            <View key={f.id} style={{ position: "absolute", left: f.x - 48, top: f.y - 48, width: 96, alignItems: "center" }}>
              <Animated.View entering={ZoomIn} style={[styles.ring, { position: "relative", borderColor: c }, phase === "done" && { backgroundColor: c }]} />
              {phase === "done" && team !== undefined && <Text style={[styles.teamLabel, { color: c, marginTop: 8 }]}>{`TEAM ${String.fromCharCode(65 + team)}`}</Text>}
            </View>
          );
        })}
      </View>
      <View pointerEvents="box-none" style={styles.overlayTop}>
        <Text style={[styles.kicker, phase !== "wait" && { color: colors.gold }]}>{title}</Text>
        <Text style={styles.hint}>{phase === "done" ? S.fingerTeamsAfter : phase === "wait" ? format(S.fingerTeamsHint, { have: fingers.length, n: count }) : ""}</Text>
      </View>
      {phase === "done" && (
        <View style={styles.bottom}>
          <Pressable onPress={onDone} style={styles.cta}>
            <Text style={styles.ctaText}>{doneLabel}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setFingers([]);
              setTeamOf({});
              setPhase("wait");
            }}
            style={styles.ghost}
          >
            <Text style={styles.ghostText}>{S.redo}</Text>
          </Pressable>
        </View>
      )}
    </Stage>
  );
}

export function TeamDraw({
  teamA,
  teamB,
  sub,
  onAgain,
  onClose,
  onDone,
  doneLabel,
}: {
  teamA: string[];
  teamB: string[];
  sub: string;
  onAgain: () => void;
  onClose: () => void;
  onDone: () => void;
  doneLabel: string;
}) {
  const { t } = useT();
  const S = t.beta.start;
  return (
    <Stage onClose={onClose} closeLabel={S.close}>
      <View style={styles.overlayTop}>
        <Text style={styles.kicker}>{S.teamsAre}</Text>
        <Text style={styles.hint}>{sub}</Text>
      </View>
      <View style={{ width: "100%", gap: 14, paddingHorizontal: 24 }}>
        {[teamA, teamB].map((names, i) => (
          <Animated.View key={`${i}-${names.join()}`} entering={ZoomIn.delay(i * 350).springify()} style={[styles.team, { borderColor: i === 0 ? "#EFE7D3" : colors.gold }]}>
            <Text style={styles.teamLabel}>{i === 0 ? S.teamA : S.teamB}</Text>
            <Text style={styles.teamNames}>{names.join(" & ")}</Text>
          </Animated.View>
        ))}
        {[teamA, teamB].length === 2 && <Text style={[styles.count, { fontSize: 28, textAlign: "center" }]}>VS</Text>}
      </View>
      <View style={styles.bottom}>
        <Pressable onPress={onDone} style={styles.cta}>
          <Text style={styles.ctaText}>{doneLabel}</Text>
        </Pressable>
        <Pressable onPress={onAgain} style={styles.ghost}>
          <Text style={styles.ghostText}>{S.redraw}</Text>
        </Pressable>
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: "#0E0E0F", alignItems: "center", justifyContent: "center", gap: 24 },
  close: { position: "absolute", top: 56, right: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  overlayTop: { position: "absolute", top: 110, left: 24, right: 24, alignItems: "center", gap: 8 },
  kicker: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 2.4, color: colors.cream, textAlign: "center" },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.muted, textAlign: "center" },
  ring: { position: "absolute", width: 96, height: 96, borderRadius: 48, borderWidth: 8 },
  bottom: { position: "absolute", bottom: 48, left: 24, right: 24, gap: 10, alignItems: "stretch" },
  cta: { height: 56, borderRadius: 999, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  ctaText: { fontFamily: fonts.headBold, fontSize: 19, letterSpacing: 1.2, color: colors.ink, textTransform: "uppercase" },
  ghost: { height: 44, alignItems: "center", justifyContent: "center" },
  ghostText: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 1, color: colors.soft, textTransform: "uppercase" },
  team: { borderWidth: 3, borderRadius: 20, padding: 16, gap: 4, backgroundColor: colors.deep },
  teamLabel: { fontFamily: fonts.headBold, fontSize: 12, letterSpacing: 2, color: colors.muted },
  teamNames: { fontFamily: fonts.display, fontSize: 30, color: colors.cream, textTransform: "uppercase" },
  count: { fontFamily: fonts.display, fontSize: 160, color: colors.cream },
});
