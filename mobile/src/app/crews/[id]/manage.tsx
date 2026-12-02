/**
 * Crew settings (admin) — Route: /crews/[id]/manage
 *
 * Design: canvas rij 7 "Crew settings". Crew card (initials, name, code ·
 * players, Edit → rename sheet), Game (game, house rules →
 * /crews/[id]/rules), Leaderboard (default sort, min. games for win %),
 * People (members → /crews/[id]/members, invite link), Crew Pro (founding /
 * active / upgrade → /pro), Leave crew and Delete crew (only the last admin).
 * For the owner and admins; others see nothing here. The look is not a
 * crew setting: each user picks it in Settings → Appearance.
 *
 * Data: GET/PATCH/DELETE /api/v1/crews/{id}, POST /api/v1/crews/{id}/leave
 */
import { intlLocale } from "@/lib/i18n";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { BOARD_METRICS, MIN_GAMES_RANGE, type BoardMetric, type BoardSettings } from "@shared/board";
import { GAMES, rulesFor, type GameKind, type Ruleset } from "@shared/rules";
import { FOUNDING_END } from "@shared/legal";
import { api, ApiError } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { Button, CenterState, ErrorState, Txt } from "@/components/ui";
import { Header } from "@/components/Header";
import { BottomSheet, ListOption } from "@/components/BottomSheet";
import { SettingsGroup, SettingsRow } from "@/components/settings/SettingsList";
import { activeHouseRules } from "@/components/crews/house-rules";
import { colors, fonts, radius } from "@/theme";

type Sheet = null | "name" | "game" | "sort" | "min";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : name.trim().slice(0, 2)).toUpperCase();
}

