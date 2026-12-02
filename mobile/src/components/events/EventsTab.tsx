/**
 * EventsTab
 *
 * The Crew tab's Events section (canvas rij 6 Tournament hub + EmptyEvents):
 * live events as big cards (LIVE badge, "Tournament · 10 mats", name,
 * "Poules · 18 of 40 played · 20 teams"), then "Earlier" with finished ones
 * (icon, name, date and winner), and "New event", a sheet with Tournament /
 * Americano. Free crews get "New events need Crew Pro" instead (only the
 * owner can start Pro). No events yet: the empty state with "+ New event"
 * and "How do tournaments work?".
 *
 * Exports: EventsTab
 */
import { intlLocale } from "@/lib/i18n";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import type { CrewEvent } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { openEvent } from "@/components/events/CrewEvents";
import { BottomSheet } from "@/components/BottomSheet";
import { Icon, LiveBadge } from "@/components/tournament/parts";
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
  const L = t.tl;
  const [sheet, setSheet] = useState<"new" | "how" | null>(null);
  const kind = (e: CrewEvent) => (e.kind === "bracket" ? C.tournament : e.format === "mexicano" ? C.mexicano : C.americano);
  const date = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: "numeric",
      month: "short",
    }).format(new Date(iso));
  const live = events.filter((e) => e.live);
  const earlier = events.filter((e) => !e.live);
  const meta = (e: CrewEvent) =>
    e.kind === "bracket" && e.progress ? (e.progress.mats === 1 ? L.liveMeta1 : format(L.liveMeta, { mats: e.progress.mats })) : format(C.eventMeta, { kind: kind(e), n: e.players });
  const progress = (e: CrewEvent) => {
    const p = e.progress;
    if (!p) return null;
    if (p.stage === "poules") return format(L.progPoules, p);
    if (p.stage === "knockout") return format(L.progKo, p);
    return format(L.progBracket, p);
  };
  const go = (path: "/tournaments/new" | "/americano/new") => {
    setSheet(null);
    router.push({ pathname: path, params: { crewId } });
  };

  const newButton = pro ? (
    <PressableScale onPress={() => setSheet("new")} accessibilityRole="button" style={styles.newBtn}>
      <Icon name="plus" size={18} color={colors.onFill} stroke={2.4} />
      <Text style={styles.newText}>{L.newEvent}</Text>
    </PressableScale>
  ) : (
    <View style={styles.proCard}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
        <View style={styles.icon}>
          <Icon name="star" size={18} color={colors.gold} stroke={1.8} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name}>{L.proTitle}</Text>
          <Text style={styles.sub}>{L.proBody}</Text>
        </View>
      </View>
      <PressableScale onPress={() => router.push({ pathname: "/pro", params: { from: "locked" } })} accessibilityRole="button" style={styles.newBtn}>
        <Text style={styles.newText}>{L.proCta}</Text>
      </PressableScale>
      <Text style={[styles.sub, { textAlign: "center" }]}>{L.proOwner}</Text>
    </View>
  );

  return (
    <View style={{ gap: 14 }}>
      {events.length === 0 && (
        <View style={styles.empty}>
          <View style={[styles.icon, { width: 56, height: 56, borderRadius: 16 }]}>
            <Icon name="trophy" size={28} color={colors.gold} stroke={1.6} />
          </View>
          <Text style={styles.emptyTitle}>{L.emptyTitle}</Text>
          <Text style={[styles.sub, { textAlign: "center", fontSize: 14, lineHeight: 19 }]}>{L.emptyBody}</Text>
        </View>
      )}

      {live.map((e) => (
        <PressableScale key={`${e.kind}-${e.id}`} onPress={() => openEvent(e)} accessibilityRole="button" style={styles.liveCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <LiveBadge label={C.live} />
            <Text style={styles.meta}>{meta(e)}</Text>
          </View>
          <Text style={styles.liveName}>{e.name}</Text>
          {progress(e) && <Text style={styles.meta}>{progress(e)}</Text>}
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

      {pro && events.length === 0 ? (
        <>
          <PressableScale onPress={() => setSheet("new")} accessibilityRole="button" style={styles.newBtn}>
            <Text style={styles.newText}>{L.emptyNew}</Text>
          </PressableScale>
          <PressableScale onPress={() => setSheet("how")} accessibilityRole="button" style={styles.ghostBtn}>
            <Text style={styles.ghostText}>{L.emptyHow}</Text>
          </PressableScale>
        </>
      ) : (
        newButton
      )}

      <BottomSheet open={sheet === "new"} onClose={() => setSheet(null)} title={L.newEvent}>
        {(
          [
            ["/tournaments/new", "trophy", L.newTournament, L.newTournamentSub],
            ["/americano/new", "americano", L.newAmericano, L.newAmericanoSub],
          ] as const
        ).map(([path, icon, title, sub]) => (
          <PressableScale key={path} onPress={() => go(path)} accessibilityRole="button" style={styles.option}>
            <View style={styles.icon}>
              <Icon name={icon} size={18} color={colors.gold} stroke={1.6} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>{title}</Text>
              <Text style={styles.sub}>{sub}</Text>
            </View>
          </PressableScale>
        ))}
      </BottomSheet>
      <BottomSheet open={sheet === "how"} onClose={() => setSheet(null)} title={L.howTitle}>
        {[L.how1, L.how2, L.how3, L.how4].map((line, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            <Text style={[styles.name, { color: colors.gold, width: 16 }]}>{i + 1}</Text>
            <Text style={[styles.sub, { flex: 1, fontSize: 14, lineHeight: 19, color: colors.soft }]}>{line}</Text>
          </View>
        ))}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  liveCard: {
    gap: 8,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  liveName: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.cream,
  },
  kicker: {
    fontFamily: fonts.headBold,
    fontSize: 13,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: colors.muted,
  },
  list: {
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: colors.deep,
    borderWidth: 1,
    borderColor: colors.line,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: goldA(0.1),
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  newBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.fill,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  newText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.onFill },
  ghostBtn: { height: 44, alignItems: "center", justifyContent: "center" },
  ghostText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
  proCard: {
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  empty: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 24,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 26,
    textTransform: "uppercase",
    color: colors.cream,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.deep,
    borderWidth: 1,
    borderColor: colors.line,
  },
});
