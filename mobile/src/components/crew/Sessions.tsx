/**
 * Sessions
 *
 * One game night of the crew, built to the design (CrewSessions): a row of
 * night chips (weekday + day, the picked one filled) with a calendar button
 * for all nights; the night's title with games and players and a share
 * button; the MVP card; four awards (climber, mama king, iron liver, duo);
 * "Elo tonight" as a bar per player (red left, mint right); the night's
 * games; "Everyone tonight" with W–L and mamas; and "Share this night".
 * Shows `night` (from the feed) or else the latest. Built from crew
 * insights; the games come from the feed when it's loaded.
 */
import { intlLocale } from "@/lib/i18n";
import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { apiUrl } from "@/api/client";
import type { FeedGame, SessionInsight } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { PressableScale, Txt } from "@/components/ui";
import { EmptyState } from "@/components/EmptyState";
import { colors, fonts, goldA } from "@/theme";

const UP_BG = colors.upBg;
const DOWN_BG = colors.downBg;
const AV = ["#5b7cfa", "#d0628a", "#c98a1e", "#3f9e8c", "#8a63d2", "#cf7b4a", "#4a8fd0", "#7a8f3a", "#b0567a", "#5f9a6a", "#9a6a4a", "#4f6fae"];
const avColor = (n: string) => AV[[...n].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % AV.length];
const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const monthOf = (night: string) => night.slice(0, 7);
/** The game night a time belongs to (before 06:00 counts for the evening before). */
const nightOf = (iso: string) => new Date(new Date(iso).getTime() - 6 * 3600e3).toISOString().slice(0, 10);

