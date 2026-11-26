/**
 * Tabs layout
 *
 * Native tab bar (iOS Liquid Glass / Android Material), same order as the
 * website's bottom nav: Home, Crew, Log a game, Stats and Me. Thin outline
 * SF Symbols (also when selected, only the tint changes), like the web nav.
 */
import { NativeTabs } from "expo-router/native-tabs";
import { useT } from "@/lib/i18n";
import { usePushNotifications } from "@/lib/push";
import { colors } from "@/theme";

export default function TabsLayout() {
  const { t, locale } = useT();
  usePushNotifications(true, locale);
  return (
    <NativeTabs backgroundColor={colors.deep} tintColor={colors.gold} labelStyle={{ color: colors.muted }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t.nav.home}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="crew">
        <NativeTabs.Trigger.Label>{t.nav.crew}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2" md="groups" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="log">
        <NativeTabs.Trigger.Label>{t.nav.log}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="plus.circle" md="add_circle" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="stats">
        <NativeTabs.Trigger.Label>{t.nav.stats}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar" md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me">
        <NativeTabs.Trigger.Label>{t.nav.me}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
