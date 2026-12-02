/**
 * Stats tab — Route: /stats
 *
 * The player-built stats page, built to the design (Stats, Stats – nog te
 * weinig games, Stats – laden): the title with the crew switcher and an
 * Edit button; underlined tabs for the screens (+ adds one from a
 * template); filter chips for the player, "+ Compare" (adds the other
 * player as an extra row in every block) and the period (last night, 7 or
 * 30 days, the Christmas season from 1 December, all time, or picked
 * dates). Screens swipe sideways, with dots under them. Edit happens in
 * place: rename or delete the screen (with confirmation), S / M / L and
 * the arrows on each block, − removes it, "+ Add block" opens the library.
 * The layout is saved per player. Fewer than 3 games → the empty state.
 * ?cmp=<playerId>&at=<nonce> (a profile's Compare) turns Compare on for them.
 *
 * Data: GET /api/v1/stats, GET/PUT /api/v1/me/stats-layout
 * Notes: numbers from the website's lib/stats-scope.ts, blocks in
 * components/stats/StatsBlocks.tsx, layout rules in lib/stats-layout.ts.
 * Older block kinds (nights, h2h, records, crew ranking) are no longer in
 * the library but still render in saved screens.
 */
import { intlLocale } from "@/lib/i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Path, Rect } from "react-native-svg";
import { api } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import type { StatsExplorerData } from "@/lib/db/stats";
import { useCrew } from "@/lib/crew";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import {
  BLOCKS,
  MAX_BLOCKS,
  MAX_SCREEN_NAME,
  MAX_SCREENS,
  defaultLayout,
  newId,
  type StatsBlock,
  type StatsBlockCategory,
  type StatsBlockKind,
  type StatsBlockSize,
  type StatsLayout,
} from "@shared/stats-layout";
import { DAY, buildScope, mineOf, periodRange, sessionsOf, type Period } from "@shared/stats-scope";
import { latestXmasSeason } from "@/lib/season";
import { StatsBlockView, type BlockCtx } from "@/components/stats/StatsBlocks";
import { BottomSheet, ListOption } from "@/components/BottomSheet";
import { CrewSwitcher } from "@/components/CrewSwitcher";
import { NoCrew } from "@/components/crew/NoCrew";
import { ErrorState, PressableScale, Skeleton } from "@/components/ui";
import { colors, fonts, TAB_BAR_SPACE } from "@/theme";
import { useTourTarget } from "@/lib/tour";

/** Stats show from this many games in the crew (design: Stats start after 3 games). */
const MIN_GAMES = 3;
/** The library of the design, in its order. */
const LIBRARY: StatsBlockKind[] = ["elo", "winPct", "games", "streak", "kruipen", "mamas", "mamaRate", "bestGame", "mamaStreak", "crewMama", "form", "bestPartner", "partners"];
/** The design's new-screen templates. */
const TEMPLATES: { id: "empty" | "overview" | "mama" | "duos" | "nights"; blocks: [StatsBlockKind, StatsBlockSize][] }[] = [
  { id: "empty", blocks: [] },
  { id: "overview", blocks: [["elo", "L"], ["winPct", "S"], ["kruipen", "S"], ["form", "M"], ["mamas", "S"], ["bestPartner", "S"]] },
  { id: "mama", blocks: [["mamaRate", "M"], ["bestGame", "S"], ["mamaStreak", "S"], ["crewMama", "M"]] },
  { id: "duos", blocks: [["partners", "L"], ["bestPartner", "S"], ["streak", "S"]] },
  { id: "nights", blocks: [["form", "L"], ["games", "S"], ["streak", "S"]] },
];

const first = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const dayInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function Chevron({ color = colors.cream }: { color?: string }) {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 9l6 6 6-6" />
    </Svg>
  );
}

