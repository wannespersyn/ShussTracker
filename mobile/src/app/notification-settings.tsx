/**
 * Notification settings (design NotificationSettings, rij 7/8)
 *
 * The 5 kinds of push for this phone — Badges, Games with you, Tournaments,
 * Crew news, Wrapped — saved on this device's token (PATCH
 * /api/v1/me/push-token). Crew news starts off. When the phone blocks
 * notifications, a row opens the phone's settings instead (not in the
 * design: the switches would do nothing).
 */
import { useCallback, useEffect, useState } from "react";
import { AppState, Linking, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useT } from "@/lib/i18n";
import { registerPush, setPushMuted, type PushKind } from "@/lib/push";
import { Header } from "@/components/Header";
import { SettingsGroup, SettingsRow } from "@/components/settings/SettingsList";
import { colors } from "@/theme";

const ROWS: PushKind[] = ["badges", "games", "tournaments", "crew", "wrapped"];

export default function NotificationSettingsScreen() {
  const { t, locale } = useT();
  const n = t.notif;
  // undefined = loading, null = push not possible on this phone.
  const [muted, setMuted] = useState<PushKind[] | null | undefined>(undefined);

  const load = useCallback(() => {
    registerPush(locale, false)
      .then(setMuted)
      .catch(() => setMuted(null));
  }, [locale]);

  useEffect(() => {
    load();
    // Coming back from the phone's settings may have changed the permission.
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") load();
    });
    return () => sub.remove();
  }, [load]);

  function toggle(kind: PushKind) {
    if (!muted) return;
    const next = muted.includes(kind) ? muted.filter((k) => k !== kind) : [...muted, kind];
    setMuted(next);
    setPushMuted(next)
      .then((saved) => saved && setMuted(saved))
      .catch(() => setMuted(muted));
  }

  const label: Record<PushKind, [string, string]> = {
    badges: [n.badges, n.badgesSub],
    games: [n.games, n.gamesSub],
    tournaments: [n.tournaments, n.tournamentsSub],
    crew: [n.crew, n.crewSub],
    wrapped: [n.wrapped, n.wrappedSub],
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Header title={n.title} sub={n.sub} />
      <ScrollView contentContainerStyle={styles.content}>
        {muted === null ? (
          <SettingsGroup note={n.blocked}>
            <SettingsRow icon="bell" label={n.allow} onPress={() => void Linking.openSettings()} />
          </SettingsGroup>
        ) : (
          <SettingsGroup note={n.note}>
            {ROWS.map((k) => (
              <SettingsRow key={k} label={label[k][0]} sub={label[k][1]} toggle on={muted ? !muted.includes(k) : false} onPress={() => toggle(k)} />
            ))}
          </SettingsGroup>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.surface }, content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 40, gap: 10 } });
