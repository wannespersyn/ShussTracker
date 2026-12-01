/**
 * Tournament live — Route: /tournaments/[id]/live?tab=schedule|poules|knockout
 *
 * Canvas TLive / TPoules / TBracket (+ TBracketLandscape). Header with the
 * stage line and a TV button (opens /tv/{id} on the web). Tabs:
 * - Schedule: "Now · 10 mats" (Call next for organisers, Result for who may
 *   enter), the queue ("Ready · Mat 1" or "Waits for …", + n more) and the
 *   teams waiting for a free opponent.
 * - Poules: one table per poule (P / W / L / Mama, Pts when ranked by
 *   points), the top that goes through marked, and the tie-break line.
 * - Knock-out: cards per round, "Final & third place", the turn-your-phone
 *   hint; turned sideways it shows the whole bracket.
 * Result opens TResult; an entered result this player must confirm pops up
 * TConfirm.
 *
 * Data: GET /api/v1/tournaments/{id}/live (every 8 s), POST call-next, matches/*
 */
import { useCallback, useState } from "react";
import { useNow } from "@/lib/useNow";
import { RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import type { LiveMatch, TournamentLive } from "@/lib/db/tournament-live";
import { format, useT } from "@/lib/i18n";
import { koRoundLower, koRoundTitle, koRounds, pouleLabelOf, stageLine, teamMap, teamName, tiebreakLine } from "@/lib/tournament-view";
import { openTv } from "@/lib/tournament-nav";
import { useTournamentLive } from "@/lib/useTournamentLive";
import { CenterState, ErrorState } from "@/components/ui";
import { Header } from "@/components/Header";
import { BracketLandscape } from "@/components/tournament/BracketLandscape";
import { ConfirmSheet, KoCard, MatRow, ResultSheet, koLabel, useConfirmPrompt } from "@/components/tournament/Matches";
import { Icon, IconButton, MatTile, Panel, SectionHead, TourTabs, tourStyles } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

type Tab = "schedule" | "poules" | "knockout";
const QUEUE_SHOWN = 8;

export default function TournamentLiveScreen() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const { t } = useT();
  const L = t.tl;
  const { live, error, refreshing, reload, act } = useTournamentLive(id);
  const [tab, setTab] = useState<Tab>(tabParam ?? "schedule");
  const [result, setResult] = useState<LiveMatch | null>(null);
  const [toConfirm, dismissConfirm] = useConfirmPrompt(live);
  const now = useNow();
  const { width, height } = useWindowDimensions();

  // Only the knock-out tab may turn sideways (app.json: orientation "default", locked to portrait in _layout).
  useFocusEffect(
    useCallback(() => {
      if (tab === "knockout") void ScreenOrientation.unlockAsync();
      else void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      return () => void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    }, [tab]),
  );

  if (error && !live) return <ErrorState error={error} onRetry={reload} />;
  if (!live) return <CenterState />;
  if (tab === "knockout" && width > height) return <BracketLandscape live={live} />;

  const hasPoules = live.poules.length > 0;
  const tabs = [{ id: "schedule" as const, label: L.tabSchedule }, ...(hasPoules ? [{ id: "poules" as const, label: L.tabPoules }] : []), { id: "knockout" as const, label: L.tabKo }];

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top"]}>
      <Header title={live.name} sub={stageLine(live, L)} right={<IconButton name="tv" label={L.tv} onPress={() => openTv(live.id)} />} />
      <TourTabs value={tab} tabs={tabs} onChange={setTab} />
      <ScrollView contentContainerStyle={tourStyles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.gold} />}>
        {tab === "schedule" && <Schedule live={live} now={now} onResult={setResult} onCallNext={(mat) => void act("/call-next", { mat })} />}
        {tab === "poules" && <Poules live={live} />}
        {tab === "knockout" && <Knockout live={live} />}
      </ScrollView>
      <ResultSheet key={result?.id ?? "none"} live={live} match={result} onClose={() => setResult(null)} act={act} />
      <ConfirmSheet live={live} match={toConfirm} onClose={dismissConfirm} act={act} />
    </SafeAreaView>
  );
}

