/**
 * Americano / Mexicano views (canvas AmRound, AmStandings, AmWinner)
 *
 * AmRoundTab: the current round's games per mat (Done with the winners
 * checked / Playing with "Enter result" / waiting for a free mat), who sits
 * out and when the next round starts. AmStandingsTab: # · Player · Wins ·
 * Played, the sit-out and tie-break hint, and "End early" for the organiser.
 * AmWinnerView: cup, champion, record / mamas / players, 2-1-3 podium,
 * Standings / Share. AmResultSheet: who won + mamas per player (or play it on
 * the mat logger).
 *
 * Exports: AmRoundTab, AmStandingsTab, AmWinnerView, AmResultSheet, roundsDone
 */
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { onTheMats, type TiebreakKey } from "@shared/rotation";
import { api } from "@/api/client";
import { rotationProgress } from "@/lib/rotation-view";
import type { RotationGameView, RotationView } from "@/lib/db/rotations";
import { format, useT } from "@/lib/i18n";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/ui";
import { Icon, Stepper, Trophy, tourStyles } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

type Names = (id: string) => string;

/** Rounds that are fully played (live) or the last round with a played game (finished). */
export function roundsDone(v: RotationView): number {
  const played = v.games.filter((g) => g.played).map((g) => g.round);
  if (v.status === "completed") return played.length ? Math.max(...played) : 0;
  return rotationProgress(v).current - 1;
}

const duo = (ids: readonly string[], name: Names) => ids.map(name).join(" & ");