function Ico({ children, color, size = 16 }: { children: React.ReactNode; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}
const ShareIcon = ({ color }: { color: string }) => (
  <Ico color={color}>
    <Path d="M12 15V4M8 8l4-4 4 4" />
    <Path d="M5 13v6h14v-6" />
  </Ico>
);

export function Sessions({
  sessions,
  night,
  onPick,
  crewId,
  crewName,
  games = [],
  gains = {},
}: {
  sessions: SessionInsight[];
  night: string | null;
  onPick: (night: string) => void;
  crewId: string;
  crewName: string;
  /** The crew's recent games (feed), to list the night's games. */
  games?: FeedGame[];
  /** Elo the winners gained per game id, when the feed knows it. */
  gains?: Record<string, number>;
}) {
  const { t, locale } = useT();
  const S = t.sessions2;
  const lang = intlLocale(locale);
  const s = sessions.find((x) => x.night === night) ?? sessions[0];
  if (!s)
    // Design: EmptySessions.
    return (
      <EmptyState
        icon={
          <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Rect x={3} y={5} width={18} height={16} rx={3} />
            <Path d="M3 10h18M8 3v4M16 3v4" />
          </Svg>
        }
        title={t.empty2.sessTitle}
        body={t.empty2.sessBody}
        cta={t.empty2.logGame}
        onCta={() => router.navigate("/log")}
      />
    );

  const d = (n: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...o, timeZone: "UTC" }).format(new Date(`${n}T12:00:00Z`));
  const title = d(s.night, { weekday: "long", day: "numeric", month: "short" }).replace(/^\w/, (x) => x.toUpperCase());
  const share = () => void Share.share({ message: `${crewName} · ${title}\n${apiUrl(`/crews/${crewId}/sessions?night=${s.night}`)}` });
  const mvpLine = s.mvp ? s.lines.find((l) => l.userId === s.mvp!.userId) : undefined;
  const climber = [...s.movers].sort((a, b) => b.delta - a.delta)[0];
  const maxAbs = Math.max(1, ...s.movers.map((m) => Math.abs(m.delta)));
  const nightGames = games.filter((g) => nightOf(g.playedAt) === s.night).sort((a, b) => a.playedAt.localeCompare(b.playedAt));
  const time = (iso: string) => new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const names = (g: FeedGame, won: boolean) =>
    g.teams
      .filter((x) => (won ? x.finalRank === 1 : x.finalRank !== 1))
      .flatMap((x) => x.playerNames)
      .map(first)
      .join(" & ");

  const awards: { key: string; label: string; who: string; big: string; what: string; color: string; bg: string; icon: React.ReactNode }[] = [];
  if (climber && climber.delta > 0)
    awards.push({ key: "climb", label: S.climber, who: first(climber.name), big: `+${climber.delta}`, what: S.eloWord, color: colors.mint, bg: UP_BG, icon: <Path d="M4 16.5 9.5 11l3.5 3.5L20 7.5M15 7.5h5v5" /> });
  if (s.mamaKings)
    awards.push({
      key: "mama",
      label: S.mamaKing,
      who: s.mamaKings.names.map(first).join(" & "),
      big: String(s.mamaKings.count),
      what: S.mamasWord,
      color: colors.red,
      bg: DOWN_BG,
      icon: (
        <>
          <Circle cx={12} cy={12} r={8} />
          <Circle cx={12} cy={12} r={3.2} />
        </>
      ),
    });
  if (s.ironLiver)
    awards.push({
      key: "liver",
      label: S.iron,
      who: first(s.ironLiver.name),
      big: String(s.ironLiver.games),
      what: format(S.ofGames, { n: s.games }),
      color: colors.gold,
      bg: goldA(0.1),
      icon: <Path d="M12 3 5 5.8v5.4c0 4.4 2.9 8.1 7 9.8 4.1-1.7 7-5.4 7-9.8V5.8L12 3ZM9 12l2.2 2.2L15.5 10" />,
    });
  if (s.duoOfNight)
    awards.push({
      key: "duo",
      label: S.duo,
      who: s.duoOfNight.names,
      big: `${s.duoOfNight.wins}–${s.duoOfNight.losses}`,
      what: S.together,
      color: colors.cream,
      bg: colors.chip,
      icon: <Path d="M9 5.3a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4ZM3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M16 5.3a3.2 3.2 0 0 1 0 6.2M18.2 14.8c1.6.7 2.6 2.2 2.8 4.7" />,
    });

  const recent = sessions.slice(0, 12);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6 }} accessibilityRole="tablist">
          {recent.map((x) => {
            const on = x.night === s.night;
            return (
              <PressableScale
                key={x.night}
                onPress={() => onPick(x.night)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.dayChip, on && { backgroundColor: colors.gold, borderColor: colors.gold }]}
              >
                <Text style={[styles.dayWd, { color: on ? colors.ink : colors.muted }]}>{d(x.night, { weekday: "short" }).replace(".", "")}</Text>
                <Text style={[styles.dayNum, { color: on ? colors.ink : colors.cream }]}>{d(x.night, { day: "numeric" })}</Text>
                <View style={[styles.dayDot, { backgroundColor: on ? colors.ink : colors.gold }]} />
              </PressableScale>
            );
          })}
        </ScrollView>
        <Calendar nights={sessions.map((x) => ({ night: x.night, games: x.games }))} selected={s.night} lang={lang} onPick={onPick} />
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ gap: 6, flex: 1 }}>
          <Text style={styles.h2}>{title}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <View style={styles.chip}>
              <Ico color={colors.muted} size={14}>
                <Circle cx={12} cy={12} r={8.5} />
                <Path d="M12 7.5v9M7.5 12h9" />
              </Ico>
              <Text style={styles.chipText}>{format(S.gamesN, { n: s.games })}</Text>
            </View>
            <View style={styles.chip}>
              <Ico color={colors.muted} size={14}>
                <Circle cx={9} cy={8.5} r={3.2} />
                <Path d="M3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M16 5.3a3.2 3.2 0 0 1 0 6.2M18.2 14.8c1.6.7 2.6 2.2 2.8 4.7" />
              </Ico>
              <Text style={styles.chipText}>{format(S.playersN, { n: s.players })}</Text>
            </View>
          </View>
        </View>
        <PressableScale onPress={share} accessibilityRole="button" accessibilityLabel={S.shareNight} style={styles.round}>
          <ShareIcon color={colors.cream} />
        </PressableScale>
      </View>

      {s.mvp && (
        <PressableScale onPress={() => router.push({ pathname: "/player/[id]", params: { id: s.mvp!.userId } })} accessibilityRole="button" style={styles.mvp}>
          <View style={[styles.mvpAv, { backgroundColor: avColor(s.mvp.name) }]}>
            <Text style={styles.mvpInit}>
              {s.mvp.name
                .split(/\s+/)
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Ico color={colors.gold} size={13}>
                <Path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8" />
              </Ico>
              <Text style={styles.mvpKicker}>{S.mvpNight}</Text>
            </View>
            <Text style={styles.mvpName}>{first(s.mvp.name)}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.soft }}>{format(s.mvp.wins === 1 ? S.mvpSubOne : S.mvpSub, { w: s.mvp.wins, g: mvpLine?.games ?? s.mvp.wins })}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.mvpElo}>{`${s.mvp.eloDelta >= 0 ? "+" : "−"}${Math.abs(s.mvp.eloDelta)}`}</Text>
            <Text style={styles.muted}>{S.eloWord}</Text>
          </View>
        </PressableScale>
      )}

      {awards.length > 0 && (
        <View style={styles.awards}>
          {awards.map((w) => (
            <View key={w.key} style={styles.award}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={[styles.awardIcon, { backgroundColor: w.bg }]}>
                  <Ico color={w.color}>{w.icon}</Ico>
                </View>
                <Text style={styles.muted}>{w.label}</Text>
              </View>
              <Text numberOfLines={1} style={styles.awardWho}>
                {w.who}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                <Text style={[styles.awardBig, { color: w.color }]}>{w.big}</Text>
                <Text style={styles.muted}>{w.what}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {s.movers.length > 0 && (
        <View style={styles.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={[styles.awardIcon, { backgroundColor: UP_BG }]}>
              <Ico color={colors.mint}>
                <Path d="M4 16.5 9.5 11l3.5 3.5L20 7.5M15 7.5h5v5" />
              </Ico>
            </View>
            <Text style={styles.cardTitle}>{S.eloTonight}</Text>
          </View>
          {[...s.movers]
            .sort((a, b) => b.delta - a.delta)
            .map((m) => (
              <View key={m.userId} style={styles.moverRow}>
                <Text numberOfLines={1} style={styles.moverName}>
                  {first(m.name)}
                </Text>
                <View style={{ flex: 1, alignItems: "flex-end", paddingRight: 2 }}>
                  {m.delta < 0 && <View style={[styles.bar, { width: `${(Math.abs(m.delta) / maxAbs) * 100}%`, backgroundColor: colors.red, borderTopLeftRadius: 5, borderBottomLeftRadius: 5 }]} />}
                </View>
                <View style={{ flex: 1, alignItems: "flex-start", paddingLeft: 2, borderLeftWidth: 1, borderLeftColor: colors.lineStrong }}>
                  {m.delta > 0 && <View style={[styles.bar, { width: `${(m.delta / maxAbs) * 100}%`, backgroundColor: colors.mint, borderTopRightRadius: 5, borderBottomRightRadius: 5 }]} />}
                </View>
                <Text style={[styles.moverD, { color: m.delta >= 0 ? colors.mint : colors.red }]}>{`${m.delta >= 0 ? "+" : "−"}${Math.abs(m.delta)}`}</Text>
              </View>
            ))}
        </View>
      )}

      {nightGames.length > 0 && (
        <View style={[styles.card, { gap: 0, paddingVertical: 4 }]}>
          {nightGames.map((g, i) => (
            <Pressable
              key={g.id}
              onPress={() => router.push({ pathname: "/game/[id]", params: { id: g.id } })}
              style={[styles.gameRow, i < nightGames.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.line }]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream }}>
                  {names(g, true)}
                </Text>
                <Text numberOfLines={1} style={styles.muted}>
                  {format(S.against, { b: names(g, false) })}
                </Text>
              </View>
              <Text style={styles.muted}>{time(g.playedAt)}</Text>
              {gains[g.id] !== undefined && (
                <View style={styles.gain}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.mint }}>{`+${gains[g.id]}`}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      )}

      <View style={{ gap: 4 }}>
        <Text style={[styles.h2, { paddingVertical: 6 }]}>{S.everyone}</Text>
        {s.lines.map((l, i) => (
          <Pressable
            key={l.userId}
            onPress={() => router.push({ pathname: "/player/[id]", params: { id: l.userId } })}
            style={[styles.line, { backgroundColor: i % 2 === 0 ? colors.deep : "transparent" }]}
          >
            <Text style={{ flex: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: colors.cream }}>{first(l.name)}</Text>
            {l.mama > 0 && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.red} strokeWidth={2.2}>
                  <Circle cx={12} cy={12} r={8} />
                  <Circle cx={12} cy={12} r={3.2} />
                </Svg>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: colors.red }}>{l.mama}</Text>
              </View>
            )}
            <Text style={styles.wl}>{`${l.wins}–${l.games - l.wins}`}</Text>
          </Pressable>
        ))}
      </View>

      <PressableScale onPress={share} accessibilityRole="button" style={styles.shareBtn}>
        <ShareIcon color={colors.cream} />
        <Text style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream }}>{S.shareNight}</Text>
      </PressableScale>
    </View>
  );
}

