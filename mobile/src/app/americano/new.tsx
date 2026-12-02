/**
 * New Americano / Mexicano — Route: /americano/new?crewId=&players=
 *
 * Canvas AmSetup: what the format means (info card), an optional name
 * (empty = "Americano · 29 Nov"), Format Americano / Mexicano, Mats and
 * Rounds steppers (with "about 2 hours"), Sit-outs Spread evenly / Random,
 * the tie-break order when wins are equal (drag the grip;
 * default fewer games played → head to head → mamas), the players (crew +
 * guests, "2 sit out each round") and "Start Americano".
 *
 * Data: GET /api/v1/crews/{crewId}, POST /api/v1/rotations
 */
import { intlLocale } from "@/lib/i18n";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { fullRotationRounds, gamesPerRound, type RotationMode, type SitOuts, type TiebreakKey } from "@shared/rotation";
import { api, ApiError } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { Button, CenterState, ErrorState } from "@/components/ui";
import { Header } from "@/components/Header";
import { SortableList } from "@/components/SortableList";
import { Icon, Panel, RadioRow, SectionHead, SettingRow, Stepper, tourStyles } from "@/components/tournament/parts";
import { colors, fonts } from "@/theme";

const MINUTES_PER_GAME = 10;
const MAX_MATS = 8;
type AmTiebreak = Extract<TiebreakKey, "played" | "h2h" | "mama">;
const DEFAULT_ORDER: AmTiebreak[] = ["played", "h2h", "mama"];

