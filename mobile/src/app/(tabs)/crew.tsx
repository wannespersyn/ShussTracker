/**
 * Crew tab — Route: /crew
 *
 * The selected crew, built to the design (Crew): the crew name as a
 * dropdown, a Pro badge and (owner) a gear to manage the crew; the tabs
 * Leaderboard, Feed, Sessions and Events. The board is
 * components/crew/Leaderboard.tsx (Christmas / All-time, players / duos,
 * sort menu, info sheets, invite and add guest); Events is
 * components/events/EventsTab.tsx. Under the leaderboard: the unclaimed
 * guests and (members) leave crew. Pull to refresh. Snow at the top in the
 * Christmas look.
 * ?section=board|feed|sessions|events (&at=<nonce>) opens that section (used by Home);
 * &crewId= switches to that crew first (used by the "joined your crew" push).
 *
 * Data: GET /api/v1/crews/{crewId}, GET /api/v1/crews/{crewId}/feed
 */
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { api, apiUrl } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import type { CrewDetail, CrewFeed } from "@/api/types";
import { ErrorState, PressableScale, Skeleton, Snow } from "@/components/ui";
import * as Clipboard from "expo-clipboard";
import { EventsTab } from "@/components/events/EventsTab";
import { Leaderboard } from "@/components/crew/Leaderboard";
import Svg, { Circle, Path } from "react-native-svg";
import { CrewSwitcher } from "@/components/CrewSwitcher";
import { NoCrew } from "@/components/crew/NoCrew";
import { Feed } from "@/components/crew/Feed";
import { Sessions } from "@/components/crew/Sessions";
import { LinkRow } from "@/components/Header";
import { useTourTarget } from "@/lib/tour";
import { colors, fonts, goldA, TAB_BAR_SPACE, creamA } from "@/theme";


