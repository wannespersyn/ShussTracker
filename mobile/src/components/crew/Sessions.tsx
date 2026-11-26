/**
 * Sessions
 *
 * One game night of the crew, like the website's Sessions tab: a calendar
 * button (month grid with every night played; tap a night to show it), the
 * MVP card, awards (biggest climber, mama kings, iron liver, duo of the
 * night), Elo movers as bars, a share button and the per-player lines.
 * Shows `night` (from the feed) or else the latest. Built from crew
 * insights (no extra call).
 */
import { useMemo, useState } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { apiUrl } from "@/api/client";
import type { SessionInsight } from "@/api/types";
import { format, useT } from "@/lib/i18n";
import { Avatar, Button, Kicker, Txt } from "@/components/ui";
import { colors, fonts } from "@/theme";

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const monthOf = (night: string) => night.slice(0, 7);

export function Sessions({
  sessions,
  night,
  onPick,
  crewId,
  crewName,
}: {
  sessions: SessionInsight[];
  night: string | null;
  onPick: (night: string) => void;
  crewId: string;
  crewName: string;
}) {
  const { t, locale } = useT();
  const lang = locale === "nl" ? "nl-BE" : "en-GB";
  const s = sessions.find((x) => x.night === night) ?? sessions[0];

  if (!s) return <Txt style={{ color: colors.muted }}>{t.sessions.empty}</Txt>;

  const longFmt = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const dayTitle = longFmt.format(new Date(`${s.night}T12:00:00Z`)).replace(",", "").replace("Sept", "Sep");
  const climber = s.movers[0];
  const maxAbs = Math.max(1, ...s.movers.map((m) => Math.abs(m.delta)));
  const share = () =>
    void Share.share({ message: `${crewName} · ${dayTitle}\n${apiUrl(`/crews/${crewId}/sessions?night=${s.night}`)}` });

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.day} numberOfLines={1}>
            {dayTitle}
          </Text>
          <Txt style={styles.muted}>{format(t.sessions.meta, { g: s.games, p: s.players })}</Txt>
        </View>
        <Pressable onPress={share} accessibilityLabel={t.sessions.share} style={styles.round}>
          <Text style={{ color: colors.cream, fontSize: 16 }}>↗</Text>
        </Pressable>
      </View>

      <Calendar nights={sessions.map((x) => ({ night: x.night, games: x.games }))} selected={s.night} lang={lang} onPick={onPick} />

      {s.mvp && (
        <View style={styles.mvp}>
          <View style={styles.mvpBadge}>
            <Text style={styles.mvpInit}>{first(s.mvp.name).slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.mvpKicker}>{t.sessions.mvp}</Text>
            <Text style={styles.mvpName} numberOfLines={1}>
              {first(s.mvp.name)}
            </Text>
            <Text style={styles.mvpSub}>{format(t.sessions.mvpSub, { w: s.mvp.wins, d: `${s.mvp.eloDelta >= 0 ? "▲" : "▼"}${Math.abs(s.mvp.eloDelta)}` })}</Text>
          </View>
        </View>
      )}

      <View style={styles.awards}>
        {climber && climber.delta > 0 && (
          <Award k={t.sessions.climber} who={first(climber.name)} what={`▲${climber.delta} Elo · ${s.lines.find((l) => l.userId === climber.userId)?.wins ?? 0} wins`} tone={colors.mint} />
        )}
        {s.mamaKings && (
          <Award
            k={s.mamaKings.names.length > 1 ? t.sessions.mamaKings : t.sessions.mamaKing}
            who={s.mamaKings.names.map(first).join(" & ")}
            what={format(s.mamaKings.names.length > 1 ? t.sessions.mamaSub : t.sessions.mamaSubOne, { n: s.mamaKings.count })}
            tone={colors.red}
          />
        )}
        {s.ironLiver && <Award k={t.sessions.iron} who={first(s.ironLiver.name)} what={format(t.sessions.ironSub, { g: s.ironLiver.games, n: s.games })} tone={colors.cream} />}
        {s.duoOfNight && (
          <Award
            k={t.sessions.duo}
            who={s.duoOfNight.names.split(" & ").map(first).join(" & ")}
            what={format(t.sessions.duoSub, { w: s.duoOfNight.wins, l: s.duoOfNight.losses })}
            tone={colors.gold}
          />
        )}
      </View>

      {s.movers.length > 0 && (
        <View style={styles.panel}>
          <Kicker>{t.sessions.movers}</Kicker>
          {s.movers.map((m) => {
            const w = `${Math.round((Math.abs(m.delta) / maxAbs) * 100)}%` as const;
            return (
              <View key={m.userId} style={styles.moverRow}>
                <Txt v="bodySemi" style={{ width: 88, fontSize: 14 }} numberOfLines={1}>
                  {first(m.name)}
                </Txt>
                <View style={{ flex: 1, alignItems: "flex-end", paddingRight: 2 }}>
                  {m.delta < 0 && <View style={[styles.bar, { width: w, backgroundColor: colors.redPale, borderTopLeftRadius: 6, borderBottomLeftRadius: 6 }]} />}
                </View>
                <View style={{ flex: 1, alignItems: "flex-start", paddingLeft: 2, borderLeftWidth: 1, borderLeftColor: "#3a4144" }}>
                  {m.delta > 0 && <View style={[styles.bar, { width: w, backgroundColor: colors.mint, borderTopRightRadius: 6, borderBottomRightRadius: 6 }]} />}
                </View>
                <Text style={[styles.delta, { color: m.delta >= 0 ? colors.mint : colors.redPale }]}>{`${m.delta >= 0 ? "+" : "−"}${Math.abs(m.delta)}`}</Text>
              </View>
            );
          })}
        </View>
      )}

      <Button label={t.sessions.shareCta} onPress={share} />

      <View style={{ gap: 6, paddingTop: 6 }}>
        <Kicker>{t.sessions.lines}</Kicker>
        {s.lines.map((l) => (
          <Pressable
            key={l.userId}
            onPress={() => router.push({ pathname: "/player/[id]", params: { id: l.userId } })}
            style={({ pressed }) => [styles.line, pressed && { opacity: 0.7 }]}
          >
            <Avatar name={l.name} size={28} />
            <Txt v="bodySemi" style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>
              {first(l.name)}
            </Txt>
            <Text style={styles.wl}>{`${l.wins}–${l.games - l.wins}`}</Text>
            {l.mama > 0 && <Text style={styles.lineMama}>{`${l.mama} M`}</Text>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Award({ k, who, what, tone }: { k: string; who: string; what: string; tone: string }) {
  return (
    <View style={styles.award}>
      <Text style={styles.awardK}>{k}</Text>
      <Text style={[styles.awardWho, { color: tone }]} numberOfLines={1}>
        {who}
      </Text>
      <Txt style={{ fontSize: 12, color: colors.soft }}>{what}</Txt>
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
  const shortMonth = new Intl.DateTimeFormat(lang, { month: "short", timeZone: "UTC" }).format(firstDay).replace(".", "");
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))).slice(0, 2));
  const played = nights.filter((n) => monthOf(n.night) === month).length;
  const at = months.indexOf(month);
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Pressable
          onPress={() => setOpen((o) => !o)}
          accessibilityLabel={t.sessions.calendar}
          accessibilityState={{ expanded: open }}
          style={[styles.calBtn, open && { borderColor: colors.gold, backgroundColor: "rgba(255,182,39,0.14)" }]}
        >
          <Text style={{ fontSize: 15 }}>📅</Text>
          <Text style={[styles.calBtnText, open && { color: colors.gold }]}>{shortMonth}</Text>
        </Pressable>
        <Txt style={styles.muted}>{format(t.sessions.calendarCount, { n: played, month: monthName })}</Txt>
      </View>
      {open && (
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
                    <Text style={[styles.dayText, { color: "#5b6460" }]}>{day}</Text>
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
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 16 }}>
            <Txt style={styles.muted}>{`● ${t.sessions.calendarPlayed}`}</Txt>
            <Txt style={styles.muted}>{`⬤ ${t.sessions.calendarPicked}`}</Txt>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { fontSize: 12, color: colors.muted },
  day: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 0.9, textTransform: "uppercase", color: colors.cream },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineStrong },
  mvp: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 18, paddingVertical: 16, borderRadius: 20, backgroundColor: colors.gold },
  mvpBadge: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  mvpInit: { fontFamily: fonts.display, fontSize: 22, color: colors.gold },
  mvpKicker: { fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 2, textTransform: "uppercase", color: colors.ink },
  mvpName: { fontFamily: fonts.display, fontSize: 36, lineHeight: 38, textTransform: "uppercase", color: colors.ink },
  mvpSub: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.ink },
  awards: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  award: { width: "48.5%", gap: 2, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  awardK: { fontFamily: fonts.headSemi, fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", color: colors.muted },
  awardWho: { fontFamily: fonts.display, fontSize: 20, lineHeight: 22, textTransform: "uppercase" },
  panel: { gap: 6, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  moverRow: { flexDirection: "row", alignItems: "center", height: 26 },
  bar: { height: 12 },
  delta: { width: 40, textAlign: "right", fontFamily: fonts.headBold, fontSize: 16 },
  line: { flexDirection: "row", alignItems: "center", gap: 12, height: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  wl: { fontFamily: fonts.display, fontSize: 16, color: colors.cream },
  lineMama: { width: 44, textAlign: "right", fontFamily: fonts.headBold, fontSize: 14, color: colors.red },
  calBtn: { height: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.panel, flexDirection: "row", alignItems: "center", gap: 8 },
  calBtnText: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 1.2, textTransform: "uppercase", color: colors.cream },
  cal: { gap: 8, padding: 12, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  calNav: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  calNavText: { fontSize: 22, color: colors.muted },
  calMonth: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 1.4, textTransform: "uppercase", color: colors.cream },
  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontFamily: fonts.headSemi, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, height: 42, alignItems: "center", justifyContent: "center" },
  dayPill: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", gap: 2 },
  dayText: { fontFamily: fonts.display, fontSize: 16, lineHeight: 18 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
