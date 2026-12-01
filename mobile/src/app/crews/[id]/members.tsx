/**
 * Members (admin) — Route: /crews/[id]/members
 *
 * Design: canvas rij 7 "Crew settings › Members". Search field, one card
 * with every player (initials, name, "You" / "No account yet", role pill
 * Admin · Member · Guest, ···) and "Invite players" at the bottom. ··· opens
 * a sheet: make admin / remove as admin (step down for yourself), merge a
 * guest into an account (pick the account in a second sheet) and remove from
 * the crew. The owner always stays admin and can't be removed. Games stay.
 *
 * Data: GET /api/v1/crews/{id} (crew, admin check), GET …/members,
 *       PATCH/DELETE …/members/{userId}, POST …/members/{userId}/merge
 */
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import { api } from "@/api/client";
import type { CrewDetail, CrewMember } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { Button, CenterState, ErrorState, Txt } from "@/components/ui";
import { Header } from "@/components/Header";
import { BottomSheet, ListOption } from "@/components/BottomSheet";
import { colors, fonts } from "@/theme";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : name.trim().slice(0, 2)).toUpperCase();
}

export default function MembersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const S = t.cs7;
  const { me, refreshMe } = useAuth();
  const { version, invalidate } = useCrew();
  const [tick, setTick] = useState(0);
  const crewQ = useQuery<CrewDetail>(`/crews/${id}`, version);
  const q = useQuery<{ members: CrewMember[] }>(`/crews/${id}/members`, version + tick);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<CrewMember | null>(null);
  const [merging, setMerging] = useState<CrewMember | null>(null);

  const members = useMemo(() => q.data?.members ?? [], [q.data]);
  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return s ? members.filter((m) => m.name.toLowerCase().includes(s)) : members;
  }, [members, search]);

  const err = crewQ.error ?? q.error;
  if (err && (!crewQ.data || !q.data)) return <ErrorState error={err} onRetry={() => (crewQ.reload(), q.reload())} />;
  if (!crewQ.data || !q.data) return <CenterState />;
  const crew = crewQ.data.crew;
  if (!crew.isAdmin) return <CenterState title="—" />;

  const myId = me?.user.id;
  const admins = members.filter((m) => m.role !== "member").length;
  const accounts = members.filter((m) => !m.isGuest);
  const pill = (m: CrewMember) => (m.role !== "member" ? S.admin : m.isGuest ? S.guest : S.member);

  async function run(fn: () => Promise<unknown>) {
    setPicked(null);
    setMerging(null);
    const ok = await fn().then(
      () => true,
      () => false,
    );
    if (!ok) Alert.alert(S.failed);
    setTick((n) => n + 1);
    invalidate();
    await refreshMe().catch(() => {});
  }
  const setRole = (m: CrewMember, role: "admin" | "member") => void run(() => api(`/crews/${id}/members/${m.userId}`, { method: "PATCH", body: { role } }));

  function remove(m: CrewMember) {
    setPicked(null);
    Alert.alert(format(S.removeConfirm, { name: m.name, crew: crew.name }), undefined, [
      { text: t.game.cancel, style: "cancel" },
      { text: S.remove, style: "destructive", onPress: () => void run(() => api(`/crews/${id}/members/${m.userId}`, { method: "DELETE" })) },
    ]);
  }

  function merge(guest: CrewMember, into: CrewMember) {
    setMerging(null);
    Alert.alert(format(S.mergeConfirm, { guest: guest.name, name: into.name }), undefined, [
      { text: t.game.cancel, style: "cancel" },
      { text: S.merge, style: "destructive", onPress: () => void run(() => api(`/crews/${id}/members/${guest.userId}/merge`, { method: "POST", body: { into: into.userId } })) },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Header title={S.members} sub={format(S.membersSub, { n: members.length, a: admins })} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.search}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round">
            <Circle cx={11} cy={11} r={7} />
            <Path d="m20 20-4-4" />
          </Svg>
          <TextInput value={search} onChangeText={setSearch} placeholder={S.search} placeholderTextColor={colors.muted} style={styles.searchInput} autoCorrect={false} />
        </View>

        {shown.length > 0 && (
          <View style={styles.card}>
            {shown.map((m, i) => {
              const admin = m.role !== "member";
              const sub = m.userId === myId ? S.you : m.isGuest ? S.noAccount : m.role === "owner" ? S.owner : null;
              return (
                <View key={m.userId} style={[styles.row, i < shown.length - 1 && styles.rowLine]}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials(m.name)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt style={styles.name} numberOfLines={1}>
                      {m.name}
                    </Txt>
                    {sub ? <Txt style={styles.sub}>{sub}</Txt> : null}
                  </View>
                  <View style={[styles.pill, admin && { backgroundColor: colors.tint }]}>
                    <Text style={[styles.pillText, admin && { color: colors.gold }]}>{pill(m)}</Text>
                  </View>
                  <Pressable onPress={() => setPicked(m)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${m.name} ···`} style={styles.more}>
                    <Text style={styles.moreText}>···</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
        <Txt style={styles.note}>{S.membersNote}</Txt>
      </ScrollView>
      <View style={styles.footer}>
        <Button label={`+  ${S.invite}`} onPress={() => router.push({ pathname: "/crews/[id]/invite", params: { id } })} />
      </View>

      <BottomSheet open={!!picked} onClose={() => setPicked(null)} title={picked?.name}>
        {picked?.role === "owner" ? (
          <Txt style={styles.sheetNote}>{S.ownerNote}</Txt>
        ) : picked ? (
          <>
            {!picked.isGuest &&
              (picked.role === "admin" ? (
                <ListOption label={picked.userId === myId ? S.stepDown : S.removeAdmin} onPress={() => setRole(picked, "member")} />
              ) : (
                <ListOption label={S.makeAdmin} onPress={() => setRole(picked, "admin")} />
              ))}
            {picked.isGuest && (
              <ListOption
                label={S.merge}
                onPress={() => {
                  setMerging(picked);
                  setPicked(null);
                }}
              />
            )}
            {picked.userId !== myId && <ListOption label={S.remove} onPress={() => remove(picked)} />}
          </>
        ) : null}
      </BottomSheet>

      <BottomSheet open={!!merging} onClose={() => setMerging(null)} title={merging ? format(S.mergeTitle, { name: merging.name }) : undefined}>
        {accounts.length === 0 ? (
          <Txt style={styles.sheetNote}>{S.mergeNone}</Txt>
        ) : (
          accounts.map((a) => <ListOption key={a.userId} label={a.name} meta={a.userId === myId ? S.you : undefined} onPress={() => merging && merge(merging, a)} />)
        )}
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, paddingTop: 10, gap: 12, paddingBottom: 110 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.chip },
  searchInput: { flex: 1, height: 46, color: colors.cream, fontFamily: fonts.body, fontSize: 15 },
  card: { borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  avatar: { width: 38, height: 38, borderRadius: 11, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.display, fontSize: 16, color: colors.cream },
  name: { fontFamily: fonts.bodySemi, fontSize: 16 },
  sub: { fontSize: 13, color: colors.muted },
  pill: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: colors.chip, justifyContent: "center" },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted },
  more: { width: 24, alignItems: "center" },
  moreText: { fontSize: 18, lineHeight: 20, color: colors.muted },
  note: { fontSize: 13, lineHeight: 19, color: colors.muted, paddingHorizontal: 4 },
  footer: { position: "absolute", left: 16, right: 16, bottom: 34 },
  sheetNote: { fontSize: 14, color: colors.muted, paddingBottom: 12 },
});
