/**
 * Claim guest sheet — Route: /claim (transparent modal)
 *
 * Design: ClaimGuest. Type the claim code you got, see whose profile it is
 * (name, crew, games, Elo), claim it ("This is me") or go back ("Not me"),
 * then a welcome with what moved to your account.
 *
 * Data: GET /api/v1/claim?code= (preview), POST /api/v1/claim
 */
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { api, ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { SheetScreen } from "@/components/SheetScreen";
import { sheet } from "@/components/sheetStyles";
import { colors, fonts } from "@/theme";

type Guest = { name: string; crew: string | null; games: number; elo: number | null };
const initials = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

export default function ClaimSheet() {
  const { t } = useT();
  const S = t.sheets;
  const { refreshMe } = useAuth();
  const { invalidate } = useCrew();
  const [code, setCode] = useState("");
  const [guest, setGuest] = useState<Guest | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = code.replace(/[^a-z0-9]/gi, "").toUpperCase();
  const msg = (e: unknown) => (e instanceof ApiError ? (e.status === 0 ? t.app.offline : e.status === 404 ? t.errors.claimNoMatch : e.message) : String(e));

  async function find() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ guest: Guest }>(`/claim?code=${encodeURIComponent(clean)}`);
      setGuest(r.guest);
    } catch (e) {
      setError(msg(e));
    } finally {
      setBusy(false);
    }
  }
  async function claim() {
    setBusy(true);
    setError(null);
    try {
      await api("/claim", { method: "POST", body: { code: clean } });
      await refreshMe();
      invalidate();
      setDone(true);
    } catch (e) {
      setError(msg(e));
    } finally {
      setBusy(false);
    }
  }

  if (done && guest) {
    return (
      <SheetScreen title={S.claimTitle} sub={S.claimSub}>
        <View style={{ alignItems: "center", gap: 14, paddingTop: 20 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.upBg, alignItems: "center", justifyContent: "center" }}>
            <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={colors.mint} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M5 12.5l4.5 4.5L19 7.5" />
            </Svg>
          </View>
          <Text style={{ fontFamily: fonts.display, fontSize: 28, textTransform: "uppercase", color: colors.cream, textAlign: "center" }}>
            {format(S.welcome, { crew: guest.crew ?? "", name: guest.name })}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.soft, textAlign: "center" }}>{format(S.moved, { g: guest.games, elo: guest.elo ?? 1000 })}</Text>
          <PressableScale
            onPress={() => {
              router.back();
              router.navigate({ pathname: "/crew", params: { section: "board", at: String(Date.now()) } });
            }}
            accessibilityRole="button"
            style={[sheet.primary, { alignSelf: "stretch" }]}
          >
            <Text style={sheet.primaryText}>{S.toBoard}</Text>
          </PressableScale>
        </View>
      </SheetScreen>
    );
  }

  return (
    <SheetScreen title={S.claimTitle} sub={S.claimSub}>
      {!guest ? (
        <View style={{ gap: 14 }}>
          <Text style={sheet.label}>{S.claimCode}</Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            maxLength={7}
            style={[sheet.input, { height: 60, textAlign: "center", fontFamily: fonts.display, fontSize: 30, letterSpacing: 5 }]}
          />
          <Text style={sheet.note}>{S.claimNote}</Text>
          <PressableScale onPress={find} disabled={clean.length < 4 || busy} accessibilityRole="button" style={[sheet.primary, (clean.length < 4 || busy) && { opacity: 0.5 }]}>
            <Text style={sheet.primaryText}>{S.find}</Text>
          </PressableScale>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          <View style={[sheet.card, { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderColor: colors.gold }]}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.soft }}>{initials(guest.name)}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 24, textTransform: "uppercase", color: colors.cream }}>{guest.name}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.soft }}>{format(S.guestMeta, { crew: guest.crew ?? "—", g: guest.games, elo: guest.elo ?? 1000 })}</Text>
            </View>
          </View>
          <PressableScale onPress={claim} disabled={busy} accessibilityRole="button" style={[sheet.primary, busy && { opacity: 0.5 }]}>
            <Text style={sheet.primaryText}>{S.thisIsMe}</Text>
          </PressableScale>
          <PressableScale onPress={() => setGuest(null)} accessibilityRole="button" style={sheet.outline}>
            <Text style={sheet.outlineText}>{S.notMe}</Text>
          </PressableScale>
        </View>
      )}
      {error && <Text style={sheet.error}>{error}</Text>}
    </SheetScreen>
  );
}
