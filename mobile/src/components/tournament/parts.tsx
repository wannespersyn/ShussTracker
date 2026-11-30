/**
 * Tournament parts
 *
 * Small pieces the rij 6 phone screens share (canvas Tournament, TOrganiser,
 * TMyTeam, TSpectator, TSettingsPhone): line icons, the LIVE badge, the
 * "MAT 1" tile, the mama pill and win check, section heads, the raised
 * panel, the Schedule / Poules / Knock-out tabs, a − n + stepper, option
 * rows with a radio dot, a settings row with a toggle, and the gold cup.
 *
 * Exports: Icon, LiveBadge, MatTile, MamaPill, WinCheck, SectionHead, Panel,
 *          TourTabs, Stepper, SettingRow, RadioRow, ToggleRow, Trophy, IconButton,
 *          NavRow, tourStyles
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { PressableScale, Toggle } from "@/components/ui";
import { colors, fonts } from "@/theme";

const PATHS: Record<string, ReactNode> = {
  tv: (
    <>
      <Rect x="3" y="5" width="18" height="12" rx="2" />
      <Path d="M8 21h8" />
    </>
  ),
  gear: (
    <>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </>
  ),
  share: (
    <>
      <Path d="M12 3v12" />
      <Path d="m7 8 5-5 5 5" />
      <Path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </>
  ),
  check: <Path d="m5 12 5 5 9-10" />,
  pause: (
    <>
      <Path d="M9 5v14" />
      <Path d="M15 5v14" />
    </>
  ),
  play: <Path d="M7 5v14l11-7Z" />,
  next: (
    <>
      <Path d="M5 12h12" />
      <Path d="m13 6 6 6-6 6" />
    </>
  ),
  users: (
    <>
      <Circle cx="9" cy="8" r="3.5" />
      <Path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5" />
      <Path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.8 2.6 3 5.2" />
    </>
  ),
  list: (
    <>
      <Path d="M8 6h13M8 12h13M8 18h13" />
      <Path d="M3 6h.01M3 12h.01M3 18h.01" />
    </>
  ),
  chevron: <Path d="M9 6l6 6-6 6" />,
  bell: (
    <>
      <Path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <Path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
    </>
  ),
  plus: <Path d="M12 5v14M5 12h14" />,
  minus: <Path d="M5 12h14" />,
  shuffle: (
    <>
      <Path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </>
  ),
  edit: <Path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />,
  rotate: (
    <>
      <Rect x="6" y="2" width="12" height="20" rx="2" />
      <Path d="M2 14a8 8 0 0 0 6 7" />
    </>
  ),
  trophy: (
    <>
      <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <Path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
    </>
  ),
  americano: (
    <>
      <Path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <Path d="M21 3v5h-5" />
    </>
  ),
  up: <Path d="m6 15 6-6 6 6" />,
  down: <Path d="m6 9 6 6 6-6" />,
  grip: (
    <>
      {[6, 12, 18].map((y) => (
        <Circle key={`a${y}`} cx={9} cy={y} r={1.2} />
      ))}
      {[6, 12, 18].map((y) => (
        <Circle key={`b${y}`} cx={15} cy={y} r={1.2} />
      ))}
    </>
  ),
  star: <Path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" />,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, color = colors.cream, stroke = 2 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name]}
    </Svg>
  );
}

/** Round 40 px icon button for the header's right side (TV, settings, share). */
export function IconButton({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={styles.iconBtn}>
      <Icon name={name} size={18} />
    </Pressable>
  );
}

/** LIVE: one colour — red tint, red dot and text (also on TV). */
export function LiveBadge({ label = "LIVE" }: { label?: string }) {
  return (
    <View style={styles.live}>
      <View style={styles.liveDot} />
      <Text style={styles.liveText}>{label}</Text>
    </View>
  );
}

export function MatTile({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.matTile}>
      <Text style={styles.matLbl}>{label}</Text>
      <Text style={styles.matN}>{n}</Text>
    </View>
  );
}

export const MamaPill = ({ n, label }: { n: number; label: string }) =>
  n > 0 ? (
    <View style={styles.mama}>
      <Text style={styles.mamaText}>{label}</Text>
    </View>
  ) : null;

export const WinCheck = () => <Icon name="check" size={14} color={colors.mint} stroke={2.6} />;

export function SectionHead({ label, meta, style }: { label: string; meta?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.head, style]}>
      <Text style={styles.headLbl}>{label}</Text>
      {meta ? <Text style={styles.headMeta}>{meta}</Text> : null}
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

export function TourTabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.tabs}>
      {tabs.map((x) => {
        const on = x.id === value;
        return (
          <Pressable key={x.id} onPress={() => onChange(x.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.tab, on && { backgroundColor: colors.raised }]}>
            <Text style={[styles.tabText, on ? { color: colors.cream, fontFamily: fonts.bodyBold } : null]}>{x.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, min, max, onChange, less = "Less", more = "More" }: { value: number; min: number; max: number; onChange: (v: number) => void; less?: string; more?: string }) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min} accessibilityLabel={less} hitSlop={4} style={[styles.stepBtn, value <= min && { opacity: 0.4 }]}>
        <Icon name="minus" size={16} />
      </Pressable>
      <Text style={styles.stepVal}>{value}</Text>
      <Pressable onPress={() => onChange(Math.min(max, value + 1))} disabled={value >= max} accessibilityLabel={more} hitSlop={4} style={[styles.stepBtn, value >= max && { opacity: 0.4 }]}>
        <Icon name="plus" size={16} />
      </Pressable>
    </View>
  );
}

