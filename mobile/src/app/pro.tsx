/**
 * Crew Pro — Route: /pro?from=locked|limit
 *
 * Design: canvas rij 7 "Crew Pro". Three states for the selected crew:
 * - founding: "You're a founding crew", free until 1 March 2027;
 * - active (paid): plan card (paid by, renews, price, players), manage;
 * - otherwise the paywall: features, price, buy, cancel terms per store,
 *   restore / privacy / terms. `from` picks the headline (locked feature
 *   or full crew).
 * The cancel and billing lines follow where Pro is paid: App Store, Google
 * Play or the web (Stripe, `proSource`). Buying and restoring wait for
 * RevenueCat; until then the button says subscribing opens soon.
 *
 * Data: GET /api/v1/crews/{id}
 */
import { intlLocale } from "@/lib/i18n";
import type { ReactNode } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import { FREE_MAX_PLAYERS } from "@shared/plan";
import { FOUNDING_END, PRO_PRICE } from "@shared/legal";
import type { CrewDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { Button, CenterState, Txt } from "@/components/ui";
import { colors, fonts } from "@/theme";

type Store = "apple" | "google" | "web";

const ico = (children: ReactNode, size = 20, color: string = colors.gold) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </Svg>
);
const TROPHY = (
  <>
    <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
    <Path d="M17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
  </>
);
const FEATURE_ICONS = [
  TROPHY,
  <Path key="s" d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  <Path key="w" d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />,
  <>
    <Path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <Circle cx="12" cy="13" r="3.5" />
  </>,
  <>
    <Circle cx="9" cy="8" r="3.5" />
    <Path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <Path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
  </>,
];

function formatDate(iso: string | null | undefined, locale: string) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" });
}

