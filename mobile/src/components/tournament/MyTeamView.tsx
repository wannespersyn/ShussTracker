/**
 * MyTeamView (canvas TMyTeam)
 *
 * A player's own tournament screen: "You play with Robbe", the team name
 * card (Edit when teams name themselves, or for organisers), "Your next
 * match" with the mat and "We're ready", poule rank / record / mamas, all
 * matches of the team, a line on who enters results, and "Enter result ·
 * R2" at the bottom while a match runs. TConfirm pops up when the other
 * team entered a result.
 *
 * Exports: MyTeamView
 */
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import type { LiveMatch, TournamentLive } from "@/lib/db/tournament-live";
import { format, useT } from "@/lib/i18n";
import { koRounds, koRoundTitle, matchesOf, myNextMatch, nextMatchLine, ordinal, playersOf, teamMap, teamName } from "@/lib/tournament-view";
import { BottomSheet } from "@/components/BottomSheet";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui";
import { ConfirmSheet, ResultSheet, canEnter, useConfirmPrompt } from "@/components/tournament/Matches";
import { Icon, IconButton, Panel, SectionHead, tourStyles } from "@/components/tournament/parts";
import { colors, fonts, radius } from "@/theme";

type Act = (path: string, body?: unknown, method?: "POST" | "PUT" | "PATCH" | "DELETE") => Promise<boolean>;

/** "R2" for poule rounds, "QF" / "SF" / "Final" in the knock-out. */
function roundTag(live: TournamentLive, m: LiveMatch, L: ReturnType<typeof useT>["t"]["tl"]): string {
  if (m.bracket === "poule") return format(L.rN, { n: m.round });
  if (m.bracket === "third_place") return L.third;
  const round = koRounds(live).winners.find((r) => r.some((x) => x.id === m.id));
  if (!round) return format(L.rN, { n: m.round });
  return round.length === 4 ? L.abbrQ : round.length === 2 ? L.abbrS : round.length === 1 ? L.rFinal : koRoundTitle(round.length, L);
}

