/**
 * Root layout
 *
 * Loads the Barlow fonts, wires the providers (i18n, auth, selected crew)
 * and the first-time tour overlay (above every screen), and guards the routes: signed-out users only see /sign-in, signed-in
 * users first confirm they're 16+ (/age, once per phone), then the tabs. Keeps the splash screen up until fonts and the stored
 * session are ready.
 */
import { useEffect } from "react";
import { Stack } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Barlow_400Regular } from "@expo-google-fonts/barlow/400Regular";
import { Barlow_500Medium } from "@expo-google-fonts/barlow/500Medium";
import { Barlow_600SemiBold } from "@expo-google-fonts/barlow/600SemiBold";
import { Barlow_700Bold } from "@expo-google-fonts/barlow/700Bold";
import { BarlowCondensed_600SemiBold } from "@expo-google-fonts/barlow-condensed/600SemiBold";
import { BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed/700Bold";
import { BarlowCondensed_800ExtraBold } from "@expo-google-fonts/barlow-condensed/800ExtraBold";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { I18nProvider } from "@/lib/i18n";
import { CrewProvider } from "@/lib/crew";
import { TourOverlay, TourProvider } from "@/lib/tour";
import { useAgeConfirmed } from "@/lib/age";
import { colors } from "@/theme";

// Portrait everywhere; only the tournament knock-out tab unlocks it (TBracketLandscape).
void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);

void SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { status } = useAuth();
  const ageOk = useAgeConfirmed();
  const [fontsLoaded] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  });
  const ready = fontsLoaded && status !== "loading";

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }}>
      <Stack.Protected guard={status === "signedIn" && !ageOk}>
        <Stack.Screen name="age" options={{ animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={status === "signedIn" && ageOk}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="game/[id]" />
        <Stack.Screen name="player/[id]" />
        <Stack.Screen name="crews/new" options={{ presentation: "modal" }} />
        <Stack.Screen name="chwazi" />
        <Stack.Screen name="crews/[id]/manage" />
        <Stack.Screen name="crews/[id]/guests" />
        <Stack.Screen name="crews/[id]/rules" />
        <Stack.Screen name="crews/[id]/members" />
        <Stack.Screen name="crews/[id]/invite" options={{ presentation: "transparentModal", animation: "fade" }} />
        <Stack.Screen name="crews/[id]/add-guest" options={{ presentation: "transparentModal", animation: "fade" }} />
        <Stack.Screen name="claim" options={{ presentation: "transparentModal", animation: "fade" }} />
        <Stack.Screen name="tournaments/new" />
        <Stack.Screen name="tournaments/[id]/index" />
        <Stack.Screen name="tournaments/[id]/live" />
        <Stack.Screen name="tournaments/[id]/settings" />
        <Stack.Screen name="tournaments/[id]/match/[matchId]" />
        <Stack.Screen name="recap/[crewId]" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="vs/[a]/[b]" />
        <Stack.Screen name="duos" />
        <Stack.Screen name="feedback" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="notification-settings" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="pro" />
        <Stack.Screen name="legal/[doc]" />
        <Stack.Screen name="crews/[id]/tournaments" />
        <Stack.Screen name="americano/new" />
        <Stack.Screen name="americano/[id]/index" />
        <Stack.Screen name="americano/[id]/manage" />
        <Stack.Screen name="americano/[id]/tv" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="americano/[id]/game/[slotId]" />
        <Stack.Screen name="beta/index" />
        <Stack.Screen name="beta/[feature]" />
        <Stack.Screen name="beta/feedback" options={{ presentation: "modal" }} />
        <Stack.Screen name="beta/stop" options={{ presentation: "modal" }} />
        <Stack.Screen name="wrapped" options={{ presentation: "fullScreenModal" }} />
      </Stack.Protected>
      <Stack.Protected guard={status === "signedOut"}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <I18nProvider>
      <AuthProvider>
        <CrewProvider>
          <TourProvider>
            <StatusBar style={colors.statusBar} />
            <RootStack />
            <TourOverlay />
          </TourProvider>
        </CrewProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
