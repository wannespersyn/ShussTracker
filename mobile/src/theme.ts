/**
 * Theme tokens
 *
 * The design's colour tokens (canvas themeTokens) for React Native
 * StyleSheets, plus font family names and radii. Appearance is per user and
 * kept on this device: a look (Leberschuss = dark gold, BeerToss = dark blue,
 * Light) and season themes you opt into (Christmas, on by default), which
 * take over the look during their season (1 Dec – 6 Jan). StyleSheets are
 * built once at startup, so the tokens are read synchronously here and a
 * change reloads the app (setAppearance).
 *
 * Exports: colors, goldA, creamA, withAlpha, fonts, radius, TAB_BAR_SPACE, LOOKS, Look,
 *          appearance, lookTokens, setAppearance, isBeertoss
 */
import { DevSettings } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Updates from "expo-updates";
import { xmasSeasonAt } from "@/lib/season";

export const LOOKS = ["leberschuss", "beertoss", "light"] as const;
export type Look = (typeof LOOKS)[number];
type ThemeName = Look | "christmas";

const LOOK_KEY = "shussapp.look";
const XMAS_KEY = "shussapp.xmasLook";
/** Old key: the selected crew's theme (before looks were per user). */
const LEGACY_THEME_KEY = "shussapp.theme";

function read(key: string): string | null {
  try {
    return SecureStore.getItem(key);
  } catch {
    return null;
  }
}

function storedLook(): Look {
  const v = read(LOOK_KEY);
  if ((LOOKS as readonly string[]).includes(v ?? "")) return v as Look;
  // First start after the update: keep the blue look of BeerToss crews.
  return read(LEGACY_THEME_KEY) === "beertoss" ? "beertoss" : "leberschuss";
}

const DARK = {
  surface: "#0b0d0c",
  raised: "#1d2224",
  deep: "#15191a",
  panel: "#15191a",
  line: "rgba(255,255,255,0.08)",
  lineStrong: "rgba(255,255,255,0.12)",
  /** Accent for text, icons and highlights. */
  gold: "#ffb627",
  /** Background of primary buttons and toggles (= accent, except Light/Christmas). */
  fill: "#ffb627",
  /** Text and icons on `fill`. */
  onFill: "#111111",
  /** Text on the accent (`gold`) when it's used as a background. */
  ink: "#111111",
  red: "#ff6b5b",
  redPale: "#ff8a7c",
  mint: "#7fe0a8",
  /** Main text. */
  cream: "#f3f1ea",
  muted: "#9aa19c",
  soft: "#c9cec9",
  chip: "#2a3033",
  dim: "#6b746f",
  dimmer: "#5b6460",
  tint: "rgba(255,182,39,0.10)",
  tintStrong: "rgba(255,182,39,0.16)",
  upBg: "rgba(127,224,168,0.16)",
  downBg: "rgba(255,107,91,0.18)",
  loss: "#4a5150",
  mineBg: "#1d2224",
  tab: "rgba(29,34,36,0.92)",
  streak: "#ff8a4c",
  flameBg: "rgba(255,138,76,0.16)",
  /** Top of the screen gradient. */
  grad: "#1c1713",
  /** Dim overlay behind sheets and dialogs. */
  scrim: "rgba(0,0,0,0.5)",
  /** Knob of a switched-off toggle, white text on photos etc. */
  white: "#ffffff",
  statusBar: "light" as "light" | "dark",
  /** RGB of the accent, for goldA(). */
  accentRgb: "255,182,39",
  /** RGB of the main text, for creamA(). */
  textRgb: "243,241,234",
};
type Tokens = typeof DARK;