function Schedule({ live, now, onResult, onCallNext }: { live: TournamentLive; now: number; onResult: (m: LiveMatch) => void; onCallNext: (mat: number) => void }) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const mats = live.plan.mats;
  const count = (s: string) => mats.filter((m) => m.state === s).length;
  const queue = live.plan.queue;
  const waiting = live.plan.waitingForOpponent.map((id) => {
    const team = teams.get(id);
    const l = pouleLabelOf(live, team?.pouleId ?? null);
    return `${teamName(team, live)}${l ? ` (${l})` : ""}`;
  });
  return (
    <>
      {live.status === "paused" && <Text style={tourStyles.hint}>{L.paused}</Text>}
      <SectionHead label={mats.length === 1 ? L.nowMat1 : format(L.nowMats, { n: mats.length })} meta={format(L.matCounts, { p: count("playing"), d: count("done"), f: count("free") })} />
      <Panel>
        {mats.map((v, i) => (
          <MatRow key={v.mat} live={live} view={v} first={i === 0} now={now} onResult={onResult} onCallNext={onCallNext} />
        ))}
      </Panel>
      <SectionHead label={L.queue} meta={L.queueSub} style={{ marginTop: 6 }} />
      <Panel>
        {queue.length === 0 && <Text style={[tourStyles.note, { paddingVertical: 12 }]}>{L.queueEmpty}</Text>}
        {queue.slice(0, QUEUE_SHOWN).map((q, i) => {
          const m = live.matches.find((x) => x.id === q.matchId);
          if (!m) return null;
          const names = q.waitsFor.map((w) => (w.team ? teamName(teams.get(w.team), live) : L.tbd) + (w.mat ? ` · ${format(L.matN, { n: w.mat })}` : "")).join(", ");
          return (
            <View key={q.matchId} style={[styles.qRow, i > 0 && styles.line]}>
              {q.ready && q.mat ? <MatTile n={q.mat} label={L.mat} /> : <View style={styles.qWait} />}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={tourStyles.name}>
                  {teamName(teams.get(m.a ?? ""), live, L.tbd)}
                </Text>
                <Text numberOfLines={1} style={styles.vsLine}>
                  <Text style={{ color: colors.muted }}>{L.vs} </Text>
                  {teamName(teams.get(m.b ?? ""), live, L.tbd)}
                </Text>
                {!q.ready && names ? <Text style={styles.small}>{format(L.waitsFor, { names })}</Text> : null}
              </View>
              <Text style={styles.small}>{m.bracket === "poule" ? format(L.poule, { l: pouleLabelOf(live, m.pouleId) }) : ""}</Text>
            </View>
          );
        })}
        {queue.length > QUEUE_SHOWN && <Text style={[tourStyles.note, styles.line, { paddingVertical: 10 }]}>{format(L.queueMore, { n: queue.length - QUEUE_SHOWN })}</Text>}
        {waiting.length > 0 && <Text style={[tourStyles.note, styles.line, { paddingVertical: 10 }]}>{format(L.waitOpp, { list: waiting.join(", ") })}</Text>}
      </Panel>
    </>
  );
}

