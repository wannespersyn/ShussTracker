/**
 * Notifications — Route: /notifications (the bell on Home)
 *
 * Design: Notifications + EmptyNotifications. The inbox of every push you
 * got (also kinds muted on this phone), newest first: icon per kind, title,
 * text, time ago and a dot while unread. Opening the screen marks
 * everything read (the dots stay for this visit). Swipe a row left to
 * delete it (a bar offers Undo for a few seconds before it is really
 * deleted); the bin in the header clears everything after a confirm.
 * Tap a row to open what it is about. Items disappear after 30 days.
 * "Settings" opens Notification settings.
 *
 * Data: GET/POST/DELETE /api/v1/me/notifications, DELETE /api/v1/me/notifications/{id}
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Animated, PanResponder, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { api } from "@/api/client";
import { format, useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";
import { openNotificationUrl } from "@/lib/push";
import { CenterState, ErrorState, PressableScale } from "@/components/ui";
import { colors, fonts, TAB_BAR_SPACE } from "@/theme";

type Item = { id: string; kind: string; title: string; body: string; url: string; createdAt: string; read: boolean };
type Inbox = { items: Item[]; unread: number };

const DELETE_W = 88;
const UNDO_MS = 4000;

const ICON: Record<string, ReactNode> = {
  trophy: (
    <>
      <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <Path d="M17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
    </>
  ),
  people: (
    <>
      <Path d="M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z" />
      <Path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <Path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
    </>
  ),
  snow: <Path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7" />,
  wrapped: <Path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />,
};
const iconOf = (it: Item) => (it.url.includes("board=xmas") ? "snow" : it.kind === "games" || it.kind === "crew" ? "people" : it.kind === "wrapped" ? "wrapped" : "trophy");

function Icon({ d, size = 19, color = colors.gold, width = 2 }: { d: ReactNode; size?: number; color?: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {d}
    </Svg>
  );
}
const BIN = <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />;

/** One row; swipe left past the red area and let go to delete. */
function Row({ item, last, ago, onDelete, deleteLabel }: { item: Item; last: boolean; ago: string; onDelete: () => void; deleteLabel: string }) {
  const [x] = useState(() => new Animated.Value(0));
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => x.setValue(Math.min(0, g.dx)),
      onPanResponderRelease: (_, g) => {
        if (g.dx < -DELETE_W) Animated.timing(x, { toValue: -500, duration: 160, useNativeDriver: true }).start(onDelete);
        else Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
    }),
  );
  return (
    <View style={[styles.rowWrap, !last && styles.rowLine]}>
      <View style={styles.deleteArea} accessible={false}>
        <Icon d={BIN} size={18} color={colors.white} />
        <Text style={styles.deleteText}>{deleteLabel}</Text>
      </View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <Pressable
          onPress={() => openNotificationUrl(item.url)}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}. ${item.body}. ${ago}`}
          accessibilityActions={[{ name: "delete", label: deleteLabel }]}
          onAccessibilityAction={(e) => e.nativeEvent.actionName === "delete" && onDelete()}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.icon}>
            <Icon d={ICON[iconOf(item)]} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.title, !item.read && { fontFamily: fonts.bodyBold }]}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </View>
          <View style={{ alignItems: "flex-end", gap: 6 }}>
            <Text style={styles.ago}>{ago}</Text>
            {!item.read && <View style={styles.dot} />}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

export default function Notifications() {
  const { t } = useT();
  const T = t.inbox;
  const [version, setVersion] = useState(0);
  const q = useQuery<Inbox>("/me/notifications", version);
  const [gone, setGone] = useState<string[]>([]);
  const [undo, setUndo] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<string | null>(null);
  const [now] = useState(() => Date.now());

  // Seen: mark everything read once the list is in (the dots stay for this visit).
  const unread = q.data?.unread ?? 0;
  useEffect(() => {
    if (unread > 0) void api("/me/notifications", { method: "POST" }).catch(() => {});
  }, [unread]);

  // A delete waits UNDO_MS for Undo; leaving the screen sends it right away.
  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (pending.current) void api(`/me/notifications/${pending.current}`, { method: "DELETE" }).catch(() => {});
    pending.current = null;
  }, []);
  useEffect(() => flush, [flush]);

  const remove = (id: string) => {
    flush();
    pending.current = id;
    setGone((g) => [...g, id]);
    setUndo(id);
    timer.current = setTimeout(() => {
      flush();
      setUndo(null);
    }, UNDO_MS);
  };
  const restore = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    setGone((g) => g.filter((x) => x !== undo));
    setUndo(null);
  };
  const clearAll = () =>
    Alert.alert(T.clearTitle, T.clearBody, [
      { text: T.cancel, style: "cancel" },
      {
        text: T.clearConfirm,
        style: "destructive",
        onPress: () => {
          if (timer.current) clearTimeout(timer.current);
          timer.current = null;
          pending.current = null;
          setUndo(null);
          void api("/me/notifications", { method: "DELETE" })
            .catch(() => {})
            .then(() => setVersion((v) => v + 1));
          setGone((q.data?.items ?? []).map((i) => i.id));
        },
      },
    ]);

  const ago = (iso: string) => {
    const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
    if (min < 1) return T.now;
    if (min < 60) return format(T.m, { n: min });
    if (min < 60 * 24) return format(T.h, { n: Math.round(min / 60) });
    return format(T.d, { n: Math.round(min / 1440) });
  };

  const items = (q.data?.items ?? []).filter((i) => !gone.includes(i.id));

  const header = (
    <View style={styles.header}>
      <PressableScale onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t.common.back} hitSlop={2} style={styles.round}>
        <Icon d={<Path d="m15 5-7 7 7 7" />} size={18} color={colors.cream} width={2.4} />
      </PressableScale>
      <Text style={styles.h1} numberOfLines={1}>
        {T.title}
      </Text>
      {items.length > 0 && (
        <PressableScale onPress={clearAll} accessibilityRole="button" accessibilityLabel={T.clearAll} hitSlop={4} style={styles.bin}>
          <Icon d={BIN} size={17} color={colors.cream} />
        </PressableScale>
      )}
      <PressableScale onPress={() => router.push("/notification-settings")} accessibilityRole="button" hitSlop={4} style={styles.pill}>
        <Text style={styles.pillText}>{T.settings}</Text>
      </PressableScale>
    </View>
  );

  if (q.error && !q.data)
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        {header}
        <ErrorState error={q.error} onRetry={q.reload} />
      </SafeAreaView>
    );

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      {header}
      {q.data && items.length === 0 && !undo ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon d={<Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />} size={40} width={1.8} />
          </View>
          <Text style={styles.emptyTitle}>{T.emptyTitle}</Text>
          <Text style={styles.emptyBody}>{T.emptyBody}</Text>
          <PressableScale onPress={() => router.push("/notification-settings")} accessibilityRole="button" style={styles.primary}>
            <Text style={styles.primaryText}>{T.emptyCta}</Text>
          </PressableScale>
        </View>
      ) : !q.data ? (
        <CenterState />
      ) : (
        <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={q.reload} tintColor={colors.gold} />}>
          {items.length > 0 && (
            <View style={styles.card}>
              {items.map((it, i) => (
                <Row key={it.id} item={it} last={i === items.length - 1} ago={ago(it.createdAt)} onDelete={() => remove(it.id)} deleteLabel={T.delete} />
              ))}
            </View>
          )}
          <Text style={styles.hint}>{T.hint}</Text>
        </ScrollView>
      )}
      {undo && (
        <View style={styles.toast} accessibilityLiveRegion="polite">
          <Text style={styles.toastText}>{T.deleted}</Text>
          <Pressable onPress={restore} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.undo}>{T.undo}</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  h1: { flex: 1, minWidth: 0, fontFamily: fonts.display, fontSize: 24, lineHeight: 25, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
  bin: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  pill: { height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.chip, justifyContent: "center" },
  pillText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: TAB_BAR_SPACE },
  card: { borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  rowWrap: { position: "relative", overflow: "hidden" },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  deleteArea: { position: "absolute", top: 0, bottom: 0, right: 0, width: DELETE_W, backgroundColor: colors.red, alignItems: "center", justifyContent: "center", gap: 4 },
  deleteText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.white },
  row: { flexDirection: "row", gap: 12, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: colors.raised },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.cream },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  ago: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  hint: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted, paddingTop: 12, paddingHorizontal: 4 },
  toast: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 34,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.chip,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  toastText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.cream },
  undo: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.gold },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 10 },
  emptyIcon: { width: 84, height: 84, borderRadius: 26, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream, textAlign: "center" },
  emptyBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.soft, textAlign: "center" },
  primary: { alignSelf: "stretch", height: 52, borderRadius: 14, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center", marginTop: 14 },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.onFill },
});
