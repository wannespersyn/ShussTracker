/**
 * Tournament settings — Route: /tournaments/[id]/settings
 *
 * Canvas TSettingsPhone (organisers): Schedule (mats, fixed rounds / next
 * free mat), Team names, Ranking (wins or points; points, mama bonus and its
 * cap only count by points), Tiebreakers (drag to reorder), Who enters
 * scores, Shot logging, Rules (crew house rules or joker / ad fundum /
 * extra throw / time limit) and Visibility (counts for crew Elo). Save
 * sends only what changed. The public-link switch is left out until
 * public links exist (as on the laptop). Delete sits at the bottom.
 *
 * Data: GET /tournaments/{id}/live, /tournaments/{id} (canDelete), /crews/{crewId};
 *       PATCH /tournaments/{id}/settings, DELETE /tournaments/{id}
 */
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import type { PouleTiebreak } from "@shared/tournament/standings";
import type { TournamentSettings } from "@shared/tournament/settings";
import { api } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { maxAtOnce, splitLine } from "@/lib/tournament-view";
import { useQuery } from "@/lib/useQuery";
import { useTournamentLive } from "@/lib/useTournamentLive";
import { Button, CenterState, ErrorState, Segmented } from "@/components/ui";
import { Header } from "@/components/Header";
import { SortableList } from "@/components/SortableList";
import { Icon, Panel, RadioRow, SectionHead, SettingRow, Stepper, ToggleRow, tourStyles } from "@/components/tournament/parts";
import { colors, fonts, withAlpha } from "@/theme";

