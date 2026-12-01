/**
 * BracketLandscape (canvas TBracketLandscape, 844×390)
 *
 * The whole knock-out side by side when the phone is turned: one column per
 * round from the first knock-out round, then the champion (or "To be
 * decided"). Third place sits under the final. Scrolls sideways when there
 * are more rounds than fit.
 *
 * Exports: BracketLandscape
 */
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { TournamentLive } from "@/lib/db/tournament-live";
import { format, useT } from "@/lib/i18n";
import { koRoundLower, koRoundTitle, koRounds, teamMap, teamName } from "@/lib/tournament-view";
import { KoCard, koLabel } from "@/components/tournament/Matches";
import { Trophy } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

export function BracketLandscape({ live }: { live: TournamentLive }) {
  const { t } = useT();
  const L = t.tl;
  const insets = useSafeAreaInsets();
  const { winners, third } = koRounds(live);
  const champ = live.champion ? teamName(teamMap(live).get(live.champion), live) : null;
  return (
    <View style={[styles.screen, { paddingLeft: Math.max(16, insets.left), paddingRight: Math.max(16, insets.right) }]}>
      <View style={styles.top}>
        <Text style={styles.name} numberOfLines={1}>
          {live.name}
        </Text>
        <Text style={styles.sub}>{winners[0] ? format(L.koFrom, { round: koRoundLower(winners[0].length, L) }) : L.koNotYet}</Text>
        <Text style={[styles.sub, { marginLeft: "auto" }]}>{L.turnBack}</Text>
      </View>
      <ScrollView horizontal contentContainerStyle={{ gap: 14, paddingBottom: 12 }}>
        {winners.map((round, i) => (
          <View key={i} style={styles.col}>
            <Text style={styles.colTitle}>{koRoundTitle(round.length, L)}</Text>
            <View style={styles.colBody}>
              {round.map((m) => (
                <KoCard key={m.id} live={live} m={m} rounds={winners} label={koLabel(live, m, L)} />
              ))}
              {i === winners.length - 1 && third && <KoCard live={live} m={third} rounds={winners} label={L.third} />}
            </View>
          </View>
        ))}
        <View style={styles.col}>
          <Text style={styles.colTitle}>{L.champion}</Text>
          <View style={[styles.colBody, { alignItems: "center" }]}>
            <Trophy size={64} />
            <Text style={[styles.champ, !champ && { color: colors.dim, fontFamily: fonts.body, fontSize: 13 }]}>{champ ?? L.tbd}</Text>
          </View>
        </View>
      </ScrollView>
      <Text style={styles.note}>{L.landscapeNote}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface, paddingTop: 14, gap: 10 },
  top: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  name: { fontFamily: fonts.display, fontSize: 22, textTransform: "uppercase", color: colors.cream },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  col: { width: 180, gap: 8 },
  colTitle: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  colBody: { flex: 1, justifyContent: "space-around", gap: 8 },
  champ: { fontFamily: fonts.display, fontSize: 20, textTransform: "uppercase", color: colors.gold, textAlign: "center" },
  note: { fontFamily: fonts.body, fontSize: 11, color: colors.dim, paddingBottom: 8 },
});