export function AmRoundTab({ v, name, onEnter }: { v: RotationView; name: Names; onEnter: (g: RotationGameView) => void }) {
  const { t } = useT();
  const L = t.tl;
  const { current } = rotationProgress(v);
  const games = v.games.filter((g) => g.round === current).sort((a, b) => a.idx - b.idx);
  const playable = new Set(onTheMats(games, v.mats).now.map((g) => g.id));
  const sitting = v.byes[current] ?? [];
  const next = current >= v.rounds ? L.amLast : format(games.length === 2 ? L.amNextBoth : L.amNextAll, { n: current + 1 });

  return (
    <View style={{ gap: 12 }}>
      {games.map((g, i) => {
        const mat = i < v.mats || playable.has(g.id) ? (i % v.mats) + 1 : null;
        const state = g.played ? "done" : playable.has(g.id) ? "playing" : "waiting";
        return (
          <View key={g.id} style={styles.card}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={[styles.kicker, { flex: 1 }]}>{mat ? format(L.amMat, { n: mat }) : L.amWaiting}</Text>
              {state === "done" ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Icon name="check" size={13} color={colors.mint} stroke={2.6} />
                  <Text style={[styles.state, { color: colors.mint }]}>{L.amDone}</Text>
                </View>
              ) : state === "playing" ? (
                <Text style={[styles.state, { color: colors.gold }]}>{L.amPlaying}</Text>
              ) : null}
            </View>
            {([g.a, g.b] as const).map((ids, k) => {
              const won = g.played && (k === 0 ? g.aWon : !g.aWon);
              return (
                <View key={k} style={{ gap: 6 }}>
                  {k === 1 && <Text style={styles.vs}>{L.amVs}</Text>}
                  <View style={styles.duoRow}>
                    <Text numberOfLines={1} style={[styles.duo, g.played && !won && { color: colors.muted }, won && { fontFamily: fonts.bodyBold }]}>
                      {duo(ids, name)}
                    </Text>
                    {won && <Icon name="check" size={16} color={colors.gold} stroke={2.4} />}
                  </View>
                </View>
              );
            })}
            {state === "playing" && (
              <Pressable onPress={() => onEnter(g)} accessibilityRole="button" style={styles.enter}>
                <Text style={styles.enterText}>{L.amEnter}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      {sitting.length > 0 && (
        <View style={[styles.card, { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 }]}>
          <Icon name="users" size={18} color={colors.muted} />
          <Text style={styles.sitText}>
            {`${L.amSitting} `}
            {sitting.map((id, i) => (
              <Text key={id}>
                {i > 0 ? ", " : ""}
                <Text style={{ fontFamily: fonts.bodyBold, color: colors.cream }}>{name(id)}</Text>
              </Text>
            ))}
          </Text>
        </View>
      )}
      <Text style={[tourStyles.note, { paddingHorizontal: 4 }]}>{`${next} ${v.mode === "americano" ? L.amPairAm : L.amPairMx}`}</Text>
    </View>
  );
}

export function AmStandingsTab({ v, name, onEndEarly, footer }: { v: RotationView; name: Names; onEndEarly?: () => void; footer?: ReactNode }) {
  const { t } = useT();
  const L = t.tl;
  const done = roundsDone(v);
  const active = new Set(v.players.filter((p) => p.active).map((p) => p.id));
  const byes = v.standings.filter((s) => active.has(s.userId)).map((s) => s.byes);
  const lo = byes.length ? Math.min(...byes) : 0;
  const hi = byes.length ? Math.max(...byes) : 0;
  const tbName: Partial<Record<TiebreakKey, string>> = { played: L.amTbPlayedL, h2h: L.amTbH2hL, mama: L.amTbMamasL };
  const order = v.tiebreaks
    .filter((k) => k !== "wins" && k !== "pct")
    .map((k) => tbName[k])
    .filter((x): x is string => !!x)
    .slice(0, 2)
    .join(L.amThen);
  const sitNote = v.sitOuts === "random" ? L.amRandNote : done > 0 ? format(L.amEvenNote, { n: done, range: lo === hi ? String(lo) : format(L.amOr, { a: lo, b: hi }) }) : "";

  return (
    <View style={{ gap: 10 }}>
      <View style={[styles.card, { paddingTop: 0, paddingBottom: 4, gap: 0 }]}>
        <View style={[styles.tRow, { paddingTop: 12, paddingBottom: 8 }]}>
          <Text style={[styles.kicker, { width: 22 }]}>#</Text>
          <Text style={[styles.kicker, { flex: 1 }]}>{L.amPlayer}</Text>
          <Text style={[styles.kicker, styles.col]}>{L.amWins}</Text>
          <Text style={[styles.kicker, styles.col]}>{L.amPlayed}</Text>
        </View>
        {v.standings.map((s, i) => (
          <View key={s.userId} style={[styles.tRow, styles.line, { paddingVertical: 10 }]}>
            <Text style={[styles.rank, i === 0 && { color: colors.gold }]}>{i + 1}</Text>
            <Text numberOfLines={1} style={[styles.pName, i < 3 && { fontFamily: fonts.bodyBold }]}>
              {name(s.userId)}
            </Text>
            <Text style={[styles.num, styles.col]}>{s.wins}</Text>
            <Text style={[styles.num, styles.col, { fontSize: 18, color: colors.muted }]}>{s.games}</Text>
          </View>
        ))}
      </View>
      <Text style={[tourStyles.note, { paddingHorizontal: 4 }]}>{[sitNote, order ? format(L.amTbLine, { order }) : ""].filter(Boolean).join(" ")}</Text>
      {onEndEarly && (
        <View style={[styles.card, { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.orgTitle}>{L.amOrganiser}</Text>
            <Text style={tourStyles.note}>{format(L.amEndSub, { n: done })}</Text>
          </View>
          <Pressable onPress={onEndEarly} accessibilityRole="button" style={styles.endBtn}>
            <Text style={styles.endText}>{L.amEndEarly}</Text>
          </Pressable>
        </View>
      )}
      {footer}
    </View>
  );
}

export function AmWinnerView({ v, name, onStandings }: { v: RotationView; name: Names; onStandings: () => void }) {
  const { t } = useT();
  const L = t.tl;
  const champ = v.standings[0];
  const rounds = roundsDone(v);
  const how = v.mode === "americano" ? L.amHowAm : L.amHowMx;
  const podium = [
    { s: v.standings[1], place: 2, h: 58 },
    { s: champ, place: 1, h: 84 },
    { s: v.standings[2], place: 3, h: 42 },
  ];
  const champName = champ ? name(champ.userId) : "—";
  return (
    <>
      <ScrollView contentContainerStyle={styles.wContent}>
        <Trophy />
        <Text style={styles.wKicker}>{format(L.amChampion, { name: v.name })}</Text>
        <Text style={styles.wTitle}>{champName.toUpperCase()}</Text>
        {champ && <Text style={styles.wSub}>{format(champ.wins === 1 ? L.amWinLine1 : L.amWinsLine, { w: champ.wins, r: rounds, how })}</Text>}
        <View style={styles.stats}>
          {[
            { v: champ ? `${champ.wins}–${champ.losses}` : "–", l: L.record },
            { v: String(champ?.mama ?? 0), l: L.mamas, red: true },
            { v: String(v.players.length), l: L.amPlayersLbl },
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
              <Text numberOfLines={2} style={[styles.podName, p.place === 1 && { color: colors.cream, fontFamily: fonts.bodyBold }]}>
                {p.s ? name(p.s.userId) : "—"}
              </Text>
              <View style={[styles.pBlock, { height: p.h }, p.place === 1 && { backgroundColor: colors.tintStrong }]}>
                <Text style={[styles.pNum, p.place === 1 && { color: colors.gold }]}>{p.place}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[tourStyles.footer, { flexDirection: "row", gap: 10, borderTopWidth: 0 }]}>
        <Button kind="outline" label={L.amTabStand} style={{ flex: 1 }} onPress={onStandings} />
        <Button label={L.share} style={{ flex: 2 }} onPress={() => void Share.share({ message: format(L.amShareMsg, { player: champName, name: v.name }) })} />
      </View>
    </>
  );
}

/** Who won + mamas per player (canvas: "Mamas · per player"). Give it `key={game.id}`. */
export function AmResultSheet({ v, game, name, onClose, onSaved }: { v: RotationView; game: RotationGameView | null; name: Names; onClose: () => void; onSaved: () => void }) {
  const { t } = useT();
  const L = t.tl;
  const [winner, setWinner] = useState<0 | 1 | null>(null);
  const [mamas, setMamas] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!game)
    return (
      <BottomSheet open={false} onClose={onClose}>
        {null}
      </BottomSheet>
    );
  const sides = [game.a, game.b] as const;

  async function save() {
    if (!game || winner === null) return;
    setSaving(true);
    setError(null);
    try {
      await api(`/rotations/games/${game.id}`, {
        method: "POST",
        body: {
          teams: sides.map((ids, i) => ({ playerIds: ids, finalRank: i === winner ? 1 : 2 })),
          shotsByPlayer: sides.flat().flatMap((id) => Array.from({ length: mamas[id] ?? 0 }, () => ({ playerId: id, fieldHit: "mama" }))),
        },
      });
      onSaved();
    } catch (e) {
      setError((e as Error).message || L.failed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose}>
      <View style={{ gap: 2 }}>
        <Text style={styles.sheetTitle}>{L.whoWon}</Text>
        <Text style={tourStyles.note}>{format(L.amResCtx, { n: game.round })}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {sides.map((ids, i) => {
          const on = winner === i;
          const off = winner !== null && !on;
          return (
            <Pressable
              key={i}
              onPress={() => setWinner(i as 0 | 1)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.pick, on && { borderColor: colors.gold, backgroundColor: colors.tint }]}
            >
              <Text numberOfLines={2} style={styles.pickName}>
                {duo(ids, name)}
              </Text>
              <Text style={[styles.pickSub, on && { color: colors.gold }]}>{on ? L.winner : off ? L.amLost : L.amTapWon}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.kicker}>{L.amMamasPer}</Text>
      <View style={{ gap: 8 }}>
        {sides.flat().map((id) => (
          <View key={id} style={styles.mamaRow}>
            <Text numberOfLines={1} style={[tourStyles.name, { flex: 1 }]}>
              {name(id)}
            </Text>
            <Stepper value={mamas[id] ?? 0} min={0} max={9} less={L.less} more={L.more} onChange={(x) => setMamas({ ...mamas, [id]: x })} />
          </View>
        ))}
      </View>
      {error && <Text style={[tourStyles.note, { color: colors.redPale }]}>{error}</Text>}
      <Button label={L.saveResult} disabled={winner === null} loading={saving} onPress={() => void save()} />
      <Button
        kind="ghost"
        label={L.playOnMat}
        onPress={() => {
          onClose();
          router.push({ pathname: "/americano/[id]/game/[slotId]", params: { id: v.id, slotId: game.id } });
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, gap: 6 },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  state: { fontFamily: fonts.bodySemi, fontSize: 12 },
  vs: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  duoRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 26 },
  duo: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  enter: { height: 42, marginTop: 4, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  enterText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  sitText: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.soft },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  tRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  col: { width: 44, textAlign: "center" },
  rank: { width: 22, fontFamily: fonts.display, fontSize: 17, color: colors.muted },
  pName: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.cream },
  num: { fontFamily: fonts.display, fontSize: 20, color: colors.cream },
  orgTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  endBtn: { height: 40, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center" },
  endText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.red },
  wContent: { alignItems: "center", gap: 8, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  wKicker: { marginTop: 2, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted, textAlign: "center" },
  wTitle: { fontFamily: fonts.display, fontSize: 46, lineHeight: 46, letterSpacing: 0.5, color: colors.cream, textAlign: "center" },
  wSub: { fontFamily: fonts.body, fontSize: 15, color: colors.soft, textAlign: "center" },
  stats: { alignSelf: "stretch", flexDirection: "row", gap: 8, marginTop: 12 },
  stat: { flex: 1, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, alignItems: "center", gap: 2 },
  statV: { fontFamily: fonts.display, fontSize: 26, color: colors.cream },
  statL: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  podium: { alignSelf: "stretch", flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 14 },
  pCol: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6, minWidth: 0 },
  podName: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 16, color: colors.soft, textAlign: "center" },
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
  sheetTitle: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  pick: { flex: 1, minHeight: 64, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, justifyContent: "center", gap: 2 },
  pickName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream },
  pickSub: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  mamaRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 14, backgroundColor: colors.deep },
});
