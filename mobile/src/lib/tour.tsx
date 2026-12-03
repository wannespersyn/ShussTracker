/**
 * First-time tour (canvas rij 1 "Tour")
 *
 * Welcome card → a spotlight per tab on the real screen (the app jumps to
 * that tab, the tab bar follows; "1 of 4") → end card. Spots: the Crew
 * section row (falls back to the crew title on an empty crew), the Log a
 * game tab, the Stats header + screen tabs, the Me header + profile row.
 * Shows once per user on this phone, the first time the tabs open (or after
 * joining/starting a crew); Settings → "Replay the tour" starts it again.
 * Rendered in a transparent Modal so no screen or sheet can lie above it.
 *
 * Exports: TourProvider, useTour, useTourTarget, TourOverlay, TourTarget
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Image, Modal, Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import Svg, { Path, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { Txt } from "@/components/ui";
import { colors, fonts, goldA } from "@/theme";

export type TourTarget = "crew" | "crewTitle" | "stats" | "me";
type Box = { x: number; y: number; w: number; h: number };
type Step = { id: "welcome" | "crew" | "log" | "stats" | "me" | "end"; route: "/" | "/crew" | "/stats" | "/me"; pad: number; r: number };

const STEPS: Step[] = [
  { id: "welcome", route: "/", pad: 0, r: 0 },
  { id: "crew", route: "/crew", pad: 4, r: 12 },
  { id: "log", route: "/crew", pad: 0, r: 28 },
  { id: "stats", route: "/stats", pad: 8, r: 16 },
  { id: "me", route: "/me", pad: 8, r: 18 },
  { id: "end", route: "/", pad: 0, r: 0 },
];
const LAST = STEPS.length - 1;
const SPOTS = STEPS.filter((s) => s.id !== "welcome" && s.id !== "end").length;
const seenKey = (userId: string) => `tour_seen_${userId}`;
const LOGO = require("../../assets/images/icon.png");

type Ctx = {
  step: number | null;
  boxes: Partial<Record<TourTarget, Box>>;
  setBox: (k: TourTarget, b: Box | null) => void;
  go: (i: number) => void;
  stop: (to?: "/" | null) => void;
  /** Starts the tour if this user hasn't seen it on this phone. */
  requestTour: () => void;
  /** Starts the tour from the welcome card (Settings → Replay the tour). */
  startTour: () => void;
};
const TourCtx = createContext<Ctx | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const userId = me?.user.id;
  const [step, setStep] = useState<number | null>(null);
  const [boxes, setBoxes] = useState<Partial<Record<TourTarget, Box>>>({});

  const setBox = useCallback((k: TourTarget, b: Box | null) => {
    setBoxes((prev) => {
      const p = prev[k];
      if (b && p && p.x === b.x && p.y === b.y && p.w === b.w && p.h === b.h) return prev;
      if (!b && !p) return prev;
      const next = { ...prev };
      if (b) next[k] = b;
      else delete next[k];
      return next;
    });
  }, []);

  const go = useCallback((i: number) => {
    const s = STEPS[Math.max(0, Math.min(LAST, i))];
    // The overlay lives in the tabs layout: close any modal or pushed screen above it first
    // (else e.g. the closing "New crew" sheet stays on top, dims the tour and eats the taps).
    // The tour sits in its own native layer (Modal) above everything; wait for a closing sheet to be gone first,
    // else iOS presents the tour on that sheet and it disappears with it (or the sheet stays on top as a black layer).
    const show = () => {
      setStep(STEPS.indexOf(s));
      router.navigate(s.route);
    };
    if (router.canDismiss()) {
      router.dismissAll();
      setTimeout(show, 400);
    } else show();
  }, []);

  const stop = useCallback((to: "/" | null = "/") => {
    setStep(null);
    if (to) router.navigate(to);
  }, []);

  // Stable, so the tabs layout can call it from an effect on first launch.
  const requestTour = useCallback(() => {
    if (!userId) return;
    SecureStore.getItemAsync(seenKey(userId))
      .then((v) => {
        if (v === "1") return;
        void SecureStore.setItemAsync(seenKey(userId), "1").catch(() => {});
        // Let the "New crew" sheet (or the first screen) settle before the tour takes over.
        setTimeout(() => go(0), 500);
      })
      .catch(() => {});
  }, [userId, go]);

  const value = useMemo<Ctx>(() => ({ step, boxes, setBox, go, stop, startTour: () => go(0), requestTour }), [step, boxes, setBox, go, stop, requestTour]);
  return <TourCtx.Provider value={value}>{children}</TourCtx.Provider>;
}