export default function TournamentSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const L = t.tl;
  const { invalidate } = useCrew();
  const { live, error, reload, act, busy } = useTournamentLive(id);
  const crew = useQuery<CrewDetail>(live ? `/crews/${live.groupId}` : null);
  const legacy = useQuery<{ canDelete?: boolean }>(id ? `/tournaments/${id}` : null);
  const [draft, setDraft] = useState<Partial<TournamentSettings>>({});
  const [dragging, setDragging] = useState(false);

  if (error && !live) return <ErrorState error={error} onRetry={reload} />;
  if (!live) return <CenterState />;
  if (!live.viewer.isOrganiser) return <CenterState title="—" />;

  const s: TournamentSettings = { ...live.settings, ...draft };
  const set = (patch: Partial<TournamentSettings>) => setDraft((d) => ({ ...d, ...patch }));
  const changed = Object.keys(draft).filter((k) => JSON.stringify(draft[k as keyof TournamentSettings]) !== JSON.stringify(live.settings[k as keyof TournamentSettings]));
  const sizes = live.poules.map((p) => p.teams.length);
  const split = sizes.length ? splitLine(live.teams.length, sizes.length, L).line : null;
  const byPoints = s.rankBy === "points";
  const tbLabel: Record<PouleTiebreak, string> = { h2h: L.tbH2hC, mamas: L.tbMamasC, played: L.tbPlayedC };
  const rules = s.rules;
  const setRules = (patch: Partial<NonNullable<TournamentSettings["rules"]>>) => set({ rules: { joker: false, adFundumAfter: null, extraThrowFromBox: false, ...rules, ...patch } });

  async function save() {
    const body = Object.fromEntries(changed.map((k) => [k, s[k as keyof TournamentSettings]]));
    if (!changed.length) return router.back();
    if (await act("/settings", body, "PATCH")) router.back();
  }

  function remove() {
    Alert.alert(t.tour.delete, t.tour.deleteConfirm, [
      { text: t.game.cancel, style: "cancel" },
      {
        text: t.tour.delete,
        style: "destructive",
        onPress: async () => {
          await api(`/tournaments/${live!.id}`, { method: "DELETE" });
          invalidate();
          router.dismissAll();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top", "bottom"]}>
      <Header title={L.settingsTitle} sub={live.name} />
      <ScrollView contentContainerStyle={tourStyles.content} scrollEnabled={!dragging}>
        <SectionHead label={L.sSchedule} />
        <Panel>
          <SettingRow
            first
            title={L.mats}
            sub={split ? format(L.matsHint, { split, max: maxAtOnce(sizes, s.mats) }) : L.matsSub}
            right={<Stepper value={s.mats} min={1} max={20} less={L.less} more={L.more} onChange={(v) => set({ mats: v })} />}
          />
          <RadioRow title={L.fixed} sub={L.fixedSub} on={s.planning === "fixed_rounds"} onPress={() => set({ planning: "fixed_rounds" })} />
          <RadioRow title={L.nextFree} sub={L.nextFreeSub} on={s.planning === "next_free_mat"} onPress={() => set({ planning: "next_free_mat" })} />
        </Panel>

        <SectionHead label={L.teamNames} />
        <Panel>
          <RadioRow first title={L.tnOff} sub={L.tnOffSub} on={s.teamNames === "off"} onPress={() => set({ teamNames: "off" })} />
          <RadioRow title={L.tnOrg} sub={L.tnOrgSub} on={s.teamNames === "organisers"} onPress={() => set({ teamNames: "organisers" })} />
          <RadioRow title={L.tnTeamsL} sub={L.tnTeamsSub} on={s.teamNames === "teams"} onPress={() => set({ teamNames: "teams" })} />
        </Panel>

        {live.poules.length > 0 && (
          <>
            <SectionHead label={L.sRanking} />
            <Panel>
              <SettingRow
                first
                title={L.rankBy}
                sub={byPoints ? L.rankPointsSub : L.rankWinsSub}
                right={
                  <View style={{ width: 150 }}>
                    <Segmented
                      value={s.rankBy}
                      options={[
                        { id: "wins", label: L.wins },
                        { id: "points", label: L.points },
                      ]}
                      onChange={(v) => set({ rankBy: v })}
                    />
                  </View>
                }
              />
              <View style={!byPoints && { opacity: 0.45 }} pointerEvents={byPoints ? "auto" : "none"}>
                <SettingRow title={L.ptsWin} right={<Stepper value={s.pointsWin} min={0} max={20} onChange={(v) => set({ pointsWin: v })} />} />
                <SettingRow title={L.ptsLoss} right={<Stepper value={s.pointsLoss} min={0} max={20} onChange={(v) => set({ pointsLoss: v })} />} />
                <ToggleRow title={L.mamaBonus} sub={L.mamaBonusSub} on={s.mamaBonus} onPress={() => set({ mamaBonus: !s.mamaBonus })} />
                <SettingRow title={L.mamaMax} right={<Stepper value={s.mamaBonusMax} min={0} max={10} onChange={(v) => set({ mamaBonusMax: v })} />} />
              </View>
              <Text style={[tourStyles.note, styles.panelNote]}>{L.pointsNote}</Text>
            </Panel>

            <SectionHead label={L.sTiebreak} />
            <Panel>
              <SortableList
                items={s.tiebreaks}
                onChange={(next) => set({ tiebreaks: next })}
                onDragging={setDragging}
                renderRow={(k, i, grip) => (
                  <View style={[styles.tbRow, i > 0 && styles.line]}>
                    <Text style={styles.tbN}>{i + 1}</Text>
                    <Text style={[styles.tbLabel, { flex: 1 }]}>{tbLabel[k]}</Text>
                    <View {...grip} accessibilityLabel={L.dragA11y} hitSlop={10} style={styles.grip}>
                      <Icon name="grip" size={16} color={colors.muted} />
                    </View>
                  </View>
                )}
              />
              <Text style={[tourStyles.note, styles.panelNote]}>{format(L.tbNote, { by: byPoints ? L.byPoints : L.byWins })}</Text>
            </Panel>
          </>
        )}

        <SectionHead label={L.sEntry} />
        <Panel>
          <RadioRow first title={L.entryOrg} sub={L.entryOrgSub} on={s.scoreEntry === "organisers"} onPress={() => set({ scoreEntry: "organisers" })} />
          <RadioRow title={L.entryPlayers} sub={L.entryPlayersSub} on={s.scoreEntry === "players"} onPress={() => set({ scoreEntry: "players" })} />
          <RadioRow title={L.entryAll} sub={L.entryAllSub} on={s.scoreEntry === "everyone"} onPress={() => set({ scoreEntry: "everyone" })} />
        </Panel>

        <SectionHead label={L.sShots} />
        <Panel>
          <RadioRow first title={L.shotOffL} sub={L.shotOffSub} on={s.shotLogging === "off"} onPress={() => set({ shotLogging: "off" })} />
          <RadioRow title={L.shotOptL} sub={L.shotOptSub} on={s.shotLogging === "optional"} onPress={() => set({ shotLogging: "optional" })} />
          <RadioRow title={L.shotReqL} sub={L.shotReqSub} on={s.shotLogging === "required"} onPress={() => set({ shotLogging: "required" })} />
        </Panel>

        <SectionHead label={L.sRules} />
        <Panel>
          <ToggleRow
            first
            title={format(L.houseRules, { crew: crew.data?.crew.name ?? "crew" })}
            on={rules === null}
            onPress={() => set({ rules: rules === null ? { joker: false, adFundumAfter: null, extraThrowFromBox: false } : null })}
          />
          {rules && (
            <>
              <ToggleRow title={L.joker} on={rules.joker} onPress={() => setRules({ joker: !rules.joker })} />
              <SettingRow title={L.adFundum} right={<Stepper value={rules.adFundumAfter ?? 0} min={0} max={20} onChange={(v) => setRules({ adFundumAfter: v === 0 ? null : v })} />} />
              <ToggleRow title={L.extraThrow} on={rules.extraThrowFromBox} onPress={() => setRules({ extraThrowFromBox: !rules.extraThrowFromBox })} />
            </>
          )}
          <SettingRow
            title={L.timeLimit}
            sub={L.timeLimitSub}
            onPress={() => set({ timeLimitMin: s.timeLimitMin === null ? 20 : s.timeLimitMin === 20 ? 30 : null })}
            right={<Text style={styles.value}>{s.timeLimitMin ? format(L.min, { n: s.timeLimitMin }) : L.off}</Text>}
          />
        </Panel>

        <SectionHead label={L.sVisibility} />
        <Panel>
          <ToggleRow first title={L.publicLink} sub={L.publicLinkSub} on={s.publicLink} onPress={() => set({ publicLink: !s.publicLink })} />
          <ToggleRow title={L.countsElo} on={s.countsForElo} onPress={() => set({ countsForElo: !s.countsForElo })} />
        </Panel>

        {legacy.data?.canDelete && (
          <Pressable onPress={remove} style={styles.deleteBtn}>
            <Text style={styles.deleteText}>{t.tour.delete}</Text>
          </Pressable>
        )}
      </ScrollView>
      <View style={tourStyles.footer}>
        <Button label={L.save} loading={busy === "/settings"} onPress={() => void save()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  panelNote: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  tbRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50 },
  tbN: { width: 18, fontFamily: fonts.display, fontSize: 18, color: colors.gold },
  tbLabel: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  grip: { width: 28, height: 32, alignItems: "center", justifyContent: "center" },
  value: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
  deleteBtn: { alignSelf: "center", height: 40, paddingHorizontal: 16, marginTop: 8, borderRadius: 999, borderWidth: 1, borderColor: withAlpha(colors.redPale, 0.45), justifyContent: "center" },
  deleteText: { fontFamily: fonts.headBold, fontSize: 14, letterSpacing: 1.1, color: colors.redPale },
});
