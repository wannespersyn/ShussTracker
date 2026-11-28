/**
 * House rules (admin) — Route: /crews/[id]/rules
 *
 * Design: canvas rij 7 "Crew settings › House rules". One card with a row
 * per house rule (name, description, toggle): joker (with a per-team
 * stepper), ad fundum after empty rounds (with a stepper), extra throw from
 * the box, upside-down caps ×2 and mama in the middle. Every tap saves right
 * away; a note says changes count from the next game.
 *
 * Data: GET/PATCH /api/v1/crews/{id} `{ rules }`
 */
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { EMPTY_ROUND_CHOICES, GAME_DEFAULTS, MAX_JOKERS, type Ruleset } from "@shared/rules";
import { api } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { CenterState, ErrorState, Toggle, Txt } from "@/components/ui";
import { Header } from "@/components/Header";
import { colors, fonts } from "@/theme";

export default function HouseRulesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const S = t.cs7;
  const { refreshMe } = useAuth();
  const { version, invalidate } = useCrew();
  const q = useQuery<CrewDetail>(`/crews/${id}`, version);
  // Optimistic copy while saving; otherwise the crew's saved rules.
  const [draft, setLocal] = useState<Ruleset | null>(null);
  const [failed, setFailed] = useState(false);
  const rules = draft ?? q.data?.crew.rules ?? null;

  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data || !rules) return <CenterState />;
  const { crew } = q.data;
  if (!crew.isAdmin) return <CenterState title="—" />;
  const d = GAME_DEFAULTS[rules.game];

  async function save(next: Ruleset) {
    const prev = rules;
    setLocal(next);
    setFailed(false);
    const ok = await api(`/crews/${id}`, { method: "PATCH", body: { rules: next } }).then(
      () => true,
      () => false,
    );
    if (!ok) {
      setLocal(prev);
      setFailed(true);
      return;
    }
    invalidate();
    await refreshMe().catch(() => {});
  }
  const set = <K extends keyof Ruleset>(k: K, v: Ruleset[K]) => void save({ ...rules, [k]: v });

  const emptyIdx = EMPTY_ROUND_CHOICES.indexOf((rules.emptyRoundsForAll ?? 3) as (typeof EMPTY_ROUND_CHOICES)[number]);
  const empty = rules.emptyRoundsForAll ?? d.emptyRoundsForAll ?? 3;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Header title={S.houseRules} sub={format(S.rulesSub, { crew: crew.name, game: rules.game === "beertoss" ? t.rules.beertoss : t.rules.leberschuss })} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <RuleRow
            label={S.jokers}
            sub={format(S.jokersSub, { n: Math.max(1, rules.jokers) })}
            on={rules.jokers > 0}
            onToggle={() => set("jokers", rules.jokers > 0 ? 0 : Math.max(1, d.jokers))}
          >
            {rules.jokers > 0 && (
              <Stepper
                label={S.perTeam}
                value={rules.jokers}
                onLess={rules.jokers > 1 ? () => set("jokers", rules.jokers - 1) : undefined}
                onMore={rules.jokers < MAX_JOKERS ? () => set("jokers", rules.jokers + 1) : undefined}
              />
            )}
          </RuleRow>
          <RuleRow
            label={S.adFundum}
            sub={format(S.adFundumSub, { n: empty })}
            on={rules.emptyRoundsForAll !== null}
            onToggle={() => set("emptyRoundsForAll", rules.emptyRoundsForAll === null ? empty : null)}
          >
            {rules.emptyRoundsForAll !== null && (
              <Stepper
                label={S.emptyRounds}
                value={rules.emptyRoundsForAll}
                onLess={emptyIdx > 0 ? () => set("emptyRoundsForAll", EMPTY_ROUND_CHOICES[emptyIdx - 1]!) : undefined}
                onMore={emptyIdx < EMPTY_ROUND_CHOICES.length - 1 ? () => set("emptyRoundsForAll", EMPTY_ROUND_CHOICES[emptyIdx + 1]!) : undefined}
              />
            )}
          </RuleRow>
          <RuleRow label={S.bonus} sub={S.bonusSub} on={rules.shootingBoxBonus} onToggle={() => set("shootingBoxBonus", !rules.shootingBoxBonus)} />
          <RuleRow label={S.flip} sub={S.flipSub} on={rules.upsideDownDoubles} onToggle={() => set("upsideDownDoubles", !rules.upsideDownDoubles)} />
          <RuleRow
            label={S.mamaCenter}
            sub={S.mamaCenterSub}
            on={rules.centerZone === "mama"}
            onToggle={() => set("centerZone", rules.centerZone === "mama" ? "reset" : "mama")}
            last
          />
        </View>
        {failed && <Txt style={styles.error}>{S.rulesFailed}</Txt>}
        <Txt style={styles.note}>{S.rulesNote}</Txt>
      </ScrollView>
    </SafeAreaView>
  );
}

function RuleRow({ label, sub, on, onToggle, last, children }: { label: string; sub: string; on: boolean; onToggle: () => void; last?: boolean; children?: ReactNode }) {
  return (
    <View style={[styles.row, !last && styles.rowLine]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt style={styles.label}>{label}</Txt>
        <Txt style={styles.sub}>{sub}</Txt>
        {children}
      </View>
      <Pressable onPress={onToggle} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} hitSlop={8}>
        <Toggle on={on} />
      </Pressable>
    </View>
  );
}

function Stepper({ label, value, onLess, onMore }: { label: string; value: number; onLess?: () => void; onMore?: () => void }) {
  const btn = (d: string, onPress: (() => void) | undefined, a11y: string) => (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityLabel={a11y} hitSlop={6} style={[styles.stepBtn, !onPress && { opacity: 0.4 }]}>
      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round">
        <Path d={d} />
      </Svg>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      <Txt style={styles.sub}>{label}</Txt>
      {btn("M5 12h14", onLess, `${label} −`)}
      <Text style={styles.stepNum}>{value}</Text>
      {btn("M12 5v14M5 12h14", onMore, `${label} +`)}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, paddingTop: 10, gap: 12, paddingBottom: 40 },
  card: { borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 14 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  label: { fontFamily: fonts.bodySemi, fontSize: 16 },
  sub: { fontSize: 13, lineHeight: 18, color: colors.muted },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  stepBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  stepNum: { width: 16, textAlign: "center", fontFamily: fonts.display, fontSize: 18, color: colors.cream },
  note: { fontSize: 13, lineHeight: 19, color: colors.muted, paddingHorizontal: 4 },
  error: { fontSize: 12, color: colors.redPale, paddingHorizontal: 4 },
});
