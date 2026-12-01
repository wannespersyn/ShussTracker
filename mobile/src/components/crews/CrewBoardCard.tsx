/**
 * CrewBoardCard
 *
 * "Leaderboard" and "End of year" on the manage-crew screen, like the
 * website's CrewBoardForm: the default sort everyone sees first, the
 * minimum games for the win-rate board, and whether the crew gets the
 * Christmas look and board (1 Dec – 6 Jan).
 *
 * Data: `onSave(board)` (PATCH /api/v1/crews/{id} `{ board }`, owner only);
 *       resolves true when saved.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BOARD_METRICS, MIN_GAMES_RANGE, type BoardMetric, type BoardSettings } from "@shared/board";
import { useT } from "@/lib/i18n";
import { Button, Card, Toggle, Txt } from "@/components/ui";
import { colors, fonts, radius } from "@/theme";

const same = (a: BoardSettings, b: BoardSettings) => a.metric === b.metric && a.minGames === b.minGames && a.xmas === b.xmas;

export function CrewBoardCard({ initial, onSave }: { initial: BoardSettings; onSave: (board: BoardSettings) => Promise<boolean> }) {
  const { t } = useT();
  const M = t.manage;
  const [board, setBoard] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const dirty = !same(board, saved);
  const label: Record<BoardMetric, string> = {
    elo: t.crew.metricElo,
    winrate: t.crew.metricWinrate,
    wins: t.crew.metricWins,
    games: t.crew.metricGames,
    mama: t.crew.metricMama,
  };
  const setMin = (n: number) => setBoard((b) => ({ ...b, minGames: Math.min(MIN_GAMES_RANGE.max, Math.max(MIN_GAMES_RANGE.min, n)) }));

  async function save() {
    setError(false);
    setPending(true);
    const ok = await onSave(board);
    setPending(false);
    if (ok) setSaved(board);
    else setError(true);
  }

  return (
    <Card style={{ gap: 14 }}>
      <Text style={styles.h}>{M.boardTitle}</Text>
      <View style={{ gap: 6 }}>
        <Txt v="bodySemi" style={{ fontSize: 14 }}>
          {M.boardMetric}
        </Txt>
        <Txt style={styles.sub}>{M.boardMetricSub}</Txt>
        <View style={styles.grid}>
          {BOARD_METRICS.map((m) => (
            <Pressable
              key={m}
              onPress={() => setBoard((b) => ({ ...b, metric: m }))}
              accessibilityState={{ selected: board.metric === m }}
              style={[styles.opt, board.metric === m && styles.optOn]}
            >
              <Text style={[styles.optText, board.metric === m && { color: colors.ink }]}>{label[m]}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="bodySemi" style={{ fontSize: 14 }}>
            {M.boardMinGames}
          </Txt>
          <Txt style={styles.sub}>{M.boardMinGamesSub}</Txt>
        </View>
        <Pressable onPress={() => setMin(board.minGames - 1)} accessibilityLabel={M.boardLess} style={styles.step}>
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Text style={styles.num}>{board.minGames}</Text>
        <Pressable onPress={() => setMin(board.minGames + 1)} accessibilityLabel={M.boardMore} style={styles.step}>
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
      <View style={{ height: 1, backgroundColor: colors.line }} />
      <Text style={styles.h}>{M.xmasTitle}</Text>
      <Pressable onPress={() => setBoard((b) => ({ ...b, xmas: !b.xmas }))} accessibilityRole="switch" accessibilityState={{ checked: board.xmas }} style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="bodySemi" style={{ fontSize: 14 }}>
            {M.xmasToggle}
          </Txt>
          <Txt style={styles.sub}>{M.xmasToggleSub}</Txt>
        </View>
        <Toggle on={board.xmas} />
      </Pressable>
      <Button label={pending ? t.mat.saving : dirty ? M.boardSave : M.boardSaved} disabled={!dirty || pending} onPress={() => void save()} />
      {error && <Txt style={{ fontSize: 12, color: colors.redPale }}>{t.rules.saveFailed}</Txt>}
    </Card>
  );
}

const styles = StyleSheet.create({
  h: { fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 1.6, textTransform: "uppercase", color: colors.muted },
  sub: { fontSize: 12, color: colors.muted, lineHeight: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  opt: { width: "32%", minHeight: 40, paddingHorizontal: 8, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.panel, alignItems: "center", justifyContent: "center" },
  optOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  optText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  step: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.panel, alignItems: "center", justifyContent: "center" },
  stepText: { fontSize: 20, color: colors.cream },
  num: { width: 36, textAlign: "center", fontFamily: fonts.display, fontSize: 24, color: colors.cream },
});
