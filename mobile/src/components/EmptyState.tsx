/**
 * EmptyState
 *
 * The design's empty screens (EmptyFeed, EmptySessions, …): an 84 px tinted
 * icon tile, a condensed title, a line of text, a primary button and an
 * optional quiet second button.
 *
 * Exports: EmptyState
 */
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PressableScale } from "@/components/ui";
import { colors, fonts, goldA } from "@/theme";

export function EmptyState({
  icon,
  title,
  body,
  cta,
  onCta,
  second,
  onSecond,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  cta?: string;
  onCta?: () => void;
  second?: string;
  onSecond?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}>{icon}</View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {cta && onCta && (
        <PressableScale onPress={onCta} accessibilityRole="button" style={styles.primary}>
          <Text style={styles.primaryText}>{cta}</Text>
        </PressableScale>
      )}
      {second && onSecond && (
        <PressableScale onPress={onSecond} accessibilityRole="button" style={styles.ghost}>
          <Text style={styles.ghostText}>{second}</Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 48 },
  icon: { width: 84, height: 84, borderRadius: 26, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center", marginBottom: 6 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.6, textTransform: "uppercase", color: colors.cream, textAlign: "center" },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: "center" },
  primary: { alignSelf: "stretch", height: 52, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", marginTop: 14 },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  ghost: { height: 44, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  ghostText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
});
