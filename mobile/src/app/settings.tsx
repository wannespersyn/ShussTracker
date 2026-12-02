/**
 * Settings — Route: /settings
 *
 * Design: canvas rij 7 "Settings". Grouped rows: Profile (name, email →
 * Edit profile), Preferences (language sheet, log games on the mat,
 * notifications), Crews (your crews, Crew Pro, join or start, invite),
 * Help (replay the tour, send feedback, privacy & terms) and Account
 * (download your data, sign out, delete account with a confirm sheet).
 * Version at the bottom. Appearance opens a sheet with the three looks
 * (mini preview each) and the Christmas season switch; a change is saved on
 * the device and reloads the app (src/theme.ts).
 *
 * Data: GET /api/v1/me/export, DELETE /api/v1/me, GET /api/v1/crews/{id} (plan)
 */
import { useEffect, useState } from "react";
import { Alert, AppState, Platform, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { api } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT, type Locale } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { Txt } from "@/components/ui";
import { Header } from "@/components/Header";
import { BottomSheet, ListOption } from "@/components/BottomSheet";
import { SettingsGroup, SettingsRow } from "@/components/settings/SettingsList";
import { USE_MAT_KEY } from "@/components/log/LogGame";
import { useTour } from "@/lib/tour";
import { APP_VERSION } from "@/lib/version";
import { appearance, colors, fonts, LOOKS, lookTokens, setAppearance, type Look } from "@/theme";

const LANG: Record<Locale, string> = { nl: "Nederlands", en: "English", de: "Deutsch" };

