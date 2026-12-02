/**
 * Tabs layout
 *
 * The design's own floating tab bar (design: Home → nav): a rounded bar
 * 16 px from the sides with Home, Crew, Log a game, Stats and Me; the active
 * tab sits in a tinted pill in the accent colour. Built with Expo Router's
 * headless tabs (expo-router/ui). "Log a game" is a full-screen flow, so the
 * bar hides while that tab is open. Starts the first-time tour (lib/tour.tsx)
 * the first time the app opens (once per user per phone).
 */
import { useEffect, type ReactNode } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { usePathname } from "expo-router";
import { TabList, TabSlot, Tabs, TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { useT } from "@/lib/i18n";
import { usePushNotifications } from "@/lib/push";
import { useTour } from "@/lib/tour";
import { colors, fonts, goldA } from "@/theme";

const ICONS: Record<string, (c: string) => ReactNode> = {
  home: (c) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 10.5 12 3l9 7.5" />
      <Path d="M5 9.5V20h5v-6h4v6h5V9.5" />
    </Svg>
  ),
  crew: (c) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
      <Path d="M16 4.8a3.5 3.5 0 0 1 0 6.4" />
      <Path d="M18 14.8c2 .7 3.2 2.4 3.5 5.2" />
    </Svg>
  ),
  log: (c) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 8v8M8 12h8" />
    </Svg>
  ),
  stats: (c) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 20h16" />
      <Path d="M7 16V10M12 16V5M17 16v-4" />
    </Svg>
  ),
  me: (c) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" />
    </Svg>
  ),
};

type TabButtonProps = TabTriggerSlotProps & { icon: string; label: string };
function TabButton({ icon, label, isFocused, ref, ...props }: TabButtonProps) {
  const tint = isFocused ? colors.gold : colors.muted;
  return (
    <Pressable
      {...props}
      // expo-router's slot ref is typed against an older View type; it is the same element.
      ref={ref as never}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      accessibilityLabel={label}
      style={[styles.tab, isFocused && { backgroundColor: goldA(0.1) }]}
    >
      {ICONS[icon](tint)}
      <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  const { t, locale } = useT();
  usePushNotifications(true, locale);
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const hide = path === "/log" || path.startsWith("/log?");
  const { requestTour } = useTour();
  useEffect(() => {
    requestTour();
  }, [requestTour]);

  return (
    <Tabs style={{ flex: 1, backgroundColor: colors.surface }}>
      <TabSlot />
      <TabList style={[styles.bar, { bottom: Math.max(16, insets.bottom - 8) }, hide && { display: "none" }]}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="home" label={t.nav.home} />
        </TabTrigger>
        <TabTrigger name="crew" href="/crew" asChild>
          <TabButton icon="crew" label={t.nav.crew} />
        </TabTrigger>
        <TabTrigger name="log" href="/log" asChild>
          <TabButton icon="log" label={t.nav.log} />
        </TabTrigger>
        <TabTrigger name="stats" href="/stats" asChild>
          <TabButton icon="stats" label={t.nav.stats} />
        </TabTrigger>
        <TabTrigger name="me" href="/me" asChild>
          <TabButton icon="me" label={t.nav.me} />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 16,
    right: 16,
    height: 64,
    padding: 4,
    gap: 2,
    flexDirection: "row",
    borderRadius: 32,
    backgroundColor: colors.tab,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  tab: { flex: 1, height: 54, borderRadius: 28, alignItems: "center", justifyContent: "center", gap: 3 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 12 },
});
