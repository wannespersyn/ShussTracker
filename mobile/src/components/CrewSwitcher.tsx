/**
 * CrewSwitcher
 *
 * The crew switcher (design: Home header): a pill, or the crew's name as
 * the screen title (Crew tab, `variant="title"`). Tapping it opens a menu
 * anchored right under it: "Your crews" with each crew's players and games
 * (the selected one tinted, with a dot; a star on the right marks it as a
 * favourite, favourites come first), then "Join or start a crew" and "Claim a
 * guest profile". Picking a crew switches it everywhere. With one crew the
 * pill is hidden unless `showSingle`; the title then is plain text.
 */
import { useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { router } from "expo-router";
import { useCrew } from "@/lib/crew";
import { FavStar } from "@/components/FavStar";
import { format, useT } from "@/lib/i18n";
import { colors, fonts, goldA, creamA } from "@/theme";

export function CrewSwitcher({ showSingle = false, variant = "pill" }: { showSingle?: boolean; variant?: "pill" | "title" }) {
  const { t } = useT();
  const { crews, crew, setCrewId, isFav, toggleFav } = useCrew();
  const { width: screenW } = useWindowDimensions();
  const anchor = useRef<ComponentRef<typeof Pressable>>(null);
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null);
  const many = crews.length > 1;
  const title = variant === "title";
  if (!crew) return null;
  if (title && !many && !showSingle) {
    return (
      <Text style={styles.title} numberOfLines={1}>
        {crew.name}
      </Text>
    );
  }
  if (!many && !showSingle) return null;

  const MENU_W = 250;
  function open() {
    anchor.current?.measureInWindow((x, y, w, h) => {
      // Align with the pill's left edge, or its right edge when that keeps the menu on screen.
      const left = x + MENU_W <= screenW - 12 ? x : Math.max(12, x + w - MENU_W);
      setMenu({ top: y + h + 6, left });
    });
  }
  const close = () => setMenu(null);
  const go = (path: "/crews/new" | "/claim") => {
    close();
    router.push(path);
  };

  return (
    <>
      <Pressable
        ref={anchor}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t.home.switchCrew}
        accessibilityState={{ expanded: !!menu }}
        hitSlop={{ top: 4, bottom: 4 }}
        style={({ pressed }) => [title ? styles.titleRow : styles.pill, menu && !title && { borderColor: colors.gold }, pressed && { opacity: 0.8 }]}
      >
        <Text style={title ? styles.title : styles.pillText} numberOfLines={1}>
          {crew.name}
        </Text>
        <Svg width={title ? 16 : 13} height={title ? 16 : 13} viewBox="0 0 24 24" fill="none" stroke={title ? colors.muted : colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M6 9l6 6 6-6" />
        </Svg>
      </Pressable>

      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t.common.close} />
        {menu && (
          <View style={[styles.menu, { top: menu.top, left: menu.left, width: MENU_W }]} accessibilityRole="menu">
            <Text style={styles.menuHead}>{t.crewMenu.yourCrews}</Text>
            {crews.map((c) => {
              const active = c.id === crew.id;
              const fav = isFav(c.id);
              return (
                <View key={c.id} style={[styles.itemRow, active && { backgroundColor: goldA(0.1) }]}>
                  <Pressable
                    onPress={() => {
                      setCrewId(c.id);
                      close();
                    }}
                    accessibilityRole="menuitem"
                    accessibilityState={{ checked: active }}
                    style={({ pressed }) => [styles.item, !active && pressed && styles.itemOn]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemText, active && { color: colors.gold }]} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <Text style={styles.itemMeta} numberOfLines={1}>
                        {format(t.crewMenu.crewMeta, { n: c.members, g: c.games })}
                      </Text>
                    </View>
                    <View style={[styles.dot, !active && { backgroundColor: "transparent" }]} />
                  </Pressable>
                  <Pressable
                    onPress={() => toggleFav(c.id)}
                    accessibilityRole="button"
                    accessibilityLabel={format(fav ? t.crewMenu.unfav : t.crewMenu.fav, { crew: c.name })}
                    accessibilityState={{ selected: fav }}
                    style={styles.star}
                  >
                    <FavStar on={fav} />
                  </Pressable>
                </View>
              );
            })}
            <View style={styles.divider} />
            <Pressable onPress={() => go("/crews/new")} accessibilityRole="menuitem" style={({ pressed }) => [styles.action, pressed && styles.itemOn]}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={12} r={9} />
                <Path d="M12 8v8M8 12h8" />
              </Svg>
              <Text style={styles.actionText}>{t.crewMenu.joinOrStart}</Text>
            </Pressable>
            <Pressable
              onPress={() => go("/claim")}
              accessibilityRole="menuitem"
              style={({ pressed }) => [styles.action, pressed && styles.itemOn]}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={8} r={4} />
                <Path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" />
              </Svg>
              <Text style={styles.actionText}>{t.crewMenu.claimGuest}</Text>
            </Pressable>
          </View>
        )}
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
    backgroundColor: colors.deep,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  title: { flexShrink: 1, fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: 0.6, color: colors.cream, textTransform: "uppercase" },
  pillText: { flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  menu: {
    position: "absolute",
    padding: 6,
    borderRadius: 14,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  menuHead: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 4, fontFamily: fonts.headSemi, fontSize: 12, letterSpacing: 1.7, textTransform: "uppercase", color: colors.muted },
  itemRow: { flexDirection: "row", alignItems: "center", borderRadius: 10 },
  item: { flex: 1, minWidth: 0, height: 46, paddingLeft: 10, paddingRight: 4, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  star: { width: 44, height: 46, alignItems: "center", justifyContent: "center" },
  itemOn: { backgroundColor: creamA(0.05) },
  itemText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream },
  itemMeta: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 6, marginHorizontal: 4 },
  action: { height: 44, paddingHorizontal: 10, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  actionText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream },
});
