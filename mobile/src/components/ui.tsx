/**
 * UI building blocks
 *
 * The app's version of the website's v2 "scoreboard" components: text
 * styles, cards, buttons, chips, form dots, avatars, a crew switcher and
 * the shared loading / error / empty states.
 *
 * Style C from the design: titles and section labels in condensed caps,
 * buttons, tabs and choices in sentence-case Barlow, numbers condensed.
 * Everything tappable shrinks a little while pressed (PressableScale).
 *
 * Exports: Txt, Kicker, Card, Button, Chip, MoveChip, FormDots, FormStrip, Avatar,
 *          StatTile, Segmented, Toggle, CenterState, ErrorState, PressableScale,
 *          BackButton, StepBar, ChoiceCard, XmasHat, Snow, Sparkline, Skeleton
 */
import { useEffect, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
  useWindowDimensions,
} from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { appearance, colors, fonts, radius, goldA, withAlpha } from "@/theme";
import { useT } from "@/lib/i18n";
import type { ApiError } from "@/api/client";

type Variant = "body" | "bodySemi" | "heading" | "display" | "label";
const variantStyle: Record<Variant, TextStyle> = {
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.cream },
  bodySemi: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  heading: { fontFamily: fonts.headBold, fontSize: 22, color: colors.cream, letterSpacing: 0.5, textTransform: "uppercase" },
  display: { fontFamily: fonts.display, fontSize: 34, color: colors.cream, lineHeight: 36 },
  label: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.muted, letterSpacing: 0.9, textTransform: "uppercase" },
};

export function Txt({ v = "body", style, ...props }: TextProps & { v?: Variant }) {
  return <Text {...props} style={[variantStyle[v], style]} />;
}

export function Kicker({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.kicker, style]}>{children}</Text>;
}

export function Card({ children, style, raised }: { children: ReactNode; style?: StyleProp<ViewStyle>; raised?: boolean }) {
  return <View style={[styles.card, raised && { backgroundColor: colors.raised }, style]}>{children}</View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that shrinks to 0.97 while held (120 ms), off with Reduce Motion. */
export function PressableScale({ style, children, onPressIn, onPressOut, ...props }: Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...props}
      style={[style, anim]}
      onPressIn={(e) => {
        if (!reduced) scale.set(withTiming(0.97, { duration: 120 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withTiming(1, { duration: 120 }));
        onPressOut?.(e);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Button({
  label,
  onPress,
  kind = "primary",
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "outline" | "ghost";
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const primary = kind === "primary";
  return (
    <PressableScale
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        primary ? { backgroundColor: colors.fill } : kind === "outline" ? { borderWidth: 1, borderColor: colors.lineStrong } : { height: 44 },
        (disabled || loading) && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? colors.onFill : colors.cream} />
      ) : (
        <Text style={[styles.buttonText, { color: primary ? colors.onFill : kind === "ghost" ? colors.muted : colors.cream }, kind === "ghost" && { fontFamily: fonts.bodySemi, fontSize: 14 }]}>
          {label}
        </Text>
      )}
    </PressableScale>
  );
}

/** The website's Christmas hat, worn by #1 from 1 Dec to 6 Jan. Position it absolutely on the rank. */
export function XmasHat({ width = 34, style }: { width?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[{ position: "absolute", transform: [{ rotate: "14deg" }] }, style]}>
      <Svg width={width} height={(width * 22) / 33} viewBox="9 4 33 22">
        <Path d="M12.5 21.5 C12.8 13.5 17.5 6.8 24.5 6.2 C30.5 5.7 35 8.6 37.6 13.6 C34.6 11.6 31.6 11.4 30 12.8 C31.6 15.2 33 17.8 33.8 20.4 Z" fill="#D9443A" />
        <Path d="M30 12.8 C31.6 15.2 33 17.8 33.8 20.4 L29.2 20.9 C29.4 17.8 29.5 15 30 12.8 Z" fill="#A8312A" />
        <Rect x={11} y={19.4} width={24} height={5} rx={2.5} fill="#F3F1EA" transform="rotate(-4 23 21.8)" />
        <Circle cx={37.4} cy={14.4} r={3.3} fill="#F3F1EA" />
      </Svg>
    </View>
  );
}

/** Snowflakes of the design (cx, cy, r, opacity) in a 390×170 box. */
const FLAKES: [number, number, number, number][] = [
  [18, 22, 2.2, 0.55], [52, 64, 1.6, 0.4], [88, 14, 2.6, 0.5], [130, 48, 1.8, 0.35], [170, 20, 2.2, 0.5], [205, 74, 1.5, 0.3], [240, 30, 2.4, 0.45], [280, 58, 1.7, 0.35],
  [318, 16, 2.2, 0.5], [356, 46, 1.8, 0.4], [36, 110, 1.4, 0.25], [150, 120, 1.6, 0.22], [262, 104, 1.4, 0.22], [372, 96, 1.5, 0.25], [98, 150, 1.3, 0.18], [330, 150, 1.3, 0.18],
];

/** Snow at the top of the screen in the Christmas look (Home and Crew). Put it first inside the screen so it sits behind the content. */
export function Snow() {
  const { width } = useWindowDimensions();
  if (appearance.theme !== "christmas") return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }}>
      <Svg width={width} height={(width * 170) / 390} viewBox="0 0 390 170">
        {FLAKES.map(([cx, cy, r, o]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#ffffff" opacity={o} />
        ))}
      </Svg>
    </View>
  );
}

