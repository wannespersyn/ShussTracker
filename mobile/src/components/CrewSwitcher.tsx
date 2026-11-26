/**
 * CrewSwitcher
 *
 * The crew switcher, like the website's: a pill (Home header) or the crew's
 * name as the screen title (Crew tab, `variant="title"`). With 2+ crews it
 * opens a dropdown of the user's crews; picking one switches the selected
 * crew everywhere. With one crew the pill is hidden unless `showSingle`
 * (Home, where it leads to starting or joining a crew, like the dropdown's
 * last row) and the title is plain text.
 */
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCrew } from "@/lib/crew";
import { useT } from "@/lib/i18n";
import { colors, fonts, radius } from "@/theme";

export function CrewSwitcher({ showSingle = false, variant = "pill" }: { showSingle?: boolean; variant?: "pill" | "title" }) {
  const { t } = useT();
  const { crews, crew, setCrewId } = useCrew();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const many = crews.length > 1;
  const title = variant === "title";
  if (!crew) return null;
  if (title && !many) {
    return (
      <Text style={styles.title} numberOfLines={1}>
        {crew.name}
      </Text>
    );
  }
  if (!many && !showSingle) return null;

  return (
    <>
      <Pressable
        onPress={() => (many ? setOpen(true) : router.push("/crews/new"))}
        accessibilityRole="button"
        accessibilityLabel={t.home.switchCrew}
        style={({ pressed }) => [title ? styles.titleRow : styles.pill, pressed && { opacity: 0.7 }]}
      >
        <Text style={title ? styles.title : styles.pillText} numberOfLines={1}>
          {crew.name}
        </Text>
        <SymbolView
          name="chevron.down"
          size={title ? 16 : 11}
          weight="semibold"
          tintColor={title ? colors.muted : colors.cream}
          fallback={<Text style={styles.chev}>⌄</Text>}
        />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel={t.common.close} />
        <View style={[styles.menu, title ? { left: 20 } : { right: 20 }, { top: insets.top + (title ? 64 : 56) }]} accessibilityRole="menu">
          {crews.map((c) => {
            const active = c.id === crew.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => {
                  setCrewId(c.id);
                  setOpen(false);
                }}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [styles.item, (active || pressed) && styles.itemOn]}
              >
                <Text style={[styles.itemText, { color: active ? colors.gold : colors.soft }]} numberOfLines={1}>
                  {c.name}
                </Text>
                {active && <View style={styles.dot} />}
              </Pressable>
            );
          })}
          <View style={styles.divider} />
          <Pressable
            onPress={() => {
              setOpen(false);
              router.push("/crews/new");
            }}
            accessibilityRole="menuitem"
            style={({ pressed }) => [styles.item, pressed && styles.itemOn]}
          >
            <Text style={styles.allText}>{t.app.anotherCrew}</Text>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    height: 36,
    maxWidth: 170,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  title: { flexShrink: 1, fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: 0.6, color: colors.cream, textTransform: "uppercase" },
  pillText: { flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  chev: { color: colors.cream, fontSize: 12 },
  menu: {
    position: "absolute",
    minWidth: 200,
    maxWidth: 260,
    padding: 6,
    borderRadius: radius.md,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  item: { height: 42, paddingHorizontal: 12, borderRadius: 8, flexDirection: "row", alignItems: "center", gap: 8 },
  itemOn: { backgroundColor: "rgba(243,241,234,0.05)" },
  itemText: { flex: 1, fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 0.8, textTransform: "uppercase" },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 4 },
  allText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.muted },
});