export function MyTeamView({ live, act, busy, refreshing, reload }: { live: TournamentLive; act: Act; busy: string | null; refreshing: boolean; reload: () => void }) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const me = teams.get(live.viewer.teamId ?? "")!;
  const mate = me.players.find((p) => p.id !== live.viewer.userId) ?? me.players[1];
  const [nameOpen, setNameOpen] = useState(false);
  const [draft, setDraft] = useState(me.name ?? "");
  const [result, setResult] = useState<LiveMatch | null>(null);
  const [toConfirm, dismissConfirm] = useConfirmPrompt(live);

  const s = live.settings;
  const canName = s.teamNames === "teams" || (s.teamNames === "organisers" && live.viewer.isOrganiser);
  const mine = matchesOf(live, me.id);
  const next = myNextMatch(live, me.id);
  const opp = next ? teams.get((next.a === me.id ? next.b : next.a) ?? "") : undefined;
  const nextLine = next ? nextMatchLine(live, next, L) : "";

  const poule = live.poules.find((p) => p.id === me.pouleId);
  const row = poule?.standings.find((x) => x.id === me.id);
  const decided = mine.filter((m) => m.winner);
  const wins = decided.filter((m) => m.winner === me.id).length;
  const mamas = mine.reduce((n, m) => n + (m.a === me.id ? m.mamasA : m.mamasB), 0);
  const running = mine.find((m) => !m.winner && (m.status === "called" || m.status === "playing"));
  const note = [
    s.scoreEntry === "organisers" ? L.noteOrg : s.scoreEntry === "players" ? L.notePlayers : L.noteEveryone,
    s.shotLogging === "off" ? L.shotOff : s.shotLogging === "optional" ? L.shotOpt : L.shotReq,
  ].join(" ");

  function enter(m: LiveMatch) {
    if (s.shotLogging === "required") router.push({ pathname: "/tournaments/[id]/match/[matchId]", params: { id: live.id, matchId: m.id } });
    else setResult(m);
  }

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top", "bottom"]}>
      <Header
        title={live.name}
        sub={format(L.playWith, { name: mate.name })}
        right={<IconButton name="list" label={L.tabSchedule} onPress={() => router.push({ pathname: "/tournaments/[id]/live", params: { id: live.id } })} />}
      />
      <ScrollView contentContainerStyle={tourStyles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.gold} />}>
        {s.teamNames !== "off" && (
          <View style={styles.nameCard}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.kicker}>{L.teamName}</Text>
              <Text style={tourStyles.title}>{me.name ?? playersOf(me)}</Text>
              <Text style={styles.small}>{format(L.teamNameNote, { players: playersOf(me) })}</Text>
            </View>
            {canName && (
              <Pressable onPress={() => setNameOpen(true)} accessibilityRole="button" style={[tourStyles.smallBtn, { flexDirection: "row", gap: 6 }]}>
                <Icon name="edit" size={14} />
                <Text style={tourStyles.smallBtnText}>{L.edit}</Text>
              </Pressable>
            )}
          </View>
        )}

        {next && opp && (
          <View style={styles.next}>
            <Text style={[styles.kicker, { color: colors.gold }]}>{L.nextMatch}</Text>
            <Text style={tourStyles.title}>{format(L.vsTeam, { team: teamName(opp, live) })}</Text>
            <Text style={styles.body}>{nextLine}</Text>
            {next.status === "called" && <Button label={L.ready} loading={busy === `/matches/${next.id}/start`} onPress={() => void act(`/matches/${next.id}/start`)} style={{ marginTop: 6 }} />}
          </View>
        )}

        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            { v: row ? ordinal(row.rank, L) : "—", l: poule ? format(L.poule, { l: poule.label }) : L.tabKo },
            { v: `${wins}–${decided.length - wins}`, l: L.record },
            { v: String(mamas), l: L.mamas, red: true },
          ].map((x) => (
            <View key={x.l} style={styles.stat}>
              <Text style={[styles.statV, x.red && mamas > 0 && { color: colors.red }]}>{x.v}</Text>
              <Text style={styles.small}>{x.l}</Text>
            </View>
          ))}
        </View>

        <SectionHead label={L.yourMatches} />
        <Panel>
          {mine.map((m, i) => {
            const other = teams.get((m.a === me.id ? m.b : m.a) ?? "");
            const myM = m.a === me.id ? m.mamasA : m.mamasB;
            const qi = live.plan.queue.find((x) => x.matchId === m.id);
            const status = m.winner
              ? `${m.winner === me.id ? L.won : L.lost}${myM ? ` · ${format(L.mShort, { n: myM })}` : ""}`
              : m.status === "entered"
                ? L.toConfirmU
                : m.status === "called" || m.status === "playing"
                  ? L.playingU
                  : qi?.ready && qi.mat
                    ? format(L.matN, { n: qi.mat })
                    : "—";
            return (
              <View key={m.id} style={[styles.mRow, i > 0 && styles.line]}>
                <Text style={styles.round}>{roundTag(live, m, L)}</Text>
                <Text numberOfLines={1} style={[tourStyles.name, { flex: 1 }]}>
                  {format(L.vsTeam, { team: teamName(other, live, L.tbd) })}
                </Text>
                <Text style={[tourStyles.tag, m.winner === me.id && { color: colors.mint }, (m.status === "called" || m.status === "playing") && !m.winner && { color: colors.red }]}>{status}</Text>
              </View>
            );
          })}
        </Panel>
        <Text style={tourStyles.hint}>{note}</Text>
      </ScrollView>

      {running && canEnter(live, running) && (
        <View style={tourStyles.footer}>
          <Button label={format(L.enterResult, { r: roundTag(live, running, L) })} onPress={() => enter(running)} />
        </View>
      )}

      <BottomSheet open={nameOpen} onClose={() => setNameOpen(false)} title={L.teamName}>
        <TextInput value={draft} onChangeText={setDraft} placeholder={L.teamNamePh} placeholderTextColor={colors.dim} maxLength={40} autoFocus style={styles.input} />
        <Button
          label={L.save}
          loading={busy === `/entrants/${me.id}`}
          onPress={async () => {
            if (await act(`/entrants/${me.id}`, { name: draft.trim() || null }, "PATCH")) setNameOpen(false);
          }}
        />
      </BottomSheet>
      <ResultSheet key={result?.id ?? "none"} live={live} match={result} onClose={() => setResult(null)} act={act} />
      <ConfirmSheet live={live} match={toConfirm} onClose={dismissConfirm} act={act} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  nameCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  next: { gap: 4, padding: 16, borderRadius: 18, backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.tintStrong },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 14, color: colors.soft },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  stat: { flex: 1, padding: 12, borderRadius: 16, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, gap: 2 },
  statV: { fontFamily: fonts.display, fontSize: 24, color: colors.cream },
  mRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  round: { width: 40, fontFamily: fonts.headBold, fontSize: 14, color: colors.muted },
  input: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    color: colors.cream,
    fontFamily: fonts.bodySemi,
    fontSize: 16,
  },
});
