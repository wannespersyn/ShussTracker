/**
 * Age check screen — Route: /age (signed in, not yet confirmed on this phone)
 *
 * Shussapp is 16+ (Belgium): one question after signing in. "I'm 16 or
 * older" is remembered on the device (lib/age.ts) and opens the app; "I'm
 * younger" shows a short message and lets the user sign out again.
 */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn } from "react-native-reanimated";
import { useAuth } from "@/auth/AuthProvider";
import { confirmAge } from "@/lib/age";
import { useT } from "@/lib/i18n";
import { Button, Txt } from "@/components/ui";
import { colors, fonts, goldA } from "@/theme";

export default function AgeCheck() {
  const { t } = useT();
  const { signOut } = useAuth();
  const [blocked, setBlocked] = useState(false);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <View style={styles.badge}>
          <Txt style={styles.badgeText}>{t.welcome.ageKicker}</Txt>
        </View>
        <Txt style={styles.title}>{t.welcome.ageTitle}</Txt>
        <Txt style={styles.sub}>{t.welcome.ageSub}</Txt>
        <View style={styles.actions}>
          <Button label={t.welcome.ageOk} onPress={confirmAge} />
          <Button label={t.welcome.ageNo} kind="ghost" onPress={() => setBlocked(true)} />
        </View>
        {blocked && (
          <Animated.View entering={FadeIn.duration(200)} style={{ gap: 10, alignItems: "center" }}>
            <Txt style={styles.blocked}>{t.welcome.ageBlocked}</Txt>
            <Button label={t.welcome.signOut} kind="outline" onPress={() => void signOut()} style={{ alignSelf: "stretch" }} />
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, gap: 12 },
  badge: { width: 72, height: 72, borderRadius: 36, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: fonts.display, fontSize: 26, color: colors.gold },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: 0.6, textTransform: "uppercase", textAlign: "center" },
  sub: { fontSize: 16, lineHeight: 23, color: colors.soft, textAlign: "center" },
  actions: { alignSelf: "stretch", gap: 4, marginTop: 14 },
  blocked: { fontSize: 14, lineHeight: 20, color: colors.redPale, textAlign: "center" },
});