export default function CrewSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useT();
  const S = t.cs7;
  const { refreshMe } = useAuth();
  const { version, invalidate } = useCrew();
  const q = useQuery<CrewDetail>(`/crews/${id}`, version);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [name, setName] = useState("");
  const [min, setMin] = useState(5);

  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;
  const { crew, insights } = q.data;
  if (!crew.isAdmin) return <CenterState title="—" />;

  const players = insights.players.length;
  const gameName = (g: GameKind) => (g === "beertoss" ? t.rules.beertoss : t.rules.leberschuss);
  // Same labels as the leaderboard's Sort menu; the stored "winrate" sorts on the Wilson rate.
  const metricName: Record<BoardMetric, string> = {
    elo: t.crew2.elo,
    winrate: t.crew2.wilsonRate,
    wins: t.crew2.wins,
    games: t.crew2.games,
    mama: t.crew2.mamas,
  };
  const date = (iso: string) => new Date(iso).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "short" });
  const pro =
    crew.plan === "founding"
      ? { label: S.founding, value: format(S.foundingUntil, { date: date(crew.proUntil ?? `${FOUNDING_END}T00:00:00Z`) }) }
      : crew.isPro
        ? { label: S.groupPro, value: crew.proUntil ? format(S.proUntil, { date: date(crew.proUntil) }) : S.proActive }
        : { label: S.groupPro, value: S.proUpgrade };

  async function patch(body: Record<string, unknown>) {
    setSheet(null);
    const ok = await api(`/crews/${id}`, { method: "PATCH", body }).then(
      () => true,
      () => false,
    );
    if (!ok) Alert.alert(S.failed);
    invalidate();
    await refreshMe().catch(() => {});
  }
  const setRules = (rules: Ruleset) => patch({ rules });
  const setBoard = (board: BoardSettings) => patch({ board });

  function leave() {
    Alert.alert(format(S.leaveConfirm, { crew: crew.name }), undefined, [
      { text: t.game.cancel, style: "cancel" },
      {
        text: S.leave,
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/crews/${id}/leave`, { method: "POST" });
          } catch (e) {
            Alert.alert(e instanceof ApiError && e.code === "last_admin" ? S.leaveLastAdmin : S.failed);
            return;
          }
          await refreshMe().catch(() => {});
          invalidate();
          router.dismissAll();
        },
      },
    ]);
  }

  function deleteCrew() {
    if (crew.admins > 1) {
      Alert.alert(S.deleteCrew, S.deleteNotLast);
      return;
    }
    Alert.alert(S.deleteCrew, format(S.deleteConfirm, { crew: crew.name }), [
      { text: t.game.cancel, style: "cancel" },
      {
        text: S.deleteCrew,
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/crews/${id}`, { method: "DELETE" });
          } catch (e) {
            Alert.alert(e instanceof ApiError && e.code === "not_last_admin" ? S.deleteNotLast : S.failed);
            return;
          }
          await refreshMe().catch(() => {});
          invalidate();
          router.dismissAll();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Header title={S.title} sub={format(crew.isOwner ? S.youOwner : S.youAdmin, { crew: crew.name })} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.crewCard}>
          <View style={styles.crewIcon}>
            <Text style={styles.crewIconText}>{initials(crew.name)}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt style={styles.crewName} numberOfLines={1}>
              {crew.name}
            </Txt>
            <Txt style={styles.crewSub}>{format(S.codePlayers, { code: crew.inviteCode ?? "", n: players })}</Txt>
          </View>
          <Pressable
            hitSlop={10}
            accessibilityRole="button"
            onPress={() => {
              setName(crew.name);
              setSheet("name");
            }}
          >
            <Txt style={styles.edit}>{S.edit}</Txt>
          </Pressable>
        </View>

        <SettingsGroup title={S.groupGame}>
          <SettingsRow icon="play" label={S.game} value={gameName(crew.rules.game)} onPress={() => setSheet("game")} />
          <SettingsRow
            icon="rules"
            label={S.houseRules}
            value={format(S.rulesOn, { n: activeHouseRules(crew.rules) })}
            onPress={() => router.push({ pathname: "/crews/[id]/rules", params: { id } })}
          />
        </SettingsGroup>

        <SettingsGroup title={S.groupBoard}>
          <SettingsRow icon="sort" label={S.defaultSort} sub={S.defaultSortSub} value={metricName[crew.board.metric]} onPress={() => setSheet("sort")} />
          <SettingsRow
            icon="sort"
            label={S.minGames}
            value={String(crew.board.minGames)}
            onPress={() => {
              setMin(crew.board.minGames);
              setSheet("min");
            }}
          />
        </SettingsGroup>

        <SettingsGroup title={S.groupPeople}>
          <SettingsRow icon="users" label={S.members} value={String(players)} onPress={() => router.push({ pathname: "/crews/[id]/members", params: { id } })} />
          <SettingsRow icon="link" label={S.inviteLink} value={S.share} onPress={() => router.push({ pathname: "/crews/[id]/invite", params: { id } })} />
        </SettingsGroup>

        <SettingsGroup title={S.groupPro}>
          <SettingsRow icon="crown" label={pro.label} value={pro.value} onPress={() => router.push("/pro")} />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow icon="leave" label={S.leave} red onPress={leave} />
          <SettingsRow label={S.deleteCrew} sub={S.deleteSub} red onPress={deleteCrew} />
        </SettingsGroup>
      </ScrollView>

      <BottomSheet open={sheet === "name"} onClose={() => setSheet(null)} title={S.rename}>
        <TextInput value={name} onChangeText={setName} maxLength={40} autoFocus style={styles.input} placeholderTextColor={colors.dim} />
        <Button label={S.save} disabled={!name.trim() || name.trim() === crew.name} onPress={() => void patch({ name: name.trim() })} />
      </BottomSheet>

      <BottomSheet open={sheet === "game"} onClose={() => setSheet(null)} title={S.game}>
        {GAMES.map((g) => (
          <ListOption
            key={g}
            label={gameName(g)}
            on={crew.rules.game === g}
            // Switching game loads that game's rules (the theme column follows, as on the website).
            onPress={() => (crew.rules.game === g ? setSheet(null) : void setRules({ ...rulesFor(g), theme: g }))}
          />
        ))}
      </BottomSheet>

      <BottomSheet open={sheet === "sort"} onClose={() => setSheet(null)} title={S.defaultSort}>
        {BOARD_METRICS.map((m) => (
          <ListOption key={m} label={metricName[m]} on={crew.board.metric === m} onPress={() => void setBoard({ ...crew.board, metric: m })} />
        ))}
      </BottomSheet>

      <BottomSheet open={sheet === "min"} onClose={() => setSheet(null)} title={S.minGames}>
        <View style={styles.stepper}>
          <Pressable onPress={() => setMin((n) => Math.max(MIN_GAMES_RANGE.min, n - 1))} accessibilityLabel={t.manage.boardLess} style={styles.step}>
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={styles.num}>{min}</Text>
          <Pressable onPress={() => setMin((n) => Math.min(MIN_GAMES_RANGE.max, n + 1))} accessibilityLabel={t.manage.boardMore} style={styles.step}>
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
        <Button label={S.save} disabled={min === crew.board.minGames} onPress={() => void setBoard({ ...crew.board, minGames: min })} />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, paddingTop: 6, gap: 6, paddingBottom: 40 },
  crewCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  crewIcon: { width: 56, height: 56, borderRadius: 17, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  crewIconText: { fontFamily: fonts.display, fontSize: 24, color: colors.cream },
  crewName: { fontFamily: fonts.bodyBold, fontSize: 19 },
  crewSub: { fontSize: 14, color: colors.muted },
  edit: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.gold },
  input: { height: 54, borderRadius: radius.md, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, color: colors.cream, fontFamily: fonts.bodySemi, fontSize: 16 },
  stepper: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16, paddingVertical: 8 },
  step: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  stepText: { fontSize: 22, color: colors.cream },
  num: { width: 48, textAlign: "center", fontFamily: fonts.display, fontSize: 32, color: colors.cream },
});