export default function ProScreen() {
  const { t, locale } = useT();
  const S = t.s7;
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { crew } = useCrew();
  const q = useQuery<CrewDetail>(crew ? `/crews/${crew.id}` : null);
  const c = q.data?.crew;

  if (!crew) return <CenterState title={t.more.noCrew} />;
  if (!c) return <View style={styles.screen} />;

  const store: Store = c.proSource === "stripe" ? "web" : Platform.OS === "ios" ? "apple" : "google";
  const players = q.data?.insights.players.length ?? crew.members;
  const owner = q.data?.insights.players.find((p) => p.userId === c.createdBy)?.name ?? "";
  const features = [
    [S.featTournaments, S.featTournamentsSub],
    [S.featStats, S.featStatsSub],
    [S.featWrapped, S.featWrappedSub],
    [S.featPhotos, S.featPhotosSub],
    [S.featLimit, format(S.featLimitSub, { n: FREE_MAX_PLAYERS })],
  ] as const;
  const featureList = (
    <View style={{ marginTop: 8 }}>
      {features.map(([title, sub], i) => (
        <View key={title} style={styles.feature}>
          <View style={styles.featureIcon}>{ico(FEATURE_ICONS[i])}</View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt style={styles.featureTitle}>{title}</Txt>
            <Txt style={styles.featureSub}>{sub}</Txt>
          </View>
        </View>
      ))}
    </View>
  );
  const badge = (
    <View style={styles.badge}>
      <Txt style={styles.badgeText}>{S.proBadge}</Txt>
    </View>
  );

  // Founding crew: free until 1 March 2027.
  if (c.isPro && (c.proSource === "founding" || c.plan === "founding")) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={styles.founding}>
          <View style={styles.bigIcon}>{ico(TROPHY, 38, colors.ink)}</View>
          {badge}
          <Txt style={[styles.h1, { textAlign: "center" }]}>{S.foundingTitle}</Txt>
          <Txt style={[styles.lead, { textAlign: "center" }]}>{format(S.foundingBody, { crew: c.name, d: formatDate(c.proUntil ?? `${FOUNDING_END}T00:00:00Z`, locale) })}</Txt>
          <View style={{ alignSelf: "stretch" }}>{featureList}</View>
          <View style={{ alignSelf: "stretch", marginTop: 14 }}>
            <Button label={S.letsGo} onPress={() => router.back()} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Paid and active.
  if (c.isPro) {
    const cell = (label: string, value: string) => (
      <View style={{ width: "50%", gap: 2, paddingVertical: 5 }}>
        <Txt style={styles.cellLabel}>{label}</Txt>
        <Txt style={styles.cellValue}>{value}</Txt>
      </View>
    );
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.activeTop}>
          <Pressable onPress={() => router.back()} accessibilityLabel={t.common.back} style={styles.round} hitSlop={6}>
            {ico(<Path d="m15 5-7 7 7 7" />, 18, colors.cream)}
          </Pressable>
        </View>
        <View style={styles.active}>
          <Txt style={[styles.h1, { paddingHorizontal: 8 }]}>{S.crewPro}</Txt>
          <View style={styles.planCard}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {badge}
              <View style={{ flex: 1 }} />
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {ico(<Path d="m5 12 5 5 9-10" />, 14, colors.mint)}
                <Txt style={styles.activeText}>{S.active}</Txt>
              </View>
            </View>
            <Txt style={styles.crewName}>{c.name}</Txt>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {cell(S.paidBy, owner)}
              {cell(S.renews, formatDate(c.proUntil, locale))}
              {cell(S.price, format(S.pricePer, { p: PRO_PRICE }))}
              {cell(S.players, format(S.playersNoLimit, { n: players }))}
            </View>
          </View>
          <Txt style={[styles.small, { paddingHorizontal: 8, fontSize: 14 }]}>{format(S.activeBody, { crew: c.name })}</Txt>
          <View style={{ flex: 1 }} />
          <Button label={S.manage} kind="outline" onPress={() => Alert.alert(S.proSoon)} />
          <Txt style={[styles.small, { textAlign: "center" }]}>
            {format(S.onlyPayer, { name: owner })} {store === "web" ? S.billWeb : store === "apple" ? S.billApple : S.billGoogle}
          </Txt>
        </View>
      </SafeAreaView>
    );
  }

  // Paywall.
  const headline = from === "locked" ? S.proHeadLocked : from === "limit" ? S.proHeadLimit : format(S.proHeadline, { crew: c.name });
  const cancel = store === "web" ? S.cancelWeb : store === "apple" ? S.cancelApple : S.cancelGoogle;
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Pressable onPress={() => router.back()} accessibilityLabel={t.common.close} style={[styles.round, styles.close]} hitSlop={6}>
        {ico(<Path d="M6 6l12 12M18 6 6 18" />, 18, colors.cream)}
      </Pressable>
      <ScrollView contentContainerStyle={styles.paywall}>
        <View style={{ alignSelf: "flex-start" }}>{badge}</View>
        <Txt style={[styles.h1, { fontSize: 34, marginTop: 12 }]}>{headline}</Txt>
        <Txt style={[styles.lead, { fontSize: 15, marginTop: 8 }]}>{S.proSub}</Txt>
        {featureList}
        <View style={{ flex: 1, minHeight: 20 }} />
        <View style={styles.priceRow}>
          <Txt style={styles.price}>{PRO_PRICE}</Txt>
          <Txt style={styles.per}>{S.proPer}</Txt>
        </View>
        <Button label={format(S.proCta, { crew: c.name })} onPress={() => Alert.alert(c.isOwner ? S.proSoon : S.proOwnerOnly)} />
        <Txt style={[styles.small, { textAlign: "center", marginTop: 8 }]}>{cancel}</Txt>
        <View style={styles.links}>
          <Pressable onPress={() => Alert.alert(S.proSoon)} style={styles.link}>
            <Txt style={styles.linkText}>{S.restore}</Txt>
          </Pressable>
          <Pressable onPress={() => router.push("/legal/privacy")} style={styles.link}>
            <Txt style={styles.linkText}>{S.privacy}</Txt>
          </Pressable>
          <Pressable onPress={() => router.push("/legal/terms")} style={styles.link}>
            <Txt style={styles.linkText}>{S.terms}</Txt>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  close: { position: "absolute", right: 16, top: 58, zIndex: 2 },
  paywall: { flexGrow: 1, paddingTop: 60, paddingHorizontal: 24, paddingBottom: 24 },
  badge: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: colors.gold, justifyContent: "center", alignSelf: "center" },
  badgeText: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 1, color: colors.ink },
  h1: { fontFamily: fonts.display, fontSize: 32, lineHeight: 34, letterSpacing: 0.6, textTransform: "uppercase", color: colors.cream },
  lead: { fontSize: 16, lineHeight: 23, color: colors.soft },
  feature: { flexDirection: "row", gap: 14, alignItems: "flex-start", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  featureIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  featureTitle: { fontFamily: fonts.bodyBold, fontSize: 16 },
  featureSub: { fontSize: 14, lineHeight: 20, color: colors.muted },
  priceRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 6, marginBottom: 10 },
  price: { fontFamily: fonts.display, fontSize: 30, color: colors.cream },
  per: { fontSize: 14, color: colors.muted },
  small: { fontSize: 12, lineHeight: 17, color: colors.muted },
  links: { flexDirection: "row", justifyContent: "center", gap: 2 },
  link: { height: 36, paddingHorizontal: 8, justifyContent: "center" },
  linkText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.muted },
  founding: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingVertical: 24, gap: 12 },
  bigIcon: { width: 76, height: 76, borderRadius: 22, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  activeTop: { paddingHorizontal: 16, paddingTop: 8 },
  active: { flex: 1, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 16, gap: 14 },
  planCard: { padding: 18, borderRadius: 20, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, gap: 12 },
  activeText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.mint },
  crewName: { fontFamily: fonts.bodyBold, fontSize: 20 },
  cellLabel: { fontSize: 12, color: colors.muted },
  cellValue: { fontFamily: fonts.bodySemi, fontSize: 15 },
});
