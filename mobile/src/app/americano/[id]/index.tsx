/**
 * Americano / Mexicano — Route: /americano/[id]
 *
 * Canvas AmRound + AmStandings + AmWinner. Live: header (name, "Live ·
 * round 3 of 7", TV; gear to the manage page for the organiser), tabs Round / Standings,
 * the result sheet, and "End early" under the standings for the organiser.
 * Finished: AmWinner (cup, champion, podium) with Standings / Share.
 * Refreshes every 15 s.
 *
 * Data: GET /api/v1/rotations/{id}, POST /api/v1/rotations/games/{slotId},
 *       POST …/finish (Delete is on the manage page)
 */
import { useState } from "react";
import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/api/client";
import type { RotationGameView } from "@/lib/db/rotations";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { rotationProgress } from "@/lib/rotation-view";
import { useRotation } from "@/lib/useRotation";
import { CenterState, ErrorState } from "@/components/ui";
import { Header } from "@/components/Header";
import { IconButton, TourTabs, tourStyles } from "@/components/tournament/parts";
import { AmResultSheet, AmRoundTab, AmStandingsTab, AmWinnerView, roundsDone } from "@/components/rotation/AmViews";
import { colors } from "@/theme";

type Tab = "round" | "standings";

export default function RotationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const L = t.tl;
  const { invalidate } = useCrew();
  const q = useRotation(id);
  const [tab, setTab] = useState<Tab>("round");
  const [showStandings, setShowStandings] = useState(false);
  const [entering, setEntering] = useState<RotationGameView | null>(null);

  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;
  const { rotation: v, canManage, canDelete } = q.data;
  const done = v.status === "completed";
  const { current } = rotationProgress(v);

  function endEarly() {
    Alert.alert(L.amEndEarly, format(L.amEndConfirm, { name: v.name, n: roundsDone(v) }), [
      { text: t.game.cancel, style: "cancel" },
      {
        text: L.amEndEarly,
        style: "destructive",
        onPress: async () => {
          await api(`/rotations/${v.id}/finish`, { method: "POST" }).catch(() => null);
          invalidate();
          void q.reload();
        },
      },
    ]);
  }

  if (done && !showStandings)
    return (
      <SafeAreaView style={tourStyles.screen} edges={["top", "bottom"]}>
        <Header />
        <AmWinnerView v={v} name={q.name} onStandings={() => setShowStandings(true)} />
      </SafeAreaView>
    );

  const right = (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {done ? (
        <IconButton name="trophy" label={L.champion} onPress={() => setShowStandings(false)} />
      ) : (
        <IconButton name="tv" label={L.tv} onPress={() => router.push({ pathname: "/americano/[id]/tv", params: { id: v.id } })} />
      )}
      {((!done && canManage) || (done && canDelete)) && <IconButton name="gear" label={L.settingsA11y} onPress={() => router.push({ pathname: "/americano/[id]/manage", params: { id: v.id } })} />}
    </View>
  );

  return (
    <SafeAreaView style={tourStyles.screen} edges={["top"]}>
      <Header title={v.name} sub={done ? format(L.amFinished, { n: roundsDone(v) }) : format(L.amLiveRound, { n: current, total: v.rounds })} right={right} />
      {!done && (
        <TourTabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "round", label: L.amTabRound },
            { id: "standings", label: L.amTabStand },
          ]}
        />
      )}
      <ScrollView contentContainerStyle={[tourStyles.content, { paddingTop: 14 }]} refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.gold} />}>
        {!done && tab === "round" ? (
          <AmRoundTab v={v} name={q.name} onEnter={setEntering} />
        ) : (
          <AmStandingsTab v={v} name={q.name} onEndEarly={!done && canManage ? endEarly : undefined} />
        )}
      </ScrollView>
      <AmResultSheet
        key={entering?.id ?? "none"}
        v={v}
        game={entering}
        name={q.name}
        onClose={() => setEntering(null)}
        onSaved={() => {
          setEntering(null);
          invalidate();
          void q.reload();
        }}
      />
    </SafeAreaView>
  );
}
