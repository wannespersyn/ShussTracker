/**
 * Tournament matches
 *
 * The match pieces of the rij 6 phone screens:
 * - MatRow: one mat in "Now · 10 mats" (TLive): tile, both teams (winner in
 *   bold with mama pill and check), poule, and Call next / time + Result / Free.
 * - KoCard: a knock-out match card ("Mat 1 · done", A1 Dopkes 1M ✓).
 * - ResultSheet (TResult): who won, mamas per team, Save result, or "Play
 *   it on the mat instead" (mat logger) unless shot logging is off.
 * - ConfirmSheet (TConfirm): "Is this right?", Confirm / Something's wrong;
 *   the Points line only when the poules rank by points.
 * - canEnter / canConfirm: the viewer's rights, as lib/tournament/confirm.
 *
 * - useConfirmPrompt: the result a player should confirm now (TConfirm pops up).
 *
 * Exports: MatRow, KoCard, koLabel, ResultSheet, ConfirmSheet, useConfirmPrompt,
 *          canEnter, canConfirm, matchContext
 */
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { matchPoints } from "@shared/tournament/standings";
import type { MatView } from "@shared/tournament/planner";
import type { LiveMatch, TournamentLive } from "@/lib/db/tournament-live";
import { format, useT } from "@/lib/i18n";
import { koRoundTitle, koRounds, minutesSince, placeholder, pouleLabelOf, seatLabel, teamMap, teamName } from "@/lib/tournament-view";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/ui";
import { Icon, MamaPill, MatTile, Stepper, WinCheck, tourStyles } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

const myPlayers = (live: TournamentLive) => live.teams.find((x) => x.id === live.viewer.teamId)?.players.map((p) => p.id) ?? [];

export function canEnter(live: TournamentLive, m: LiveMatch): boolean {
  if (m.winner || !m.a || !m.b) return false;
  if (live.viewer.isOrganiser) return true;
  const mine = live.viewer.teamId;
  if (!mine) return false;
  if (live.settings.scoreEntry === "everyone") return true;
  return live.settings.scoreEntry === "players" && (m.a === mine || m.b === mine);
}

export function canConfirm(live: TournamentLive, m: LiveMatch): boolean {
  if (m.status !== "entered" || !m.enteredBy) return false;
  if (live.viewer.isOrganiser) return true;
  const mine = live.viewer.teamId;
  if (!mine || (m.a !== mine && m.b !== mine)) return false;
  return !myPlayers(live).includes(m.enteredBy.id);
}

/** "Poule B" or the knock-out round name. */
export function matchContext(live: TournamentLive, m: LiveMatch, L: ReturnType<typeof useT>["t"]["tl"]): string {
  if (m.bracket === "poule") return format(L.poule, { l: pouleLabelOf(live, m.pouleId) });
  if (m.bracket === "third_place") return L.third;
  const { winners } = koRounds(live);
  const round = winners.find((r) => r.some((x) => x.id === m.id));
  return round ? koRoundTitle(round.length, L) : format(L.roundN, { n: m.round });
}

function TeamLine({ name, won, mamas, decided, L }: { name: string; won: boolean; mamas: number; decided: boolean; L: ReturnType<typeof useT>["t"]["tl"] }) {
  return (
    <View style={styles.line}>
      <Text numberOfLines={1} style={[decided && !won ? tourStyles.nameLoser : tourStyles.name, { flex: 1 }]}>
        {name}
      </Text>
      <MamaPill n={mamas} label={format(L.mShort, { n: mamas })} />
      {won && <WinCheck />}
    </View>
  );
}

