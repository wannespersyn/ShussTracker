/**
 * Edit profile — Route: /profile-edit
 *
 * Design: canvas rij 7 "Profiel bewerken". The avatar (initials), the
 * name your crews see, and the email with the sign-in provider (read
 * only). Save at the bottom. No profile photos for now (decided 26 nov).
 *
 * Data: PATCH /api/v1/me
 */
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { Button, Txt } from "@/components/ui";
import { Header } from "@/components/Header";
import { colors, fonts, goldA } from "@/theme";

const PROVIDER: Record<string, string> = { google: "Google", apple: "Apple" };

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
}

export default function EditProfileScreen() {
  const { t } = useT();
  const S = t.s7;
  const { me, refreshMe } = useAuth();
  const { invalidate } = useCrew();
  const [name, setName] = useState(me?.user.name ?? "");
  const [saving, setSaving] = useState(false);
  const changed = name.trim().length > 0 && name.trim() !== (me?.user.name ?? "");
  const provider = me?.user.provider ? PROVIDER[me.user.provider] ?? me.user.provider : null;

  async function save() {
    setSaving(true);
    try {
      await api("/me", { method: "PATCH", body: { name: name.trim() } });
      await refreshMe().catch(() => {});
      invalidate();
      router.back();
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Header title={S.editTitle} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.avatarWrap}>
            <View style={styles.avatar}>
              <Txt style={styles.avatarText}>{initials(me?.user.name || "?")}</Txt>
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Txt style={styles.label}>{S.name}</Txt>
            <TextInput value={name} onChangeText={setName} maxLength={60} style={[styles.input, changed && styles.inputActive]} placeholderTextColor={colors.dim} autoCapitalize="words" />
            <Txt style={styles.hint}>{S.nameHint}</Txt>
          </View>

          {me?.user.email ? (
            <View style={styles.emailCard}>
              <View style={{ flex: 1 }}>
                <Txt style={styles.emailLabel}>{S.email}</Txt>
                {provider ? <Txt style={styles.emailSub}>{format(S.signedInWith, { p: provider })}</Txt> : null}
              </View>
              <Txt style={styles.emailValue} numberOfLines={1}>
                {me.user.email}
              </Txt>
            </View>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={S.save} disabled={!changed} loading={saving} onPress={() => void save()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, paddingTop: 10, gap: 16 },
  avatarWrap: { alignItems: "center", paddingVertical: 10 },
  avatar: { width: 96, height: 96, borderRadius: 29, backgroundColor: colors.raised, borderWidth: 2, borderColor: goldA(0.5), alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.display, fontSize: 40, color: colors.cream },
  label: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.96, textTransform: "uppercase", color: colors.muted },
  input: { height: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.raised, color: colors.cream, paddingHorizontal: 14, fontSize: 16, fontFamily: fonts.body },
  inputActive: { borderWidth: 1.5, borderColor: colors.gold },
  hint: { fontSize: 13, color: colors.muted },
  emailCard: { borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, minHeight: 54, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 12 },
  emailLabel: { fontSize: 16, fontFamily: fonts.bodyMedium },
  emailSub: { fontSize: 13, color: colors.muted },
  emailValue: { fontSize: 15, color: colors.muted, maxWidth: "60%" },
  footer: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 8 },
});