export default function StatsScreen() {
  const { t } = useT();
  const { me } = useAuth();
  const { crew } = useCrew();
  const q = useQuery<StatsExplorerData>("/stats");
  const lq = useQuery<{ layout: StatsLayout | null }>("/me/stats-layout");
  if (!crew) return <NoCrew />;
  if (q.error && !q.data) return <ErrorState error={q.error} onRetry={q.reload} />;
  if (!q.data || (!lq.data && !lq.error)) return <StatsLoading />;
  const crewId = q.data.crews.some((c) => c.id === crew.id) ? crew.id : (q.data.crews[0]?.id ?? "");
  const mine = mineOf(
    q.data.games.filter((g) => g.crewId === crewId),
    me?.user.id ?? "",
  ).length;
  if (mine < MIN_GAMES) return <StatsEmpty played={mine} title={t.s3.title} />;
  return <StatsPage data={q.data} crewId={crewId} initialLayout={lq.data?.layout ?? null} />;
}

/** Design: Stats – laden. */
function StatsLoading() {
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={{ paddingHorizontal: 20, paddingTop: 14, gap: 14 }}>
        <Skeleton style={{ width: 110, height: 30 }} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} style={{ width: 80, height: 34, borderRadius: 17 }} />
          ))}
        </View>
        <Skeleton style={{ width: "100%", height: 200, borderRadius: 18 }} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} style={{ flex: 1, height: 80, borderRadius: 16 }} />
          ))}
        </View>
        <Skeleton style={{ width: "100%", height: 160, borderRadius: 18 }} />
      </View>
    </SafeAreaView>
  );
}

/** Design: Stats – nog te weinig games. */
function StatsEmpty({ played, title }: { played: number; title: string }) {
  const { t } = useT();
  const tourHead = useTourTarget("stats");
  const s3 = t.s3;
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View {...tourHead} style={{ paddingHorizontal: 20, paddingTop: 14 }}>
        <Text style={[styles.title, { fontSize: 32 }]}>{title}</Text>
      </View>
      <View style={styles.emptyWrap}>
        <View style={styles.emptyIcon}>
          <Svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M3 20.5h18" />
            <Rect x={4.5} y={12} width={3.5} height={6} rx={1} />
            <Rect x={10.25} y={5} width={3.5} height={13} rx={1} />
            <Rect x={16} y={9} width={3.5} height={9} rx={1} />
          </Svg>
        </View>
        <Text style={styles.emptyTitle}>{format(s3.emptyTitle, { n: MIN_GAMES })}</Text>
        <Text style={styles.emptyBody}>{s3.emptyBody}</Text>
        <View style={{ alignSelf: "stretch", marginTop: 12, gap: 6 }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.chip, overflow: "hidden" }}>
            <View style={{ width: `${Math.round((played / MIN_GAMES) * 100)}%`, height: "100%", backgroundColor: colors.gold }} />
          </View>
          <Text style={[styles.small, { fontSize: 13 }]}>{format(s3.emptyProgress, { n: played, t: MIN_GAMES })}</Text>
        </View>
        <PressableScale onPress={() => router.navigate("/log")} accessibilityRole="button" style={[styles.primary, { alignSelf: "stretch", marginTop: 14 }]}>
          <Text style={styles.primaryText}>{s3.logGame}</Text>
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

type Sheet = null | "period" | "player" | "cmp" | "lib" | "new" | "del";

