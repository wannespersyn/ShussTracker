/**
 * Add guest sheet — Route: /crews/[id]/add-guest (transparent modal)
 *
 * Design: AddGuest. A name for someone who plays along without an account,
 * then their claim code with "Send claim link" and "Done". A full free crew
 * (or a 402 from the API) gets the "crew is full" sheet instead (canvas rij 7
 * "Crew Pro", limit).
 *
 * Data: GET /api/v1/crews/{id} (isPro, members),
 *       POST /api/v1/crews/{id}/guests → { userId, claimToken }
 */
import { useState } from "react";
import { Share, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { api, apiUrl, ApiError } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { useQuery } from "@/lib/useQuery";
import { FREE_MAX_PLAYERS } from "@shared/plan";
import { format, useT } from "@/lib/i18n";
import { PressableScale } from "@/components/ui";
import { SheetScreen } from "@/components/SheetScreen";
import { CrewFullSheet, crewIsFull } from "@/components/pro/ProGates";
import { dashed, sheet } from "@/components/sheetStyles";
import { colors, fonts } from "@/theme";

export default function AddGuestSheet() {
  const { t } = useT();
  const S = t.sheets;
  const { id } = useLocalSearchParams<{ id: string }>();
  const { crews, invalidate, version } = useCrew();
  const detail = useQuery<CrewDetail>(`/crews/${id}`, version).data?.crew;
  const [full, setFull] = useState(false);
  const crewName = crews.find((c) => c.id === id)?.name ?? "";
  const [name, setName] = useState("");
  const [added, setAdded] = useState<{ name: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ userId: string; claimToken: string }>(`/crews/${id}/guests`, { method: "POST", body: { name: name.trim() } });
      setAdded({ name: name.trim(), code: r.claimToken });
      invalidate();
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) setFull(true);
      else setError(e instanceof ApiError && e.status === 0 ? t.app.offline : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!added && (full || crewIsFull(detail))) return <CrewFullSheet crewName={detail?.name ?? crewName} members={Math.max(detail?.members ?? 0, FREE_MAX_PLAYERS)} />;

  return (
    <SheetScreen title={S.addTitle} sub={S.addSub}>
      {!added ? (
        <View style={{ gap: 14 }}>
          <Text style={sheet.label}>{S.name}</Text>
          <TextInput value={name} onChangeText={setName} placeholder={S.namePh} placeholderTextColor={colors.dim} maxLength={40} autoFocus style={sheet.input} />
          <Text style={sheet.note}>{S.addNote}</Text>
          <PressableScale onPress={add} disabled={!name.trim() || busy} accessibilityRole="button" style={[sheet.primary, (!name.trim() || busy) && { opacity: 0.5 }]}>
            <Text style={sheet.primaryText}>{S.addBtn}</Text>
          </PressableScale>
          {error && <Text style={sheet.error}>{error}</Text>}
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          <View style={[sheet.card, { alignItems: "center", gap: 6, padding: 20 }]}>
            <Text style={sheet.label}>{format(S.claimCodeOf, { name: added.name })}</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: 40, letterSpacing: 6, color: colors.gold }} selectable>
              {dashed(added.code)}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.soft, textAlign: "center" }}>{format(S.inCrew, { name: added.name, crew: crewName })}</Text>
          </View>
          <PressableScale
            onPress={() => {
              const url = apiUrl(`/claim?code=${added.code}`);
              void Share.share({ message: format(t.crew.claimMessage, { name: added.name, crew: crewName, url, code: added.code }) });
            }}
            accessibilityRole="button"
            style={sheet.primary}
          >
            <Text style={sheet.primaryText}>{S.sendClaim}</Text>
          </PressableScale>
          <PressableScale onPress={() => router.back()} accessibilityRole="button" style={sheet.outline}>
            <Text style={sheet.outlineText}>{S.done}</Text>
          </PressableScale>
        </View>
      )}
    </SheetScreen>
  );
}
