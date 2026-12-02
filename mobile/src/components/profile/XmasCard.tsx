/**
 * Christmas card (badges v2.1)
 *
 * The design's "Christmas card in the app" (Achievements – alle badges):
 *  - XmasCardView: the card at the top of the Badges tab, 1 Dec – 6 Jan.
 *    Header "Christmas card" with the days left and "n/5 done", then one row
 *    per challenge (badge, name, n/need or a check when done, short rule,
 *    progress bar, status line; Three Kings dimmed with a lock until 1 Jan)
 *    and the Christmas Star at the bottom (grey until all 5 are done).
 *    After 6 Jan (through January) the closed card: "You finished n of 5"
 *    with the five badges. Tapping a row opens that badge's sheet.
 *  - TreeBar: Home's "Deck the tree · crew" bar under the Christmas board
 *    banner (crew mama of 24, what's left).
 *
 * Exports: XmasCardView, TreeBar, cardVisible
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import type { Badge, XmasCard } from "@/api/types";
import { BadgeIcon } from "@/components/profile/BadgeIcon";
import { format, intlLocale, useT } from "@/lib/i18n";
import { colors, fonts } from "@/theme";

/** Open during the season; the closed card shows through January. */
export function cardVisible(card: XmasCard | null | undefined, now = new Date()): card is XmasCard {
  if (!card) return false;
  return card.open || now < new Date(Date.UTC(card.year + 1, 1, 1));
}

function Bar({ pct, color, h = 5 }: { pct: number; color: string; h?: number }) {
  return (
    <View style={{ height: h, borderRadius: h / 2, backgroundColor: colors.chip, overflow: "hidden" }}>
      <View style={{ height: h, width: `${Math.round(Math.min(1, pct) * 100)}%`, backgroundColor: color }} />
    </View>
  );
}

export function XmasCardView({ card, badges, onOpen }: { card: XmasCard; badges: Badge[]; onOpen: (b: Badge) => void }) {
  const { t, locale } = useT();
  const b = t.bdg;
  const dateFmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" });
  const badge = (id: string) => badges.find((x) => x.id === id);
  const done = card.rows.filter((r) => r.got).length;

  if (!card.open) {
    return (
      <View style={[styles.card, { gap: 8, opacity: 0.8 }]}>
        <Text style={[styles.title, { color: colors.muted }]}>{b.closedTitle}</Text>
        <Text style={styles.soft13}>{format(b.closedBody, { n: done })}</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {card.rows.map((r) => (
            <BadgeIcon key={r.id} id={r.id} got={r.got} size={40} />
          ))}
        </View>
      </View>
    );
  }

  const kingsOpen = card.kingsOpen;
  const status = (r: XmasCard["rows"][number]) => {
    if (r.got) return format(b.doneOn, { d: r.at ? dateFmt.format(new Date(r.at)) : "" });
    if (r.id === "snowball") return card.snowDay > 0 ? format(b.snowNote, { d: card.snowDay, w: card.snowWins }) : b.snowStart;
    if (r.id === "deck-the-tree") return format(b.treeNote, { h: card.crewMama, m: card.myMama });
    if (r.id === "mistletoe" && card.mistletoeWith && r.have > 0) return format(b.mistWith, { h: r.have, name: card.mistletoeWith.split(" ")[0] });
    if (r.id === "three-kings" && !kingsOpen) return b.opensJan;
    return format(b.ofN, { h: r.have, n: r.need });
  };

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ gap: 2, flex: 1 }}>
          <Text style={[styles.title, { color: colors.gold }]}>{b.cardTitle}</Text>
          <Text style={styles.muted12}>{card.daysLeft > 0 ? format(b.cardDates, { n: card.daysLeft }) : b.cardDatesLast}</Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          <Text style={styles.count}>{`${done}/5`}</Text>
          <Text style={[styles.muted12, { fontSize: 11 }]}>{b.cardDone}</Text>
        </View>
      </View>
      {card.rows.map((r) => {
        const locked = r.id === "three-kings" && !kingsOpen && !r.got;
        const x = badge(r.id);
        return (
          <Pressable key={r.id} disabled={!x} onPress={() => x && onOpen(x)} accessibilityRole="button" style={[styles.row, locked && { opacity: 0.45 }]}>
            <BadgeIcon id={r.id} got={r.got} size={48} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <View style={styles.rowTop}>
                <Text style={styles.name} numberOfLines={1}>
                  {x?.name ?? r.id}
                </Text>
                {r.got ? (
                  <View style={styles.check}>
                    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.surface} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="M5 12.5l4.5 4.5L19 7.5" />
                    </Svg>
                  </View>
                ) : locked ? (
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <Rect x={5} y={11} width={14} height={10} rx={2} />
                    <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
                  </Svg>
                ) : (
                  <Text style={styles.frac}>{`${r.id === "deck-the-tree" ? card.crewMama : r.have}/${r.need}`}</Text>
                )}
              </View>
              <Text style={styles.muted12}>{b.cardRule[r.id]}</Text>
              <Bar pct={r.got ? 1 : (r.id === "deck-the-tree" ? card.crewMama : r.have) / r.need} color={r.got ? colors.mint : colors.gold} />
              <Text style={styles.soft11}>{status(r)}</Text>
            </View>
          </Pressable>
        );
      })}
      <Pressable
        onPress={() => {
          const x = badge("christmas-star");
          if (x) onOpen(x);
        }}
        accessibilityRole="button"
        style={styles.star}
      >
        <View style={!card.star.got && { opacity: 0.55 }}>
          <BadgeIcon id="christmas-star" got={card.star.got} size={48} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name}>{badge("christmas-star")?.name ?? "Christmas Star"}</Text>
          <Text style={styles.soft12}>{card.star.got ? format(b.starDone, { d: card.star.at ? dateFmt.format(new Date(card.star.at)) : "" }) : format(b.starToGo, { n: 5 - done })}</Text>
        </View>
      </Pressable>
    </View>
  );
}

