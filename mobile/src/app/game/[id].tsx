/**
 * Game screen — Route: /game/[id]
 *
 * One game, built to the design (GameDetail): header with "Game", the
 * date, time and crew and (logger, crew owner, admin) an edit button; the
 * mat photo (tap to open it full screen) or the dashed "Add a photo" tile;
 * the result: "Won" with the winners' mamas and each player's Elo change,
 * then "Lost" (or places on an 8-mat); a card with "Played on the mat"
 * (rounds), the night it belongs to (opens Sessions) and who logged it;
 * and "Manage" with "Delete game" behind a confirmation sheet. The
 * pencil opens EditGame (winner, mamas, crawl).
 *
 * Data: GET/PATCH/DELETE /api/v1/games/{id}, POST …/photo; the crew (GET
 *       /api/v1/crews/{crewId}) for the night's number of games.
 */
import { intlLocale } from "@/lib/i18n";
import { useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import Animated, { SlideInDown } from "react-native-reanimated";
import { api, apiUrl, authHeaders } from "@/api/client";
import type { CrewDetail, GameDetail } from "@/api/types";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { CenterState, ErrorState, PressableScale } from "@/components/ui";
import { PhotoButton } from "@/components/game/PhotoButton";
import { Celebration } from "@/components/beta/Celebration";
import { EditGame } from "@/components/game/EditGame";
import { colors, fonts } from "@/theme";

const initials = (n: string | null) =>
  (n ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase() || "?";
const nightOf = (iso: string) => new Date(new Date(iso).getTime() - 6 * 3600e3).toISOString().slice(0, 10);

function Chevron() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="m9 6 6 6-6 6" />
    </Svg>
  );
}

