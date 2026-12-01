/**
 * SheetScreen
 *
 * The design's bottom sheet as a screen (Invite, Add guest, Claim a guest):
 * a dim backdrop that closes it, then a raised panel from 70 px below the
 * top with rounded corners, a grabber, a condensed title with a line under
 * it and a round close button. The panel slides up when it opens. Use it in
 * a route presented as a transparent modal.
 *
 * Exports: SheetScreen
 */
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { router } from "expo-router";
import { useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { colors, fonts } from "@/theme";

export function SheetScreen({ title, sub, children, onClose }: { title: string; sub?: string; children: ReactNode; onClose?: () => void }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const close = onClose ?? (() => router.back());
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel={t.sheets.close} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end" }} pointerEvents="box-none">
        <Animated.View entering={SlideInDown.duration(320)} style={[styles.sheet, { top: Math.max(insets.top, 20) + 16 }]}>
          <View style={styles.grab} />
          <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.title} accessibilityRole="header">
                  {title}
                </Text>
                {sub ? <Text style={styles.sub}>{sub}</Text> : null}
              </View>
              <PressableScale onPress={close} accessibilityRole="button" accessibilityLabel={t.sheets.close} hitSlop={4} style={styles.close}>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round">
                  <Path d="M6 6l12 12M18 6L6 18" />
                </Svg>
              </PressableScale>
            </View>
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 8,
    paddingHorizontal: 20,
    gap: 16,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: colors.raised,
    borderTopWidth: 1,
    borderColor: colors.lineStrong,
  },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, textTransform: "uppercase", color: colors.cream },
  sub: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.soft },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
});
