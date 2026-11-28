/**
 * Invite sheet — Route: /crews/[id]/invite (transparent modal)
 *
 * Design: Invite. A QR code of the invite link next to the crew code, "New
 * code" (owner: replaces it, the old one stops working), "Share invite
 * link", "Copy link" and a line on how friends join. A full free crew gets
 * the "crew is full" sheet instead (canvas rij 7 "Crew Pro", limit).
 *
 * Data: GET /api/v1/crews/{id} (inviteCode, owner only),
 *       POST /api/v1/crews/{id}/invite-code
 */
import { useState } from "react";
import { ActivityIndicator, Alert, Share, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import Svg, { Rect } from "react-native-svg";
import { toQR } from "toqr";
import { api, apiUrl } from "@/api/client";
import type { CrewDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { PressableScale } from "@/components/ui";
import { SheetScreen } from "@/components/SheetScreen";
import { CrewFullSheet, crewIsFull } from "@/components/pro/ProGates";
import { dashed, sheet } from "@/components/sheetStyles";
import { colors, fonts } from "@/theme";

function Qr({ value, label }: { value: string; label: string }) {
  const m = toQR(value);
  const n = Math.round(Math.sqrt(m.length));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: 120, height: 120, padding: 8, borderRadius: 12, backgroundColor: "#f3f1ea" }}>
      <Svg width={104} height={104} viewBox={`0 0 ${n} ${n}`}>
        {Array.from(m).map((on, i) => (on ? <Rect key={i} x={i % n} y={Math.floor(i / n)} width={1} height={1} fill="#0b0d0c" /> : null))}
      </Svg>
    </View>
  );
}

export default function InviteSheet() {
  const { t } = useT();
  const S = t.sheets;
  const { id } = useLocalSearchParams<{ id: string }>();
  const { version, invalidate } = useCrew();
  const q = useQuery<CrewDetail>(`/crews/${id}`, version);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const crew = q.data?.crew;
  const current = code ?? crew?.inviteCode ?? null;
  const url = current ? apiUrl(`/crews/join?code=${current}`) : "";

  async function newCode() {
    setBusy(true);
    try {
      const r = await api<{ inviteCode: string }>(`/crews/${id}/invite-code`, { method: "POST" });
      setCode(r.inviteCode);
      invalidate();
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (crew && crewIsFull(crew)) return <CrewFullSheet crewName={crew.name} members={crew.members} />;

  return (
    <SheetScreen title={format(S.inviteTitle, { crew: crew?.name ?? "" })} sub={S.inviteSub}>
      {!crew ? (
        <ActivityIndicator color={colors.gold} />
      ) : current ? (
        <>
          <View style={[sheet.card, { flexDirection: "row", alignItems: "center", gap: 14, padding: 14 }]}>
            <Qr value={url} label={format(S.qr, { crew: crew.name })} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={sheet.label}>{S.crewCode}</Text>
              <Text style={{ fontFamily: fonts.display, fontSize: 34, letterSpacing: 4, color: colors.cream }} selectable>
                {dashed(current)}
              </Text>
              {crew.isAdmin && (
                <PressableScale onPress={newCode} disabled={busy} accessibilityRole="button" hitSlop={10} style={{ alignSelf: "flex-start" }}>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted, textDecorationLine: "underline" }}>{S.newCode}</Text>
                </PressableScale>
              )}
            </View>
          </View>
          <PressableScale
            onPress={() => void Share.share({ message: `${format(t.manage.shareTitle, { crew: crew.name })} — ${t.join.code}: ${current}\n${url}` })}
            accessibilityRole="button"
            style={sheet.primary}
          >
            <Text style={sheet.primaryText}>{S.share}</Text>
          </PressableScale>
          <PressableScale
            onPress={() => {
              void Clipboard.setStringAsync(url);
              setCopied(true);
            }}
            accessibilityRole="button"
            style={sheet.outline}
          >
            <Text style={sheet.outlineText}>{copied ? S.copied : S.copy}</Text>
          </PressableScale>
          <Text style={sheet.note}>{format(S.inviteNote, { crew: crew.name })}</Text>
        </>
      ) : null}
    </SheetScreen>
  );
}
