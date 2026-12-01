/**
 * LogGame
 *
 * The app's log-a-game flow, the same steps as the website's wizard:
 *  1. players — mat (4-mat / 8-mat / 1v1) and who's playing;
 *  2. teams — tap two names to swap, shuffle, balance by Elo, or Chwazi
 *     (components/log/Chwazi.tsx: fingers on the screen, then tap who had
 *     the crew colour);
 *  3. play — the full-screen mat logger (1v1 and 2v2, for everyone), when
 *     "On the mat" above the start button is on; the last choice is
 *     remembered on the device (USE_MAT_KEY); the logger ends the game itself;
 *  4. result — tap teams in finishing order, count mama hits, mark kruipen
 *     for the losers; save.
 *  5. done (Log tab, `doneScreen`) — the winner, everyone's Elo counting up
 *     to the new rating (LogDone), then rematch, new game or view the game.
 * The teams step shows each side's win chance by Elo. Without a connection
 * a game is kept on the phone (lib/pending-games.ts) and the offline screen
 * lists what waits to sync; any other save error shows a retry card above
 * the (then disabled) save button.
 * Layout follows the design (LogWizard): full screen, header + step bar on
 * top, the step in the middle and its button fixed at the bottom. With
 * `crewSwitch`, the crew pill sits next to the mat choice on the players step.
 * 1v1 skips the teams step. Locked teams (tournament or Americano game)
 * and presets (Chwazi, rematch) start on "auto": straight to play or
 * result, by the mat choice (switchable on the result step).
 *
 * Data: POST /api/v1/games, or `submit` (tournaments, Americano); calls
 *       `onSaved(gameId)` afterwards.
 * Notes: mat games derive kruipen from the rounds (@shared/mat matExtras)
 * and store one classic shot per throw, like the website.
 */
import { useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { api, ApiError } from "@/api/client";
import type { CrewDetail, CrewFeed } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { format, useT } from "@/lib/i18n";
import { balanceIntoDuos, pairIntoDuos, pairIntoSolos, shortNamesFor, shuffleIntoDuos, type Team } from "@/lib/teams";
import { ZONES, knockedMamas, matExtras, type MatGameLog } from "@shared/mat";
import { ELO_BASE } from "@/lib/elo";
import { PressableScale, Txt } from "@/components/ui";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { MatLogger } from "@/components/log/MatLogger";
import { LogDone, eloDeltas, type DoneRow } from "@/components/log/LogDone";
import { LogOffline, SaveErrorToast } from "@/components/log/LogOffline";
import { enqueueGame, syncPendingGames } from "@/lib/pending-games";
import { CrewSwitcher } from "@/components/CrewSwitcher";
import { Chwazi } from "@/components/log/Chwazi";
import { colors, fonts, goldA } from "@/theme";

type Mat = "2" | "4" | "8";
type FieldHit = "1" | "2" | "3" | "mama" | "mama_out" | "miss";
type Step = "players" | "teams" | "play" | "result" | "auto";
/** SecureStore "1"/"0": the last "On the mat" choice on this device. */
export const USE_MAT_KEY = "shuss.log.useMat";
const needFor = (m: Mat) => (m === "8" ? 8 : m === "2" ? 2 : 4);

export type SaveResult = {
  matType: Mat;
  teams: { id: string; label: string; playerIds: string[]; finalRank: number; kruip: boolean }[];
  shotsByPlayer: { playerId: string; fieldHit: FieldHit }[];
  mat?: MatGameLog;
};

/** Classic shot rows from a mat log: one per real throw, at the spot the
 * thrown cap first landed; a mama shot out later that round is "mama_out". */
function shotsFromMat(log: MatGameLog): { playerId: string; fieldHit: FieldHit }[] {
  const all = log.rounds.flatMap((r) =>
    r.throws.map((t) => ({
      round: r.number,
      capNo: t.capNo,
      playerId: t.playerId,
      skipped: t.kind === "skipped",
      firstSpot: t.moves.find((m) => m.isThrownCap)?.toSpot ?? null,
      moves: t.moves.map((m) => ({ capNo: m.capNo, isThrownCap: m.isThrownCap, from: { spot: m.fromSpot }, to: { spot: m.toSpot } })),
    })),
  );
  const knocked = knockedMamas(all);
  return all.flatMap((t, i) => {
    if (t.skipped) return [];
    const spot = t.firstSpot ?? "miss";
    const z = ZONES.find((x) => x.id === spot);
    const fieldHit: FieldHit = z ? (String(z.v) as FieldHit) : spot === "ML" || spot === "MR" ? (knocked.has(i) ? "mama_out" : "mama") : "miss";
    return [{ playerId: t.playerId, fieldHit }];
  });
}

export function LogGame({
  detail,
  onSaved,
  presetPlayerIds,
  lockedTeams,
  submit,
  crewSwitch,
  doneScreen,
  onLogged,
}: {
  detail: CrewDetail;
  onSaved: (gameId: string) => void;
  /** Ordered player ids from Chwazi or a rematch (pairs for duos). */
  presetPlayerIds?: string[];
  /** Fixed teams (tournament match, Americano game): start step only. */
  lockedTeams?: Team[];
  /** Custom save; resolves with the new game's id (or null: already logged). */
  submit?: (result: SaveResult) => Promise<string | null>;
  /** Show the crew dropdown on the players step (Log tab only). */
  crewSwitch?: boolean;
  /** Show the "saved" screen after saving; `onSaved` then runs from its "View game". */
  doneScreen?: boolean;
  /** Called right after a save (e.g. to refresh the crew screens). */
  onLogged?: () => void;
}) {
  const { t } = useT();
  const { me } = useAuth();
  const beta = me?.beta.features;
  const ORD = [t.more.ord1, t.more.ord2, t.more.ord3, t.more.ord4];

  // Most active players first, like the website.
  const roster = useMemo(() => [...detail.insights.players].sort((a, b) => b.games - a.games).map((p) => ({ id: p.userId, name: p.name })), [detail]);
  const ratings = useMemo(() => Object.fromEntries(detail.insights.players.map((p) => [p.userId, p.elo])), [detail]);
  const duoRecords = useMemo(() => Object.fromEntries(detail.insights.duos.map((d) => [[d.a.id, d.b.id].sort().join("|"), `${d.wins}–${d.losses}`])), [detail]);
  const short = useMemo(() => shortNamesFor(roster), [roster]);
  const [preset] = useState(() => {
    if (lockedTeams) {
      const n = lockedTeams.reduce((k, x) => k + x.players.length, 0);
      return { mat: String(n) as Mat, ids: lockedTeams.flatMap((x) => x.players.map((p) => p.id)), teams: lockedTeams };
    }
    const players = (presetPlayerIds ?? []).map((id) => roster.find((p) => p.id === id)).filter((p) => !!p);
    if (![2, 4, 8].includes(players.length) || players.length !== presetPlayerIds?.length) return null;
    return { mat: String(players.length) as Mat, ids: players.map((p) => p.id), teams: players.length === 2 ? pairIntoSolos(players) : pairIntoDuos(players) };
  });

  // Locked teams and presets skip straight to the game (mat) or the result.
  const firstStep: Step = preset ? "auto" : "players";
  const [rawStep, setStep] = useState<Step>(firstStep);
  // Remembered on this device (default off: logging only the winner is fastest).
  const [useMat, setUseMatState] = useState(false);
  useEffect(() => {
    SecureStore.getItemAsync(USE_MAT_KEY)
      .then((v) => setUseMatState(v === "1"))
      .catch(() => {});
  }, []);
  const setUseMat = (fn: (v: boolean) => boolean) =>
    setUseMatState((v) => {
      const n = fn(v);
      SecureStore.setItemAsync(USE_MAT_KEY, n ? "1" : "0").catch(() => {});
      return n;
    });
  const [mat, setMat] = useState<Mat>(preset?.mat ?? "4");
  const [picked, setPicked] = useState<string[]>(preset?.ids ?? []);
  const [teams, setTeams] = useState<Team[] | null>(preset?.teams ?? null);
  const [swapFrom, setSwapFrom] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [mamas, setMamas] = useState<Record<string, number>>({});
  const [kruip, setKruip] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chwazi, setChwazi] = useState(false);
  const [failed, setFailed] = useState<{ result: SaveResult; message: string } | null>(null);
  const [offline, setOffline] = useState(false);
  // "Same players as last game": the crew's latest game, fetched once.
  const [lastIds, setLastIds] = useState<string[] | null>(null);
  useEffect(() => {
    if (preset) return;
    let live = true;
    api<CrewFeed>(`/crews/${detail.crew.id}/feed?limit=1`)
      .then((f) => (f.games[0] ? api<{ game: { teams: { players: { id: string }[] }[] } }>(`/games/${f.games[0].id}`) : null))
      .then((g) => {
        const ids = g?.game.teams.flatMap((tm) => tm.players.map((p) => p.id)) ?? [];
        if (live && ids.length && ids.every((id) => roster.some((p) => p.id === id))) setLastIds(ids);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [detail.crew.id, preset, roster]);
  const [done, setDone] = useState<{ gameId: string; winner: string; rows: DoneRow[]; teams: Team[]; ids: string[] } | null>(null);

  const need = needFor(mat);
  const tooFew = roster.length < need;
  const name = (id: string) => short[id] ?? roster.find((p) => p.id === id)?.name ?? "?";
  const teamName = (team: Team) => team.players.map((p) => name(p.id)).join(" & ");
  const pickedPlayers = roster.filter((p) => picked.includes(p.id));

  const matOk = mat !== "8";
  const playMat = matOk && useMat;
  const step: Step = rawStep === "auto" ? (playMat ? "play" : "result") : rawStep;
  const flow: Step[] = [
    ...(lockedTeams ? [] : (["players"] as Step[])),
    ...(lockedTeams || mat === "2" ? [] : (["teams"] as Step[])),
    ...(playMat ? (["play"] as Step[]) : (["result"] as Step[])),
  ];
  const stepLabel: Record<Step, string> = { players: t.log.stepPlayers, teams: t.log.stepTeams, play: t.log.stepPlay, result: t.log.stepResult, auto: "" };

  function pickMat(m: Mat) {
    setMat(m);
    const n = needFor(m);
    const next = roster.length <= n ? roster.map((p) => p.id) : picked.slice(0, n);
    setPicked(next);
    setTeams(null);
  }
  function toggle(id: string) {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : picked.length >= need ? picked : [...picked, id];
    setPicked(next);
    setTeams(null);
  }
  function makeTeams(ids: string[]) {
    const players = roster.filter((p) => ids.includes(p.id));
    return mat === "2" ? pairIntoSolos(players) : shuffleIntoDuos(players);
  }
  function tapToSwap(playerId: string) {
    if (!teams) return;
    if (!swapFrom || swapFrom === playerId) return setSwapFrom(swapFrom === playerId ? null : playerId);
    const flat = teams.flatMap((x) => x.players);
    const a = flat.find((p) => p.id === swapFrom)!;
    const b = flat.find((p) => p.id === playerId)!;
    setTeams(teams.map((x) => ({ ...x, players: x.players.map((p) => (p.id === a.id ? b : p.id === b.id ? a : p)) })));
    setSwapFrom(null);
  }
  function drawTeams(mode: "random" | "balanced") {
    const next = mode === "balanced" ? balanceIntoDuos(pickedPlayers, ratings) : shuffleIntoDuos(pickedPlayers);
    setTeams(next);
    setSwapFrom(null);
  }

  function next() {
    const to = flow[flow.indexOf(step) + 1];
    if (!to) return;
    if (step === "players") {
      if (picked.length !== need) return;
      if (!teams) setTeams(makeTeams(picked));
    }
    setOrder([]);
    setStep(to);
  }
  function back() {
    const i = flow.indexOf(step);
    if (i > 0) setStep(flow[i - 1]);
    else router.back();
  }

  function tapTeam(id: string) {
    if (!teams) return;
    if (teams.length === 2) return setOrder([id, teams.find((x) => x.id !== id)!.id]);
    setOrder((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function bump(playerId: string, delta: number) {
    setMamas((prev) => ({ ...prev, [playerId]: Math.max(0, (prev[playerId] ?? 0) + delta) }));
  }

  // 8-mat: the last unplaced team is implicitly last once the others are tapped.
  const complete = teams ? order.length >= teams.length - 1 : false;
  const finalOrder = teams && complete ? [...order, ...teams.filter((x) => !order.includes(x.id)).map((x) => x.id)] : order;
  const winner = teams?.find((x) => x.id === finalOrder[0]);

  function resetFlow() {
    setStep(firstStep);
    setPicked([]);
    setTeams(lockedTeams ?? null);
    setOrder([]);
    setMamas({});
    setKruip([]);
  }

  async function persist(result: SaveResult) {
    if (saving) return;
    setSaving(true);
    setError(null);
    setFailed(null);
    const body = {
      groupId: detail.crew.id,
      matType: result.matType,
      teams: result.teams.map(({ id: _id, ...x }) => x),
      shotsByPlayer: result.shotsByPlayer,
      mat: result.mat,
    };
    try {
      const gameId = submit ? await submit(result) : (await api<{ gameId: string }>("/games", { method: "POST", body })).gameId;
      if (!submit) void syncPendingGames();
      onLogged?.();
      const showDone = !!(gameId && doneScreen && teams);
      if (gameId && showDone && teams) {
        const ranked = result.teams.map((x) => ({ ids: x.playerIds, won: x.finalRank === 1 }));
        const deltas = eloDeltas(ranked, ratings);
        const rows: DoneRow[] = ranked.flatMap((x) => x.ids.map((id) => ({ id, name: name(id), before: ratings[id] ?? ELO_BASE, delta: deltas.get(id) ?? 0, won: x.won })));
        const win = result.teams.find((x) => x.finalRank === 1);
        setDone({ gameId, winner: win ? win.playerIds.map(name).join(" & ") : "", rows: deltas.size ? rows : [], teams, ids: picked });
      }
      resetFlow();
      if (showDone) return;
      if (gameId) onSaved(gameId);
      else router.back();
    } catch (e) {
      const noNet = e instanceof ApiError && e.status === 0;
      if (noNet && !submit) {
        // Keep it on the phone; it syncs when the API answers again.
        const side = (rank: number) => result.teams.filter((x) => (rank === 1 ? x.finalRank === 1 : x.finalRank !== 1)).flatMap((x) => x.playerIds.map(name)).join(" & ");
        enqueueGame({ crewId: detail.crew.id, winners: side(1), losers: side(2), body });
        resetFlow();
        setOffline(true);
      } else if (submit) {
        setError(noNet ? t.app.offline : (e as Error).message);
      } else {
        setFailed({ result, message: (e as Error).message });
      }
    } finally {
      setSaving(false);
    }
  }

  function save() {
    if (!teams || !complete) return;
    void persist({
      matType: mat,
      teams: teams.map((x) => ({
        id: x.id,
        label: x.label,
        playerIds: x.players.map((p) => p.id),
        finalRank: finalOrder.indexOf(x.id) + 1,
        kruip: finalOrder.indexOf(x.id) > 0 && kruip.includes(x.id),
      })),
      shotsByPlayer: Object.entries(mamas).flatMap(([playerId, n]) => Array.from({ length: n }, () => ({ playerId, fieldHit: "mama" as FieldHit }))),
    });
  }
  function saveMat(log: MatGameLog) {
    if (!teams) return;
    const extras = matExtras(log);
    void persist({
      matType: mat,
      teams: teams.map((x, i) => ({
        id: x.id,
        label: x.label,
        playerIds: x.players.map((p) => p.id),
        finalRank: i === log.winnerTeam ? 1 : 2,
        kruip: extras.kruipTeams.includes(i),
      })),
      shotsByPlayer: shotsFromMat(log),
      mat: log,
    });
  }

  if (offline) return <LogOffline crewId={detail.crew.id} onClose={back} onAnother={() => setOffline(false)} />;

  if (done) {
    return (
      <LogDone
        winner={done.winner}
        crew={detail.crew.name}
        rows={done.rows}
        onRematch={() => {
          setPicked(done.ids);
          setTeams(done.teams);
          setStep("auto");
          setDone(null);
        }}
        onNew={() => setDone(null)}
        onClose={() => {
          // ✕ = done here: back to a fresh flow and over to the leaderboard ("New game" is its own button).
          setDone(null);
          router.navigate({ pathname: "/crew", params: { section: "board", at: String(Date.now()) } });
        }}
      />
    );
  }

  if (step === "play" && teams) {
    return (
      <MatLogger
        teams={teams}
        names={Object.fromEntries(teams.flatMap((x) => x.players).map((p) => [p.id, name(p.id)]))}
        saving={saving}
        celebrate={beta?.celebrations}
        onSave={saveMat}
        onClose={back}
        rules={detail.crew.rules}
      />
    );
  }

  const at = flow.indexOf(step);
  const avgElo = (team: Team) => Math.round(team.players.reduce((k, p) => k + (ratings[p.id] ?? ELO_BASE), 0) / Math.max(1, team.players.length));
  const recordOf = (team: Team) => {
    if (team.players.length === 2) {
      const r = duoRecords[team.players.map((p) => p.id).sort().join("|")];
      return r ? format(t.logDone.together, { r }) : "";
    }
    return "";
  };
  const time = new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date());

  // Bottom button per step, as in the design.
  const ready = picked.length === need;
  const action =
    step === "players"
      ? { label: ready ? (mat === "2" ? (playMat ? t.logDone.startMat : t.logDone.nextResult) : t.logDone.nextTeams) : format(t.log.pickMore, { n: need - picked.length }), on: ready, press: next }
      : step === "teams"
        ? { label: playMat ? t.logDone.startMat : t.logDone.nextResult, on: true, press: next }
        : {
            label: complete && winner ? (teams && teams.length > 2 ? t.logDone.saveOrder : format(t.logDone.saveWon, { name: teamName(winner) })) : teams && teams.length > 2 ? t.logDone.setOrder : t.logDone.tapWinner,
            on: complete && !saving,
            press: save,
          };

  /** "Log on the mat" (1v1 / 2v2). */
  const matToggle = matOk ? (
    <Pressable onPress={() => setUseMat((v) => !v)} style={styles.matRow} accessibilityRole="switch" accessibilityState={{ checked: useMat }}>
      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Rect x={4} y={4} width={16} height={16} rx={2.5} />
        <Path d="M4 12h16M12 4v16" />
      </Svg>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{t.mat.useMat}</Text>
        <Text style={styles.rowSub}>{t.logDone.matSub}</Text>
      </View>
      <Switch on={useMat} />
    </Pressable>
  ) : null;

  const teamCard = (team: Team, n: number) => (
    <View key={team.id} style={styles.teamCard}>
      <Text style={styles.rowSub}>{format(t.logDone.team, { n })}</Text>
      {team.players.map((p) => {
        const sel = swapFrom === p.id;
        return (
          <PressableScale
            key={p.id}
            onPress={() => tapToSwap(p.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            style={[styles.swap, sel && { backgroundColor: goldA(0.1), borderColor: colors.gold }]}
          >
            <Text numberOfLines={1} style={styles.swapName}>
              {name(p.id)}
            </Text>
          </PressableScale>
        );
      })}
      <Text style={styles.rowSub}>{format(t.logDone.avgElo, { n: avgElo(team) })}</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.head}>
        <View style={styles.header}>
          <PressableScale onPress={back} accessibilityRole="button" accessibilityLabel={at > 0 ? t.common.back : t.logDone.close} hitSlop={3} style={styles.round}>
            <Svg width={at > 0 ? 18 : 16} height={at > 0 ? 18 : 16} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Path d={at > 0 ? "M15 6l-6 6 6 6" : "M6 6l12 12M18 6L6 18"} />
            </Svg>
          </PressableScale>
          <Text style={styles.title}>{t.log.title}</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {flow.map((f, i) => (
            <View key={f} style={{ flex: 1, gap: 5 }}>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= at ? colors.gold : colors.chip }} />
              <Text style={[styles.stepLabel, f === step && { color: colors.cream }]}>{stepLabel[f]}</Text>
            </View>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {step === "players" && (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {crewSwitch && <CrewSwitcher showSingle />}
              <View style={styles.mats} accessibilityRole="radiogroup">
                {(["4", "8", "2"] as Mat[]).map((m) => (
                  <PressableScale
                    key={m}
                    onPress={() => pickMat(m)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: mat === m }}
                    style={[styles.matBtn, mat === m && { backgroundColor: colors.raised }]}
                  >
                    <Text style={[styles.matText, mat === m && { color: colors.cream }]}>{m === "4" ? t.logDone.mat4 : m === "8" ? t.logDone.mat8 : t.logDone.mat2}</Text>
                  </PressableScale>
                ))}
              </View>
            </View>
            {lastIds && lastIds.length === need && lastIds.join() !== picked.join() && (
              <PressableScale
                onPress={() => {
                  setPicked(lastIds);
                  setTeams(null);
                }}
                accessibilityRole="button"
                style={styles.same}
              >
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5" />
                  <Path d="M20 4v4.5h-4.5" />
                  <Path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5" />
                  <Path d="M4 20v-4.5h4.5" />
                </Svg>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{t.logDone.samePlayers}</Text>
                  <Text numberOfLines={1} style={styles.rowSub}>
                    {lastIds.map(name).join(", ")}
                  </Text>
                </View>
              </PressableScale>
            )}
            {tooFew ? (
              <Txt style={{ color: colors.red }}>{format(t.log.tooFew, { have: roster.length, need })}</Txt>
            ) : (
              <>
                <View style={[styles.between, { alignItems: "baseline" }]}>
                  <Text style={styles.h2}>{t.log.whoPlays}</Text>
                  <Text style={[styles.count, ready && { color: colors.gold }]}>{`${picked.length} / ${need}`}</Text>
                </View>
                <View style={styles.grid}>
                  {roster.map((p) => {
                    const on = picked.includes(p.id);
                    return (
                      <PressableScale key={p.id} onPress={() => toggle(p.id)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.player, on && styles.playerOn]}>
                        <Text numberOfLines={1} style={styles.playerName}>
                          {name(p.id)}
                        </Text>
                        {ratings[p.id] !== undefined && <Text style={styles.rowSub}>{ratings[p.id]}</Text>}
                      </PressableScale>
                    );
                  })}
                </View>
              </>
            )}
            {mat === "2" && !tooFew && matToggle}
          </>
        )}

        {step === "teams" && teams && (
          <>
            {teams.length === 2 ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {teamCard(teams[0], 1)}
                <View style={styles.vs}>
                  <Text style={styles.vsText}>{t.logDone.vs}</Text>
                </View>
                {teamCard(teams[1], 2)}
              </View>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{teams.map((team, i) => <View key={team.id} style={{ width: "48.5%" }}>{teamCard(team, i + 1)}</View>)}</View>
            )}
            {teams.length === 2 && <WinChance a={teams[0]} b={teams[1]} ratings={ratings} />}
            <Text style={[styles.rowSub, { textAlign: "center" }]}>{t.logDone.swapHint}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <PressableScale onPress={() => drawTeams("random")} accessibilityRole="button" style={styles.tool}>
                <Text style={styles.toolText}>{t.log.teamShuffle}</Text>
              </PressableScale>
              <PressableScale onPress={() => drawTeams("balanced")} accessibilityRole="button" style={styles.tool}>
                <Text style={styles.toolText}>{t.log.teamBalance}</Text>
              </PressableScale>
              {teams.length === 2 && (
                <PressableScale onPress={() => setChwazi(true)} accessibilityRole="button" style={[styles.tool, { borderWidth: 0, backgroundColor: goldA(0.1) }]}>
                  <Text style={[styles.toolText, { color: colors.gold }]}>Chwazi</Text>
                </PressableScale>
              )}
            </View>
            {matToggle}
          </>
        )}

        {step === "result" && teams && (
          <>
            {/* Locked teams / presets skip the earlier steps: switch to the mat here. */}
            {rawStep === "auto" && matToggle}
            <Text style={styles.whoWon}>{teams.length > 2 ? t.log.tapOrder : t.logDone.whoWon}</Text>
            {teams.map((team) => {
              const r = finalOrder.indexOf(team.id);
              const placed = r > -1 && (order.includes(team.id) || complete);
              const first = placed && r === 0;
              const kr = kruip.includes(team.id);
              const pill = placed ? (teams.length > 2 ? ORD[r] : r === 0 ? t.logDone.winnerPill : t.logDone.lostPill) : teams.length > 2 ? format(t.more.tapOrd, { o: ORD[order.length] }) : t.logDone.tapIfWon;
              const rec = recordOf(team);
              return (
                <View key={team.id} style={[styles.resultTeam, first && { borderColor: colors.gold }]}>
                  <Pressable onPress={() => tapTeam(team.id)} accessibilityRole="button" style={styles.resultHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.teamName}>{teamName(team)}</Text>
                      {rec ? <Text style={styles.rowSub}>{rec}</Text> : null}
                    </View>
                    <View style={[styles.pill, first ? { backgroundColor: colors.gold } : placed ? { backgroundColor: colors.chip } : null]}>
                      <Text style={[styles.pillText, first && { color: colors.ink }]}>{pill}</Text>
                    </View>
                  </Pressable>
                  {team.players.map((p) => {
                    const n = mamas[p.id] ?? 0;
                    return (
                      <View key={p.id} style={styles.playerRow}>
                        <Text numberOfLines={1} style={styles.rowName}>
                          {name(p.id)}
                        </Text>
                        <Text style={styles.rowSub}>{t.logDone.mamas}</Text>
                        <PressableScale onPress={() => bump(p.id, -1)} accessibilityRole="button" accessibilityLabel={t.log.mamaLess} hitSlop={6} style={styles.minus}>
                          <Text style={styles.stepperText}>−</Text>
                        </PressableScale>
                        <Text style={[styles.mama, n > 0 && { color: colors.red }]}>{n}</Text>
                        <PressableScale onPress={() => bump(p.id, 1)} accessibilityRole="button" accessibilityLabel={t.log.mamaMore} hitSlop={6} style={styles.plus}>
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
                      <Switch on={kr} tone="red" />
                    </Pressable>
                  )}
                </View>
              );
            })}
            <View style={styles.counts}>
              <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={12} r={8.5} />
                <Path d="M12 7.5V12l3 2" />
              </Svg>
              <Text style={styles.rowSub}>{format(t.logDone.countsFor, { crew: detail.crew.name, time })}</Text>
            </View>
            {error && <Txt style={{ color: colors.redPale, textAlign: "center" }}>{error}</Txt>}
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {failed && step === "result" && <SaveErrorToast saving={saving} onRetry={() => void persist(failed.result)} />}
        {failed && step === "result" ? (
          <View style={[styles.next, { backgroundColor: colors.gold, opacity: 0.5 }]}>
            <Text style={[styles.nextText, { color: colors.ink }]}>{t.offlineLog.saveGame}</Text>
          </View>
        ) : (
          <PressableScale
            onPress={action.press}
            disabled={!action.on}
            accessibilityRole="button"
            accessibilityState={{ disabled: !action.on }}
            style={[styles.next, { backgroundColor: action.on ? colors.gold : colors.chip }]}
          >
            {saving ? <ActivityIndicator color={colors.ink} /> : <Text style={[styles.nextText, { color: action.on ? colors.ink : colors.muted }]}>{action.label}</Text>}
          </PressableScale>
        )}
      </View>

      {chwazi && teams && (
        <Chwazi
          players={teams.flatMap((x) => x.players).map((p) => ({ id: p.id, name: name(p.id) }))}
          onClose={() => setChwazi(false)}
          onDone={(teamB) => {
            const all = teams.flatMap((x) => x.players);
            const b = all.filter((p) => teamB.includes(p.id));
            const a = all.filter((p) => !teamB.includes(p.id));
            setTeams([
              { ...teams[0], players: a },
              { ...teams[1], players: b },
            ]);
            setSwapFrom(null);
            setChwazi(false);
          }}
        />
      )}
    </View>
  );
}

/** On/off switch from the design (46 × 28). */
function Switch({ on, tone = "gold" }: { on: boolean; tone?: "gold" | "red" }) {
  return (
    <View style={[styles.switch, on && { backgroundColor: tone === "red" ? colors.red : colors.gold, justifyContent: "flex-end" }]}>
      <View style={[styles.knob, on && { backgroundColor: tone === "red" ? colors.white : colors.onFill }]} />
    </View>
  );
}

/** Each side's chance to win by Elo (team average), as a split bar. */
function WinChance({ a, b, ratings }: { a: Team; b: Team; ratings: Record<string, number> }) {
  const { t } = useT();
  const avg = (x: Team) => x.players.reduce((k, p) => k + (ratings[p.id] ?? ELO_BASE), 0) / Math.max(1, x.players.length);
  const pa = Math.round(100 / (1 + 10 ** ((avg(b) - avg(a)) / 400)));
  return (
    <View style={styles.chance} accessible accessibilityLabel={`${t.logDone.winChance}: ${pa}% – ${100 - pa}%`}>
      <View style={styles.between}>
        <Text style={styles.rowSub}>{t.logDone.winChance}</Text>
        <Text style={styles.rowSub}>{t.logDone.byElo}</Text>
      </View>
      <View style={styles.chanceBar}>
        <View style={{ width: `${pa}%`, backgroundColor: colors.gold }} />
        <View style={{ flex: 1, backgroundColor: colors.soft, opacity: 0.5 }} />
      </View>
      <View style={styles.between}>
        <Text style={[styles.chanceNum, { color: colors.gold }]}>{`${pa}%`}</Text>
        <Text style={[styles.chanceNum, { color: colors.soft }]}>{`${100 - pa}%`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  head: { paddingHorizontal: 16, paddingTop: 8, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  round: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, textAlign: "center", fontFamily: fonts.display, fontSize: 21, letterSpacing: 0.4, textTransform: "uppercase", color: colors.cream },
  stepLabel: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  content: { padding: 16, paddingTop: 14, gap: 14, paddingBottom: 24 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  mats: { flex: 1, flexDirection: "row", gap: 2, padding: 2, height: 36, borderRadius: 10, backgroundColor: colors.chip },
  matBtn: { flex: 1, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  matText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.muted },
  same: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: colors.lineStrong },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  rowSub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  h2: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.cream },
  count: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  player: { width: "23.2%", height: 62, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 4 },
  playerOn: { borderColor: colors.gold, backgroundColor: goldA(0.1) },
  playerName: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.cream },
  teamCard: { flex: 1, gap: 10, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  swap: { height: 44, justifyContent: "center", paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: "transparent", backgroundColor: colors.surface },
  swapName: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  vs: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  vsText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted },
  chance: { gap: 6, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  chanceBar: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", gap: 2 },
  chanceNum: { fontFamily: fonts.bodyBold, fontSize: 13 },
  tool: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  toolText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  matRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.deep },
  switch: { width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: colors.chip, flexDirection: "row", justifyContent: "flex-start" },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.muted },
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
  counts: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, gap: 12 },
  next: { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  nextText: { fontFamily: fonts.bodySemi, fontSize: 16 },
});