function Round({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={2} style={styles.round}>
      {children}
    </PressableScale>
  );
}

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useT();
  const G = t.game3;
  const { invalidate, version } = useCrew();
  const q = useQuery<GameDetail>(`/games/${id}`, version);
  const crewId = q.data?.game.crew?.id;
  const crewQ = useQuery<CrewDetail>(crewId ? `/crews/${crewId}` : null, version);
  const [photoPath, setPhotoPath] = useState<string | null | undefined>(undefined);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fullPhoto, setFullPhoto] = useState(false);
  const [editing, setEditing] = useState(false);

  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) return <CenterState />;

  const { game } = q.data;
  const lang = intlLocale(locale);
  const shownPhoto = photoPath === undefined ? game.photoPath : photoPath;
  const multi = game.teams.length > 2;
  const ORD = [t.more.ord1, t.more.ord2, t.more.ord3, t.more.ord4];
  const date = new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short" }).format(new Date(game.playedAt)).replace(/\./g, "").replace(",", "");
  const time = new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit" }).format(new Date(game.playedAt));
  const nPlayers = game.teams.reduce((k, tm) => k + tm.players.length, 0);
  const night = nightOf(game.playedAt);
  const session = crewQ.data?.insights.sessions.find((s) => s.night === night);
  const nightLabel = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${night}T12:00:00Z`)).replace(".", "");

  async function remove() {
    setDeleting(true);
    try {
      await api(`/games/${game.id}`, { method: "DELETE" });
      invalidate();
      router.back();
    } catch {
      setDeleting(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Celebration gameId={game.id} moments={q.data.celebration ?? []} />
      <View style={styles.header}>
        <Round label={t.common.back} onPress={() => router.back()}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <Path d="m15 5-7 7 7 7" />
          </Svg>
        </Round>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title}>{G.title}</Text>
          <Text numberOfLines={1} style={styles.sub}>
            {game.crew ? format(G.meta, { date, time, crew: game.crew.name }) : `${date} · ${time}`}
          </Text>
        </View>
        {game.canEdit && (
          <Round label={G.edit} onPress={() => setEditing(true)}>
            <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M4 20h4L19 9l-4-4L4 16v4Z" />
            </Svg>
          </Round>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.gold} />}>
        {shownPhoto ? (
          <Pressable onPress={() => setFullPhoto(true)} accessibilityRole="imagebutton" accessibilityLabel={G.openPhoto} style={styles.photo}>
            <Image source={{ uri: apiUrl(shownPhoto), headers: authHeaders() }} style={StyleSheet.absoluteFill} contentFit="cover" />
            <View style={styles.photoShade} />
            <View style={styles.photoOpen}>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
              </Svg>
            </View>
            <View style={styles.photoCaption}>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: "#ffffff" }}>{G.photoTitle}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 12, color: "rgba(255,255,255,0.8)" }}>{format(G.photoTime, { time })}</Text>
            </View>
          </Pressable>
        ) : (
          <PhotoButton gameId={game.id} hasPhoto={false} onUploaded={setPhotoPath} />
        )}

        <View style={styles.result}>
          {game.teams.map((tm, i) => {
            const won = tm.finalRank === 1;
            const mamas = tm.players.reduce((k, p) => k + p.shots.mama, 0);
            return (
              <View key={tm.id} style={{ gap: 4 }}>
                {i > 0 && <View style={styles.divider} />}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  {won && (
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
                      <Path d="M17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
                    </Svg>
                  )}
                  <Text style={[styles.teamLabel, won && { color: colors.gold }]}>
                    {multi && tm.finalRank ? format(G.place, { o: ORD[tm.finalRank - 1] }) : won ? G.won : G.lost}
                  </Text>
                  <View style={[styles.mamaPill, { backgroundColor: mamas > 0 ? colors.red : colors.chip }]}>
                    <Text style={[styles.mamaPillText, { color: mamas > 0 ? colors.surface : colors.muted }]}>{format(G.mamaN, { n: mamas })}</Text>
                  </View>
                </View>
                {tm.players.map((p) => (
                  <Pressable key={p.id} onPress={() => router.push({ pathname: "/player/[id]", params: { id: p.id } })} style={styles.playerRow}>
                    <View style={styles.av}>
                      <Text style={styles.avText}>{initials(p.name)}</Text>
                    </View>
                    <Text numberOfLines={1} style={styles.playerName}>
                      {p.name ?? "?"}
                    </Text>
                    {p.eloDelta !== null && (
                      <Text style={[styles.delta, { color: p.eloDelta >= 0 ? colors.mint : colors.red }]}>{`${p.eloDelta >= 0 ? "+" : "−"}${Math.abs(p.eloDelta)}`}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            );
          })}
        </View>

        <View style={styles.links}>
          {game.onMat && (
            <View style={[styles.linkRow, styles.linkLine]}>
              <View style={styles.linkIcon}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <Rect x={3} y={7} width={18} height={10} rx={2} />
                  <Path d="M7 7v10M17 7v10" />
                </Svg>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkTitle}>{G.onMat}</Text>
                <Text style={styles.linkSub}>{G.replay}</Text>
              </View>
              <Text style={styles.linkMeta}>{format(G.roundsN, { n: game.rounds })}</Text>
            </View>
          )}
          {game.crew && (
            <Pressable
              onPress={() => router.navigate({ pathname: "/crew", params: { section: "sessions", night, at: String(Date.now()) } })}
              accessibilityRole="button"
              style={[styles.linkRow, styles.linkLine]}
            >
              <View style={styles.linkIcon}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <Circle cx={12} cy={12} r={9} />
                  <Path d="M12 7v5l3 2" />
                </Svg>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkTitle}>{format(G.nightOf, { date: nightLabel })}</Text>
                <Text style={styles.linkSub}>{G.openSession}</Text>
              </View>
              {session && <Text style={styles.linkMeta}>{format(G.gamesN, { n: session.games })}</Text>}
              <Chevron />
            </Pressable>
          )}
          {game.loggedBy && (
            <View style={styles.linkRow}>
              <Text style={[styles.linkTitle, { flex: 1 }]}>{format(G.loggedBy, { name: game.loggedBy })}</Text>
            </View>
          )}
        </View>

        {game.canDelete && (
          <View style={{ gap: 8, marginTop: 8 }}>
            <Text style={styles.kicker}>{G.manage}</Text>
            <PressableScale onPress={() => setConfirm(true)} accessibilityRole="button" style={styles.manage}>
              <View style={styles.trash}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.red} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
                </Svg>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 16, color: colors.red }}>{G.delete}</Text>
                <Text style={styles.linkSub}>{format(G.deleteSub, { n: nPlayers })}</Text>
              </View>
              <Chevron />
            </PressableScale>
            <Text style={[styles.linkSub, { fontSize: 12, lineHeight: 17, paddingHorizontal: 4 }]}>{G.note}</Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={confirm} transparent animationType="fade" onRequestClose={() => setConfirm(false)}>
        <Pressable style={styles.backdrop} onPress={() => setConfirm(false)} accessibilityLabel={G.cancel} />
        <Animated.View entering={SlideInDown.duration(280)} style={styles.sheet}>
          <View style={styles.grab} />
          <Text style={styles.sheetTitle}>{G.confirmTitle}</Text>
          <Text style={styles.sheetBody}>{format(G.confirmBody, { n: nPlayers })}</Text>
          <PressableScale onPress={() => void remove()} disabled={deleting} accessibilityRole="button" style={[styles.sheetBtn, { backgroundColor: colors.red }, deleting && { opacity: 0.6 }]}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.surface }}>{G.delete}</Text>
          </PressableScale>
          <PressableScale onPress={() => setConfirm(false)} accessibilityRole="button" style={[styles.sheetBtn, { height: 46, borderWidth: 1, borderColor: colors.lineStrong }]}>
            <Text style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream }}>{G.cancel}</Text>
          </PressableScale>
        </Animated.View>
      </Modal>

      {editing && (
        <EditGame
          game={game}
          visible
          onClose={() => setEditing(false)}
          onSaved={() => {
            invalidate();
            void q.reload();
          }}
        />
      )}

      {shownPhoto && (
        <Modal visible={fullPhoto} animationType="fade" onRequestClose={() => setFullPhoto(false)}>
          <Pressable style={{ flex: 1, backgroundColor: "#000" }} onPress={() => setFullPhoto(false)} accessibilityLabel={t.common.close}>
            <Image source={{ uri: apiUrl(shownPhoto), headers: authHeaders() }} style={{ flex: 1 }} contentFit="contain" />
          </Pressable>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 40, gap: 12 },
  photo: { height: 200, borderRadius: 18, overflow: "hidden", backgroundColor: "#1c140d" },
  photoShade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 90, backgroundColor: "rgba(0,0,0,0.45)" },
  photoOpen: { position: "absolute", top: 10, right: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" },
  photoCaption: { position: "absolute", left: 14, right: 14, bottom: 12, gap: 2 },
  result: { gap: 4, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 6 },
  teamLabel: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  mamaPill: { height: 22, paddingHorizontal: 8, borderRadius: 11, justifyContent: "center" },
  mamaPillText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  av: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  avText: { fontFamily: fonts.display, fontSize: 14, color: colors.cream },
  playerName: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  delta: { fontFamily: fonts.display, fontSize: 18 },
  links: { paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line },
  linkRow: { minHeight: 54, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 12 },
  linkLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  linkIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  linkTitle: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.cream },
  linkSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  linkMeta: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  kicker: { fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 1.6, textTransform: "uppercase", color: colors.muted, paddingHorizontal: 4 },
  manage: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.raised },
  trash: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.downBg, alignItems: "center", justifyContent: "center" },
  backdrop: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 34, gap: 10, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.raised },
  grab: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.chip },
  sheetTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream, marginTop: 6, marginHorizontal: 4 },
  sheetBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft, marginHorizontal: 4, marginBottom: 6 },
  sheetBtn: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});