function Poules({ live }: { live: TournamentLive }) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const s = live.settings;
  const byPoints = s.rankBy === "points";
  const odd = live.poules.find((p) => p.teams.length % 2 === 1);
  const ko = koRounds(live).winners[0];
  const koSize = ko?.length ?? (live.poules.length * s.teamsThrough) / 2;
  const note = [
    format(L.poulesNoteA, { n: s.teamsThrough, round: koSize >= 1 ? koRoundLower(koSize, L) : L.rKoL }),
    odd ? format(L.poulesNoteBye, { size: odd.teams.length }) : null,
    format(L.poulesNoteTie, { by: byPoints ? L.byPoints : L.byWins, order: tiebreakLine(live, L) }),
  ]
    .filter(Boolean)
    .join(" ");
  const cols = [L.colP, L.colW, L.colL, L.colMama, ...(byPoints ? [L.colPts] : [])];
  return (
    <>
      {live.poules.map((p) => (
        <Panel key={p.id} style={{ paddingVertical: 4 }}>
          <View style={[styles.tRow, { height: 36 }]}>
            <Text style={[styles.tHead, { flex: 1, color: colors.cream }]}>{format(L.poule, { l: p.label })}</Text>
            {cols.map((c) => (
              <Text key={c} style={[styles.tHead, styles.tNum, c === L.colMama && { width: 44 }]}>
                {c}
              </Text>
            ))}
          </View>
          {p.standings.map((r) => {
            const through = r.rank <= s.teamsThrough;
            return (
              <View key={r.id} style={[styles.tRow, styles.line]}>
                <Text numberOfLines={1} style={[through ? tourStyles.name : styles.tName, { flex: 1 }]}>
                  {teamName(teams.get(r.id), live)}
                </Text>
                <Text style={[styles.tVal, styles.tNum]}>{r.played}</Text>
                <Text style={[styles.tVal, styles.tNum, { color: colors.cream }]}>{r.wins}</Text>
                <Text style={[styles.tVal, styles.tNum]}>{r.losses}</Text>
                <Text style={[styles.tVal, styles.tNum, { width: 44 }, r.mamas > 0 && { color: colors.red }]}>{r.mamas}</Text>
                {byPoints && <Text style={[styles.tVal, styles.tNum, { color: colors.gold }]}>{r.points}</Text>}
              </View>
            );
          })}
        </Panel>
      ))}
      <Text style={tourStyles.note}>{note}</Text>
    </>
  );
}

function Knockout({ live }: { live: TournamentLive }) {
  const { t } = useT();
  const L = t.tl;
  const { winners, losers, grandFinal, third } = koRounds(live);
  if (winners.length === 0) return <Text style={tourStyles.hint}>{L.koNotYet}</Text>;
  const last = winners.length - 1;
  return (
    <>
      <View style={styles.turn}>
        <Icon name="rotate" size={18} color={colors.gold} stroke={1.8} />
        <Text style={[tourStyles.note, { flex: 1, color: colors.soft }]}>{L.turnPhone}</Text>
      </View>
      {winners.map((round, i) => {
        const finalRow = i === last;
        const cards = finalRow && third ? [...round, third] : round;
        return (
          <View key={i} style={{ gap: 8 }}>
            <Text style={styles.roundTitle}>{finalRow && third ? L.rFinalThird : losers.length ? format(L.winnersR, { n: i + 1 }) : koRoundTitle(round.length, L)}</Text>
            <View style={styles.grid}>
              {cards.map((m) => (
                <View key={m.id} style={styles.cell}>
                  <KoCard live={live} m={m} rounds={winners} label={finalRow && third ? (m.id === third.id ? L.third : L.rFinal) : koLabel(live, m, L)} />
                </View>
              ))}
            </View>
          </View>
        );
      })}
      {losers.map((round, i) => (
        <View key={`l${i}`} style={{ gap: 8 }}>
          <Text style={styles.roundTitle}>{format(L.losersR, { n: i + 1 })}</Text>
          <View style={styles.grid}>
            {round.map((m) => (
              <View key={m.id} style={styles.cell}>
                <KoCard live={live} m={m} rounds={losers} label={koLabel(live, m, L)} />
              </View>
            ))}
          </View>
        </View>
      ))}
      {grandFinal && (
        <View style={{ gap: 8 }}>
          <Text style={styles.roundTitle}>{L.grandFinal}</Text>
          <KoCard live={live} m={grandFinal} rounds={winners} label={koLabel(live, grandFinal, L)} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  qRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  qWait: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: colors.lineStrong },
  vsLine: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.soft },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  tRow: { flexDirection: "row", alignItems: "center", height: 40, gap: 4 },
  tHead: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase", color: colors.muted },
  tNum: { width: 28, textAlign: "center" },
  tName: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.soft },
  tVal: { fontFamily: fonts.headBold, fontSize: 16, color: colors.muted },
  turn: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, backgroundColor: colors.tint },
  roundTitle: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { width: "48%", flexGrow: 1 },
});