export function useTour() {
  const ctx = useContext(TourCtx);
  if (!ctx) throw new Error("useTour() must be used inside <TourProvider>");
  return ctx;
}

/** Marks a view as a tour spot: spread the result on a View (`{...target}`). */
export function useTourTarget(key: TourTarget) {
  const ctx = useContext(TourCtx);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const step = ctx?.step ?? null;
  const setBox = ctx?.setBox;
  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y, w, h) => {
      if (w > 0 && h > 0) setBox?.(key, { x, y, w, h });
    });
  }, [setBox, key]);
  // Re-measure on every step (the tab switch moves things), and once more after the screen settles.
  useEffect(() => {
    if (step == null) return;
    const a = setTimeout(measure, 60);
    const b = setTimeout(measure, 400);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [step, measure]);
  useEffect(() => () => setBox?.(key, null), [setBox, key]);
  return { ref, collapsable: false, onLayout: step != null ? measure : undefined };
}

/** Rounded-rect sub-path (clockwise) for the spotlight hole. */
function hole({ x, y, w, h }: Box, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  return `M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`;
}

/** The tour in a transparent Modal: its own native layer above every screen and sheet (nothing can cover it). */
export function TourOverlay() {
  const { step, stop } = useTour();
  return (
    <Modal visible={step != null} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => stop()}>
      <TourLayer />
    </Modal>
  );
}

function TourLayer() {
  const { step, boxes, go, stop } = useTour();
  const { t } = useT();
  const T = t.guide;
  const { crew } = useCrew();
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ w: 0, h: 0 });
  if (step == null) return null;
  const s = STEPS[step];
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const { w: W, h: H } = size;

  const dots = (
    <View style={styles.dots}>
      {STEPS.map((_, k) => (
        <View key={k} style={[styles.dot, k === step && { width: 16, backgroundColor: colors.gold }]} />
      ))}
    </View>
  );

  if (s.id === "welcome" || s.id === "end") {
    return (
      <View style={styles.fill} onLayout={onLayout} accessibilityViewIsModal>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} />
        <View style={styles.center}>
          <View style={styles.bigCard}>
            {s.id === "welcome" ? (
              <>
                <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
                <Txt style={styles.bigTitle}>{T.welcomeTitle}</Txt>
                <Txt style={styles.bigBody}>{T.welcomeBody}</Txt>
                <Btn label={T.showMe} kind="fill" onPress={() => go(1)} />
                <Btn label={T.skipWelcome} kind="text" onPress={() => stop()} />
              </>
            ) : (
              <>
                <View style={styles.check}>
                  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <Path d="m5 12 5 5 9-10" />
                  </Svg>
                </View>
                <Txt style={styles.bigTitle}>{T.endTitle}</Txt>
                <Txt style={styles.bigBody}>{T.endBody}</Txt>
                <Btn
                  label={T.logFirst}
                  kind="fill"
                  onPress={() => {
                    stop(null);
                    router.navigate("/log");
                  }}
                />
                <Btn
                  label={T.invite}
                  kind="line"
                  onPress={() => {
                    stop(null);
                    // Let the tour Modal close before the invite sheet presents (iOS: one presentation at a time).
                    if (crew) setTimeout(() => router.push({ pathname: "/crews/[id]/invite", params: { id: crew.id } }), 350);
                  }}
                />
                <Btn label={T.replay} kind="small" onPress={() => go(0)} />
              </>
            )}
            {dots}
          </View>
        </View>
      </View>
    );
  }

  // The spot: a registered view, or (Log a game) the middle tab of the floating tab bar (same maths as (tabs)/_layout.tsx).
  let target: Box | undefined;
  if (s.id === "log") {
    const tabW = (W - 32 - 2 - 8 - 8) / 5;
    const barTop = H - Math.max(16, insets.bottom - 8) - 64;
    target = W ? { x: 16 + 1 + 4 + 2 * (tabW + 2), y: barTop + 5, w: tabW, h: 54 } : undefined;
  } else if (s.id === "crew") target = boxes.crew ?? boxes.crewTitle;
  else target = boxes[s.id];
  const spot = target && { x: target.x - s.pad, y: target.y - s.pad, w: target.w + 2 * s.pad, h: target.h + 2 * s.pad };
  const n = STEPS.slice(0, step + 1).filter((x) => x.id !== "welcome" && x.id !== "end").length;
  const copy = { crew: [T.crewTitle, T.crewBody], log: [t.nav.log, T.logBody], stats: [T.statsTitle, format(T.statsBody, { edit: t.s3.edit })], me: [T.meTitle, T.meBody] }[s.id];
  const cardPos = !spot ? { top: H * 0.3 } : spot.y + spot.h / 2 < H / 2 ? { top: spot.y + spot.h + 22 } : { bottom: H - spot.y + 34 };

  return (
    <View style={styles.fill} onLayout={onLayout} accessibilityViewIsModal>
      {W > 0 && (
        <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={`M0 0H${W}V${H}H0Z${spot ? hole(spot, s.r) : ""}`} fill={DIM} fillRule="evenodd" />
          {spot && <Rect x={spot.x - 4} y={spot.y - 4} width={spot.w + 8} height={spot.h + 8} rx={s.r + 4} fill="none" stroke={colors.gold} strokeWidth={2} />}
        </Svg>
      )}
      <View style={[styles.card, cardPos]}>
        <Txt style={styles.count}>{format(T.count, { n, total: SPOTS })}</Txt>
        <Txt style={styles.title}>{copy[0]}</Txt>
        <Txt style={styles.body}>{copy[1]}</Txt>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={() => stop()} hitSlop={{ top: 2, bottom: 2 }} style={styles.skip}>
            <Txt style={styles.skipText}>{T.skip}</Txt>
          </Pressable>
          <View style={{ flex: 1 }} />
          {step > 1 && (
            <Pressable accessibilityRole="button" onPress={() => go(step - 1)} hitSlop={{ top: 2, bottom: 2 }} style={({ pressed }) => [styles.back, pressed && { opacity: 0.8 }]}>
              <Txt style={styles.backText}>{T.back}</Txt>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" onPress={() => go(step + 1)} hitSlop={{ top: 2, bottom: 2 }} style={({ pressed }) => [styles.next, pressed && { opacity: 0.8 }]}>
            <Txt style={styles.nextText}>{T.next}</Txt>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Btn({ label, kind, onPress }: { label: string; kind: "fill" | "line" | "text" | "small"; onPress: () => void }) {
  const box = kind === "fill" ? styles.btnFill : kind === "line" ? styles.btnLine : kind === "text" ? styles.btnText : styles.btnSmall;
  const txt = kind === "fill" ? styles.btnFillText : kind === "line" ? styles.btnLineText : kind === "text" ? styles.skipText : styles.btnSmallText;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={kind === "small" ? 5 : 2} style={({ pressed }) => [box, pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] }]}>
      <Txt style={txt}>{label}</Txt>
    </Pressable>
  );
}

