/**
 * SpectatorView (canvas TSpectator)
 *
 * For crew members who don't play: the teams you follow as chips (+ to
 * follow another), a focus card for the picked team (status: playing now /
 * up next / waiting / out / champions, last results, "Road to the final"
 * and the notify switch), the matches on a mat right now, and links to
 * Poules, Knock-out and Schedule. Share (header) sends the public link
 * (/t/{slug}) when the organiser has it on.
 *
 * Exports: SpectatorView
 */
import { useState } from "react";
import { useNow } from "@/lib/useNow";
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { knockoutRoundName } from "@shared/tournament/bracket";
import { apiUrl } from "@/api/client";
import type { LiveTeam, TournamentLive } from "@/lib/db/tournament-live";
import { format, useT } from "@/lib/i18n";
import { koRoundLower, koRounds, matchesOf, minutesSince, myNextMatch, ordinal, playersOf, pouleLabelOf, teamMap, teamName } from "@/lib/tournament-view";
import { BottomSheet, ListOption } from "@/components/BottomSheet";
import { Header } from "@/components/Header";
import { Toggle } from "@/components/ui";
import { Icon, IconButton, NavRow, Panel, SectionHead, tourStyles } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

type Act = (path: string, body?: unknown, method?: "POST" | "PUT" | "PATCH" | "DELETE") => Promise<boolean>;
type L = ReturnType<typeof useT>["t"]["tl"];

