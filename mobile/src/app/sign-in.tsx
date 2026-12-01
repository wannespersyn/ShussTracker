/**
 * Welcome + sign-in screen — Route: /sign-in (signed-out users only)
 *
 * Two steps from the design (Onboarding): a welcome screen with the logo and
 * tagline, then "Sign in" with Apple (iOS) and Google (when its client ids
 * are set, see src/auth/google.ts). In development there's also a "dev
 * login" by email against a local backend running with DEV_APP_LOGIN=1.
 * After signing in the root layout asks the 16+ question (/age).
 */
import { useEffect, useState } from "react";
import { Platform, StyleSheet, TextInput, View } from "react-native";
import { Image } from "expo-image";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import * as AppleAuthentication from "expo-apple-authentication";
import { useAuth } from "@/auth/AuthProvider";
import { googleConfigured, googleIdToken } from "@/auth/google";
import { useT } from "@/lib/i18n";
import { ApiError } from "@/api/client";
import { BackButton, Button, Txt } from "@/components/ui";
import { colors, fonts, radius } from "@/theme";

export default function SignIn() {
  const { t } = useT();
  const { signInWithApple, signInWithGoogle, signInDev } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"welcome" | "signin">("welcome");

  useEffect(() => {
    if (Platform.OS === "ios") AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => setAppleAvailable(false));
  }, []);

  async function run(fn: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      if ((e as { code?: string }).code === "ERR_REQUEST_CANCELED") return;
      setError(e instanceof ApiError && e.status === 0 ? t.app.offline : t.app.signInFailed);
    } finally {
      setBusy(false);
    }
  }

  async function apple() {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) throw new Error("no identity token");
    const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(" ") || null;
    await signInWithApple(credential.identityToken, name);
  }

  async function google() {
    const idToken = await googleIdToken();
    if (idToken) await signInWithGoogle(idToken);
  }

  if (step === "welcome") {
    return (
      <SafeAreaView style={styles.screen}>
        <Animated.View entering={FadeIn.duration(300)} style={styles.hero}>
          <Image source={require("../../assets/images/icon.png")} style={styles.logo} accessibilityIgnoresInvertColors />
          <Txt style={styles.brand}>SHUSSAPP</Txt>
          <Txt style={styles.tagline}>{t.welcome.tagline}</Txt>
        </Animated.View>
        <View style={styles.actions}>
          <Button label={t.welcome.start} onPress={() => setStep("signin")} />
          <Button label={t.welcome.haveAccount} kind="ghost" onPress={() => setStep("signin")} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <BackButton label={t.common.back} onPress={() => setStep("welcome")} />
      </View>
      <Animated.View entering={FadeInDown.duration(250)} style={styles.signin}>
        <Txt style={styles.title}>{t.welcome.signInTitle}</Txt>
        <Txt style={styles.sub}>{t.welcome.signInSub}</Txt>
        {appleAvailable && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={14}
            style={styles.appleButton}
            onPress={() => run(apple)}
          />
        )}
        {googleConfigured ? (
          <Button label={t.welcome.google} kind="outline" disabled={busy} onPress={() => void run(google)} />
        ) : (
          <>
            <Button label={t.welcome.google} kind="outline" disabled onPress={() => {}} />
            <Txt style={styles.note}>{t.app.googleSoon}</Txt>
          </>
        )}

        {__DEV__ && (
          <View style={styles.dev}>
            <Txt v="label">{t.app.devLogin}</Txt>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder={t.app.devEmail}
              placeholderTextColor={colors.dim}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.input}
            />
            <Button label={t.app.devLogin} kind="primary" loading={busy} disabled={!email.trim()} onPress={() => run(() => signInDev(email.trim()))} />
          </View>
        )}

        {error && <Txt style={styles.error}>{error}</Txt>}
        <View style={{ flex: 1 }} />
        <Txt style={styles.legal}>{t.welcome.legal}</Txt>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: 24 },
  hero: { flex: 1, alignItems: "center", justifyContent: "center", gap: 18 },
  logo: { width: 96, height: 96, borderRadius: 24 },
  brand: { fontFamily: fonts.display, fontSize: 46, lineHeight: 46, letterSpacing: 0.5 },
  tagline: { fontSize: 17, lineHeight: 25, color: colors.soft, textAlign: "center", maxWidth: 290 },
  actions: { gap: 6, paddingBottom: 16 },
  top: { paddingTop: 8, marginLeft: -8 },
  signin: { flex: 1, paddingTop: 48, gap: 10, paddingBottom: 16 },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: 0.7, textTransform: "uppercase" },
  sub: { color: colors.soft, fontSize: 16, lineHeight: 23, marginBottom: 18 },
  appleButton: { height: 52 },
  note: { color: colors.muted, fontSize: 12, textAlign: "center" },
  dev: { gap: 8, marginTop: 10, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderStyle: "dashed", borderColor: colors.lineStrong },
  input: {
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    color: colors.cream,
    fontFamily: fonts.body,
    fontSize: 15,
  },
  error: { color: colors.redPale, textAlign: "center" },
  legal: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: "center" },
});
