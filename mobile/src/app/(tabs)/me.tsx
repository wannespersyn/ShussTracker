/**
 * Me tab — Route: /me
 *
 * Your own profile (rank, Elo history, stats, head-to-heads, achievements,
 * nemesis), then links to deep stats, your recap and feedback, joining or
 * starting another crew, and Settings (/settings: name, language, sign out,
 * account deletion).
 *
 * Data: GET /api/v1/players/{myId}
 */
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import type { PlayerProfile } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { Avatar, Txt } from "@/components/ui";
import { LinkRow } from "@/components/Header";
import { Profile } from "@/components/profile/Profile";
import { colors } from "@/theme";

export default function MeTab() {
  const { t, locale } = useT();
  const { me } = useAuth();
  const { crew, version } = useCrew();
  // ?lang refetches the translated achievement names after a language switch.
  const q = useQuery<PlayerProfile>(me ? `/players/${me.user.id}?lang=${locale}` : null, version);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.gold} />}
      >
        {q.data ? (
          <Profile data={q.data} viewerId={me?.user.id} />
        ) : (
          <View style={styles.head}>
            <Avatar name={me?.user.name ?? t.more.player} size={64} />
            <Txt v="display" numberOfLines={1} style={{ flex: 1 }}>
              {me?.user.name ?? t.more.player}
            </Txt>
          </View>
        )}

        <View style={{ gap: 8, marginTop: 6 }}>
          <LinkRow label={t.profile.deepStats} onPress={() => router.push("/stats")} />
          {crew && (
            <LinkRow
              label={t.profile.recap}
              sub={t.profile.recapSub}
              onPress={() => router.push({ pathname: "/recap/[crewId]", params: { crewId: crew.id } })}
            />
          )}
          {me?.beta.features.wrapped && <LinkRow label="Shussapp Wrapped" sub={t.beta.wrapped.bannerBody} onPress={() => router.push("/wrapped")} />}
          <LinkRow
            label={t.beta.title}
            sub={me?.beta.optIn ? t.beta.joinOn : me && me.beta.newCount > 0 ? `${t.beta.settingsRowSub} · ${format(t.beta.newCount, { n: me.beta.newCount })}` : t.beta.settingsRowSub}
            onPress={() => router.push("/beta")}
          />
          <LinkRow label={t.settings.help} onPress={() => router.push("/feedback")} />
          <LinkRow label={t.app.anotherCrew} onPress={() => router.push("/crews/new")} />
        </View>

        <View style={{ marginTop: 6 }}>
          <LinkRow label={t.settings.title} onPress={() => router.push("/settings")} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, gap: 12, paddingBottom: 40 },
  head: { flexDirection: "row", alignItems: "center", gap: 14 },
});