export function MatRow({
  live,
  view,
  first,
  onResult,
  onCallNext,
  now,
}: {
  live: TournamentLive;
  view: MatView;
  first: boolean;
  onResult: (m: LiveMatch) => void;
  onCallNext: (mat: number) => void;
  now: number;
}) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const m = view.matchId ? live.matches.find((x) => x.id === view.matchId) : undefined;
  const queueLeft = live.plan.queue.length > 0;
  return (
    <View style={[styles.matRow, !first && styles.rowLine]}>
      <MatTile n={view.mat} label={L.mat} />
      {!m || view.state === "free" ? (
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={tourStyles.name}>{L.free}</Text>
          <Text style={styles.sub}>{queueLeft ? (live.stage === "poules" ? L.freeBusy : L.freeNone) : L.freeLeft}</Text>
        </View>
      ) : (
        <>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <TeamLine name={teamName(teams.get(m.a ?? ""), live)} won={!!m.winner && m.winner === m.a} mamas={m.mamasA} decided={!!m.winner} L={L} />
            <TeamLine name={teamName(teams.get(m.b ?? ""), live)} won={!!m.winner && m.winner === m.b} mamas={m.mamasB} decided={!!m.winner} L={L} />
            <Text style={tourStyles.tag}>{m.bracket === "poule" ? format(L.pouleUp, { l: pouleLabelOf(live, m.pouleId) }) : matchContext(live, m, L).toUpperCase()}</Text>
          </View>
          {view.state === "done" ? (
            live.viewer.isOrganiser ? (
              <Pressable onPress={() => onCallNext(view.mat)} accessibilityRole="button" style={tourStyles.smallBtn}>
                <Text style={tourStyles.smallBtnText}>{L.callNext}</Text>
              </Pressable>
            ) : null
          ) : (
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <Text style={styles.sub}>{format(L.min, { n: minutesSince(m.startedAt ?? m.calledAt, now) })}</Text>
              {canEnter(live, m) && (
                <Pressable onPress={() => onResult(m)} accessibilityRole="button" style={tourStyles.goldBtn}>
                  <Text style={tourStyles.goldBtnText}>{L.result}</Text>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
}

export function KoCard({ live, m, rounds, label, onPress }: { live: TournamentLive; m: LiveMatch; rounds: LiveMatch[][]; label: string; onPress?: () => void }) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const firstRound = rounds[0]?.some((x) => x.id === m.id) && live.poules.length > 0;
  const side = (id: string | null, s: "a" | "b") => {
    const won = !!m.winner && m.winner === id;
    const seat = firstRound ? seatLabel(live, id) : null;
    return (
      <View style={styles.koLine}>
        {seat && <Text style={styles.seat}>{seat}</Text>}
        <Text numberOfLines={1} style={[id ? (m.winner && !won ? tourStyles.nameLoser : tourStyles.name) : styles.tbd, { flex: 1 }]}>
          {id ? teamName(teams.get(id), live) : placeholder(m, s, rounds, L)}
        </Text>
        <MamaPill n={s === "a" ? m.mamasA : m.mamasB} label={format(L.mShort, { n: s === "a" ? m.mamasA : m.mamasB })} />
        {won && <WinCheck />}
      </View>
    );
  };
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={styles.ko}>
      <Text style={styles.koLabel}>{label}</Text>
      <View style={styles.koBox}>
        {side(m.a, "a")}
        <View style={{ height: 1, backgroundColor: colors.line }} />
        {side(m.b, "b")}
      </View>
    </Pressable>
  );
}

/** "Mat 1 · done" / "Mat 3 · playing" / "Mat 1 · up next" / "Waiting" for a knock-out card. */
export function koLabel(live: TournamentLive, m: LiveMatch, L: ReturnType<typeof useT>["t"]["tl"]): string {
  if (m.winner) return format(L.matDone, { n: m.mat ?? "–" });
  if (m.mat && (m.status === "called" || m.status === "playing")) return format(L.matPlaying, { n: m.mat });
  const q = live.plan.queue.find((x) => x.matchId === m.id);
  if (q?.ready && q.mat) return format(L.matUpNext, { n: q.mat });
  return m.a && m.b ? L.upNext : L.waiting;
}

type Act = (path: string, body?: unknown, method?: "POST" | "PUT" | "PATCH" | "DELETE") => Promise<boolean>;

/** `edit`: an organiser fixes an entered result (PATCH, starts from it). Give it `key={match.id}`. */
export function ResultSheet({ live, match, onClose, act, edit }: { live: TournamentLive; match: LiveMatch | null; onClose: () => void; act: Act; edit?: boolean }) {
  const { t } = useT();
  const L = t.tl;
  const [winner, setWinner] = useState<"a" | "b" | null>(edit && match?.winner ? (match.winner === match.a ? "a" : "b") : null);
  const [mamas, setMamas] = useState<[number, number]>(edit && match ? [match.mamasA, match.mamasB] : [0, 0]);
  const [saving, setSaving] = useState(false);
  const teams = teamMap(live);
  const close = () => {
    setWinner(null);
    setMamas([0, 0]);
    onClose();
  };
  if (!match)
    return (
      <BottomSheet open={false} onClose={close}>
        {null}
      </BottomSheet>
    );
  const names = [teamName(teams.get(match.a ?? ""), live), teamName(teams.get(match.b ?? ""), live)];

  async function save() {
    if (!match || !winner) return;
    setSaving(true);
    const ok = await act(`/matches/${match.id}`, { winnerEntrantId: winner === "a" ? match.a : match.b, mamasA: mamas[0], mamasB: mamas[1] }, edit ? "PATCH" : "POST");
    setSaving(false);
    if (ok) close();
  }

  return (
    <BottomSheet open onClose={close}>
      <View style={{ gap: 2 }}>
        <Text style={styles.sheetTitle}>{L.whoWon}</Text>
        <Text style={styles.sub}>{format(L.resCtx, { mat: match.mat ?? "–", ctx: matchContext(live, match, L) })}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["a", "b"] as const).map((s, i) => {
          const on = winner === s;
          return (
            <Pressable
              key={s}
              onPress={() => setWinner(s)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.pick, on && { backgroundColor: colors.fill, borderColor: colors.fill }]}
            >
              <Text numberOfLines={2} style={[styles.pickName, on && { color: colors.onFill }]}>
                {names[i]}
              </Text>
              <Text style={[styles.pickSub, on && { color: colors.onFill }]}>{on ? L.winner : " "}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.kicker}>{L.mamas}</Text>
      <View style={{ gap: 8 }}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.mamaRow}>
            <Text numberOfLines={1} style={[tourStyles.name, { flex: 1 }]}>
              {names[i]}
            </Text>
            <Stepper value={mamas[i]} min={0} max={20} less={L.less} more={L.more} onChange={(v) => setMamas(i === 0 ? [v, mamas[1]] : [mamas[0], v])} />
          </View>
        ))}
      </View>
      <Button label={L.saveResult} disabled={!winner} loading={saving} onPress={() => void save()} />
      {live.settings.shotLogging !== "off" && !edit && (
        <Button
          kind="ghost"
          label={L.playOnMat}
          onPress={() => {
            close();
            router.push({ pathname: "/tournaments/[id]/match/[matchId]", params: { id: live.id, matchId: match.id } });
          }}
        />
      )}
    </BottomSheet>
  );
}