export default function NewRotation() {
  const { crewId, players } = useLocalSearchParams<{ crewId: string; players?: string }>();
  const { t, locale } = useT();
  const L = t.tl;
  const { version, invalidate } = useCrew();
  const q = useQuery<CrewDetail>(`/crews/${crewId}`, version);
  const [mode, setMode] = useState<RotationMode>("americano");
  const [mats, setMats] = useState<number | null>(null);
  const [rounds, setRounds] = useState<number | null>(null);
  const [sitOuts, setSitOuts] = useState<SitOuts>("even");
  const [order, setOrder] = useState<AmTiebreak[]>(DEFAULT_ORDER);
  const [name, setName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const guestIds = useMemo(() => new Set((q.data?.guests ?? []).map((g) => g.id)), [q.data]);
  const roster = useMemo(() => {
    const seen = new Map<string, { id: string; name: string }>();
    for (const p of [...(q.data?.insights.players ?? [])].sort((a, b) => b.games - a.games)) seen.set(p.userId, { id: p.userId, name: p.name });
    for (const g of q.data?.guests ?? []) if (!seen.has(g.id)) seen.set(g.id, { id: g.id, name: g.name });
    return [...seen.values()];
  }, [q.data]);

  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;

  const chosen = picked ?? (players ? players.split(",").filter((id) => roster.some((p) => p.id === id)) : []);
  const n = chosen.length;
  const perRound = gamesPerRound(n);
  const maxMats = Math.max(1, Math.min(MAX_MATS, perRound));
  const m = Math.min(mats ?? maxMats, maxMats);
  const defaultRounds = mode === "americano" ? Math.max(1, fullRotationRounds(n)) : Math.min(Math.max(n - 1, 3), 8);
  const r = rounds ?? defaultRounds;
  const minutes = Math.ceil(perRound / m) * r * MINUTES_PER_GAME;
  const sitting = n >= 4 ? n - perRound * 4 : 0;
  const ready = n >= 4 && r >= 1;
  const modeLabel = mode === "americano" ? L.amAm : L.amMx;
  const tbLabel: Record<AmTiebreak, string> = { played: L.amTbPlayed, h2h: L.tbH2hC, mama: L.tbMamasC };
  const fallbackName = format(L.amNamePh, { mode: modeLabel, date: shortDate(locale) });

  const pickMode = (x: RotationMode) => {
    setMode(x);
    setRounds(null);
  };
  const toggle = (id: string) => setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);

  async function start() {
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ id: string }>("/rotations", {
        method: "POST",
        body: { groupId: crewId, name: name.trim() || fallbackName, mode, playerIds: chosen, mats: m, rounds: r, sitOuts, tiebreaks: ["wins", ...order] },
      });
      invalidate();
      router.replace({ pathname: "/americano/[id]", params: { id: res.id } });
    } catch (e) {
      setError(e instanceof ApiError && e.status === 0 ? t.app.offline : (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top", "bottom"]}>
      <Header title={mode === "americano" ? L.amNewTitle : L.amNewTitleMx} />
      <ScrollView contentContainerStyle={tourStyles.content} scrollEnabled={!dragging}>
        <View style={styles.info}>
          <Icon name="americano" size={18} color={colors.gold} />
          <Text style={styles.infoText}>{mode === "americano" ? L.amInfoAm : L.amInfoMx}</Text>
        </View>

        <SectionHead label={L.amName} />
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={fallbackName}
          placeholderTextColor={colors.dim}
          maxLength={60}
          returnKeyType="done"
          accessibilityLabel={L.amName}
          style={styles.input}
        />
        <Text style={[tourStyles.note, { paddingHorizontal: 4, marginTop: -6 }]}>{L.amNameHint}</Text>

        <SectionHead label={L.amFormat} />
        <Panel>
          <RadioRow first title={L.amAm} sub={L.amAmSub} on={mode === "americano"} onPress={() => pickMode("americano")} />
          <RadioRow title={L.amMx} sub={L.amMxSub} on={mode === "mexicano"} onPress={() => pickMode("mexicano")} />
        </Panel>

        <Panel>
          <SettingRow first title={L.amMats} sub={L.amMatsSub} right={<Stepper value={m} min={1} max={maxMats} less={L.less} more={L.more} onChange={setMats} />} />
          <SettingRow title={L.amRounds} sub={format(L.amAbout, { t: duration(minutes, L, locale) })} right={<Stepper value={r} min={1} max={30} less={L.less} more={L.more} onChange={setRounds} />} />
        </Panel>

        <SectionHead label={L.amSitOuts} />
        <Panel>
          <RadioRow first title={L.amEven} sub={L.amEvenSub} on={sitOuts === "even"} onPress={() => setSitOuts("even")} />
          <RadioRow title={L.amRand} sub={L.amRandSub} on={sitOuts === "random"} onPress={() => setSitOuts("random")} />
        </Panel>

        <SectionHead label={L.amTb} />
        <Panel>
          <SortableList
            items={order}
            onChange={setOrder}
            onDragging={setDragging}
            renderRow={(k, i, grip) => (
              <View style={[styles.tbRow, i > 0 && styles.line]}>
                <View {...grip} accessibilityLabel={L.dragA11y} hitSlop={10} style={styles.grip}>
                  <Icon name="grip" size={16} color={colors.muted} />
                </View>
                <Text style={styles.tbN}>{i + 1}</Text>
                <Text style={styles.tbLabel}>{tbLabel[k]}</Text>
              </View>
            )}
          />
        </Panel>
        <Text style={[tourStyles.note, { paddingHorizontal: 4, marginTop: -6 }]}>{L.amTbNote}</Text>

        <SectionHead label={format(L.amPlayersN, { n })} meta={n >= 4 ? (sitting === 0 ? L.amSit0 : sitting === 1 ? L.amSit1 : format(L.amSitN, { n: sitting })) : L.amPickMin} />
        <Panel>
          {roster.map((p, i) => {
            const on = chosen.includes(p.id);
            return (
              <Pressable key={p.id} onPress={() => toggle(p.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[styles.player, i > 0 && styles.line]}>
                <Text style={styles.playerName} numberOfLines={1}>
                  {p.name}
                  {guestIds.has(p.id) ? <Text style={styles.guest}>{` ${L.amGuest}`}</Text> : null}
                </Text>
                {on ? <Icon name="check" size={18} color={colors.gold} stroke={2.4} /> : <View style={styles.off} />}
              </Pressable>
            );
          })}
        </Panel>
        {error && <Text style={[tourStyles.note, { color: colors.redPale }]}>{error}</Text>}
      </ScrollView>
      <View style={tourStyles.footer}>
        <Button label={format(L.amStart, { mode: modeLabel })} disabled={!ready} loading={saving} onPress={() => void start()} />
      </View>
    </SafeAreaView>
  );
}

/** "29 Nov" / "29 nov" — the default name's date. */
function shortDate(locale: string) {
  return new Date().toLocaleDateString(intlLocale(locale), { day: "numeric", month: "short" }).replace(".", "");
}

/** "45 min", "1 hour", "2 hours", "1.5 hours" (rounded to half hours). */
function duration(min: number, L: ReturnType<typeof useT>["t"]["tl"], locale: string) {
  if (min < 60) return format(L.amMin, { n: min });
  const h = Math.round(min / 30) / 2;
  return h === 1 ? L.amHour : format(L.amHours, { n: locale !== "en" ? String(h).replace(".", ",") : String(h) });
}

const styles = StyleSheet.create({
  info: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  infoText: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.soft },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  tbRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 },
  tbN: { width: 16, fontFamily: fonts.display, fontSize: 16, color: colors.muted },
  tbLabel: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  grip: { width: 24, height: 32, alignItems: "center", justifyContent: "center" },
  input: { height: 50, borderRadius: 16, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, color: colors.cream, fontFamily: fonts.body, fontSize: 15 },
  player: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, minHeight: 44 },
  playerName: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  guest: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted },
  off: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.lineStrong },
});
