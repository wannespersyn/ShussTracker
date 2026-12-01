/**
 * LogOffline / SaveErrorToast
 *
 * After logging a game without a connection (design: Offline): the header
 * "Log a game · Result", a banner that you're offline, the card "Saved on
 * this phone" with every game of this crew that waits to sync (winners, vs
 * losers, time) and "Elo and stats update after syncing", then "Log another
 * game". SaveErrorToast is the design's SaveError: a card above the bottom
 * button with a retry, shown on the result step when saving failed.
 *
 * Exports: LogOffline, SaveErrorToast
 */
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { format, useT } from "@/lib/i18n";
import { usePendingGames } from "@/lib/pending-games";
import { PressableScale } from "@/components/ui";
import { colors, fonts, goldA } from "@/theme";

/** Header of the offline / error screens: back button, "Log a game" and "Result". */
export function LogResultHeader({ onBack }: { onBack: () => void }) {
  const { t } = useT();
  return (
    <View style={styles.header}>
      <PressableScale onPress={onBack} accessibilityRole="button" accessibilityLabel={t.common.back} hitSlop={2} style={styles.back}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <Path d="m15 5-7 7 7 7" />
        </Svg>
      </PressableScale>
      <View style={{ flex: 1 }}>
        <Text style={styles.headTitle}>{t.log.title}</Text>
        <Text style={styles.headSub}>{t.offlineLog.result}</Text>
      </View>
    </View>
  );
}

export function LogOffline({ crewId, onClose, onAnother }: { crewId: string; onClose: () => void; onAnother: () => void }) {
  const { t } = useT();
  const O = t.offlineLog;
  const games = usePendingGames().filter((g) => g.crewId === crewId);
  const time = (iso: string) => new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return (
    <View style={styles.screen}>
      <LogResultHeader onBack={onClose} />
      <View style={styles.banner}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0" />
          <Path d="M12 20h.01" strokeWidth={3} />
          <Path d="M3 3l18 18" />
        </Svg>
        <Text style={styles.bannerText}>{O.banner}</Text>
      </View>

      {games.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.kicker}>{O.saved}</Text>
            <View style={styles.countChip}>
              <Text style={styles.countText}>{games.length}</Text>
            </View>
          </View>
          {games.map((g, i) => (
            <Animated.View key={g.id} entering={FadeInDown.delay(i * 70).duration(250)} style={styles.row}>
              <View style={styles.sync}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A3.75 3.75 0 0 1 17.5 18" />
                  <Path d="M12 12v7M9 15l3-3 3 3" />
                </Svg>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={styles.rowTitle}>
                  {format(O.wonLine, { a: g.winners })}
                </Text>
                <Text numberOfLines={1} style={styles.rowSub}>
                  {format(O.vsLine, { b: g.losers })}
                </Text>
              </View>
              <Text style={styles.time}>{time(g.at)}</Text>
            </Animated.View>
          ))}
          <View style={styles.foot}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx={12} cy={12} r={9} />
              <Path d="M12 7v5l3 2" />
            </Svg>
            <Text style={styles.rowSub}>{O.after}</Text>
          </View>
        </View>
      )}
      <View style={{ flex: 1 }} />
      <PressableScale onPress={onAnother} accessibilityRole="button" style={styles.cta}>
        <Text style={styles.ctaText}>{O.another}</Text>
      </PressableScale>
    </View>
  );
}

export function SaveErrorToast({ saving, onRetry }: { saving: boolean; onRetry: () => void }) {
  const { t } = useT();
  const O = t.offlineLog;
  return (
    <Animated.View entering={FadeInDown.duration(250)} style={styles.toast} accessibilityRole="alert">
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.red} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 3 2 20h20Z" />
        <Path d="M12 10v4M12 17v.5" />
      </Svg>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.toastTitle}>{O.errorTitle}</Text>
        <Text style={styles.rowSub}>{O.errorSub}</Text>
      </View>
      <PressableScale onPress={onRetry} disabled={saving} accessibilityRole="button" hitSlop={4} style={styles.retry}>
        {saving ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.retryText}>{O.retry}</Text>}
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 16, paddingBottom: 8, gap: 16 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  headTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  headSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  banner: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.chip },
  bannerText: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.cream },
  card: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: 18, borderRadius: 20, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 14 },
  kicker: { fontFamily: fonts.headBold, fontSize: 14, letterSpacing: 1.7, textTransform: "uppercase", color: colors.muted },
  countChip: { height: 24, minWidth: 24, paddingHorizontal: 8, borderRadius: 12, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  countText: { fontFamily: fonts.display, fontSize: 15, color: colors.cream },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line },
  sync: { width: 36, height: 36, borderRadius: 12, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center" },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  rowSub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  time: { fontFamily: fonts.headBold, fontSize: 17, color: colors.muted },
  foot: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  cta: { height: 52, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  ctaText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.red,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  toastTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream },
  retry: { height: 36, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  retryText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
});
