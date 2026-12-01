/**
 * OrganiserView (canvas TOrganiser)
 *
 * What an organiser (maker, co-organiser or crew admin) sees on the phone:
 * "Your next match" on top when the organiser plays too, Pause / Resume and
 * "Call next (n)", "To confirm" with Edit / Confirm, a compact
 * "Now · 10 mats" list (Call next on done mats), the Knock-out card (Start
 * knock-out once every poule match is confirmed), and links to Teams (laptop
 * view), Schedule, Tournament settings and the TV screen.
 *
 * Exports: OrganiserView
 */
import { useState } from "react";
import { useNow } from "@/lib/useNow";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import type { LiveMatch, TournamentLive } from "@/lib/db/tournament-live";
import { format, useT } from "@/lib/i18n";
import { koRoundLower, minutesSince, myNextMatch, nextMatchLine, pouleLabelOf, teamMap, teamName } from "@/lib/tournament-view";
import { openLaptop, openTv } from "@/lib/tournament-nav";
import { Header } from "@/components/Header";
import { ResultSheet } from "@/components/tournament/Matches";
import { Icon, IconButton, NavRow, Panel, SectionHead, tourStyles } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

type Act = (path: string, body?: unknown, method?: "POST" | "PUT" | "PATCH" | "DELETE") => Promise<boolean>;

