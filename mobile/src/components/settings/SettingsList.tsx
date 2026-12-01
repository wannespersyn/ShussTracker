/**
 * Settings list (canvas rij 7)
 *
 * The grouped rows of the Settings screen: a group title, a rounded card
 * with rows (icon chip, label, value, chevron or toggle) and an optional
 * note under the card. Icons are the stroke icons from the design.
 *
 * Exports: SettingsGroup, SettingsRow, SettingsIcon, IconName
 */
import { Fragment, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { Txt } from "@/components/ui";
import { colors, fonts } from "@/theme";

export type IconName =
  | "trophy" | "users" | "plus" | "link" | "globe" | "moon" | "mat" | "bell" | "chat" | "shield"
  | "user" | "out" | "flask" | "download" | "film" | "trash" | "mail"
  | "play" | "palette" | "rules" | "sort" | "crown" | "leave";

const ICONS: Record<IconName, ReactNode> = {
  trophy: <><Path d="M8 4h8v5a4 4 0 0 1-8 0z" /><Path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" /><Path d="M12 13v4M8.5 20h7" /></>,
  users: <><Circle cx="9" cy="8" r="3.5" /><Path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><Path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.4 3.5 5.2" /></>,
  plus: <><Circle cx="12" cy="12" r="9" /><Path d="M12 8v8M8 12h8" /></>,
  link: <><Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><Path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  globe: <><Circle cx="12" cy="12" r="9" /><Path d="M3 12h18M12 3c2.5 2.6 3.5 5.6 3.5 9s-1 6.4-3.5 9c-2.5-2.6-3.5-5.6-3.5-9s1-6.4 3.5-9z" /></>,
  moon: <><Circle cx="12" cy="12" r="8.5" /><Path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" /></>,
  mat: <><Rect x="7" y="3" width="10" height="18" rx="2" /><Path d="M7 8h10M7 16h10" /></>,
  bell: <><Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><Path d="M10 20a2 2 0 0 0 4 0" /></>,
  chat: <Path d="M4 5h16v11H9l-5 4z" />,
  shield: <Path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" />,
  user: <><Circle cx="12" cy="8" r="4" /><Path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" /></>,
  out: <><Path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><Path d="M10 8l-4 4 4 4M6 12h10" /></>,
  flask: <><Path d="M9 3h6" /><Path d="M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3" /><Path d="M7 15h10" /></>,
  download: <><Path d="M12 4v11" /><Path d="M7 10.5l5 5 5-5" /><Path d="M5 20h14" /></>,
  film: <><Path d="M4 12a8 8 0 1 0 2.4-5.7" /><Path d="M4 4v4.5h4.5" /><Path d="M10.5 9.3v5.4l4.5-2.7z" fill="currentColor" /></>,
  trash: <><Path d="M4 7h16M10 11v6M14 11v6" /><Path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  mail: <><Rect x="3" y="5" width="18" height="14" rx="2" /><Path d="m3 7 9 6 9-6" /></>,
  play: <Path d="M8.5 6.6v10.8c0 .9 1 1.4 1.7 1l8.4-5.4a1.2 1.2 0 0 0 0-2l-8.4-5.4c-.7-.4-1.7.1-1.7 1z" fill="currentColor" stroke="none" />,
  palette: <><Path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H16.5A4.5 4.5 0 0 0 21 10.4C21 6.3 17 3 12 3z" /><Circle cx="7.5" cy="11.5" r="1.2" fill="currentColor" stroke="none" /><Circle cx="10" cy="7.3" r="1.2" fill="currentColor" stroke="none" /><Circle cx="15" cy="7.6" r="1.2" fill="currentColor" stroke="none" /></>,
  rules: <><Path d="M6 3h9l4 4v14H6z" /><Path d="M9 11h7M9 15h7M9 7h4" /></>,
  sort: <Path d="M4 7h10M4 12h7M4 17h4M17 4v16M14 17l3 3 3-3" />,
  crown: <><Path d="M4 17.5 3 7.5l4.8 3.7L12 5l4.2 6.2L21 7.5l-1 10z" /><Path d="M4.5 20.5h15" /></>,
  leave: <Path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
};

export function SettingsIcon({ name, color, size = 16 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} color={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </Svg>
  );
}

export function SettingsGroup({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  const rows = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View style={{ gap: 10 }}>
      {title ? <Txt style={styles.groupTitle}>{title}</Txt> : null}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.line} />}
            {row}
          </Fragment>
        ))}
      </View>
      {note ? <Txt style={styles.note}>{note}</Txt> : null}
    </View>
  );
}

type RowProps = {
  /** Left out for a plain row without icon chip (e.g. "Delete crew"). */
  icon?: IconName;
  label: string;
  /** Small muted line under the label. */
  sub?: string;
  value?: string;
  red?: boolean;
  /** Shows a toggle instead of the chevron. */
  toggle?: boolean;
  on?: boolean;
  onPress?: () => void;
};

export function SettingsRow({ icon, label, sub, value, red, toggle, on, onPress }: RowProps) {
  const fg = red ? colors.red : colors.cream;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={toggle ? "switch" : "button"}
      accessibilityState={toggle ? { checked: !!on } : undefined}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      {icon ? (
        <View style={styles.chip}>
          <SettingsIcon name={icon} color={red ? colors.red : colors.soft} />
        </View>
      ) : null}
      {sub ? (
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <Txt style={{ fontSize: 15, color: fg }} numberOfLines={1}>
            {label}
          </Txt>
          <Txt style={styles.sub} numberOfLines={2}>
            {sub}
          </Txt>
        </View>
      ) : (
        <Txt style={[styles.label, { color: fg }]} numberOfLines={1}>
          {label}
        </Txt>
      )}
      {value ? (
        <Txt style={styles.value} numberOfLines={1}>
          {value}
        </Txt>
      ) : null}
      {toggle ? (
        <View style={[styles.track, { backgroundColor: on ? colors.fill : colors.chip, alignItems: on ? "flex-end" : "flex-start" }]}>
          <View style={[styles.knob, { backgroundColor: on ? colors.onFill : colors.muted }]} />
        </View>
      ) : !red ? (
        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={colors.dim} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="m9 6 6 6-6 6" />
        </Svg>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  groupTitle: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.soft, paddingHorizontal: 4, paddingTop: 6, marginTop: 6 },
  card: { borderRadius: 22, backgroundColor: colors.raised, paddingVertical: 4, paddingHorizontal: 14 },
  line: { height: 1, backgroundColor: colors.line },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 },
  chip: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
  label: { flex: 1, fontSize: 15 },
  sub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  value: { fontSize: 14, color: colors.muted, maxWidth: 190 },
  track: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: "center" },
  knob: { width: 20, height: 20, borderRadius: 10 },
  note: { fontSize: 12, lineHeight: 16, color: colors.muted, paddingHorizontal: 6 },
});