export function TreeBar({ tree, onPress }: { tree: { mama: number; need: number; mine: number; got: boolean }; onPress: () => void }) {
  const { t } = useT();
  const b = t.bdg;
  const left = Math.max(0, tree.need - tree.mama);
  const line = left > 0 ? format(b.treeToGo, { n: left }) : tree.mine > 0 ? b.treeDone : b.treeDoneNeed;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.tree}>
      <BadgeIcon id="deck-the-tree" got={tree.got || left === 0} size={36} />
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Text style={styles.treeKicker} numberOfLines={1}>
            {b.treeKicker}
          </Text>
          <Text style={styles.treeFrac}>{`${Math.min(tree.mama, tree.need)}/${tree.need}`}</Text>
        </View>
        <Bar pct={tree.mama / tree.need} color={colors.gold} h={6} />
        <Text style={styles.soft12} numberOfLines={1}>
          {line}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 20, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingBottom: 12 },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, letterSpacing: 0.4, textTransform: "uppercase" },
  count: { fontFamily: fonts.display, fontSize: 26, lineHeight: 26, color: colors.cream },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { flexShrink: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream },
  frac: { fontFamily: fonts.display, fontSize: 17, color: colors.cream },
  check: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.mint, alignItems: "center", justifyContent: "center" },
  star: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 6,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.gold,
  },
  muted12: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  soft11: { fontFamily: fonts.body, fontSize: 11, color: colors.soft },
  soft12: { fontFamily: fonts.body, fontSize: 12, color: colors.soft },
  soft13: { fontFamily: fonts.body, fontSize: 13, color: colors.soft },
  tree: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  treeKicker: { flexShrink: 1, fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 1.5, textTransform: "uppercase", color: colors.muted },
  treeFrac: { fontFamily: fonts.display, fontSize: 16, color: colors.cream },
});
