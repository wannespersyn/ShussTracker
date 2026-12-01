/**
 * Sheet styles
 *
 * Shared pieces of the design's sheets (Invite, Add guest, Claim a guest):
 * the caps label, the big buttons, the note text and the input.
 *
 * Exports: sheet
 */
import { StyleSheet } from "react-native";
import { colors, fonts } from "@/theme";

export const sheet = StyleSheet.create({
  label: { fontFamily: fonts.headSemi, fontSize: 12, letterSpacing: 1.7, textTransform: "uppercase", color: colors.muted },
  primary: { height: 54, borderRadius: 16, backgroundColor: colors.gold, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.ink },
  outline: { height: 54, borderRadius: 16, borderWidth: 1, borderColor: colors.lineStrong, alignItems: "center", justifyContent: "center" },
  outlineText: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.cream },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  input: { height: 54, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.deep, color: colors.cream, fontFamily: fonts.bodySemi, fontSize: 17 },
  card: { borderRadius: 18, backgroundColor: colors.deep, borderWidth: 1, borderColor: colors.line },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.redPale, textAlign: "center" },
});

/** "ABC123" → "ABC-123", as the design shows codes. */
export const dashed = (code: string) => (code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code);
