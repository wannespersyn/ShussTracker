/**
 * Feedback — Route: /feedback
 *
 * Design: canvas rij 7 "Feedback (formulier)". A simple form straight to
 * the Shussapp team: Idea / Bug / Other, the message, an optional
 * screenshot and "Add app info" (version · device · OS, on by default).
 * After sending: "Thanks!" with Done. The old ideas board is gone from
 * the app (the web keeps its own).
 *
 * Data: POST /api/v1/feedback (JSON, or multipart with a screenshot)
 */
import { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Device from "expo-device";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import Svg, { Path } from "react-native-svg";
import { api, ApiError, upload } from "@/api/client";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { Button, Txt } from "@/components/ui";
import { Header } from "@/components/Header";
import { APP_VERSION } from "@/lib/version";
import { colors, fonts } from "@/theme";

type Kind = "idea" | "bug" | "other";
const MAX_SIDE = 1600;

function appInfo() {
  const device = Device.modelName ?? (Platform.OS === "ios" ? "iPhone" : "Android");
  const os = `${Platform.OS === "ios" ? "iOS" : "Android"} ${Device.osVersion ?? Platform.Version}`;
  return `Version ${APP_VERSION} · ${device} · ${os}`;
}

export default function FeedbackScreen() {
  const { t } = useT();
  const S = t.s7;
  const { crew } = useCrew();
  const [kind, setKind] = useState<Kind>("idea");
  const [text, setText] = useState("");
  const [shot, setShot] = useState<string | null>(null);
  const [withInfo, setWithInfo] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const info = appInfo();
  const prompts: Record<Kind, [string, string]> = { idea: [S.fbIdeaQ, S.fbIdeaPh], bug: [S.fbBugQ, S.fbBugPh], other: [S.fbOtherQ, S.fbOtherPh] };

  async function pickShot() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;
    const ctx = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > MAX_SIDE) ctx.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    const saved = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
    setShot(saved.uri);
  }

  async function send() {
    setBusy(true);
    try {
      const fields: Record<string, string> = { type: kind, text: text.trim() };
      if (crew) fields.groupId = crew.id;
      if (withInfo) fields.appInfo = info;
      if (shot) {
        const form = new FormData();
        Object.entries(fields).forEach(([k, v]) => form.append(k, v));
        form.append("screenshot", { uri: shot, name: "screenshot.jpg", type: "image/jpeg" } as unknown as Blob);
        await upload("/feedback", form);
      } else {
        await api("/feedback", { method: "POST", body: fields });
      }
      setSent(true);
    } catch (e) {
      Alert.alert(e instanceof ApiError ? (e.status === 0 ? t.app.offline : e.message) : t.errors.uploadFailed);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <SafeAreaView style={[styles.screen, styles.sent]}>
        <View style={styles.check}>
          <Svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="m5 12 5 5 9-10" />
          </Svg>
        </View>
        <Txt style={styles.h1}>{S.fbThanksTitle}</Txt>
        <Txt style={styles.thanks}>{S.fbThanks}</Txt>
        <View style={{ alignSelf: "stretch", marginTop: 14 }}>
          <Button label={S.fbDone} onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Header title={S.fbTitle} />
      <Txt style={styles.sub}>{S.fbSub}</Txt>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.seg}>
            {(["idea", "bug", "other"] as const).map((k) => (
              <Pressable key={k} onPress={() => setKind(k)} accessibilityRole="button" accessibilityState={{ selected: kind === k }} style={[styles.segBtn, kind === k && styles.segOn]}>
                <Txt style={[styles.segText, { color: kind === k ? colors.ink : colors.soft }]}>{k === "idea" ? S.fbIdea : k === "bug" ? S.fbBug : S.fbOther}</Txt>
              </Pressable>
            ))}
          </View>

          <View style={{ gap: 6 }}>
            <Txt style={styles.label}>{prompts[kind][0]}</Txt>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={prompts[kind][1]}
              placeholderTextColor={colors.dim}
              multiline
              maxLength={1000}
              textAlignVertical="top"
              style={styles.textarea}
            />
          </View>

          <Pressable onPress={() => void pickShot()} style={({ pressed }) => [styles.shot, pressed && { opacity: 0.7 }]} accessibilityRole="button">
            {shot ? <Image source={{ uri: shot }} style={styles.thumb} /> : (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.soft} strokeWidth={2} strokeLinecap="round">
                <Path d="M12 5v14M5 12h14" />
              </Svg>
            )}
            <Txt style={styles.shotText}>{shot ? S.fbScreenshotChange : S.fbScreenshot}</Txt>
          </Pressable>

          <Pressable onPress={() => setWithInfo((v) => !v)} accessibilityRole="switch" accessibilityState={{ checked: withInfo }} style={styles.infoRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt style={styles.infoTitle}>{S.fbAppInfo}</Txt>
              <Txt style={styles.infoSub}>{format(S.fbAppInfoSub, { info })}</Txt>
            </View>
            <View style={[styles.track, { backgroundColor: withInfo ? colors.fill : colors.chip, alignItems: withInfo ? "flex-end" : "flex-start" }]}>
              <View style={[styles.knob, { backgroundColor: withInfo ? colors.onFill : colors.muted }]} />
            </View>
          </Pressable>
        </ScrollView>
        <View style={styles.footer}>
          <Button label={S.fbSend} disabled={text.trim().length < 3} loading={busy} onPress={() => void send()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  sub: { fontSize: 13, color: colors.muted, paddingHorizontal: 20, marginTop: -4 },
  content: { paddingHorizontal: 16, paddingTop: 12, gap: 14 },
  seg: { padding: 4, borderRadius: 14, backgroundColor: colors.chip, flexDirection: "row", gap: 4 },
  segBtn: { flex: 1, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: colors.gold },
  segText: { fontFamily: fonts.bodySemi, fontSize: 14 },
  label: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.96, textTransform: "uppercase", color: colors.muted },
  textarea: { height: 190, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.raised, color: colors.cream, padding: 14, fontSize: 16, lineHeight: 23, fontFamily: fonts.body },
  shot: { height: 56, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.lineStrong, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  shotText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.soft },
  thumb: { width: 32, height: 32, borderRadius: 6 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4, paddingHorizontal: 2 },
  infoTitle: { fontFamily: fonts.bodySemi, fontSize: 15 },
  infoSub: { fontSize: 13, color: colors.muted },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: "center" },
  knob: { width: 24, height: 24, borderRadius: 12 },
  footer: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 8 },
  sent: { alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 12 },
  check: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  h1: { fontFamily: fonts.display, fontSize: 30, letterSpacing: 0.6, textTransform: "uppercase", color: colors.cream },
  thanks: { fontSize: 16, lineHeight: 23, color: colors.soft, textAlign: "center" },
});