/** A row in a settings group: title + sub on the left, `right` (stepper, toggle, segmented) on the right. */
export function SettingRow({ title, sub, right, first, onPress }: { title: string; sub?: string; right?: ReactNode; first?: boolean; onPress?: () => void }) {
  const body = (
    <>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {right}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.row, !first && styles.rowLine]}>
      {body}
    </Pressable>
  ) : (
    <View style={[styles.row, !first && styles.rowLine]}>{body}</View>
  );
}

export function RadioRow({ title, sub, on, first, onPress }: { title: string; sub?: string; on: boolean; first?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.row, !first && styles.rowLine]}>
      <View style={[styles.radio, on && { borderColor: colors.gold }]}>{on && <View style={styles.radioDot} />}</View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

export function ToggleRow({ title, sub, on, first, onPress }: { title: string; sub?: string; on: boolean; first?: boolean; onPress: () => void }) {
  return <SettingRow title={title} sub={sub} first={first} onPress={onPress} right={<Toggle on={on} />} />;
}

/** A tappable row with an icon, label, optional meta and chevron (TOrganiser, TSpectator). */
export function NavRow({ icon, label, meta, first, onPress }: { icon: IconName; label: string; meta?: string; first?: boolean; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" style={[styles.row, !first && styles.rowLine]}>
      <View style={styles.navIcon}>
        <Icon name={icon} size={18} color={colors.gold} stroke={1.8} />
      </View>
      <Text style={[styles.rowTitle, { flex: 1 }]}>{label}</Text>
      {meta ? <Text style={styles.rowSub}>{meta}</Text> : null}
      <Icon name="chevron" size={16} color={colors.muted} stroke={2.2} />
    </PressableScale>
  );
}

/** The classic two-tone gold cup (TWinner, AmWinner): 120 px, no glow. */
export function Trophy({ size = 120 }: { size?: number }) {
  return (
    <Svg width={size} height={(size * 132) / 120} viewBox="0 0 120 132" accessibilityLabel="Trophy">
      <Path d="M33 24 C13 24 11 58 39 62" fill="none" stroke="#c98a12" strokeWidth={7} strokeLinecap="round" />
      <Path d="M87 24 C107 24 109 58 81 62" fill="none" stroke="#a8700a" strokeWidth={7} strokeLinecap="round" />
      <Path d="M30 16 H90 V36 C90 58 77 72 60 74 C43 72 30 58 30 36 Z" fill="#f4b93a" />
      <Path d="M60 16 H90 V36 C90 58 77 72 60 74 Z" fill="#dc9a1f" />
      <Rect x="25" y="10" width="70" height="10" rx="5" fill="#ffd877" />
      <Path d="M41 26 V40 C41 52 46 60 52 65" fill="none" stroke="#fff1c2" strokeWidth={4} strokeLinecap="round" opacity={0.7} />
      <Path d="M54 74 H66 L64 90 H56 Z" fill="#c98a12" />
      <Rect x="47" y="88" width="26" height="7" rx="3.5" fill="#f4b93a" />
      <Path d="M39 95 H81 L85 116 H35 Z" fill="#2c2418" />
      <Rect x="48" y="101" width="24" height="8" rx="2" fill="#f4b93a" />
      <Rect x="31" y="114" width="58" height="8" rx="3" fill="#1d1810" />
    </Svg>
  );
}

export const tourStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.muted },
  hint: { padding: 12, borderRadius: 14, backgroundColor: colors.tint, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.soft },
  smallBtn: { height: 34, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  smallBtnText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.cream },
  goldBtn: { height: 34, paddingHorizontal: 12, borderRadius: 10, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  goldBtnText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.onFill },
  footer: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
  name: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.cream },
  nameLoser: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.muted },
  tag: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.7, color: colors.muted },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 28, letterSpacing: 0.5, textTransform: "uppercase", color: colors.cream },
});

const styles = StyleSheet.create({
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  live: { height: 22, paddingHorizontal: 9, borderRadius: 11, backgroundColor: colors.downBg, flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.red },
  liveText: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: colors.red },
  matTile: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  matLbl: { fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 0.8, color: colors.muted, lineHeight: 11 },
  matN: { fontFamily: fonts.display, fontSize: 18, lineHeight: 19, color: colors.cream },
  mama: { height: 18, paddingHorizontal: 6, borderRadius: 9, backgroundColor: colors.downBg, justifyContent: "center" },
  mamaText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.red },
  head: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  headLbl: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  headMeta: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  panel: { borderRadius: 18, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  tabs: { flexDirection: "row", gap: 4, padding: 4, marginHorizontal: 16, marginTop: 6, borderRadius: 14, backgroundColor: colors.chip },
  tab: { flex: 1, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  tabText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.muted },
  stepper: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  stepVal: { minWidth: 26, textAlign: "center", fontFamily: fonts.display, fontSize: 22, color: colors.cream },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, minHeight: 52 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.cream },
  rowSub: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold },
  navIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
});