const DIM = "rgba(0,0,0,0.72)";

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, zIndex: 50 },
  center: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center", paddingHorizontal: 20 },
  bigCard: {
    paddingTop: 26,
    paddingHorizontal: 22,
    paddingBottom: 20,
    borderRadius: 24,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: "center",
    gap: 10,
  },
  logo: { width: 72, height: 72, borderRadius: 18 },
  check: { width: 56, height: 56, borderRadius: 28, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center" },
  bigTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.56, textTransform: "uppercase", color: colors.cream, textAlign: "center" },
  bigBody: { fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: "center" },
  btnFill: { alignSelf: "stretch", height: 46, borderRadius: 13, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center", marginTop: 8 },
  btnFillText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.onFill },
  btnLine: { alignSelf: "stretch", height: 44, borderRadius: 13, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  btnLineText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  btnText: { height: 40, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
  btnSmall: { height: 34, alignItems: "center", justifyContent: "center" },
  btnSmallText: { fontSize: 13, color: colors.muted },
  dots: { flexDirection: "row", gap: 6, marginTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.chip },
  card: {
    position: "absolute",
    left: 16,
    right: 16,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  count: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.gold },
  title: { fontFamily: fonts.display, fontSize: 23, lineHeight: 24, letterSpacing: 0.46, textTransform: "uppercase", color: colors.cream },
  body: { fontSize: 14, lineHeight: 20, color: colors.soft },
  actions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  skip: { height: 40, paddingHorizontal: 4, justifyContent: "center" },
  skipText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
  back: { height: 40, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center" },
  backText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  next: { height: 40, paddingHorizontal: 18, borderRadius: 12, backgroundColor: colors.fill, justifyContent: "center" },
  nextText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.onFill },
});