/** The calendar button + month grid of game nights (website's SessionCalendar). */
function Calendar({ nights, selected, lang, onPick }: { nights: { night: string; games: number }[]; selected: string; lang: string; onPick: (n: string) => void }) {
  const { t } = useT();
  const months = useMemo(() => [...new Set(nights.map((n) => monthOf(n.night)))].sort(), [nights]);
  const byDay = useMemo(() => new Map(nights.map((n) => [n.night, n.games])), [nights]);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? monthOf(selected);

  const [y, m] = month.split("-").map(Number);
  const firstDay = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (firstDay.getUTCDay() + 6) % 7;
  const monthName = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(firstDay);
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))).slice(0, 2));
  const played = nights.filter((n) => monthOf(n.night) === month).length;
  const at = months.indexOf(month);
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  return (
    <>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={t.sessions2.allNights}
        accessibilityState={{ expanded: open }}
        style={[styles.calBtn, open && { borderColor: colors.gold, backgroundColor: goldA(0.1) }]}
      >
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={open ? colors.gold : colors.soft} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Rect x={3.5} y={5} width={17} height={15.5} rx={3} />
          <Path d="M3.5 10h17M8 3v4M16 3v4" />
        </Svg>
      </Pressable>
      {open && (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.calBackdrop} onPress={() => setOpen(false)} accessibilityLabel={t.common.close} />
          <View style={styles.calWrap} pointerEvents="box-none">
        <View style={styles.cal}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable disabled={at <= 0} onPress={() => setPicked(months[at - 1])} accessibilityLabel={t.sessions.calendarPrev} style={[styles.calNav, at <= 0 && { opacity: 0.3 }]}>
              <Text style={styles.calNavText}>‹</Text>
            </Pressable>
            <Text style={styles.calMonth}>{monthName}</Text>
            <Pressable
              disabled={at < 0 || at >= months.length - 1}
              onPress={() => setPicked(months[at + 1])}
              accessibilityLabel={t.sessions.calendarNext}
              style={[styles.calNav, (at < 0 || at >= months.length - 1) && { opacity: 0.3 }]}
            >
              <Text style={styles.calNavText}>›</Text>
            </Pressable>
          </View>
          <View style={styles.week}>
            {weekdays.map((d) => (
              <Text key={d} style={styles.weekday}>
                {d}
              </Text>
            ))}
          </View>
          <View style={styles.grid}>
            {cells.map((day, i) => {
              if (day === null) return <View key={`l${i}`} style={styles.cell} />;
              const n = `${month}-${String(day).padStart(2, "0")}`;
              const games = byDay.get(n);
              const isPicked = n === selected;
              if (!games)
                return (
                  <View key={n} style={styles.cell}>
                    <Text style={[styles.dayText, { color: colors.dimmer }]}>{day}</Text>
                  </View>
                );
              return (
                <Pressable
                  key={n}
                  onPress={() => {
                    onPick(n);
                    setOpen(false);
                  }}
                  accessibilityLabel={`${day} ${monthName}, ${format(t.sessions.calendarGames, { n: games })}`}
                  style={styles.cell}
                >
                  <View style={[styles.dayPill, isPicked && { backgroundColor: colors.gold }]}>
                    <Text style={[styles.dayText, { color: isPicked ? colors.ink : colors.cream }]}>{day}</Text>
                    <View style={[styles.dot, { backgroundColor: isPicked ? colors.ink : colors.gold }]} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Txt style={[styles.muted, { textAlign: "center" }]}>{format(t.sessions.calendarCount, { n: played, month: monthName })}</Txt>
        </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  muted: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  h2: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.cream },
  dayChip: { width: 52, height: 62, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center", gap: 2 },
  dayWd: { fontFamily: fonts.bodySemi, fontSize: 12 },
  dayNum: { fontFamily: fonts.display, fontSize: 20, lineHeight: 22 },
  dayDot: { width: 4, height: 4, borderRadius: 2 },
  calBtn: { width: 44, height: 62, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  chip: { height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { fontFamily: fonts.body, fontSize: 13, color: colors.soft },
  round: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, alignItems: "center", justifyContent: "center" },
  mvp: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, backgroundColor: goldA(0.1), borderWidth: 1, borderColor: colors.gold, overflow: "hidden" },
  mvpAv: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: colors.gold },
  mvpInit: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.cream },
  mvpKicker: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.gold },
  mvpName: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, textTransform: "uppercase", color: colors.cream },
  mvpElo: { fontFamily: fonts.display, fontSize: 26, color: colors.mint },
  awards: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  award: { width: "48.5%", gap: 10, padding: 14, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  awardIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  awardWho: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  awardBig: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26 },
  card: { gap: 10, padding: 14, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  cardTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  moverRow: { flexDirection: "row", alignItems: "center", height: 28 },
  moverName: { width: 80, fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  bar: { height: 10 },
  moverD: { width: 40, textAlign: "right", fontFamily: fonts.bodyBold, fontSize: 13 },
  gameRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56 },
  gain: { height: 22, paddingHorizontal: 7, borderRadius: 7, backgroundColor: UP_BG, justifyContent: "center" },
  line: { flexDirection: "row", alignItems: "center", gap: 10, height: 46, paddingHorizontal: 12, borderRadius: 12 },
  wl: { width: 42, textAlign: "right", fontFamily: fonts.display, fontSize: 17, color: colors.cream },
  shareBtn: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  calBackdrop: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  calWrap: { flex: 1, justifyContent: "center", paddingHorizontal: 16 },
  cal: { gap: 8, padding: 12, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  calNav: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  calNavText: { fontSize: 22, color: colors.muted },
  calMonth: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 1.4, textTransform: "uppercase", color: colors.cream },
  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontFamily: fonts.headSemi, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: "center", justifyContent: "center" },
  dayPill: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", gap: 2 },
  dayText: { fontFamily: fonts.display, fontSize: 16, lineHeight: 18 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