export function ConfirmSheet({ live, match, onClose, act }: { live: TournamentLive; match: LiveMatch | null; onClose: () => void; act: Act }) {
  const { t } = useT();
  const L = t.tl;
  const [busy, setBusy] = useState<"confirm" | "reject" | null>(null);
  if (!match || !match.winner || !match.enteredBy)
    return (
      <BottomSheet open={false} onClose={onClose}>
        {null}
      </BottomSheet>
    );
  const teams = teamMap(live);
  const winA = match.winner === match.a;
  const rows = [
    { id: match.winner, mamas: winA ? match.mamasA : match.mamasB, won: true },
    { id: winA ? match.b : match.a, mamas: winA ? match.mamasB : match.mamasA, won: false },
  ];
  const s = live.settings;
  const mine = live.teams.find((x) => x.id === live.viewer.teamId);
  const mate = mine?.players.find((p) => p.id !== live.viewer.userId);
  const by = match.enteredBy.name;
  const bonus = s.mamaBonus ? Math.min(rows[0].mamas, s.mamaBonusMax) : 0;
  const pts = matchPoints(s, true, rows[0].mamas);
  const mamaText = (n: number) => format(n === 1 || n === 0 ? L.mamaN : L.mamasN, { n });

  async function run(kind: "confirm" | "reject") {
    if (!match) return;
    setBusy(kind);
    const ok = await act(`/matches/${match.id}/${kind}`);
    setBusy(null);
    if (ok) onClose();
  }

  return (
    <BottomSheet open onClose={onClose}>
      <View style={{ gap: 4 }}>
        <Text style={styles.sheetTitle}>{L.confirmTitle}</Text>
        <Text style={styles.body}>{mate && !live.viewer.isOrganiser ? format(L.confirmBy, { name: by, mate: mate.name }) : format(L.confirmByOne, { name: by })}</Text>
      </View>
      <View style={styles.confirmBox}>
        {rows.map((r, i) => (
          <View key={i} style={[styles.confirmRow, i > 0 && styles.rowLine]}>
            {r.won ? <Icon name="trophy" size={16} color={colors.gold} /> : <View style={{ width: 16 }} />}
            <Text numberOfLines={1} style={[r.won ? tourStyles.name : tourStyles.nameLoser, { flex: 1, fontSize: 15 }]}>
              {teamName(teams.get(r.id ?? ""), live)}
            </Text>
            <Text style={[styles.sub, r.mamas > 0 && { color: colors.red }]}>{mamaText(r.mamas)}</Text>
          </View>
        ))}
        {s.rankBy === "points" && match.bracket === "poule" && (
          <Text style={[styles.sub, { paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line }]}>
            {bonus > 0
              ? format(L.pointsLine, { team: teamName(teams.get(match.winner), live), pts, win: s.pointsWin, bonus })
              : format(L.pointsLinePlain, { team: teamName(teams.get(match.winner), live), pts })}
          </Text>
        )}
      </View>
      <Button label={L.confirm} loading={busy === "confirm"} onPress={() => void run("confirm")} />
      <Button
        kind="outline"
        label={L.wrong}
        loading={busy === "reject"}
        onPress={() =>
          Alert.alert(L.wrong, L.wrongBody, [
            { text: t.game.cancel, style: "cancel" },
            { text: L.wrong, style: "destructive", onPress: () => void run("reject") },
          ])
        }
      />
      <Text style={[styles.sub, { textAlign: "center" }]}>{L.confirmNote}</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  matRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  line: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.soft },
  ko: { flex: 1, gap: 4 },
  koLabel: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.muted },
  koBox: { borderRadius: 12, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  koLine: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 10 },
  seat: { width: 20, fontFamily: fonts.bodyBold, fontSize: 11, color: colors.muted },
  tbd: { fontFamily: fonts.body, fontSize: 13, color: colors.dim },
  sheetTitle: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  pick: { flex: 1, minHeight: 64, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, justifyContent: "center", gap: 2 },
  pickName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream },
  pickSub: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  mamaRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 14, backgroundColor: colors.deep },
  confirmBox: { padding: 12, gap: 0, borderRadius: 14, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  confirmRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
});

/** The entered result this player should confirm (not organisers: they use
 * "To confirm"); dismissing hides it until the next one. */
export function useConfirmPrompt(live: TournamentLive | null): [LiveMatch | null, () => void] {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const m = live && !live.viewer.isOrganiser ? (live.matches.find((x) => live.toConfirm.includes(x.id) && canConfirm(live, x) && !dismissed.includes(x.id)) ?? null) : null;
  return [m, () => m && setDismissed((d) => [...d, m.id])];
}