export default function Crew() {
  const { t } = useT();
  const { me, refreshMe } = useAuth();
  const { crew, crews, version, invalidate, setCrewId } = useCrew();
  const [copied, setCopied] = useState(false);
  const tourSections = useTourTarget("crew");
  const tourTitle = useTourTarget("crewTitle");
  const params = useLocalSearchParams<{ section?: string; at?: string; night?: string; crewId?: string }>();
  const [section, setSection] = useState<"board" | "feed" | "sessions" | "events">("board");
  const [night, setNight] = useState<string | null>(null);
  // Home and the game screen link straight to a section (?section=sessions,
  // optionally &night=YYYY-MM-DD): adopt it once per link.
  const [seenSection, setSeenSection] = useState<string | undefined>(undefined);
  const link = params.section ? `${params.section}:${params.at ?? ""}:${params.crewId ?? ""}` : undefined;
  if (link !== seenSection) {
    setSeenSection(link);
    if (params.section === "board" || params.section === "feed" || params.section === "sessions" || params.section === "events") setSection(params.section);
    if (params.night) setNight(params.night);
  }
  // The crew lives in a provider: switch it after render, once per link (&crewId=).
  const crewLinkDone = useRef<string | undefined>(undefined);
  const wantCrew = params.crewId;
  useEffect(() => {
    if (!wantCrew || crewLinkDone.current === link) return;
    crewLinkDone.current = link;
    if (crews.some((c) => c.id === wantCrew)) setCrewId(wantCrew);
  }, [link, wantCrew, crews, setCrewId]);
  // Per crew, for this app session: Christmas vs all-time.
  const [allTimeBy, setAllTimeBy] = useState<Record<string, boolean>>({});
  const q = useQuery<CrewDetail>(crew ? `/crews/${crew.id}` : null, version);
  const feed = useQuery<CrewFeed>(crew && (section === "feed" || section === "sessions") ? `/crews/${crew.id}/feed?limit=40` : null, version);

  if (!crew) return <NoCrew />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data) {
    // Design: LoadingCrew.
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 14 }}>
          <Skeleton style={{ width: 160, height: 34 }} />
          <View style={{ flexDirection: "row", gap: 18 }}>
            <Skeleton style={{ width: 90, height: 14 }} />
            <Skeleton style={{ width: 50, height: 14 }} />
            <Skeleton style={{ width: 70, height: 14 }} />
          </View>
          <Skeleton style={{ width: "100%", height: 44, borderRadius: 14 }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Skeleton style={{ width: 150, height: 36, borderRadius: 18 }} />
            <Skeleton style={{ width: 90, height: 36, borderRadius: 18 }} />
          </View>
          <Skeleton style={{ width: "100%", height: 420, borderRadius: 18 }} />
        </View>
      </SafeAreaView>
    );
  }
  const code = q.data.crew.inviteCode;
  // Only you: no other members (fresh count from this crew, not the cached crew list), no guests and no games yet.
  const alone = q.data.crew.members <= 1 && q.data.guests.length === 0 && q.data.insights.totalGames === 0;
  // Crew name/switcher, Pro badge and (admins) the gear to crew settings — also on the empty state.
  const titleRow = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, zIndex: 4 }}>
      <View {...(alone ? tourTitle : {})} style={{ flex: 1, minWidth: 0, alignItems: "flex-start" }}>
        <CrewSwitcher variant="title" showSingle />
      </View>
      {q.data.crew.isPro && (
        <View style={styles.proBadge}>
          <Svg width={12} height={12} viewBox="0 0 24 24">
            <Path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill={colors.gold} />
          </Svg>
          <Text style={styles.proText}>{t.crew2.pro}</Text>
        </View>
      )}
      {q.data.crew.isAdmin && (
        <PressableScale
          onPress={() => router.push({ pathname: "/crews/[id]/manage", params: { id: crew.id } })}
          accessibilityRole="button"
          accessibilityLabel={t.crew2.manage}
          hitSlop={4}
          style={styles.gear}
        >
          <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <Circle cx={12} cy={12} r={3} />
            <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </Svg>
        </PressableScale>
      )}
    </View>
  );
  if (alone) {
    // Design: EmptyCrew — only you in this crew.
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <View style={{ paddingHorizontal: 20, paddingTop: 18 }}>{titleRow}</View>
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx={9} cy={8} r={3.5} />
              <Path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
              <Path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
            </Svg>
          </View>
          <Text style={styles.emptyTitle}>{t.crew2.onlyYou}</Text>
          <Text style={styles.emptyBody}>{t.crew2.onlyYouBody}</Text>
          {code && (
            <>
              <PressableScale
                onPress={() => {
                  void Clipboard.setStringAsync(code);
                  setCopied(true);
                }}
                accessibilityRole="button"
                style={styles.codeCard}
              >
                <Text style={styles.codeText} selectable>
                  {code}
                </Text>
                <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: colors.gold }}>{copied ? t.crew2.copied : t.crew2.copy}</Text>
              </PressableScale>
              <PressableScale onPress={() => invite(q.data!.crew.name, code)} accessibilityRole="button" style={styles.share}>
                <Text style={styles.shareText}>{t.crew2.shareLink}</Text>
              </PressableScale>
            </>
          )}
          <PressableScale
            onPress={() => router.push({ pathname: "/crews/[id]/add-guest", params: { id: crew.id } })}
            accessibilityRole="button"
            style={styles.ghost}
          >
            <Text style={styles.ghostText}>{t.crew2.addGuest}</Text>
          </PressableScale>
          {q.data.guests.length > 0 && (
            <View style={{ alignSelf: "stretch", marginTop: 8 }}>
              <LinkRow label={t.manage.guests} sub={`${q.data.guests.length}`} onPress={() => router.push({ pathname: "/crews/[id]/guests", params: { id: crew.id } })} />
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const { insights } = q.data;

  function leave(crewId: string, crewName: string) {
    Alert.alert(format(t.more.leaveConfirm, { crew: crewName }), undefined, [
      { text: t.game.cancel, style: "cancel" },
      {
        text: t.more.leaveCrew,
        style: "destructive",
        onPress: async () => {
          await api(`/crews/${crewId}/leave`, { method: "POST" }).catch(() => null);
          await refreshMe().catch(() => {});
          invalidate();
        },
      },
    ]);
  }

  function invite(crewName: string, code: string) {
    const url = apiUrl(`/crews/join?code=${code}`);
    void Share.share({ message: `${format(t.manage.shareTitle, { crew: crewName })} — ${t.join.code}: ${code}\n${url}` });
  }
  const userId = me?.user.id;
  const xmasBoard = !!q.data.seasonInsights && !allTimeBy[crew.id];
  const events = q.data.events;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <Snow />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={q.refreshing || feed.refreshing}
            onRefresh={() => (section === "feed" ? feed.reload() : q.reload())}
            tintColor={colors.gold}
          />
        }
      >
        {titleRow}
        <View {...tourSections} style={styles.tabs}>
          {(["board", "feed", "sessions", "events"] as const).map((id) => (
            <Pressable
              key={id}
              onPress={() => setSection(id)}
              style={[styles.tab, section === id && styles.tabOn]}
              accessibilityState={{ selected: section === id }}
            >
              <Text style={[styles.tabText, section === id && { color: colors.cream }]}>
                {id === "board" ? t.crew2.leaderboard : id === "feed" ? t.crew2.feed : id === "sessions" ? t.crew2.sessions : t.crew2.events}
              </Text>
            </Pressable>
          ))}
        </View>

        {section === "feed" &&
          (feed.error && !feed.data ? (
            <ErrorState error={feed.error} onRetry={feed.reload} />
          ) : feed.data ? (
            <Feed
              data={feed.data}
              sessions={insights.sessions}
              players={insights.players}
              crewId={crew.id}
              onNight={(n) => {
                setNight(n);
                setSection("sessions");
              }}
            />
          ) : (
            <ActivityIndicator color={colors.gold} style={{ marginTop: 24 }} />
          ))}

        {section === "sessions" && (
          <Sessions
            sessions={insights.sessions}
            night={night}
            onPick={setNight}
            crewId={crew.id}
            crewName={crew.name}
            games={feed.data?.games}
            gains={Object.fromEntries((feed.data?.nights ?? []).flatMap((n) => n.games.map((g) => [g.id, g.gain])))}
          />
        )}

        {section === "board" && (
          <Leaderboard data={q.data} userId={userId} xmas={xmasBoard} onXmas={(on) => setAllTimeBy((m) => ({ ...m, [crew.id]: !on }))} />
        )}
        {section === "events" && <EventsTab crewId={crew.id} events={events} pro={q.data.crew.isPro} />}

        {section === "board" && (q.data.guests.length > 0 || !q.data.crew.isAdmin) && (
          <View style={{ gap: 8, marginTop: 12 }}>
            {q.data.guests.length > 0 && (
              <LinkRow label={t.manage.guests} sub={`${q.data.guests.length}`} onPress={() => router.push({ pathname: "/crews/[id]/guests", params: { id: crew.id } })} />
            )}
            {!q.data.crew.isAdmin && <LinkRow label={t.more.leaveCrew} danger onPress={() => leave(crew.id, crew.name)} />}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  infoBtn: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", minHeight: 44 },
  infoIcon: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.muted, alignItems: "center", justifyContent: "center" },
  infoI: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.muted },
  infoText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
  all: { fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 1.3, color: colors.gold },
  invite: { height: 34, paddingHorizontal: 12, borderRadius: 999, justifyContent: "center", backgroundColor: colors.gold },
  addGuest: { height: 34, paddingHorizontal: 12, borderRadius: 999, justifyContent: "center", borderWidth: 1, borderStyle: "dashed", borderColor: creamA(0.25) },
  addGuestText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  gear: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineStrong },
  xmas: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.gold, backgroundColor: goldA(0.08) },
  xmasTitle: { fontFamily: fonts.headBold, fontSize: 15, letterSpacing: 1.4, textTransform: "uppercase", color: colors.gold },
  metrics: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: colors.line, marginTop: -4 },
  metric: { height: 42, justifyContent: "center", borderBottomWidth: 3, borderBottomColor: "transparent", marginBottom: -1 },
  metricOn: { borderBottomColor: colors.gold },
  metricText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
  lead: { fontFamily: fonts.display, fontSize: 19, color: colors.cream },
  rest: { fontFamily: fonts.headSemi, fontSize: 17, color: colors.soft },
  low: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: creamA(0.14) },
  inviteText: { fontFamily: fonts.headBold, fontSize: 13, letterSpacing: 0.8, color: colors.ink, textTransform: "uppercase" },
  tabs: { flexDirection: "row", gap: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { minHeight: 44, justifyContent: "center", paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  tabOn: { borderBottomColor: colors.gold },
  tabText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted },
  proBadge: { height: 30, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.gold, flexDirection: "row", alignItems: "center", gap: 5 },
  proText: { fontFamily: fonts.headBold, fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: colors.gold },
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, gap: 12, paddingBottom: TAB_BAR_SPACE },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingBottom: TAB_BAR_SPACE, gap: 10 },
  emptyIcon: { width: 84, height: 84, borderRadius: 26, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center", marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.6, textTransform: "uppercase", color: colors.cream, textAlign: "center" },
  emptyBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: "center" },
  codeCard: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, marginTop: 10 },
  codeText: { flex: 1, fontFamily: fonts.display, fontSize: 26, letterSpacing: 4, color: colors.cream },
  share: { alignSelf: "stretch", height: 52, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", marginTop: 14 },
  shareText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  ghost: { alignSelf: "stretch", height: 52, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center", marginTop: 10 },
  ghostText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  table: { borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: creamA(0.05),
  },
  headRow: { minHeight: 38 },
  mine: { backgroundColor: colors.raised, borderLeftWidth: 3, borderLeftColor: colors.gold },
  chips: { flexDirection: "row", alignItems: "center", gap: 5 },
  cRank: { width: 24 },
  cName: { flex: 1, minWidth: 0 },
  cNum: { width: 50, textAlign: "right" },
  cElo: { width: 50, textAlign: "right" },
  rank: { fontFamily: fonts.display, fontSize: 18, color: colors.muted },
  num: { fontFamily: fonts.headSemi, fontSize: 17 },
  elo: { fontFamily: fonts.display, fontSize: 19 },
});
