/**
 * New tournament — Route: /tournaments/new?crewId=…
 *
 * Canvas TSetup: name, mats, poules (suggested for the teams and mats until
 * changed; "5 teams each, top 2 go through"), planning (fixed rounds / next
 * free mat), who names teams, the "up to 8 matches at once" hint (with the
 * split that fills every mat), the teams (name + players, guests marked),
 * "New team" (optional name + pick 2 players), "Random teams" (pick an even
 * number of players, the app pairs them) and "Make poules and start".
 *
 * Data: GET /api/v1/crews/{crewId}, POST /api/v1/tournaments (v2, poules_ko)
 */
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { suggestPoules } from "@shared/tournament/settings";
import { api, ApiError } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { shortNamesFor, shuffleIntoDuos } from "@/lib/teams";
import { maxAtOnce, splitLine } from "@/lib/tournament-view";
import { useQuery } from "@/lib/useQuery";
import { BottomSheet } from "@/components/BottomSheet";
import { Button, CenterState, ErrorState, Segmented } from "@/components/ui";
import { Header } from "@/components/Header";
import { Icon, Panel, SettingRow, Stepper, tourStyles } from "@/components/tournament/parts";
import { colors, fonts, radius } from "@/theme";

type SetupTeam = { key: string; name: string; players: [string, string] };
type Planning = "fixed_rounds" | "next_free_mat";
type Names = "off" | "organisers" | "teams";

