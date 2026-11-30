/**
 * ProfileScreen
 *
 * The screen around a Profile (design: Me / profiel): the top gradient
 * into the background (part of the page, so it scrolls along, and it
 * starts under the status bar), pull to refresh, and the loading and
 * error states. Used by the Me tab and the player screen; the profile is
 * read in the selected crew when the player is in it. Your own profile with
 * 2+ crews has a stats scope (design: Me chips): Overall (default, summed
 * over all crews) or one crew.
 *
 * Exports: ProfileScreen
 * Data: GET /api/v1/players/{userId}?crewId=&scope=all&lang=
 */
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { PlayerProfile } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { ErrorState, Skeleton } from "@/components/ui";
import { Profile } from "@/components/profile/Profile";
import { colors, TAB_BAR_SPACE } from "@/theme";

/** The design's per-theme top colour of the profile gradient. */
const GRAD = colors.grad;

export function ProfileScreen({ userId, tab = false }: { userId: string; tab?: boolean }) {
  const { locale } = useT();
  const { crew, crews, version } = useCrew();
  const { me } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Own profile, 2+ crews: "all" (Overall) or a crew id; a crew you left falls back to Overall.
  const multi = userId === me?.user.id && crews.length > 1;
  const [pick, setPick] = useState("all");
  const scope = multi ? (pick === "all" || crews.some((c) => c.id === pick) ? pick : "all") : null;
  const crewId = scope && scope !== "all" ? scope : crew?.id;
  // ?lang refetches the translated badge names after a language switch.
  const q = useQuery<PlayerProfile>(`/players/${userId}?lang=${locale}${crewId ? `&crewId=${crewId}` : ""}${scope === "all" ? "&scope=all" : ""}`, version);

  return (
    <View style={styles.screen}>
      <SafeAreaView style={{ flex: 1 }} edges={q.error && !q.data ? ["top"] : []}>
        {q.error && !q.data ? (
          <ErrorState error={q.error} onRetry={q.reload} />
        ) : (
          <ScrollView
            contentContainerStyle={[styles.content, { paddingTop: insets.top + 10, paddingBottom: tab ? TAB_BAR_SPACE : 40 }]}
            refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.gold} />}
          >
            {/* Design: the page itself carries the gradient (scrolls with it), GRAD at 0 → background at 460 px. */}
            {/* 16 px wider on both sides than the screen, so it covers the content padding whichever way Yoga anchors it. */}
            <Svg style={[styles.grad, { top: -200 }]} width={width + 32} height={660} viewBox={`0 0 ${width + 32} ${660}`}>
              <Defs>
                <LinearGradient id="meGrad" x1="0" y1="0" x2="0" y2={String(660)} gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor={GRAD} stopOpacity={1} />
                  <Stop offset={String(200 / 660)} stopColor={GRAD} stopOpacity={1} />
                  <Stop offset="1" stopColor={colors.surface} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={width + 32} height={660} fill="url(#meGrad)" />
            </Svg>
            {q.data ? (
              <Profile data={q.data} scope={scope ? { value: scope, crews, onChange: setPick } : undefined} />
            ) : (
              <View style={{ gap: 12 }}>
                <Skeleton style={{ alignSelf: "center", width: 80, height: 24, marginTop: 10 }} />
                <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 10 }}>
                  <Skeleton style={{ width: 64, height: 64, borderRadius: 32 }} />
                  <Skeleton style={{ width: 160, height: 26 }} />
                </View>
                <Skeleton style={{ height: 76, borderRadius: 20 }} />
                <Skeleton style={{ height: 76, borderRadius: 20 }} />
                <Skeleton style={{ height: 120, borderRadius: 20 }} />
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  grad: { position: "absolute", left: -16 },
  content: { paddingHorizontal: 16, gap: 12 },
});