function StatsPage({ data, crewId, initialLayout }: { data: StatsExplorerData; crewId: string; initialLayout: StatsLayout | null }) {
  const { t, locale } = useT();
  const tourHead = useTourTarget("stats");
  const s3 = t.s3;
  const { me } = useAuth();
  const currentUserId = me?.user.id ?? "";
  const { width } = useWindowDimensions();
  const [now] = useState(() => Date.now());

  // The Christmas season shows from 1 December until the end of January.
  const xmas = latestXmasSeason(new Date(now));
  const showXmas = now >= xmas.start.getTime() && now < xmas.end.getTime() + 25 * DAY;
  const periods: [Period, string][] = [
    ["session", s3.pSession],
    ["7d", s3.p7],
    ["30d", s3.p30],
    ...(showXmas ? ([["xmas", s3.pXmas]] as [Period, string][]) : []),
    ["ever", s3.pEver],
    ["custom", s3.pCustom],
  ];
  const [playerId, setPlayerId] = useState(currentUserId);
  const [cmpId, setCmpId] = useState<string | null>(null);
  // A profile's Compare button opens Stats with ?cmp=<id>&at=<nonce>: adopt it once per link.
  const params = useLocalSearchParams<{ cmp?: string; at?: string }>();
  const [seenLink, setSeenLink] = useState<string | undefined>(undefined);
  const link = params.cmp ? `${params.cmp}:${params.at ?? ""}` : undefined;
  if (link !== seenLink) {
    setSeenLink(link);
    if (params.cmp && params.cmp !== currentUserId) {
      setPlayerId(currentUserId);
      setCmpId(params.cmp);
    }
  }
  const [period, setPeriod] = useState<Period>(showXmas ? "xmas" : "30d");
  const [from, setFrom] = useState(() => dayInput(now - 30 * DAY));
  const [to, setTo] = useState(() => dayInput(now));
  const [sheet, setSheet] = useState<Sheet>(null);
  const [cat, setCat] = useState<StatsBlockCategory | "all">("all");

  const nameOf = useMemo(() => new Map(data.people.map((p) => [p.id, first(p.name)])), [data.people]);
  const loc = intlLocale(locale);
  const fmt = useMemo(
    () => ({
      date: new Intl.DateTimeFormat(loc, { day: "numeric", month: "short" }),
      dateTime: new Intl.DateTimeFormat(loc, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
      day: new Intl.DateTimeFormat(loc, { day: "numeric" }),
      wd: new Intl.DateTimeFormat(loc, { weekday: "short" }),
      time: new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit" }),
      month: new Intl.DateTimeFormat(loc, { month: "short", year: "numeric" }),
    }),
    [loc],
  );

  const scopes = useMemo(() => {
    const crewGames = data.games.filter((g) => g.crewId === crewId);
    const rangeFor = (id: string) => {
      const last = sessionsOf(mineOf(crewGames, id).map((x) => x.g))[0];
      return periodRange(period, now, { lastSessionStart: last ? new Date(last[0].playedAt).getTime() : undefined, from, to });
    };
    const range = rangeFor(playerId);
    return { range, me: buildScope(data, crewId, playerId, range), cmp: cmpId ? buildScope(data, crewId, cmpId, range) : null, crewGames };
  }, [data, crewId, playerId, cmpId, period, now, from, to]);
  const scope = scopes.me;
  const people = useMemo(
    () =>
      [...new Set([currentUserId, ...scope.people])].sort((a, b) =>
        a === currentUserId ? -1 : b === currentUserId ? 1 : (nameOf.get(a) ?? "").localeCompare(nameOf.get(b) ?? ""),
      ),
    [scope.people, currentUserId, nameOf],
  );
  const name = (id: string) => nameOf.get(id) ?? t.more.player;
  const isMe = playerId === currentUserId;
  const periodLabel = periods.find((p) => p[0] === period)?.[1] ?? "";
  const fromLabel = (() => {
    const [a] = scopes.range;
    if (period === "ever") {
      const firstGame = scopes.crewGames.map((g) => g.playedAt).sort()[0];
      return firstGame ? fmt.month.format(new Date(firstGame)) : "";
    }
    if (period === "session") return fmt.time.format(new Date(a));
    return a > 0 ? fmt.date.format(new Date(a)) : "";
  })();
  const ctx: BlockCtx = {
    s3,
    rec: t.sb.rec,
    name,
    playerId,
    meName: isMe ? s3.you : name(playerId),
    cmp: cmpId && scopes.cmp ? { id: cmpId, name: name(cmpId), s: scopes.cmp } : null,
    periodWord: periodLabel.toLowerCase(),
    from: fromLabel,
    date: (iso) => fmt.date.format(new Date(iso)),
    dayNum: (iso) => fmt.day.format(new Date(iso)),
    weekday: (iso) => fmt.wd.format(new Date(iso)),
    dateTime: (iso) => fmt.dateTime.format(new Date(iso)),
  };

  // ---- Layout ----
  const [layout, setLayout] = useState<StatsLayout>(() => initialLayout ?? defaultLayout({ overview: s3.tOverview, mama: s3.defMama, duos: s3.tDuos }));
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const pager = useRef<ScrollViewInstance>(null);
  const screen = layout.screens[Math.min(index, layout.screens.length - 1)];
  const pageW = width;

  const persist = (next: StatsLayout) => {
    setLayout(next);
    void api("/me/stats-layout", { method: "PUT", body: { layout: next } }).catch(() => {});
  };
  const updateScreen = (fn: (blocks: StatsBlock[]) => StatsBlock[], nameV?: string) =>
    setLayout((l) => ({ ...l, screens: l.screens.map((x) => (x.id === screen.id ? { ...x, blocks: fn(x.blocks), name: nameV ?? x.name } : x)) }));

  function goTo(i: number) {
    setIndex(i);
    pager.current?.scrollTo({ x: i * pageW, animated: true });
  }
  useEffect(() => {
    if (!editing) setTimeout(() => pager.current?.scrollTo({ x: index * pageW, animated: false }), 0);
    // Only when coming back from edit mode or when screens are added/removed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, layout.screens.length]);
  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, pageW));
    if (i !== index) setIndex(i);
  }
  function toggleEdit() {
    if (editing) persist(layout);
    setEditing(!editing);
  }
  function deleteScreen() {
    if (layout.screens.length <= 1) return;
    const next = { ...layout, screens: layout.screens.filter((x) => x.id !== screen.id) };
    setIndex((i) => Math.max(0, Math.min(i - 1, next.screens.length - 1)));
    setSheet(null);
    setEditing(false);
    persist(next);
  }
  function createScreen(tpl: (typeof TEMPLATES)[number]) {
    if (layout.screens.length >= MAX_SCREENS) return;
    const label = tpl.id === "empty" ? format(s3.screenN, { n: layout.screens.length + 1 }) : s3.tpl[tpl.id];
    const next = { ...layout, screens: [...layout.screens, { id: newId("s"), name: label.slice(0, MAX_SCREEN_NAME), blocks: tpl.blocks.map(([kind, size]) => ({ id: newId("b"), kind, size })) }] };
    persist(next);
    setSheet(null);
    setIndex(next.screens.length - 1);
    setEditing(tpl.id === "empty");
  }
  function addBlock(kind: StatsBlockKind) {
    if (screen.blocks.length >= MAX_BLOCKS || screen.blocks.some((b) => b.kind === kind)) return;
    updateScreen((b) => [...b, { id: newId("b"), kind, size: BLOCKS[kind].sizes[0] }]);
    setSheet(null);
  }
  function moveBlock(id: string, d: -1 | 1) {
    updateScreen((blocks) => {
      const i = blocks.findIndex((b) => b.id === id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= blocks.length) return blocks;
      const next = [...blocks];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  const grid = (blocks: StatsBlock[], edit: boolean) => (
    <View style={styles.grid}>
      {blocks.map((b, i) => (
        <View key={b.id} style={[styles.block, b.size === "S" ? styles.half : styles.full, edit && styles.blockEdit]}>
          <StatsBlockView block={b} s={scope} ctx={ctx} />
          {edit && (
            <View style={styles.editBar}>
              <View style={styles.sizes}>
                {[...BLOCKS[b.kind].sizes].sort().map((k) => {
                  const on = b.size === k;
                  return (
                    <Pressable
                      key={k}
                      onPress={() => updateScreen((list) => list.map((x) => (x.id === b.id ? { ...x, size: k } : x)))}
                      accessibilityLabel={format(s3.sizeA11y, { k })}
                      accessibilityState={{ selected: on }}
                      hitSlop={{ top: 9, bottom: 9 }}
                      style={[styles.size, on && { backgroundColor: colors.gold }]}
                    >
                      <Text style={[styles.sizeText, on && { color: colors.ink }]}>{k}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => moveBlock(b.id, -1)} disabled={i === 0} hitSlop={9} accessibilityLabel={s3.moveEarlier} style={[styles.arrow, i === 0 && { opacity: 0.3 }]}>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M15 6l-6 6 6 6" />
                </Svg>
              </Pressable>
              <Pressable onPress={() => moveBlock(b.id, 1)} disabled={i === blocks.length - 1} hitSlop={9} accessibilityLabel={s3.moveLater} style={[styles.arrow, i === blocks.length - 1 && { opacity: 0.3 }]}>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M9 6l6 6-6 6" />
                </Svg>
              </Pressable>
              <Pressable onPress={() => updateScreen((list) => list.filter((x) => x.id !== b.id))} hitSlop={9} accessibilityLabel={s3.removeBlock} style={[styles.arrow, styles.removeBtn]}>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.red} strokeWidth={2.2} strokeLinecap="round">
                  <Path d="M6 12h12" />
                </Svg>
              </Pressable>
            </View>
          )}
        </View>
      ))}
      {edit && (
        <Pressable onPress={() => setSheet("lib")} disabled={blocks.length >= MAX_BLOCKS} style={[styles.addBlock, blocks.length >= MAX_BLOCKS && { opacity: 0.4 }]}>
          <Text style={styles.addBlockText}>{s3.addBlock}</Text>
        </Pressable>
      )}
      {!edit && blocks.length === 0 && (
        <Pressable onPress={() => setEditing(true)} style={styles.addBlock}>
          <Text style={styles.addBlockText}>{s3.addBlock}</Text>
        </Pressable>
      )}
    </View>
  );

  const libList = LIBRARY.filter((k) => cat === "all" || BLOCKS[k].cat === cat);
  const cats: [StatsBlockCategory | "all", string][] = [
    ["all", s3.catAll],
    ["elo", s3.catElo],
    ["mama", s3.catMama],
    ["duo", s3.catDuo],
    ["nights", s3.catNights],
    ["crew", s3.catCrew],
  ];

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.top}>
        <View {...tourHead} style={{ gap: 12 }}>
          <View style={styles.header}>
            <Text style={styles.title}>{s3.title}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <CrewSwitcher showSingle />
              <Pressable
                onPress={toggleEdit}
                accessibilityRole="button"
                accessibilityLabel={s3.editA11y}
                hitSlop={{ top: 4, bottom: 4 }}
                style={[styles.editBtn, editing && { backgroundColor: colors.gold, borderColor: colors.gold }]}
              >
                <Text style={[styles.editText, editing && { color: colors.ink }]}>{editing ? s3.done : s3.edit}</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.tabs}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
              {layout.screens.map((sc, i) => {
                const on = i === index;
                return (
                  <Pressable key={sc.id} onPress={() => (editing ? setIndex(i) : goTo(i))} accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={{ top: 3, bottom: 3 }} style={[styles.tab, on && { borderBottomColor: colors.gold }]}>
                    <Text style={[styles.tabText, on && { color: colors.cream, fontFamily: fonts.bodyBold }]}>{sc.name || s3.newScreen}</Text>
                  </Pressable>
                );
              })}
              {layout.screens.length < MAX_SCREENS && (
                <Pressable onPress={() => setSheet("new")} accessibilityLabel={s3.newScreen} hitSlop={{ top: 3, bottom: 3 }} style={styles.tab}>
                  <Text style={[styles.tabText, { fontSize: 20, fontFamily: fonts.body }]}>+</Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Pressable onPress={() => setSheet("player")} hitSlop={{ top: 5, bottom: 5 }} style={styles.chip}>
            <Text style={styles.chipText} numberOfLines={1}>
              {isMe ? s3.me : name(playerId)}
            </Text>
            <Chevron />
          </Pressable>
          <Pressable onPress={() => setSheet("cmp")} hitSlop={{ top: 5, bottom: 5 }} style={[styles.chip, cmpId ? styles.chipOn : styles.chipDashed]}>
            <Text style={[styles.chipText, { color: cmpId ? colors.gold : colors.muted }]} numberOfLines={1}>
              {cmpId ? format(s3.vsName, { name: name(cmpId) }) : s3.compare}
            </Text>
          </Pressable>
          <Pressable onPress={() => setSheet("period")} hitSlop={{ top: 5, bottom: 5 }} style={styles.chip}>
            <Text style={styles.chipText} numberOfLines={1}>
              {periodLabel}
            </Text>
            <Chevron />
          </Pressable>
        </View>
        {period === "custom" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TextInput value={from} onChangeText={setFrom} accessibilityLabel={s3.from} placeholder="YYYY-MM-DD" placeholderTextColor={colors.dim} style={styles.date} />
            <Text style={styles.small}>→</Text>
            <TextInput value={to} onChangeText={setTo} accessibilityLabel={s3.to} placeholder="YYYY-MM-DD" placeholderTextColor={colors.dim} style={styles.date} />
          </View>
        )}
      </View>

      {editing ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: TAB_BAR_SPACE, gap: 12 }} keyboardShouldPersistTaps="handled">
          <View style={styles.editPanel}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput value={screen.name} maxLength={MAX_SCREEN_NAME} onChangeText={(v) => updateScreen((b) => b, v)} accessibilityLabel={s3.screenName} style={styles.nameInput} />
              <Pressable onPress={() => layout.screens.length > 1 && setSheet("del")} disabled={layout.screens.length <= 1} style={[styles.delBtn, layout.screens.length <= 1 && { opacity: 0.4 }]}>
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.red} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M4 7h16M10 11v6M14 11v6" />
                  <Path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
                </Svg>
                <Text style={styles.delText}>{s3.deleteScreen}</Text>
              </Pressable>
            </View>
            <Text style={[styles.small, { color: colors.soft }]}>{s3.editHint}</Text>
          </View>
          {grid(screen.blocks, true)}
        </ScrollView>
      ) : (
        <>
          <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} style={{ flex: 1, marginTop: 12 }}>
            {layout.screens.map((sc) => (
              <ScrollView key={sc.id} style={{ width: pageW }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE }}>
                {grid(sc.blocks, false)}
                {layout.screens.length > 1 && (
                  <View style={styles.dots} accessibilityLabel={format(s3.screenOf, { n: index + 1, t: layout.screens.length })}>
                    {layout.screens.map((x, i) => (
                      <Pressable key={x.id} onPress={() => goTo(i)} hitSlop={6} style={[styles.dot, i === index && { width: 16, backgroundColor: colors.gold }]} />
                    ))}
                  </View>
                )}
              </ScrollView>
            ))}
          </ScrollView>
        </>
      )}

      <BottomSheet open={sheet === "period" || sheet === "player" || sheet === "cmp"} onClose={() => setSheet(null)} title={sheet === "period" ? s3.period : sheet === "player" ? s3.player : s3.compareWith}>
        <View>
          {sheet === "period" &&
            periods.map(([id, label]) => (
              <ListOption
                key={id}
                label={label}
                on={id === period}
                meta={id === period ? s3.selected : undefined}
                onPress={() => {
                  setPeriod(id);
                  setSheet(null);
                }}
              />
            ))}
          {sheet === "player" &&
            people.map((id) => (
              <ListOption
                key={id}
                label={id === currentUserId ? format(s3.meName, { name: name(id) }) : name(id)}
                on={id === playerId}
                meta={id === playerId ? s3.selected : undefined}
                onPress={() => {
                  setPlayerId(id);
                  if (cmpId === id) setCmpId(null);
                  setSheet(null);
                }}
              />
            ))}
          {sheet === "cmp" && (
            <>
              <ListOption
                label={s3.nobody}
                on={!cmpId}
                meta={!cmpId ? s3.selected : undefined}
                onPress={() => {
                  setCmpId(null);
                  setSheet(null);
                }}
              />
              {people
                .filter((id) => id !== currentUserId && id !== playerId)
                .map((id) => (
                  <ListOption
                    key={id}
                    label={name(id)}
                    on={id === cmpId}
                    meta={id === cmpId ? s3.selected : undefined}
                    onPress={() => {
                      setCmpId(id);
                      setSheet(null);
                    }}
                  />
                ))}
            </>
          )}
        </View>
      </BottomSheet>

      <BottomSheet open={sheet === "lib"} onClose={() => setSheet(null)} title={s3.libTitle}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {cats.map(([id, label]) => {
            const on = cat === id;
            return (
              <Pressable key={id} onPress={() => setCat(id)} hitSlop={{ top: 6, bottom: 6 }} style={[styles.catChip, on && { backgroundColor: colors.gold, borderColor: colors.gold }]}>
                <Text style={[styles.chipText, on && { color: colors.ink }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View>
          {libList.map((k) => {
            const has = screen.blocks.some((b) => b.kind === k);
            return (
              <View key={k} style={styles.libRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={styles.libTitle}>{s3.b[k]}</Text>
                    {BLOCKS[k].pro && <Text style={styles.pro}>PRO</Text>}
                  </View>
                  <Text style={styles.libDesc}>{s3.bd[k]}</Text>
                </View>
                <Pressable onPress={() => addBlock(k)} disabled={has} hitSlop={{ top: 6, bottom: 6 }} style={[styles.libAdd, has ? { borderColor: colors.lineStrong, backgroundColor: "transparent" } : null]}>
                  <Text style={[styles.chipText, { color: has ? colors.muted : colors.gold }]}>{has ? s3.onScreen : s3.add}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      </BottomSheet>

      <BottomSheet open={sheet === "new"} onClose={() => setSheet(null)} title={s3.newScreen}>
        <Text style={[styles.small, { fontSize: 14, marginTop: -6 }]}>{s3.newSub}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 }}>
          {TEMPLATES.map((tp) => (
            <Pressable key={tp.id} onPress={() => createScreen(tp)} style={styles.tpl}>
              <Text style={styles.tplName}>{s3.tpl[tp.id]}</Text>
              <Text style={styles.tplDesc}>{s3.tplD[tp.id]}</Text>
            </Pressable>
          ))}
        </View>
      </BottomSheet>

      <BottomSheet open={sheet === "del"} onClose={() => setSheet(null)} title={s3.deleteTitle}>
        <Text style={[styles.body, { marginTop: -4 }]}>{format(s3.deleteBody, { name: screen.name || s3.newScreen })}</Text>
        <Pressable onPress={deleteScreen} accessibilityRole="button" style={styles.danger}>
          <Text style={[styles.primaryText, { color: colors.surface }]}>{s3.deleteScreen}</Text>
        </Pressable>
        <Pressable onPress={() => setSheet(null)} style={{ height: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={[styles.chipText, { fontSize: 15, color: colors.muted }]}>{s3.cancel}</Text>
        </Pressable>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  top: { paddingHorizontal: 16, paddingTop: 14, gap: 12 },
  header: { height: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, letterSpacing: 0.6, color: colors.cream, textTransform: "uppercase" },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft },
  editBtn: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center" },
  editText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  tabs: { borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { height: 38, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
  tabText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.muted },
  chip: { height: 34, maxWidth: 170, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, flexDirection: "row", alignItems: "center", gap: 6 },
  chipOn: { backgroundColor: colors.tint, borderColor: colors.gold },
  chipDashed: { backgroundColor: "transparent", borderStyle: "dashed" },
  chipText: { flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  date: { flex: 1, height: 36, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.lineStrong, color: colors.cream, fontFamily: fonts.body },
  editPanel: { gap: 8, padding: 12, borderRadius: 14, backgroundColor: colors.tint },
  nameInput: { flex: 1, minWidth: 0, height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep, color: colors.cream, fontFamily: fonts.bodySemi, fontSize: 15 },
  delBtn: { height: 40, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.downBg, flexDirection: "row", alignItems: "center", gap: 6 },
  delText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.red },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  block: { borderRadius: 16, backgroundColor: colors.raised },
  half: { width: "48.6%" },
  full: { width: "100%" },
  blockEdit: { borderWidth: 1, borderStyle: "dashed", borderColor: colors.lineStrong },
  editBar: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 8 },
  sizes: { flexDirection: "row", padding: 2, borderRadius: 9, backgroundColor: colors.chip },
  size: { width: 26, height: 24, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  sizeText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.muted },
  arrow: { width: 26, height: 26, borderRadius: 8, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  removeBtn: { borderWidth: 0, backgroundColor: colors.downBg },
  addBlock: { width: "100%", height: 52, borderRadius: 16, borderWidth: 1, borderStyle: "dashed", borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  addBlockText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.gold },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, paddingTop: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.chip },
  catChip: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center" },
  libRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  libTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  libDesc: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  libAdd: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: "transparent", backgroundColor: colors.tint, justifyContent: "center" },
  pro: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: "hidden", backgroundColor: colors.tint, color: colors.gold, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.7 },
  tpl: { width: "48.8%", minHeight: 92, gap: 4, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.deep },
  tplName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.cream },
  tplDesc: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.muted },
  danger: { height: 50, borderRadius: 14, backgroundColor: colors.red, alignItems: "center", justifyContent: "center" },
  primary: { height: 52, borderRadius: 14, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center" },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingBottom: 120, gap: 10 },
  emptyIcon: { width: 84, height: 84, borderRadius: 26, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.5, color: colors.cream, textTransform: "uppercase", textAlign: "center" },
  emptyBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: "center" },
});
