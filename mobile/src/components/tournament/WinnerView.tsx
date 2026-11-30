/**
 * WinnerView (canvas TWinner)
 *
 * A finished tournament: the classic gold cup, "{name} · champions", the
 * team name (players under it, "won the final against …"), record / mamas /
 * teams, the 2-1-3 podium and Bracket / Share.
 *
 * Exports: WinnerView
 */
import { ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import type { TournamentLive } from "@/lib/db/tournament-live";
import { format, useT } from "@/lib/i18n";
import { koRounds, matchesOf, playersOf, teamMap, teamName } from "@/lib/tournament-view";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui";
import { Trophy, tourStyles } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

export function WinnerView({ live }: { live: TournamentLive }) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const champ = teams.get(live.champion ?? "")!;
  const { winners, third } = koRounds(live);
  const final = winners[winners.length - 1]?.[0];
  const runnerUp = final ? teams.get((final.winner === final.a ? final.b : final.a) ?? "") : undefined;
  const thirdTeam = third?.winner ? teams.get(third.winner) : undefined;
  const ms = matchesOf(live, champ.id).filter((m) => m.winner);
  const wins = ms.filter((m) => m.winner === champ.id).length;
  const mamas = ms.reduce((n, m) => n + (m.a === champ.id ? m.mamasA : m.mamasB), 0);
  const title = teamName(champ, live);
  const named = live.settings.teamNames !== "off" && !!champ.name;
  const podium = [
    { team: runnerUp, place: 2, h: 58 },
    { team: champ, place: 1, h: 84 },
    { team: thirdTeam, place: 3, h: 42 },
  ];

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top", "bottom"]}>
      <Header />
      <ScrollView contentContainerStyle={styles.content}>
        <Trophy />
        <Text style={styles.kicker}>{format(L.champions, { name: live.name })}</Text>
        <Text style={styles.title}>{title.toUpperCase()}</Text>
        <Text style={styles.sub}>{runnerUp ? format(L.wonFinal, { players: named ? playersOf(champ) : title, opp: teamName(runnerUp, live) }) : named ? playersOf(champ) : ""}</Text>
        <View style={styles.stats}>
          {[
            { v: `${wins}–${ms.length - wins}`, l: L.record },
            { v: String(mamas), l: L.mamas, red: true },
            { v: String(live.teams.length), l: L.teamsLbl },
          ].map((x) => (
            <View key={x.l} style={styles.stat}>
              <Text style={[styles.statV, x.red && { color: colors.red }]}>{x.v}</Text>
              <Text style={styles.statL}>{x.l}</Text>
            </View>
          ))}
        </View>
        <View style={styles.podium}>
          {podium.map((p) => (
            <View key={p.place} style={styles.pCol}>
              <Text numberOfLines={2} style={[styles.pName, p.place === 1 && { color: colors.cream, fontFamily: fonts.bodyBold }]}>
                {p.team ? teamName(p.team, live) : "—"}
              </Text>
              <View style={[styles.pBlock, { height: p.h }, p.place === 1 && { backgroundColor: colors.tintStrong }]}>
                <Text style={[styles.pNum, p.place === 1 && { color: colors.gold }]}>{p.place}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[tourStyles.footer, { flexDirection: "row", gap: 10, borderTopWidth: 0 }]}>
        <Button kind="outline" label={L.bracket} style={{ flex: 1 }} onPress={() => router.push({ pathname: "/tournaments/[id]/live", params: { id: live.id, tab: "knockout" } })} />
        <Button label={L.share} style={{ flex: 1 }} onPress={() => void Share.share({ message: format(L.shareMsg, { team: title, name: live.name }) })} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: "center", gap: 8, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  kicker: { marginTop: 2, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  title: { fontFamily: fonts.display, fontSize: 46, lineHeight: 46, letterSpacing: 0.5, color: colors.cream, textAlign: "center" },
  sub: { fontFamily: fonts.body, fontSize: 15, color: colors.soft, textAlign: "center" },
  stats: { alignSelf: "stretch", flexDirection: "row", gap: 8, marginTop: 12 },
  stat: { flex: 1, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, alignItems: "center", gap: 2 },
  statV: { fontFamily: fonts.display, fontSize: 26, color: colors.cream },
  statL: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  podium: { alignSelf: "stretch", flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 14 },
  pCol: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6, minWidth: 0 },
  pName: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 16, color: colors.soft, textAlign: "center" },
  pBlock: {
    alignSelf: "stretch",
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: colors.chip,
    alignItems: "center",
    paddingTop: 8,
  },
  pNum: { fontFamily: fonts.display, fontSize: 26, color: colors.muted },
});
