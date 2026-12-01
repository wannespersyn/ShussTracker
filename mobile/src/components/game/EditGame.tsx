/**
 * Edit game — full-screen modal opened by the pencil on the game screen.
 *
 * Same look as the log flow's "Who won?" step: tap a team to make it the
 * winner (on an 8-mat: tap teams in finishing order), each player's mamas
 * with −/+ (not for games played on the mat, whose mamas come from the
 * throws) and "They had to crawl" for losing teams. Saves with
 * PATCH /api/v1/games/{id}; Elo is recalculated server-side.
 */
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { api } from "@/api/client";
import type { GameDetail } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { colors, fonts } from "@/theme";

type Game = GameDetail["game"];

function Switch({ on }: { on: boolean }) {
  return (
    <View style={[styles.switch, on && { backgroundColor: colors.red, justifyContent: "flex-end" }]}>
      <View style={[styles.knob, on && { backgroundColor: colors.white }]} />
    </View>
  );
}

export function EditGame({ game, visible, onClose, onSaved }: { game: Game; visible: boolean; onClose: () => void; onSaved: () => void }) {
  const { t } = useT();
  const G = t.game3;
  const multi = game.teams.length > 2;
  const ORD = [t.more.ord1, t.more.ord2, t.more.ord3, t.more.ord4];
  const initialOrder = [...game.teams].sort((a, b) => (a.finalRank ?? 99) - (b.finalRank ?? 99)).map((tm) => tm.id);
  const [order, setOrder] = useState<string[]>(initialOrder);
  const [mamas, setMamas] = useState<Record<string, number>>(() => Object.fromEntries(game.teams.flatMap((tm) => tm.players.map((p) => [p.id, p.shots.mama]))));
  const [kruip, setKruip] = useState<string[]>(() => game.teams.filter((tm) => tm.kruip).map((tm) => tm.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Two teams: tapping one makes it the winner. More: tap in finishing order.
  const complete = order.length === game.teams.length;
  function tapTeam(id: string) {
    if (!multi) {
      const other = game.teams.find((tm) => tm.id !== id)!.id;
      setOrder([id, other]);
      return;
    }
    if (complete) setOrder([id]);
    else if (!order.includes(id)) setOrder([...order, id]);
  }
  const finalOrder = multi && order.length === game.teams.length - 1 ? [...order, game.teams.find((tm) => !order.includes(tm.id))!.id] : order;
  const ready = finalOrder.length === game.teams.length;

  async function save() {
    if (!ready) return;
    setSaving(true);
    setError(null);
    try {
      await api(`/games/${game.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ranks: Object.fromEntries(finalOrder.map((id, i) => [id, i + 1])),
          ...(game.onMat ? {} : { mamas }),
          kruip: Object.fromEntries(game.teams.map((tm) => [tm.id, kruip.includes(tm.id)])),
        }),
      });
      onSaved();
      onClose();
    } catch {
      setError(G.saveFailed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <PressableScale onPress={onClose} accessibilityRole="button" accessibilityLabel={t.common.close} style={styles.round}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round">
              <Path d="M6 6l12 12M18 6 6 18" />
            </Svg>
          </PressableScale>
          <Text style={styles.title}>{G.editTitle}</Text>
          <View style={{ width: 38 }} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.rowSub}>{G.editSub}</Text>
          <Text style={styles.whoWon}>{multi ? t.log.tapOrder : t.logDone.whoWon}</Text>
          {game.teams.map((team) => {
            const r = finalOrder.indexOf(team.id);
            const placed = r > -1;
            const first = r === 0;
            const kr = kruip.includes(team.id);
            const pill = placed ? (multi ? ORD[r] : first ? t.logDone.winnerPill : t.logDone.lostPill) : multi ? format(t.more.tapOrd, { o: ORD[order.length] }) : t.logDone.tapIfWon;
            return (
              <View key={team.id} style={[styles.resultTeam, first && { borderColor: colors.gold }]}>
                <Pressable onPress={() => tapTeam(team.id)} accessibilityRole="button" style={styles.resultHead}>
                  <Text numberOfLines={1} style={[styles.teamName, { flex: 1 }]}>
                    {team.players.map((p) => p.name ?? "?").join(" & ")}
                  </Text>
                  <View style={[styles.pill, first ? { backgroundColor: colors.gold } : placed ? { backgroundColor: colors.chip } : null]}>
                    <Text style={[styles.pillText, first && { color: colors.ink }]}>{pill}</Text>
                  </View>
                </Pressable>
                {!game.onMat &&
                  team.players.map((p) => {
                    const n = mamas[p.id] ?? 0;
                    const bump = (d: number) => setMamas((m) => ({ ...m, [p.id]: Math.max(0, Math.min(20, (m[p.id] ?? 0) + d)) }));
                    return (
                      <View key={p.id} style={styles.playerRow}>
                        <Text numberOfLines={1} style={styles.rowName}>
                          {p.name ?? "?"}
                        </Text>
                        <Text style={styles.rowSub}>{t.logDone.mamas}</Text>
                        <PressableScale onPress={() => bump(-1)} accessibilityRole="button" accessibilityLabel={t.log.mamaLess} hitSlop={6} style={styles.minus}>
                          <Text style={styles.stepperText}>−</Text>
                        </PressableScale>
                        <Text style={[styles.mama, n > 0 && { color: colors.red }]}>{n}</Text>
                        <PressableScale onPress={() => bump(1)} accessibilityRole="button" accessibilityLabel={t.log.mamaMore} hitSlop={6} style={styles.plus}>
                          <Text style={[styles.stepperText, { color: colors.red }]}>+</Text>
                        </PressableScale>
                      </View>
                    );
                  })}
                {placed && r > 0 && (
                  <Pressable
                    onPress={() => setKruip((prev) => (kr ? prev.filter((x) => x !== team.id) : [...prev, team.id]))}
                    style={styles.kruipRow}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: kr }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{t.logDone.crawl}</Text>
                      <Text style={styles.rowSub}>{t.logDone.crawlSub}</Text>
                    </View>
                    <Switch on={kr} />
                  </Pressable>
                )}
              </View>
            );
          })}
          {game.onMat && <Text style={[styles.rowSub, { textAlign: "center" }]}>{G.matNote}</Text>}
          {error && <Text style={[styles.rowSub, { color: colors.redPale, textAlign: "center" }]}>{error}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <PressableScale onPress={() => void save()} disabled={!ready || saving} accessibilityRole="button" style={[styles.next, { backgroundColor: colors.gold }, (!ready || saving) && { opacity: 0.5 }]}>
            <Text style={[styles.nextText, { color: colors.ink }]}>{G.save}</Text>
          </PressableScale>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontFamily: fonts.display, fontSize: 21, letterSpacing: 0.4, textTransform: "uppercase", color: colors.cream },
  content: { padding: 16, paddingTop: 14, gap: 14, paddingBottom: 24 },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  rowSub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  whoWon: { fontFamily: fonts.display, fontSize: 22, letterSpacing: 0.4, textTransform: "uppercase", color: colors.cream },
  resultTeam: { gap: 4, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  resultHead: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10 },
  teamName: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  pill: { height: 28, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.raised, justifyContent: "center" },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 46, borderTopWidth: 1, borderTopColor: colors.line },
  rowName: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.cream },
  minus: { width: 34, height: 32, borderRadius: 9, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" },
  plus: { width: 34, height: 32, borderRadius: 9, backgroundColor: colors.downBg, alignItems: "center", justifyContent: "center" },
  stepperText: { fontFamily: fonts.bodySemi, fontSize: 17, color: colors.cream },
  mama: { width: 22, textAlign: "center", fontFamily: fonts.display, fontSize: 20, color: colors.dim },
  kruipRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, borderTopWidth: 1, borderTopColor: colors.line },
  switch: { width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: colors.chip, flexDirection: "row", justifyContent: "flex-start" },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.muted },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  next: { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  nextText: { fontFamily: fonts.bodySemi, fontSize: 16 },
});