export default function SettingsScreen() {
  const { t, locale, setLocale } = useT();
  const S = t.s7;
  const { me, signOut } = useAuth();
  const { crews, crew } = useCrew();
  const { startTour } = useTour();
  const detail = useQuery<CrewDetail>(crew ? `/crews/${crew.id}` : null);
  const plan = detail.data?.crew;
  const [sheet, setSheet] = useState<null | "lang" | "look" | "legal" | "delete">(null);
  const [useMat, setUseMat] = useState(false);
  const [push, setPush] = useState<boolean | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(USE_MAT_KEY)
      .then((v) => setUseMat(v === "1"))
      .catch(() => {});
    const read = () =>
      Notifications.getPermissionsAsync()
        .then((p) => setPush(p.granted))
        .catch(() => setPush(null));
    void read();
    // Coming back from the phone's settings may have changed the permission.
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void read();
    });
    return () => sub.remove();
  }, []);

  function toggleMat() {
    const next = !useMat;
    setUseMat(next);
    SecureStore.setItemAsync(USE_MAT_KEY, next ? "1" : "0").catch(() => {});
  }

  async function downloadData() {
    if (exporting) return;
    setExporting(true);
    try {
      const data = await api<unknown>("/me/export");
      const json = JSON.stringify(data, null, 2);
      const file = `${FileSystem.cacheDirectory}shussapp-data.json`;
      await FileSystem.writeAsStringAsync(file, json);
      // iOS shares the file itself; Android's Share only takes text.
      await Share.share(Platform.OS === "ios" ? { url: file } : { message: json, title: "shussapp-data.json" });
    } catch {
      Alert.alert(S.downloadFailed);
    } finally {
      setExporting(false);
    }
  }

  async function deleteAccount() {
    setSheet(null);
    await api("/me", { method: "DELETE", body: { confirm: "DELETE" } });
    await signOut();
  }

  const lookName: Record<Look, string> = { leberschuss: S.lookLeberschuss, beertoss: S.lookBeertoss, light: S.lookLight };

  function pickLook(l: Look) {
    if (l !== appearance.look) void setAppearance({ look: l });
  }

  const planLabel = !plan ? "" : plan.plan === "founding" ? `${plan.name} · ${S.planFounding}` : `${plan.name} · ${plan.isPro ? S.planPro : S.planFree}`;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Header title={t.settings.title} />
      <ScrollView contentContainerStyle={styles.content}>
        <SettingsGroup title={S.groupProfile}>
          <SettingsRow icon="user" label={S.name} value={me?.user.name ?? ""} onPress={() => router.push("/profile-edit")} />
          <SettingsRow icon="mail" label={S.email} value={me?.user.email ?? ""} onPress={() => router.push("/profile-edit")} />
        </SettingsGroup>

        <SettingsGroup title={S.groupPrefs}>
          <SettingsRow icon="globe" label={S.language} value={LANG[locale]} onPress={() => setSheet("lang")} />
          <SettingsRow icon="moon" label={S.appearance} value={lookName[appearance.look]} onPress={() => setSheet("look")} />
          <SettingsRow icon="mat" label={S.logOnMat} toggle on={useMat} onPress={toggleMat} />
          <SettingsRow icon="bell" label={S.notifications} value={push == null ? "" : push ? S.on : S.off} onPress={() => router.push("/notification-settings")} />
        </SettingsGroup>

        <SettingsGroup title={S.groupCrews}>
          <SettingsRow icon="users" label={S.yourCrews} value={String(crews.length)} onPress={() => router.push("/(tabs)/crew")} />
          {crew ? <SettingsRow icon="trophy" label={S.crewPro} value={planLabel} onPress={() => router.push("/pro")} /> : null}
          <SettingsRow icon="plus" label={S.joinOrStart} onPress={() => router.push("/crews/new")} />
          {crew ? <SettingsRow icon="link" label={S.invite} onPress={() => router.push({ pathname: "/crews/[id]/invite", params: { id: crew.id } })} /> : null}
        </SettingsGroup>

        <SettingsGroup title={S.groupHelp}>
          <SettingsRow icon="film" label={S.replayTour} onPress={startTour} />
          <SettingsRow icon="chat" label={S.sendFeedback} onPress={() => router.push("/feedback")} />
          <SettingsRow icon="shield" label={S.privacyTerms} onPress={() => setSheet("legal")} />
        </SettingsGroup>

        <SettingsGroup title={S.groupAccount}>
          <SettingsRow icon="download" label={S.download} value={exporting ? "…" : S.downloadValue} onPress={() => void downloadData()} />
          <SettingsRow icon="out" label={S.signOut} red onPress={() => void signOut()} />
          <SettingsRow icon="trash" label={S.deleteAccount} red onPress={() => setSheet("delete")} />
        </SettingsGroup>

        <Txt style={styles.version}>{format(S.version, { v: APP_VERSION })}</Txt>
      </ScrollView>

      <BottomSheet open={sheet === "lang"} onClose={() => setSheet(null)} title={S.language}>
        {(["nl", "en", "de"] as const).map((l) => (
          <ListOption
            key={l}
            label={LANG[l]}
            on={l === locale}
            onPress={() => {
              setLocale(l);
              setSheet(null);
            }}
          />
        ))}
      </BottomSheet>

      <BottomSheet open={sheet === "look"} onClose={() => setSheet(null)} title={S.appearance}>
        <Txt style={styles.sheetLabel}>{S.look}</Txt>
        <View style={styles.looks}>
          {LOOKS.map((l) => {
            const k = lookTokens(l);
            const on = l === appearance.look;
            return (
              <Pressable
                key={l}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => pickLook(l)}
                style={({ pressed }) => [styles.lookCard, { borderColor: on ? colors.gold : "transparent" }, pressed && { opacity: 0.8 }]}
              >
                <View style={[styles.lookPreview, { backgroundColor: k.surface, borderColor: k.line }]}>
                  <View style={[styles.lookBar, { width: "62%", height: 7, backgroundColor: k.cream }]} />
                  <View style={[styles.lookBar, { width: "86%", height: 5, backgroundColor: k.muted }]} />
                  <View style={{ flex: 1 }} />
                  <View style={[styles.lookBar, { height: 16, borderRadius: 8, backgroundColor: k.fill }]} />
                </View>
                <View style={styles.lookName}>
                  <Txt style={{ flex: 1, fontSize: 14, fontFamily: on ? fonts.bodyBold : fonts.bodyMedium, color: on ? colors.gold : colors.cream }} numberOfLines={1}>
                    {lookName[l]}
                  </Txt>
                  {on ? (
                    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="m5 12 5 5 9-10" />
                    </Svg>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Txt style={[styles.sheetLabel, { marginTop: 6 }]}>{S.seasonThemes}</Txt>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: appearance.xmas }}
          onPress={() => void setAppearance({ xmas: !appearance.xmas })}
          style={({ pressed }) => [styles.season, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.seasonIcon}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.soft} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M12 3 7 10h3l-4 6h4l-3 4h10l-3-4h4l-4-6h3z" />
              <Path d="M12 20v1.5" />
            </Svg>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt style={{ fontSize: 15 }}>{S.christmas}</Txt>
            <Txt style={{ fontSize: 13, color: colors.muted }}>{S.christmasDates}</Txt>
          </View>
          <View style={[styles.track, { backgroundColor: appearance.xmas ? colors.fill : colors.chip, alignItems: appearance.xmas ? "flex-end" : "flex-start" }]}>
            <View style={[styles.knob, { backgroundColor: appearance.xmas ? colors.onFill : colors.muted }]} />
          </View>
        </Pressable>
        <Txt style={styles.lookNote}>{S.appearanceNote}</Txt>
      </BottomSheet>

      <BottomSheet open={sheet === "legal"} onClose={() => setSheet(null)} title={S.privacyTerms}>
        <ListOption
          label={S.privacy}
          onPress={() => {
            setSheet(null);
            router.push("/legal/privacy");
          }}
        />
        <ListOption
          label={S.terms}
          onPress={() => {
            setSheet(null);
            router.push("/legal/terms");
          }}
        />
      </BottomSheet>

      <BottomSheet open={sheet === "delete"} onClose={() => setSheet(null)} title={S.deleteTitle}>
        <Txt style={styles.sheetBody}>{S.deleteBody}</Txt>
        <View style={{ gap: 4 }}>
          <Pressable accessibilityRole="button" onPress={() => void deleteAccount()} style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.8 }]}>
            <Txt style={styles.deleteText}>{S.deleteCta}</Txt>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setSheet(null)} style={styles.cancelBtn}>
            <Txt style={styles.cancelText}>{S.cancel}</Txt>
          </Pressable>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 40, gap: 10 },
  version: { textAlign: "center", fontSize: 12, color: colors.dim, paddingTop: 10, fontFamily: fonts.body },
  sheetLabel: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.soft, marginTop: 2 },
  looks: { flexDirection: "row", gap: 10 },
  lookCard: { flex: 1, gap: 8, paddingTop: 6, paddingHorizontal: 6, paddingBottom: 8, borderRadius: 16, borderWidth: 2 },
  lookPreview: { height: 78, borderRadius: 11, borderWidth: 1, padding: 10, gap: 6 },
  lookBar: { borderRadius: 4 },
  lookName: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 2 },
  season: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.deep },
  seasonIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  track: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: "center" },
  knob: { width: 20, height: 20, borderRadius: 10 },
  lookNote: { fontSize: 12, lineHeight: 17, color: colors.muted, paddingHorizontal: 4 },
  sheetBody: { fontSize: 15, lineHeight: 21, color: colors.soft },
  deleteBtn: { height: 50, borderRadius: 14, backgroundColor: colors.red, alignItems: "center", justifyContent: "center" },
  deleteText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.white },
  cancelBtn: { height: 44, alignItems: "center", justifyContent: "center" },
  cancelText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.muted },
});