export function OrganiserView({ live, act, busy, refreshing, reload }: { live: TournamentLive; act: Act; busy: string | null; refreshing: boolean; reload: () => void }) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const name = (id: string | null) => teamName(teams.get(id ?? ""), live, L.tbd);
  const [edit, setEdit] = useState<LiveMatch | null>(null);
  const now = useNow();

  const paused = live.status === "paused";
  const callable = live.plan.callable.length;
  const pending = live.matches.filter((m) => live.toConfirm.includes(m.id));
  const mats = live.plan.mats;
  const count = (s: string) => mats.filter((m) => m.state === s).length;
  const poulesDone = live.stage === "poules" && live.poules.length > 0 && live.matches.filter((m) => m.bracket === "poule").every((m) => m.status === "confirmed");
  const ago = (iso: string | null) => {
    const n = minutesSince(iso, now);
    return n < 1 ? L.agoNow : format(L.agoMin, { n });
  };
  const me = live.viewer.teamId ? teams.get(live.viewer.teamId) : undefined;
  const mine = me ? myNextMatch(live, me.id) : undefined;
  const mate = me?.players.find((p) => p.id !== live.viewer.userId) ?? me?.players[1];
  const koTeams = live.poules.length * live.settings.teamsThrough;
  let koMatches = 1;
  while (koMatches * 2 < koTeams) koMatches *= 2;
  const startKo = () =>
    Alert.alert(L.startKo, L.startKoBody, [
      { text: t.game.cancel, style: "cancel" },
      { text: L.startKo, onPress: () => void act("/knockout") },
    ]);
  const mamaText = (n: number) => format(n === 1 || n === 0 ? L.mamaN : L.mamasN, { n });

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top"]}>
      <Header
        title={live.name}
        sub={format(L.youOrg, { played: live.stats.played, total: live.stats.total })}
        right={<IconButton name="gear" label={L.settingsA11y} onPress={() => router.push({ pathname: "/tournaments/[id]/settings", params: { id: live.id } })} />}
      />
      <ScrollView contentContainerStyle={tourStyles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.gold} />}>
        {me && mine && (
          <View style={styles.next}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={[styles.kicker, { flex: 1, color: colors.gold }]}>{L.nextMatch}</Text>
              {mine.pouleId && <Text style={styles.kicker}>{format(L.poule, { l: pouleLabelOf(live, mine.pouleId) })}</Text>}
            </View>
            <Text style={tourStyles.title}>{`${name(mine.a)} ${L.vs} ${name(mine.b)}`}</Text>
            <Text style={styles.small}>{`${format(L.youAnd, { name: mate?.name ?? "" })} · ${nextMatchLine(live, mine, L)}`}</Text>
          </View>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable onPress={() => void act("/pause", { paused: !paused })} disabled={busy === "/pause"} accessibilityRole="button" style={[styles.big, styles.bigOutline]}>
            <Icon name={paused ? "play" : "pause"} size={18} />
            <Text style={styles.bigText}>{paused ? L.resume : L.pause}</Text>
          </Pressable>
          <Pressable
            onPress={() => void act("/call-next")}
            disabled={!callable || busy === "/call-next"}
            accessibilityRole="button"
            style={[styles.big, styles.bigGold, !callable && { opacity: 0.45 }]}
          >
            <Icon name="next" size={18} color={colors.onFill} />
            <Text style={[styles.bigText, { color: colors.onFill }]}>{format(L.callNextN, { n: callable })}</Text>
          </Pressable>
        </View>

        {pending.length > 0 && (
          <>
            <SectionHead label={format(L.toConfirmN, { n: pending.length })} />
            {pending.map((m) => {
              const winA = m.winner === m.a;
              return (
                <View key={m.id} style={[styles.confirm, m.overdue && { borderColor: colors.gold }]}>
                  <Text style={tourStyles.name}>
                    {format(L.beat, { w: name(m.winner), l: name(winA ? m.b : m.a) })} · {mamaText(winA ? m.mamasA : m.mamasB)}
                  </Text>
                  <Text style={styles.small}>{format(m.overdue ? L.enteredOverdue : L.enteredMeta, { name: m.enteredBy?.name ?? "—", mat: m.mat ?? "–", ago: ago(m.endedAt) })}</Text>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                    <Pressable onPress={() => setEdit(m)} accessibilityRole="button" style={[tourStyles.smallBtn, { flex: 1 }]}>
                      <Text style={tourStyles.smallBtnText}>{L.edit}</Text>
                    </Pressable>
                    <Pressable onPress={() => void act(`/matches/${m.id}/confirm`)} accessibilityRole="button" style={[tourStyles.goldBtn, { flex: 1 }]}>
                      <Text style={tourStyles.goldBtnText}>{L.confirm}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </>
        )}

        <SectionHead label={mats.length === 1 ? L.nowMat1 : format(L.nowMats, { n: mats.length })} meta={format(L.matCounts, { p: count("playing"), d: count("done"), f: count("free") })} />
        <Panel>
          {mats.map((v, i) => {
            const m = v.matchId ? live.matches.find((x) => x.id === v.matchId) : undefined;
            return (
              <View key={v.mat} style={[styles.matRow, i > 0 && styles.line]}>
                <Text style={styles.matLbl}>{format(L.matN, { n: v.mat })}</Text>
                <Text numberOfLines={1} style={[styles.matText, v.state === "free" && { color: colors.muted }]}>
                  {!m || v.state === "free" ? L.freeLine : format(v.state === "done" ? L.matLineDone : L.matLine, { a: name(m.a), b: name(m.b) })}
                </Text>
                {v.state === "done" ? (
                  <Pressable onPress={() => void act("/call-next", { mat: v.mat })} accessibilityRole="button" style={tourStyles.smallBtn}>
                    <Text style={tourStyles.smallBtnText}>{L.callNext}</Text>
                  </Pressable>
                ) : (
                  <Text style={[tourStyles.tag, v.state === "playing" && { color: colors.cream }]}>
                    {v.state === "free" ? L.freeU : format(L.minU, { n: minutesSince(m?.startedAt ?? m?.calledAt ?? null, now) })}
                  </Text>
                )}
              </View>
            );
          })}
        </Panel>

        {live.stage === "poules" && live.poules.length > 0 && (
          <View style={styles.ko}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={tourStyles.name}>{L.tabKo}</Text>
              <Text style={styles.small}>{format(L.koCardSub, { n: live.settings.teamsThrough, round: koRoundLower(koMatches, L) })}</Text>
            </View>
            <Pressable
              onPress={startKo}
              disabled={!poulesDone}
              accessibilityRole="button"
              accessibilityState={{ disabled: !poulesDone }}
              style={[tourStyles.smallBtn, !poulesDone && { opacity: 0.45 }]}
            >
              <Text style={tourStyles.smallBtnText}>{L.startKo}</Text>
            </Pressable>
          </View>
        )}

        <Panel>
          <NavRow first icon="users" label={L.teamsRow} meta={String(live.teams.length)} onPress={() => openLaptop(live.id, "teams")} />
          <NavRow
            icon="list"
            label={L.scheduleRow}
            meta={format(L.queueN, { n: live.plan.queue.length })}
            onPress={() => router.push({ pathname: "/tournaments/[id]/live", params: { id: live.id } })}
          />
          <NavRow icon="gear" label={L.settingsRow} onPress={() => router.push({ pathname: "/tournaments/[id]/settings", params: { id: live.id } })} />
          <NavRow icon="tv" label={L.tvRow} onPress={() => openTv(live.id)} />
        </Panel>
        <Text style={[tourStyles.note, { textAlign: "center" }]}>{L.laptopNote}</Text>
      </ScrollView>
      <ResultSheet key={edit?.id ?? "none"} edit live={live} match={edit} onClose={() => setEdit(null)} act={act} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  big: { flex: 1, height: 52, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  bigOutline: { borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.raised },
  bigGold: { backgroundColor: colors.fill },
  bigText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream },
  confirm: { gap: 4, padding: 14, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  next: { gap: 6, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.tint, borderWidth: 1.5, borderColor: colors.gold },
  ko: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  matRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingVertical: 6 },
  matLbl: { width: 50, fontFamily: fonts.headBold, fontSize: 14, color: colors.muted },
  matText: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
});
