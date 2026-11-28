/**
 * EventsTab
 *
 * The Crew tab's Events section (design: Crew → Events): live events as big
 * cards (LIVE badge, kind and size, name), then
 * "Earlier" with finished ones (icon, name, date and winner), and "+ New
 * event", which asks tournament or Americano / Mexicano. Free crews get the
 * Crew Pro locked card instead of "+ New event" (canvas rij 7 "Crew Pro").
 *
 * Exports: EventsTab
 */
import { ActionSheetIOS, Alert, Platform, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import type { CrewEvent } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { openEvent } from "@/components/events/CrewEvents";
import { ProLockedCard } from "@/components/pro/ProGates";
import { colors, fonts, goldA } from "@/theme";

function Chevron() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 6l6 6-6 6" />
    </Svg>
  );
}

export function EventsTab({ crewId, events, pro }: { crewId: string; events: CrewEvent[]; pro: boolean }) {
  const { t, locale } = useT();
  const C = t.crew2;
  const kind = (e: CrewEvent) => (e.kind === "bracket" ? C.tournament : e.format === "mexicano" ? C.mexicano : C.americano);
  const date = (iso: string) => new Intl.DateTimeFormat(locale === "nl" ? "nl-BE" : "en-GB", { day: "numeric", month: "short" }).format(new Date(iso));
  const live = events.filter((e) => e.live);
  const earlier = events.filter((e) => !e.live);

  function newEvent() {
    const bracket = () => router.push({ pathname: "/tournaments/new", params: { crewId } });
    const rotation = () => router.push({ pathname: "/americano/new", params: { crewId } });
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions({ title: C.newWhich, options: [C.bracket, C.rotation, C.cancel], cancelButtonIndex: 2 }, (i) => (i === 0 ? bracket() : i === 1 ? rotation() : null));
    } else {
      Alert.alert(C.newWhich, undefined, [
        { text: C.bracket, onPress: bracket },
        { text: C.rotation, onPress: rotation },
        { text: C.cancel, style: "cancel" },
      ]);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      {live.map((e) => (
        <PressableScale key={`${e.kind}-${e.id}`} onPress={() => openEvent(e)} accessibilityRole="button" style={styles.liveCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={styles.liveBadge}>
              <Text style={styles.liveBadgeText}>{C.live}</Text>
            </View>
            <Text style={styles.meta}>{format(C.eventMeta, { kind: kind(e), n: e.players })}</Text>
          </View>
          <Text style={styles.liveName}>{e.name}</Text>
        </PressableScale>
      ))}

      {earlier.length > 0 && (
        <>
          <Text style={styles.kicker}>{C.earlier}</Text>
          <View style={styles.list}>
            {earlier.map((e, i) => (
              <PressableScale key={`${e.kind}-${e.id}`} onPress={() => openEvent(e)} accessibilityRole="button" style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
                <View style={styles.icon}>
                  {e.kind === "rotation" ? (
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                      <Path d="M21 3v5h-5" />
                    </Svg>
                  ) : (
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
                      <Path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
                    </Svg>
                  )}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text numberOfLines={1} style={styles.name}>
                    {e.name}
                  </Text>
                  <Text numberOfLines={1} style={styles.sub}>
                    {e.champion ? format(C.wonBy, { date: date(e.createdAt), name: e.champion }) : format(C.noWinner, { date: date(e.createdAt) })}
                  </Text>
                </View>
                <Chevron />
              </PressableScale>
            ))}
          </View>
        </>
      )}

      {pro ? (
        <PressableScale onPress={newEvent} accessibilityRole="button" style={styles.newBtn}>
          <Text style={styles.newText}>{C.newEvent}</Text>
        </PressableScale>
      ) : (
        <ProLockedCard />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  liveCard: { gap: 8, padding: 16, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  liveBadge: { height: 20, paddingHorizontal: 7, borderRadius: 10, backgroundColor: colors.red, justifyContent: "center" },
  liveBadgeText: { fontFamily: fonts.display, fontSize: 12, letterSpacing: 1.2, color: colors.surface },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  liveName: { fontFamily: fonts.display, fontSize: 26, lineHeight: 28, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  kicker: { fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 1.6, textTransform: "uppercase", color: colors.muted },
  list: { paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  icon: { width: 36, height: 36, borderRadius: 10, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center" },
  name: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  newBtn: { height: 52, borderRadius: 26, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  newText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
});