/** Small area line of a series (e.g. Elo over the last games), full width. */
export function Sparkline({ values, height = 44, label }: { values: number[]; height?: number; label?: string }) {
  if (values.length < 2) return null;
  const w = 350;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, 4 + (1 - (v - min) / span) * (height - 8)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none">
        <Path d={`${line} L${w} ${height} L0 ${height} Z`} fill={goldA(0.1)} />
        <Path d={line} stroke={colors.gold} strokeWidth={2} fill="none" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** Loading placeholder block (design: .sk), softly pulsing; still with Reduce Motion. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduced) p.set(withRepeat(withTiming(1, { duration: 650 }), -1, true));
  }, [p, reduced]);
  const anim = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * p.get() }));
  return <Animated.View style={[{ borderRadius: 10, backgroundColor: "rgba(128,128,128,0.22)" }, style, anim]} />;
}

/** Round back button (40 px, 44 px hit area) used at the top of flows. */
export function BackButton({ onPress, label = "Back" }: { onPress: () => void; label?: string }) {
  return (
    <PressableScale onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={label} style={styles.back}>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M15 5l-7 7 7 7" stroke={colors.cream} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </PressableScale>
  );
}

/** Progress bar of a multi-step flow: `step` of `total` segments lit. */
export function StepBar({ step, total }: { step: number; total: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 6 }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: step }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? colors.gold : colors.chip }} />
      ))}
    </View>
  );
}

/** Big tappable option with an icon tile, a title and a line of text. */
export function ChoiceCard({
  icon,
  title,
  sub,
  selected,
  onPress,
}: {
  icon?: ReactNode;
  title: string;
  sub?: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={[
        styles.choice,
        selected !== undefined && { borderWidth: 2 },
        selected && { borderColor: colors.gold, backgroundColor: goldA(0.1) },
      ]}
    >
      {icon ? <View style={styles.choiceIcon}>{icon}</View> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.choiceTitle}>{title}</Text>
        {sub ? <Text style={styles.choiceSub}>{sub}</Text> : null}
      </View>
    </PressableScale>
  );
}

type ChipTone = "neutral" | "hot" | "guest" | "info" | "up" | "down" | "gold";
export function Chip({ label, tone = "neutral" }: { label: string; tone?: ChipTone }) {
  const toneStyle: Record<ChipTone, ViewStyle> = {
    neutral: { backgroundColor: colors.chip },
    hot: { backgroundColor: colors.downBg },
    guest: { backgroundColor: colors.chip },
    info: { backgroundColor: "rgba(79,209,255,0.15)" },
    up: { backgroundColor: colors.upBg },
    down: { backgroundColor: colors.downBg },
    gold: { backgroundColor: goldA(0.16) },
  };
  const color = { hot: colors.redPale, info: "#4fd1ff", up: colors.mint, down: colors.redPale, gold: colors.gold, neutral: colors.soft, guest: colors.soft }[tone];
  return (
    <View style={[styles.chip, toneStyle[tone]]}>
      <Text style={[styles.chipText, { color }]}>{label}</Text>
    </View>
  );
}

/** Rank move since a week ago: ▲n / ▼n / —. */
export function MoveChip({ move }: { move: number }) {
  if (move > 0) return <Chip tone="up" label={`▲${move}`} />;
  if (move < 0) return <Chip tone="down" label={`▼${Math.abs(move)}`} />;
  return <Chip label="—" />;
}