export default function NewTournament() {
  const { crewId } = useLocalSearchParams<{ crewId: string }>();
  const { t } = useT();
  const L = t.tl;
  const { version, invalidate } = useCrew();
  const q = useQuery<CrewDetail>(`/crews/${crewId}`, version);
  const [name, setName] = useState(t.tour.defaultName);
  const [mats, setMats] = useState(4);
  const [poules, setPoules] = useState<number | null>(null);
  const [planning, setPlanning] = useState<Planning>("next_free_mat");
  const [names, setNames] = useState<Names>("organisers");
  const [teams, setTeams] = useState<SetupTeam[]>([]);
  const [newName, setNewName] = useState("");
  const [newPlayers, setNewPlayers] = useState<string[]>([]);
  const [sheet, setSheet] = useState<"pair" | "random" | null>(null);
  const [randomPick, setRandomPick] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const guestIds = useMemo(() => new Set((q.data?.guests ?? []).map((g) => g.id)), [q.data]);
  const roster = useMemo(() => {
    const seen = new Map<string, { id: string; name: string }>();
    for (const p of [...(q.data?.insights.players ?? [])].sort((a, b) => b.games - a.games)) seen.set(p.userId, { id: p.userId, name: p.name });
    for (const g of q.data?.guests ?? []) if (!seen.has(g.id)) seen.set(g.id, { id: g.id, name: g.name });
    return [...seen.values()];
  }, [q.data]);
  const short = useMemo(() => shortNamesFor(roster), [roster]);

  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;

  const used = new Set(teams.flatMap((x) => x.players));
  const n = teams.length;
  const pouleCount = Math.max(1, Math.min(poules ?? suggestPoules(Math.max(n, 4), mats), Math.max(1, Math.floor(n / 3))));
  const { line: split, sizes } = splitLine(Math.max(n, 1), pouleCount, L);
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);
  const atOnce = n >= 4 ? maxAtOnce(sizes, mats) : 0;
  const best = n >= 4 ? suggestPoules(n, mats) : pouleCount;
  const alt = best !== pouleCount && maxAtOnce(splitLine(n, best, L).sizes, mats) > atOnce ? splitLine(n, best, L).line : null;
  const playerName = (id: string) => short[id] ?? roster.find((p) => p.id === id)?.name ?? "?";

  function addTeam() {
    if (newPlayers.length !== 2) return;
    setTeams((x) => [...x, { key: `${Date.now()}`, name: newName.trim(), players: [newPlayers[0], newPlayers[1]] }]);
    setNewName("");
    setNewPlayers([]);
  }

  function makeRandom() {
    const duos = shuffleIntoDuos(roster.filter((p) => randomPick.includes(p.id)));
    setTeams(duos.map((d, i) => ({ key: `${Date.now()}-${i}`, name: "", players: [d.players[0].id, d.players[1].id] })));
    setSheet(null);
  }

  async function start() {
    if (n < 4) return setError(L.minTeams);
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ tournamentId: string }>("/tournaments", {
        method: "POST",
        body: {
          groupId: crewId,
          name: name.trim() || t.tour.defaultName,
          format: "poules_ko",
          teams: teams.map((x) => ({ players: x.players, name: names === "off" ? null : x.name || null })),
          settings: { mats, planning, pouleCount, teamNames: names },
        },
      });
      invalidate();
      router.replace({ pathname: "/tournaments/[id]", params: { id: res.tournamentId } });
    } catch (e) {
      setError(e instanceof ApiError && e.status === 0 ? t.app.offline : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pickList = (picked: string[], toggle: (id: string) => void, exclude: Set<string>) => (
    <View style={styles.grid}>
      {roster
        .filter((p) => !exclude.has(p.id))
        .map((p) => {
          const on = picked.includes(p.id);
          return (
            <Pressable key={p.id} onPress={() => toggle(p.id)} style={[styles.chip, on && styles.chipOn]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
              <Text style={[styles.chipText, on && { color: colors.onFill }]}>
                {short[p.id]}
                {guestIds.has(p.id) ? ` ${L.guest}` : ""}
              </Text>
            </Pressable>
          );
        })}
    </View>
  );

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top", "bottom"]}>
      <Header title={L.setupTitle} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={tourStyles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>{L.name}</Text>
          <TextInput value={name} onChangeText={setName} placeholderTextColor={colors.dim} maxLength={60} style={styles.input} />

          <Panel>
            <SettingRow first title={L.mats} sub={L.matsSub} right={<Stepper value={mats} min={1} max={20} less={L.less} more={L.more} onChange={setMats} />} />
            <SettingRow
              title={L.poules}
              sub={min === max ? format(L.poulesSub, { size: max, n: 2 }) : format(L.poulesSubMixed, { min, max, n: 2 })}
              right={<Stepper value={pouleCount} min={1} max={Math.max(1, Math.floor(n / 3))} less={L.less} more={L.more} onChange={setPoules} />}
            />
            <View style={styles.block}>
              <Text style={styles.rowTitle}>{L.planning}</Text>
              <Text style={styles.rowSub}>{planning === "fixed_rounds" ? L.planningFixedSub : L.planningFreeSub}</Text>
              <Segmented<Planning>
                value={planning}
                options={[
                  { id: "fixed_rounds", label: L.fixed },
                  { id: "next_free_mat", label: L.nextFree },
                ]}
                onChange={setPlanning}
              />
            </View>
            <View style={styles.block}>
              <Text style={styles.rowTitle}>{L.teamNames}</Text>
              <Text style={styles.rowSub}>{L.teamNamesSub}</Text>
              <Segmented<Names>
                value={names}
                options={[
                  { id: "off", label: L.tnOff },
                  { id: "organisers", label: L.tnOrg },
                  { id: "teams", label: L.tnTeams },
                ]}
                onChange={setNames}
              />
            </View>
          </Panel>
          {n >= 4 && <Text style={tourStyles.hint}>{[format(L.hint, { split, max: atOnce }), alt ? format(L.hintMore, { mats, alt }) : null].filter(Boolean).join(" ")}</Text>}

          <View style={styles.between}>
            <Text style={styles.label}>{format(L.teamsN, { n })}</Text>
            <Pressable
              onPress={() => {
                setRandomPick([...used]);
                setSheet("random");
              }}
              style={[tourStyles.smallBtn, { flexDirection: "row", gap: 6 }]}
              accessibilityRole="button"
            >
              <Icon name="shuffle" size={14} />
              <Text style={tourStyles.smallBtnText}>{L.random}</Text>
            </Pressable>
          </View>

          <Panel>
            {teams.map((x, i) => (
              <View key={x.key} style={[styles.teamRow, i > 0 && styles.line]}>
                <Text style={styles.seed}>{i + 1}</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  {names !== "off" && x.name ? (
                    <>
                      <Text numberOfLines={1} style={tourStyles.name}>
                        {x.name}
                      </Text>
                      <Text numberOfLines={1} style={styles.rowSub}>
                        {x.players.map(playerName).join(" & ")}
                        {x.players.some((p) => guestIds.has(p)) ? ` ${L.guest}` : ""}
                      </Text>
                    </>
                  ) : (
                    <Text numberOfLines={1} style={tourStyles.name}>
                      {x.players.map(playerName).join(" & ")}
                      {x.players.some((p) => guestIds.has(p)) ? <Text style={styles.rowSub}> {L.guest}</Text> : null}
                    </Text>
                  )}
                </View>
                <Pressable onPress={() => setTeams((all) => all.filter((y) => y.key !== x.key))} accessibilityLabel={L.remove} hitSlop={8}>
                  <Icon name="minus" size={16} color={colors.muted} />
                </Pressable>
              </View>
            ))}
            <View style={[styles.newTeam, teams.length > 0 && styles.line]}>
              <Text style={styles.rowTitle}>{L.newTeam}</Text>
              {names !== "off" && (
                <>
                  <Text style={styles.rowSub}>
                    {L.teamName} {L.optional}
                  </Text>
                  <TextInput value={newName} onChangeText={setNewName} placeholder={L.teamNamePh} placeholderTextColor={colors.dim} maxLength={40} style={styles.input} />
                </>
              )}
              <Text style={styles.rowSub}>{L.playersLbl}</Text>
              <Pressable onPress={() => setSheet("pair")} style={[styles.input, { justifyContent: "center" }]} accessibilityRole="button">
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: newPlayers.length ? colors.cream : colors.dim }}>
                  {newPlayers.length ? newPlayers.map(playerName).join(" & ") : L.playersPh}
                </Text>
              </Pressable>
              <Button kind="outline" label={`+ ${L.addTeam}`} disabled={newPlayers.length !== 2} onPress={addTeam} />
            </View>
          </Panel>
          {error && <Text style={{ color: colors.redPale, textAlign: "center", fontFamily: fonts.body }}>{error}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={tourStyles.footer}>
        <Button label={L.start} loading={busy} disabled={n < 4} onPress={() => void start()} />
      </View>

      <BottomSheet open={sheet === "pair"} onClose={() => setSheet(null)} title={L.pickTwo}>
        {pickList(newPlayers, (id) => setNewPlayers((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 2 ? [...p, id] : [p[1], id])), used)}
        <Button label={L.save} disabled={newPlayers.length !== 2} onPress={() => setSheet(null)} />
      </BottomSheet>
      <BottomSheet open={sheet === "random"} onClose={() => setSheet(null)} title={L.random}>
        <Text style={tourStyles.note}>{L.randomHint}</Text>
        {pickList(randomPick, (id) => setRandomPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])), new Set())}
        <Button label={format(L.randomGo, { n: Math.floor(randomPick.length / 2) })} disabled={randomPick.length < 8 || randomPick.length % 2 === 1} onPress={makeRandom} />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  input: {
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    color: colors.cream,
    fontFamily: fonts.bodySemi,
    fontSize: 15,
  },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 4 },
  block: { gap: 6, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  rowSub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  teamRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingVertical: 6 },
  seed: { width: 22, fontFamily: fonts.display, fontSize: 18, color: colors.muted },
  newTeam: { gap: 6, paddingVertical: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: radius.md, justifyContent: "center", backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  chipOn: { backgroundColor: colors.fill, borderColor: colors.fill },
  chipText: { fontFamily: fonts.headBold, fontSize: 15, color: colors.soft },
});
