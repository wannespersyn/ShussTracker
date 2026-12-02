/**
 * Header + LinkRow
 *
 * `Header`: the back (or close) button and title used on every stacked
 * screen. The arrow / ✕ is drawn as an icon (not a text glyph) so it sits
 * centred in the round button. `LinkRow`: a tappable settings-style row with a chevron.
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { useT } from "@/lib/i18n";
import { Txt } from "@/components/ui";
import { colors, fonts, radius } from "@/theme";

/** `sub`: a line under the title; the title then sits left, as on the crew-settings screens. */
export function Header({ title, sub, close, right }: { title?: string; sub?: string; close?: boolean; right?: ReactNode }) {
  const { t } = useT();
  return (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={close ? t.common.close : t.common.back} style={styles.round}>
        <Svg width={close ? 16 : 18} height={close ? 16 : 18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d={close ? "M6 6l12 12M18 6L6 18" : "M15 6l-6 6 6 6"} />
        </Svg>
      </Pressable>
      {sub ? (
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt style={[styles.title, { textAlign: "left" }]} numberOfLines={1}>
            {title ?? ""}
          </Txt>
          <Txt style={styles.sub} numberOfLines={1}>
            {sub}
          </Txt>
        </View>
      ) : (
        <Txt style={styles.title} numberOfLines={1}>
          {title ?? ""}
        </Txt>
      )}
      <View style={{ minWidth: 40, alignItems: "flex-end" }}>{right}</View>
    </View>
  );
}

export function LinkRow({ label, sub, onPress, danger }: { label: string; sub?: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={{ flex: 1 }}>
        <Txt v="bodySemi" style={danger ? { color: colors.redPale } : undefined}>
          {label}
        </Txt>
        {sub ? <Txt style={{ color: colors.muted, fontSize: 12 }}>{sub}</Txt> : null}
      </View>
      <Txt style={{ color: colors.muted, fontSize: 18 }}>›</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, height: 56 },
  sub: { fontSize: 13, color: colors.muted },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel },
  title: { flex: 1, textAlign: "center", fontFamily: fonts.headBold, fontSize: 20, letterSpacing: 1, textTransform: "uppercase", color: colors.cream },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.deep,
    borderWidth: 1,
    borderColor: colors.line,
  },
});