const initials = (s: string) =>
  s
    .replace(/&/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Steps of the road (Poules, Quarter, Semi, Final) and where the team is on it. */
function road(live: TournamentLive, team: LiveTeam, L: L) {
  const { winners } = koRounds(live);
  const sizes = winners.length
    ? winners.map((r) => r.length)
    : (() => {
        const out: number[] = [];
        for (let n = Math.floor((live.poules.length * live.settings.teamsThrough) / 2); n >= 1; n = Math.floor(n / 2)) out.push(n);
        return out;
      })();
  const word = (n: number) => {
    const k = knockoutRoundName(n);
    return k === "final" ? L.roadFinal : k === "semi" ? L.roadSemi : k === "quarter" ? L.roadQuarter : format(L.rLast, { n: n * 2 });
  };
  const steps = [...(live.poules.length ? [L.roadPoules] : []), ...sizes.map(word)];
  const off = live.poules.length ? 1 : 0;
  let at = 0;
  let out = false;
  winners.forEach((r, i) => {
    const m = r.find((x) => x.a === team.id || x.b === team.id);
    if (!m) return;
    at = i + off;
    if (m.winner && m.winner !== team.id) out = true;
  });
  const inKo = winners.some((r) => r.some((x) => x.a === team.id || x.b === team.id));
  if (winners.length && !inKo && live.poules.length) out = true;
  const champ = live.champion === team.id;
  let line: string;
  if (champ) line = L.roadChamp;
  else if (out) line = format(L.outLine, { round: at - off >= 0 && winners[at - off] ? koRoundLower(winners[at - off].length, L) : L.roadPoules.toLowerCase() });
  else if (at >= off && winners[at - off]) line = format(L.roadKoLine, { round: koRoundLower(winners[at - off].length, L) });
  else {
    const p = live.poules.find((x) => x.id === team.pouleId);
    const rank = p?.standings.find((x) => x.id === team.id)?.rank ?? 0;
    line = format(L.roadPouleLine, { rank: ordinal(rank, L), l: p?.label ?? "", n: live.settings.teamsThrough });
  }
  return { steps, at: champ ? steps.length - 1 : at, out, champ, line };
}

export function SpectatorView({ live, act, refreshing, reload }: { live: TournamentLive; act: Act; refreshing: boolean; reload: () => void }) {
  const { t } = useT();
  const L = t.tl;
  const teams = teamMap(live);
  const follows = live.viewer.follows;
  // The picked team, falling back to the first follow when it's gone or unset.
  const [picked, setFocus] = useState<string | null>(null);
  const focus = picked && follows.some((f) => f.teamId === picked) ? picked : (follows[0]?.teamId ?? null);
  const [pickOpen, setPickOpen] = useState(false);
  const now = useNow();

  const team = focus ? teams.get(focus) : undefined;
  const follow = follows.find((f) => f.teamId === focus);
  const go = (tab: "schedule" | "poules" | "knockout") => router.push({ pathname: "/tournaments/[id]/live", params: { id: live.id, tab } });
  const onMats = live.plan.mats.map((v) => (v.state === "playing" && v.matchId ? live.matches.find((m) => m.id === v.matchId) : undefined)).filter((m): m is NonNullable<typeof m> => !!m);

  let status = { lbl: "", big: "", line: "" };
  let form: ("W" | "L")[] = [];
  let r: ReturnType<typeof road> | null = null;
  if (team) {
    const ms = matchesOf(live, team.id);
    form = ms
      .filter((m) => m.winner)
      .slice(-3)
      .map((m) => (m.winner === team.id ? "W" : "L"));
    r = road(live, team, L);
    const next = myNextMatch(live, team.id);
    const opp = next ? teamName(teams.get((next.a === team.id ? next.b : next.a) ?? ""), live, L.tbd) : "";
    const q = next ? live.plan.queue.find((x) => x.matchId === next.id) : undefined;
    if (r.champ) status = { lbl: L.stChamp, big: teamName(team, live), line: L.roadChamp };
    else if (r.out) status = { lbl: L.stOut, big: "—", line: r.line };
    else if (next && (next.status === "called" || next.status === "playing") && next.mat)
      status = { lbl: L.stPlaying, big: format(L.matN, { n: next.mat }), line: format(L.playingLine, { team: opp, min: minutesSince(next.startedAt ?? next.calledAt, now) }) };
    else if (next && next.status === "entered") status = { lbl: L.stToConfirm, big: next.mat ? format(L.matN, { n: next.mat }) : "—", line: format(L.vsTeam, { team: opp }) };
    else if (next && q?.ready && q.mat) status = { lbl: L.stNext, big: format(L.matN, { n: q.mat }), line: format(L.nextLine, { team: opp }) };
    else if (next) status = { lbl: L.stWaiting, big: "—", line: format(L.queuedLine, { team: opp }) };
    else status = { lbl: L.stDone, big: "—", line: live.stage === "poules" ? L.doneLine : L.waitingLine };
  }
  const p = team ? pouleLabelOf(live, team.pouleId) : "";

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top"]}>
      <Header
        title={live.name}
        sub={L.following}
        right={
          live.publicSlug ? (
            <IconButton name="share" label={L.share} onPress={() => void Share.share({ message: format(L.followMsg, { name: live.name, url: apiUrl(`/t/${live.publicSlug}`) }) })} />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={tourStyles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.gold} />}>
        <View style={{ gap: 8 }}>
          <SectionHead label={L.followTitle} meta={L.onlyYou} />
          <View style={styles.chips}>
            {follows.map((f) => {
              const on = f.teamId === focus;
              return (
                <Pressable key={f.teamId} onPress={() => setFocus(f.teamId)} style={[styles.chip, on && { backgroundColor: colors.fill, borderColor: colors.fill }]}>
                  <Icon name="star" size={13} color={on ? colors.onFill : colors.gold} />
                  <Text style={[styles.chipText, on && { color: colors.onFill }]}>{teamName(teams.get(f.teamId), live)}</Text>
                </Pressable>
              );
            })}
            <Pressable onPress={() => setPickOpen(true)} accessibilityLabel={L.followAnother} style={[styles.chip, { borderStyle: "dashed" }]}>
              <Icon name="plus" size={14} color={colors.muted} />
            </Pressable>
          </View>
        </View>

        {team && r ? (
          <View style={styles.focus}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={styles.init}>
                <Text style={styles.initText}>{initials(teamName(team, live))}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={styles.fName}>
                  {teamName(team, live)}
                </Text>
                <Text numberOfLines={1} style={styles.small}>
                  {p ? format(L.fSub, { players: playersOf(team), l: p }) : playersOf(team)}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 4 }} accessibilityLabel={form.join(" ")}>
                {form.map((x, i) => (
                  <View key={i} style={[styles.form, x === "W" ? { backgroundColor: colors.upBg } : { backgroundColor: colors.chip }]}>
                    <Text style={[styles.formText, x === "W" && { color: colors.mint }]}>{x === "W" ? L.colW : L.colL}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.status}>
              <Text style={[tourStyles.tag, status.lbl === L.stPlaying && { color: colors.red }]}>{status.lbl}</Text>
              <Text style={styles.big}>{status.big}</Text>
              <Text style={styles.body}>{status.line}</Text>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={tourStyles.tag}>{L.road.toUpperCase()}</Text>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {r.steps.map((s, i) => {
                  const done = i < r!.at || r!.champ;
                  const here = i === r!.at && !r!.champ;
                  return (
                    <View key={i} style={[styles.step, done && { backgroundColor: colors.tintStrong }, here && { backgroundColor: r!.out ? colors.downBg : colors.fill }]}>
                      <Text style={[styles.stepText, done && { color: colors.gold }, here && { color: r!.out ? colors.red : colors.onFill }]}>{s}</Text>
                    </View>
                  );
                })}
              </View>
              <Text style={styles.small}>{r.line}</Text>
            </View>
            <Pressable
              onPress={() => void act("/follow", { entrantId: team.id, follow: true, notify: !follow?.notify }, "PUT")}
              style={styles.notify}
              accessibilityRole="switch"
              accessibilityState={{ checked: !!follow?.notify }}
            >
              <Icon name="bell" size={16} color={colors.muted} />
              <Text style={[styles.small, { flex: 1, color: colors.soft }]}>{L.notify}</Text>
              <Toggle on={!!follow?.notify} />
            </Pressable>
          </View>
        ) : (
          <Text style={tourStyles.hint}>{L.noFollow}</Text>
        )}

        <SectionHead label={L.liveNow} style={{ marginTop: 4 }} />
        {onMats.length === 0 && <Text style={tourStyles.note}>{L.nothingLive}</Text>}
        {onMats.map((m) => (
          <View key={m.id} style={styles.liveCard}>
            <View style={{ flexDirection: "row", alignItems: "baseline" }}>
              <Text style={[tourStyles.tag, { flex: 1, color: colors.cream }]}>{format(L.matN, { n: m.mat ?? "–" }).toUpperCase()}</Text>
              <Text style={styles.small}>{format(L.playingMin, { n: minutesSince(m.startedAt ?? m.calledAt, now) })}</Text>
            </View>
            <Text numberOfLines={1} style={tourStyles.name}>
              {teamName(teams.get(m.a ?? ""), live)} <Text style={{ color: colors.muted, fontFamily: fonts.body }}>{L.vs}</Text> {teamName(teams.get(m.b ?? ""), live)}
            </Text>
          </View>
        ))}

        <Panel>
          {live.poules.length > 0 && <NavRow first icon="list" label={L.tabPoules} meta={L.standings} onPress={() => go("poules")} />}
          <NavRow first={live.poules.length === 0} icon="trophy" label={L.tabKo} meta={L.bracketL} onPress={() => go("knockout")} />
          <NavRow icon="next" label={L.tabSchedule} meta={L.allMatches} onPress={() => go("schedule")} />
        </Panel>
      </ScrollView>

      <BottomSheet open={pickOpen} onClose={() => setPickOpen(false)} title={L.followAnother}>
        {live.teams.map((x) => {
          const on = follows.some((f) => f.teamId === x.id);
          return (
            <ListOption
              key={x.id}
              label={teamName(x, live)}
              meta={on ? L.unfollow : x.name && live.settings.teamNames !== "off" ? playersOf(x) : undefined}
              on={on}
              onPress={() => {
                void act("/follow", { entrantId: x.id, follow: !on, notify: true }, "PUT");
                if (!on) setFocus(x.id);
                setPickOpen(false);
              }}
            />
          );
        })}
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: colors.lineStrong, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
  focus: { gap: 14, padding: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  init: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tintStrong, alignItems: "center", justifyContent: "center" },
  initText: { fontFamily: fonts.display, fontSize: 18, color: colors.gold },
  fName: { fontFamily: fonts.display, fontSize: 22, textTransform: "uppercase", color: colors.cream },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 14, color: colors.soft },
  form: { width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  formText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.muted },
  status: { gap: 2, padding: 12, borderRadius: 14, backgroundColor: colors.deep },
  big: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, textTransform: "uppercase", color: colors.cream },
  step: { flex: 1, height: 30, borderRadius: 8, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  stepText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  notify: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  liveCard: { gap: 6, padding: 14, borderRadius: 16, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
});