const THEMES: Record<ThemeName, Tokens> = {
  leberschuss: DARK,
  beertoss: {
    ...DARK,
    gold: "#4cc2ff",
    fill: "#4cc2ff",
    tint: "rgba(76,194,255,0.10)",
    tintStrong: "rgba(76,194,255,0.16)",
    grad: "#101b24",
    accentRgb: "76,194,255",
  },
  // Soft light: warm off-white ground, white cards, dark-grey (not black) text, quiet hairlines.
  light: {
    ...DARK,
    surface: "#f3f1ec",
    raised: "#ffffff",
    deep: "#ffffff",
    panel: "#ffffff",
    line: "rgba(40,36,28,0.07)",
    lineStrong: "rgba(40,36,28,0.12)",
    gold: "#a86a00",
    fill: "#ffb627",
    onFill: "#1f1a10",
    ink: "#fffaf0",
    red: "#c0392b",
    redPale: "#d4584b",
    mint: "#2f8a57",
    cream: "#2b2d2a",
    muted: "#6e736d",
    soft: "#4c514b",
    chip: "#ece9e2",
    dim: "#a5aaa3",
    dimmer: "#a5aaa3",
    tint: "rgba(255,182,39,0.14)",
    tintStrong: "rgba(255,182,39,0.22)",
    upBg: "rgba(47,138,87,0.12)",
    downBg: "rgba(192,57,43,0.10)",
    loss: "#d9d5cc",
    mineBg: "#fbf6ea",
    tab: "rgba(255,255,255,0.94)",
    streak: "#b04a12",
    flameBg: "rgba(176,74,18,0.10)",
    grad: "#e9e3d6",
    scrim: "rgba(30,26,20,0.35)",
    statusBar: "dark",
    accentRgb: "168,106,0",
    textRgb: "43,45,42",
  },
  // Full Christmas: deep pine green, Christmas red for actions, gold for highlights.
  christmas: {
    ...DARK,
    surface: "#0a1510",
    raised: "#15271d",
    deep: "#102019",
    panel: "#102019",
    gold: "#f2c14e",
    fill: "#d63c35",
    onFill: "#fff7ec",
    ink: "#111111",
    red: "#ff7a6e",
    redPale: "#ff968c",
    mint: "#8fd9a8",
    cream: "#f6f1e6",
    muted: "#9fb3a6",
    soft: "#cfdcd2",
    chip: "#1e3428",
    dim: "#5d7366",
    dimmer: "#5d7366",
    tint: "rgba(242,193,78,0.12)",
    tintStrong: "rgba(242,193,78,0.18)",
    mineBg: "#1a2f24",
    tab: "rgba(16,32,25,0.94)",
    loss: "#2f4a3b",
    upBg: "rgba(143,217,168,0.16)",
    downBg: "rgba(255,122,110,0.18)",
    streak: "#ff9a5c",
    flameBg: "rgba(255,154,92,0.16)",
    grad: "#14291e",
    accentRgb: "242,193,78",
    textRgb: "246,241,230",
  },
};

const look = storedLook();
const xmasOn = read(XMAS_KEY) !== "0";
const xmasNow = xmasOn && xmasSeasonAt(new Date()) !== null;

/** The user's choice and what shows now (Christmas takes over in season). */
export const appearance = { look, xmas: xmasOn, theme: (xmasNow ? "christmas" : look) as ThemeName };

/** Tokens of a look, e.g. for the mini previews in the Appearance sheet. */
export const lookTokens = (l: Look): Tokens => THEMES[l];

export const colors: Tokens = THEMES[appearance.theme];

/** True when the BeerToss look shows (blue accent). */
export const isBeertoss = appearance.theme === "beertoss";

/** The accent at some opacity, for tints and borders. */
export const goldA = (alpha: number) => `rgba(${colors.accentRgb},${alpha})`;

/** The main text colour at some opacity, for hairlines and dashed borders. */
export const creamA = (alpha: number) => `rgba(${colors.textRgb},${alpha})`;

/** A "#rrggbb" token at some opacity. */
export function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Saves the appearance on this device and reloads the app so every screen picks it up. */
export async function setAppearance(next: { look?: Look; xmas?: boolean }) {
  try {
    if (next.look) SecureStore.setItem(LOOK_KEY, next.look);
    if (next.xmas !== undefined) SecureStore.setItem(XMAS_KEY, next.xmas ? "1" : "0");
  } catch {
    return;
  }
  try {
    await Updates.reloadAsync();
  } catch {
    // Development builds can't use expo-updates' reload.
    DevSettings.reload();
  }
}

/** Loaded in app/_layout.tsx from @expo-google-fonts. */
export const fonts = {
  body: "Barlow_400Regular",
  bodyMedium: "Barlow_500Medium",
  bodySemi: "Barlow_600SemiBold",
  bodyBold: "Barlow_700Bold",
  headSemi: "BarlowCondensed_600SemiBold",
  headBold: "BarlowCondensed_700Bold",
  display: "BarlowCondensed_800ExtraBold",
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;

/** Bottom padding for scrolling tab screens so the last button clears the floating tab bar. */
export const TAB_BAR_SPACE = 112;
