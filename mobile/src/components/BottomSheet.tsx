/**
 * BottomSheet
 *
 * The design's sheet (Stats, Me): a dimmed backdrop that closes it, a
 * raised panel with rounded top corners, a grab handle and a condensed
 * caps title. Rises above the keyboard (iOS), so a text field in the sheet
 * (e.g. renaming a crew) stays visible. `ListOption` is the sheet's standard row (label, optional
 * meta on the right, the picked one in the accent).
 *
 * Exports: BottomSheet, ListOption
 */
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "@/lib/i18n";
import { colors, fonts } from "@/theme";

export function BottomSheet({ open, onClose, title, children, scroll = true }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; scroll?: boolean }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t.common.close} />
        <View style={[styles.panel, { paddingBottom: Math.max(34, insets.bottom + 16) }]}>
          <View style={styles.handle} />
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {scroll ? (
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ListOption({ label, meta, on, onPress }: { label: string; meta?: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={({ pressed }) => [styles.option, pressed && { opacity: 0.7 }]}>
      <Text numberOfLines={1} style={[styles.optionText, on && { color: colors.gold, fontFamily: fonts.bodyBold }]}>
        {label}
      </Text>
      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.5)" },
  panel: {
    maxHeight: "86%",
    paddingTop: 10,
    paddingHorizontal: 20,
    gap: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.raised,
  },
  handle: { alignSelf: "center", width: 36, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, letterSpacing: 0.5, color: colors.cream, textTransform: "uppercase" },
  option: { flexDirection: "row", alignItems: "center", height: 48, borderBottomWidth: 1, borderBottomColor: colors.line },
  optionText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.cream },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});
