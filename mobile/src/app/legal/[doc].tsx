/**
 * Privacy / Terms — Route: /legal/privacy, /legal/terms
 *
 * Design: canvas rij 7 "Privacy (app)" and "Terms (app)". The title with
 * "Updated …" and eight numbered sections. Company details come from
 * lib/legal.ts (one place to fill them in); copy from `t.s7`.
 */
import { intlLocale } from "@/lib/i18n";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { LEGAL, legalValues } from "@shared/legal";
import { format, useT } from "@/lib/i18n";
import { Txt } from "@/components/ui";
import { Header } from "@/components/Header";
import { colors, fonts } from "@/theme";

const SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export default function LegalScreen() {
  const { t, locale } = useT();
  const S = t.s7 as unknown as Record<string, string>;
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const kind = doc === "terms" ? "terms" : "privacy";
  const values = legalValues();
  const updated = new Date(`${LEGAL.updated}T12:00:00Z`).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "short", year: "numeric" });

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Header title={kind === "terms" ? t.s7.terms : t.s7.privacy} />
      <Txt style={styles.updated}>{format(t.s7.updated, { d: updated })}</Txt>
      <ScrollView contentContainerStyle={styles.content}>
        {SECTIONS.map((n) => (
          <View key={n} style={styles.section}>
            <Txt style={styles.title}>{S[`${kind}${n}T`]}</Txt>
            <Txt style={styles.body}>{format(S[`${kind}${n}`], values)}</Txt>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  updated: { fontSize: 13, color: colors.muted, paddingHorizontal: 20, marginTop: -4, marginBottom: 4 },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 },
  section: { gap: 6, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line },
  title: { fontFamily: fonts.bodyBold, fontSize: 17 },
  body: { fontSize: 15, lineHeight: 23, color: colors.soft },
});