/** On/off pill switch in the website's style (gold or red when on). */
export function Toggle({ on, tone = "gold" }: { on: boolean; tone?: "gold" | "red" }) {
  return (
    <View style={[styles.toggle, on && { backgroundColor: tone === "red" ? colors.red : colors.fill, alignItems: "flex-end" }]}>
      <View style={[styles.knob, on && { backgroundColor: tone === "red" ? colors.white : colors.onFill }]} />
    </View>
  );
}

/** Last results as dots: green for a win, grey for a loss (as on the web). */
export function FormDots({ form, size = 7 }: { form: ("W" | "L")[]; size?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 3 }}>
      {form.map((r, i) => (
        <View key={i} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: r === "W" ? colors.mint : colors.loss }} />
      ))}
    </View>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: fonts.headBold, fontSize: size * 0.38, color: colors.soft }}>{initials}</Text>
    </View>
  );
}

export function StatTile({ label, value, tone }: { label: string; value: string | number; tone?: "gold" | "red" }) {
  return (
    <View style={styles.statTile}>
      <Txt v="label" numberOfLines={1}>
        {label}
      </Txt>
      <Text style={[styles.statValue, tone === "gold" && { color: colors.gold }, tone === "red" && { color: colors.red }]}>{value}</Text>
    </View>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <PressableScale
            key={o.id}
            onPress={() => onChange(o.id)}
            style={[styles.segment, active && { backgroundColor: colors.gold }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, { color: active ? colors.ink : colors.muted }]}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function CenterState({ title, body, children }: { title?: string; body?: string; children?: ReactNode }) {
  return (
    <View style={styles.center}>
      {title ? (
        <Txt v="display" style={{ fontSize: 28, textAlign: "center" }}>
          {title}
        </Txt>
      ) : (
        <ActivityIndicator color={colors.gold} />
      )}
      {body ? <Txt style={{ color: colors.muted, textAlign: "center", maxWidth: 300 }}>{body}</Txt> : null}
      {children}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const { t } = useT();
  return (
    <CenterState title="—" body={error.status === 0 ? t.app.offline : error.message}>
      <View style={{ width: 200, marginTop: 8 }}>
        <Button label={t.app.retry} onPress={onRetry} kind="outline" />
      </View>
    </CenterState>
  );
}

const styles = StyleSheet.create({
  kicker: { fontFamily: fonts.headSemi, fontSize: 12, letterSpacing: 1.7, textTransform: "uppercase", color: colors.muted },
  card: { backgroundColor: colors.deep, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14 },
  button: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  buttonText: { fontFamily: fonts.bodyBold, fontSize: 16 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.chip },
  choice: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.lineStrong },
  choiceIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: goldA(0.1) },
  choiceTitle: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.cream },
  choiceSub: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.muted },
  chip: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  chipText: { fontFamily: fonts.headBold, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase" },
  statTile: { flex: 1, backgroundColor: colors.deep, paddingHorizontal: 10, paddingVertical: 12, gap: 2 },
  statValue: { fontFamily: fonts.display, fontSize: 26, color: colors.cream },
  segmented: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 14, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  segment: { flex: 1, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  segmentText: { fontFamily: fonts.bodySemi, fontSize: 15 },
  toggle: { width: 48, height: 28, borderRadius: 999, padding: 3, backgroundColor: colors.chip, alignItems: "flex-start" },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.muted },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
});

/** Last results as W/L tiles (Home), like the website's FormStrip: empty
 * slots first; with `hot`, only the trailing streak wins light up. */
export function FormStrip({ form, slots = 10, hot = 0 }: { form: ("W" | "L")[]; slots?: number; hot?: number }) {
  const padded: ("W" | "L" | null)[] = [...Array<null>(Math.max(0, slots - form.length)).fill(null), ...form.slice(-slots)];
  return (
    <View style={{ flexDirection: "row", gap: 4 }} accessibilityRole="image" accessibilityLabel={`Last ${form.length}: ${form.join(" ")}`}>
      {padded.map((r, i) => {
        const dim = r === "W" && hot > 0 && i < slots - hot;
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: 30,
              borderRadius: 6,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: r === "W" ? (dim ? "#5a3a2a" : colors.gold) : r === "L" ? colors.chip : withAlpha(colors.chip, 0.4),
            }}
          >
            <Text style={{ fontFamily: fonts.display, fontSize: 14, color: r === "W" ? (dim ? colors.cream : colors.ink) : colors.muted }}>{r ?? ""}</Text>
          </View>
        );
      })}
    </View>
  );
}
