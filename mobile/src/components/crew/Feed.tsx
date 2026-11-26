/**
 * Feed
 *
 * The crew feed, one night at a time like the website: the night's
 * highlight on top (new end-of-year badge, upset, broken streak, new crew
 * record or the MVP) with quick reactions and the comment count, then one
 * card with every game of that night (winners first, Elo gained, mamas,
 * reactions; 3 shown, "show more" for the rest). Under the latest night a
 * "This week" card with who climbed or dropped. Older nights fold into one
 * line each. A game opens the game screen; a night header, the MVP
 * highlight or an older night opens that night in Sessions (`onNight`).
 *
 * Data: GET /api/v1/crews/{crewId}/feed (nights, older, movers), reactions
 *       via POST /api/v1/games/{id}/reactions.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { api } from "@/api/client";
import type { CrewFeed, FeedHighlight, FeedNight, Reaction, ReactionTally, RecordKind } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { Kicker, MoveChip, Txt } from "@/components/ui";
import { colors, fonts } from "@/theme";

const GLYPH: Record<Reaction, string> = { fire: "🔥", laugh: "😂", beer: "🍺", skull: "💀" };
/** Games shown per night before "show more". */
const FIRST_GAMES = 3;

export function Feed({ data, onNight }: { data: CrewFeed; onNight: (night: string) => void }) {
  const { t, locale } = useT();
  const dayFmt = new Intl.DateTimeFormat(locale === "nl" ? "nl-BE" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const label = (night: string) => dayFmt.format(new Date(`${night}T12:00:00Z`)).toUpperCase();

  if (data.nights.length === 0) return <Txt style={{ color: colors.muted, paddingVertical: 12 }}>{t.feed.empty}</Txt>;

  return (
    <View style={{ gap: 12 }}>
      {data.nights.map((n, i) => (
        <View key={n.night} style={{ gap: 12, marginTop: i > 0 ? 8 : 0 }}>
          <Kicker>{label(n.night)}</Kicker>
          {n.highlight && <HighlightCard hl={n.highlight} onNight={() => onNight(n.night)} />}
          {(n.games.length > 0 || n.session) && <NightCard n={n} onNight={() => onNight(n.night)} />}
          {i === 0 && data.movers.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t.feed.week}</Text>
              {data.movers.map((p) => (
                <Pressable
                  key={p.userId}
                  onPress={() => router.push({ pathname: "/player/[id]", params: { id: p.userId } })}
                  style={({ pressed }) => [styles.mover, pressed && { opacity: 0.7 }]}
                >
                  <Txt v="bodySemi" style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>
                    {p.name}
                  </Txt>
                  <Txt style={styles.muted}>{format(t.feed.climbedSub, { from: p.from, to: p.to })}</Txt>
                  <MoveChip move={p.move} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ))}

      {data.older.map((o) => (
        <Pressable key={o.night} onPress={() => onNight(o.night)} style={({ pressed }) => [styles.older, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={styles.olderTitle} numberOfLines={1}>
              {label(o.night)}
            </Text>
            <Txt style={styles.muted} numberOfLines={1}>
              {o.session?.mvp
                ? format(t.feed.olderMeta, { g: o.session.games, name: o.session.mvp.name })
                : o.session
                  ? format(t.feed.nightMeta, { g: o.session.games, p: o.session.players })
                  : ""}
            </Txt>
          </View>
          <Txt style={styles.chev}>›</Txt>
        </Pressable>
      ))}
    </View>
  );
}

function HighlightCard({ hl, onNight }: { hl: FeedHighlight; onNight: () => void }) {
  const { t } = useT();
  const F = t.feed;
  const recordTitle: Record<RecordKind, string> = { streak: F.recStreak, mamaGame: F.recMamaGame, mamaLeader: F.recMamaLeader, kruipLeader: F.recKruipLeader };
  const badgeName = (k: string) => (t.xbadge as Record<string, string>)[k] ?? k;
  const tag = { badge: t.xbadge.feedTag, upset: F.hlUpset, streak: F.hlStreak, record: F.hlRecord, mvp: F.hlMvp }[hl.kind];
  const title =
    hl.kind === "badge"
      ? badgeName(hl.badge)
      : hl.kind === "upset" || hl.kind === "streak"
        ? hl.winners
        : hl.kind === "record"
          ? (hl.record.name ?? t.more.player)
          : hl.name;
  const sub =
    hl.kind === "badge"
      ? `${hl.players} · ${t.xbadge.feedSub}`
      : hl.kind === "upset"
        ? `${F.hlUpsetSub} · ${format(F.against, { b: hl.losers })}`
        : hl.kind === "streak"
          ? format(F.hlStreakSub, { name: hl.broken, n: hl.n })
          : hl.kind === "record"
            ? `${format(recordTitle[hl.record.kind], { name: hl.record.name ?? t.more.player, n: hl.record.value })} · ${
                hl.record.previous > 0 ? format(F.recPrev, { name: hl.record.previousName ?? t.more.player, n: hl.record.previous }) : F.recPrevNone
              }`
            : format(F.hlMvpSub, { w: hl.wins, d: `${hl.eloDelta >= 0 ? "▲" : "▼"}${Math.abs(hl.eloDelta)}` });
  const gain = hl.kind === "upset" || hl.kind === "streak" ? hl.gain : 0;
  const open = () => (hl.gameId ? router.push({ pathname: "/game/[id]", params: { id: hl.gameId } }) : onNight());

  return (
    <View style={styles.highlight}>
      <Pressable onPress={open} style={({ pressed }) => [{ gap: 8 }, pressed && { opacity: 0.8 }]}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>{tag}</Text>
        </View>
        <Text style={styles.hlTitle}>{title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Txt style={{ flex: 1, fontSize: 14, color: colors.soft }}>{sub}</Txt>
          {gain > 0 && <Text style={styles.gainBig}>{format(F.eloGain, { n: gain })}</Text>}
        </View>
      </Pressable>
      {hl.gameId && hl.reactions && (
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <QuickReactions gameId={hl.gameId} initial={hl.reactions} />
          <Pressable onPress={open} style={[styles.pill, { marginLeft: "auto" }]}>
            <Text style={styles.pillText}>{format(F.comments, { n: hl.commentCount ?? 0 })}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function QuickReactions({ gameId, initial }: { gameId: string; initial: ReactionTally[] }) {
  const [tally, setTally] = useState(initial);
  async function toggle(reaction: Reaction) {
    setTally((all) => all.map((r) => (r.reaction === reaction ? { ...r, reactedByMe: !r.reactedByMe, count: r.count + (r.reactedByMe ? -1 : 1) } : r)));
    const res = await api<{ reactions: ReactionTally[] }>(`/games/${gameId}/reactions`, { method: "POST", body: { reaction } }).catch(() => null);
    setTally(res ? res.reactions : initial);
  }
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {tally.map((r) => (
        <Pressable
          key={r.reaction}
          onPress={() => void toggle(r.reaction)}
          accessibilityState={{ selected: r.reactedByMe }}
          style={[styles.pill, r.reactedByMe && styles.pillOn]}
        >
          <Text style={[styles.pillText, r.reactedByMe && { color: colors.gold }]}>{`${GLYPH[r.reaction]} ${r.count}`}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function NightCard({ n, onNight }: { n: FeedNight; onNight: () => void }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const shown = all ? n.games : n.games.slice(0, FIRST_GAMES);
  return (
    <View style={styles.night}>
      <Pressable onPress={onNight} style={({ pressed }) => [styles.nightHead, pressed && { opacity: 0.8 }]}>
        <Text style={styles.cardTitle}>{format(t.feed.nightMeta, { g: n.session?.games ?? n.games.length, p: n.session?.players ?? 0 })}</Text>
        {n.session?.mvp && (
          <View style={styles.mvp}>
            <Text style={styles.mvpText}>{format(t.feed.mvpChip, { name: n.session.mvp.name, w: n.session.mvp.wins })}</Text>
          </View>
        )}
      </Pressable>
      {shown.map((g) => {
        const reacted = g.reactions.filter((r) => r.count > 0);
        return (
          <Pressable
            key={g.id}
            onPress={() => router.push({ pathname: "/game/[id]", params: { id: g.id } })}
            style={({ pressed }) => [styles.game, pressed && { opacity: 0.7 }]}
          >
            <Text style={{ fontSize: 15 }}>🏆</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 15 }} numberOfLines={1}>
                {g.winners}
              </Txt>
              <Txt style={styles.muted} numberOfLines={1}>
                {format(t.feed.against, { b: g.losers })}
                {g.mama > 0 ? ` · ${format(t.feed.mamaN, { n: g.mama })}` : ""}
              </Txt>
            </View>
            {reacted.slice(0, 2).map((r) => (
              <Text key={r.reaction} style={[styles.react, r.reactedByMe && { color: colors.gold }]}>{`${GLYPH[r.reaction]}${r.count}`}</Text>
            ))}
            {g.gain > 0 && <Text style={styles.gain}>{`+${g.gain}`}</Text>}
          </Pressable>
        );
      })}
      {!all && n.games.length > FIRST_GAMES && (
        <Pressable onPress={() => setAll(true)} style={styles.more}>
          <Text style={styles.moreText}>{format(t.feed.moreGames, { n: n.games.length - FIRST_GAMES })}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { fontSize: 12, color: colors.muted },
  chev: { color: colors.muted, fontSize: 20 },
  card: { gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  cardTitle: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 1.4, textTransform: "uppercase", color: colors.cream },
  mover: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 },
  older: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  olderTitle: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 0.9, color: colors.cream },
  highlight: { gap: 12, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.gold, backgroundColor: "rgba(255,182,39,0.08)" },
  tag: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.gold },
  tagText: { fontFamily: fonts.display, fontSize: 13, letterSpacing: 1.3, textTransform: "uppercase", color: colors.ink },
  hlTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, textTransform: "uppercase", color: colors.cream },
  gainBig: { fontFamily: fonts.display, fontSize: 20, color: colors.mint },
  pill: { height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center" },
  pillOn: { borderColor: colors.gold, backgroundColor: "rgba(255,182,39,0.14)" },
  pillText: { fontFamily: fonts.headBold, fontSize: 14, color: colors.soft },
  night: { borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  nightHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  mvp: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(255,182,39,0.14)" },
  mvpText: { fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 0.8, textTransform: "uppercase", color: colors.gold },
  game: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(243,241,234,0.05)" },
  react: { fontFamily: fonts.headBold, fontSize: 12, color: colors.soft },
  gain: { width: 38, textAlign: "right", fontFamily: fonts.display, fontSize: 17, color: colors.mint },
  more: { height: 48, alignItems: "center", justifyContent: "center" },
  moreText: { fontFamily: fonts.headBold, fontSize: 14, letterSpacing: 1.4, textTransform: "uppercase", color: colors.gold },
});
