/**
 * BoardInfo
 *
 * The leaderboard's info sheets (design: Crew → info button): how Elo works
 * (what a win is worth against a stronger, equal or weaker team, duos,
 * mamas, 8-mat, the Christmas board) and how the Wilson rate works (three
 * examples, why it's never above your win %). Bottom sheet over the screen.
 *
 * Exports: BoardInfoSheet
 */
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ELO_K } from "@/lib/elo";
import { wilsonLowerBound } from "@/lib/ranking";
import { format, useT } from "@/lib/i18n";
import { Button, Kicker, Txt } from "@/components/ui";
import { colors, fonts } from "@/theme";

const winWorth = (diff: number) => Math.round(ELO_K * (1 - 1 / (1 + 10 ** (diff / 400))));

function Para({ title, body }: { title: string; body: string }) {
  return (
    <Txt style={styles.p}>
      <Txt style={[styles.p, { fontFamily: fonts.bodyBold, color: colors.cream }]}>{title}</Txt> {body}
    </Txt>
  );
}

export function BoardInfoSheet({ kind, onClose }: { kind: "elo" | "wilson" | null; onClose: () => void }) {
  const { t } = useT();
  const I = t.boardInfo;
  return (
    <Modal visible={kind !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t.common.close} />
      <SafeAreaView edges={["bottom"]} style={styles.sheet}>
        <View style={styles.grab} />
        <ScrollView contentContainerStyle={{ gap: 14, padding: 20, paddingTop: 8 }}>
          <Txt style={styles.title}>{kind === "wilson" ? I.wilsonTitle : I.eloTitle}</Txt>
          {kind === "elo" && (
            <>
              <Txt style={styles.p}>{I.eloIntro}</Txt>
              <Kicker>{I.eloWorth}</Kicker>
              <View style={styles.table}>
                {[
                  [winWorth(100), I.stronger, I.strongerSub],
                  [winWorth(0), I.equal, I.equalSub],
                  [winWorth(-100), I.weaker, I.weakerSub],
                ].map(([n, a, b], i) => (
                  <View key={i} style={[styles.row, i > 0 && styles.rowLine]}>
                    <Txt style={styles.big}>{`+${n}`}</Txt>
                    <View style={{ flex: 1 }}>
                      <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 15 }}>{a}</Txt>
                      <Txt style={{ fontSize: 13, color: colors.muted }}>{b}</Txt>
                    </View>
                  </View>
                ))}
              </View>
              <Txt style={[styles.p, { color: colors.muted }]}>{I.lossNote}</Txt>
              <Para title={I.duosT} body={I.duos} />
              <Para title={I.mamasT} body={I.mamas} />
              <Para title={I.eightT} body={I.eight} />
              <Para title={I.xmasT} body={I.xmas} />
            </>
          )}
          {kind === "wilson" && (
            <>
              <Txt style={styles.p}>{I.wilsonIntro}</Txt>
              <Kicker>{I.wilsonSame}</Kicker>
              <View style={styles.table}>
                {[
                  [1, 1],
                  [8, 10],
                  [27, 30],
                ].map(([w, g], i) => (
                  <View key={i} style={[styles.row, i > 0 && styles.rowLine]}>
                    <Txt style={styles.big}>{Math.round(wilsonLowerBound(w, g) * 100)}</Txt>
                    <View style={{ flex: 1 }}>
                      <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 15 }}>{format(I.ofWon, { w, g })}</Txt>
                      <Txt style={{ fontSize: 13, color: colors.muted }}>{format(I.pctWin, { p: Math.round((w / g) * 100) })}</Txt>
                    </View>
                  </View>
                ))}
              </View>
              <Para title={I.moreT} body={I.more} />
              <Para title={I.neverT} body={I.never} />
              <Para title={I.fairT} body={I.fair} />
            </>
          )}
          <Button label={I.gotIt} onPress={onClose} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { maxHeight: "86%", backgroundColor: colors.raised, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginTop: 8 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 28, letterSpacing: 0.5, textTransform: "uppercase" },
  p: { fontSize: 15, lineHeight: 22, color: colors.soft },
  table: { borderRadius: 16, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  big: { width: 52, fontFamily: fonts.display, fontSize: 26, color: colors.gold },
});
