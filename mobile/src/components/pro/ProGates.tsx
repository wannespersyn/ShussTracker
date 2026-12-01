/**
 * Crew Pro gates — the locked card and the "crew is full" sheet
 *
 * Design: canvas rij 7 "Crew Pro" (startView locked / limit).
 * - ProLockedCard: on the tournament screens of a free crew, a card with a
 *   blurred list behind a lock, "Tournaments are Crew Pro", one line and
 *   "See Crew Pro" (→ /pro?from=locked).
 * - CrewFullSheet: a bottom sheet over a dimmed screen when a free crew has
 *   FREE_MAX_PLAYERS players: people icon, "{crew} is full", the bar
 *   (30 of 30), "See Crew Pro" (→ /pro?from=limit) and "Not now". Render it
 *   as the whole screen of a transparent-modal route (Invite, Add guest).
 * - crewIsFull: free crew (gates on) at or over the player limit.
 *
 * Exports: ProLockedCard, CrewFullSheet, crewIsFull
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { router } from "expo-router";
import { FREE_MAX_PLAYERS } from "@shared/plan";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { colors, fonts, goldA } from "@/theme";

/** `isPro` already respects PRO_GATES=off on the server. */
export function crewIsFull(crew: { isPro: boolean; members: number } | null | undefined): boolean {
  return !!crew && !crew.isPro && crew.members >= FREE_MAX_PLAYERS;
}

export function ProLockedCard() {
  const { t } = useT();
  const S = t.s7;
  return (
    <View style={styles.locked}>
      {/* The blurred list behind the lock (design: blur 3px, 55%). */}
      <View style={styles.ghost} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.ghostRow, { height: 22, width: "60%", borderRadius: 6 }]} />
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.ghostRow} />
        ))}
      </View>
      <View style={styles.lockedBody}>
        <View style={styles.lockTile}>
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Rect x={5} y={11} width={14} height={10} rx={2} />
            <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </Svg>
        </View>
        <Text style={styles.lockedTitle} accessibilityRole="header">
          {S.lockedTitle}
        </Text>
        <Text style={styles.lockedText}>{S.lockedBody}</Text>
        <PressableScale onPress={() => router.push({ pathname: "/pro", params: { from: "locked" } })} accessibilityRole="button" style={styles.lockedBtn}>
          <Text style={styles.primaryText}>{S.seePro}</Text>
        </PressableScale>
      </View>
    </View>
  );
}

export function CrewFullSheet({ crewName, members }: { crewName: string; members: number }) {
  const { t } = useT();
  const S = t.s7;
  const insets = useSafeAreaInsets();
  const close = () => router.back();
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={t.sheets.close} />
      <Animated.View entering={SlideInDown.duration(320)} style={[styles.sheet, { paddingBottom: Math.max(34, insets.bottom + 16) }]}>
        <View style={styles.grab} />
        <View style={styles.iconTile}>
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Circle cx={9} cy={8} r={3.5} />
            <Path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
            <Path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
          </Svg>
        </View>
        <Text style={styles.fullTitle} accessibilityRole="header">
          {format(S.fullTitle, { crew: crewName })}
        </Text>
        <Text style={styles.fullText}>{format(S.fullBody, { n: FREE_MAX_PLAYERS })}</Text>
        <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: FREE_MAX_PLAYERS, now: Math.min(members, FREE_MAX_PLAYERS) }}>
          <View style={[styles.barFill, { width: `${Math.min(100, (members / FREE_MAX_PLAYERS) * 100)}%` }]} />
        </View>
        <Text style={styles.count}>{format(S.fullCount, { n: members, max: FREE_MAX_PLAYERS })}</Text>
        <PressableScale onPress={() => router.replace({ pathname: "/pro", params: { from: "limit" } })} accessibilityRole="button" style={[styles.primary, { marginTop: 8 }]}>
          <Text style={styles.primaryText}>{S.seePro}</Text>
        </PressableScale>
        <PressableScale onPress={close} accessibilityRole="button" style={styles.secondary}>
          <Text style={styles.secondaryText}>{S.notNow}</Text>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  locked: { height: 300, borderRadius: 20, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  ghost: { position: "absolute", top: 16, left: 16, right: 16, bottom: 16, gap: 10, opacity: 0.35 },
  ghostRow: { height: 54, borderRadius: 12, backgroundColor: colors.chip },
  lockedBody: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 30 },
  lockTile: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  lockedTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 25, letterSpacing: 0.5, textTransform: "uppercase", textAlign: "center", color: colors.cream },
  lockedText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, textAlign: "center", color: colors.soft },
  lockedBtn: { height: 46, paddingHorizontal: 22, marginTop: 4, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 22, paddingHorizontal: 24, gap: 10, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.raised },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.chip },
  iconTile: { width: 46, height: 46, marginTop: 6, borderRadius: 14, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center" },
  fullTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 27, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  fullText: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft },
  bar: { height: 8, marginTop: 6, marginBottom: 2, borderRadius: 4, backgroundColor: colors.chip, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: colors.gold },
  count: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  primary: { height: 52, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  secondary: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  secondaryText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
});
