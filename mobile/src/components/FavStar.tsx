/**
 * FavStar
 *
 * The favourite-crew star (design: crew switcher on Home / Crew, chips and
 * "Elo per crew" on Me): filled in the accent colour when the crew is a
 * favourite, an outline otherwise. Pure drawing; the caller makes it a button.
 *
 * Exports: FavStar
 */
import Svg, { Path } from "react-native-svg";
import { colors } from "@/theme";

export function FavStar({ on, size = 18, color }: { on: boolean; size?: number; color?: string }) {
  const c = color ?? (on ? colors.gold : colors.muted);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={on ? c : "none"} stroke={c} strokeWidth={1.8} strokeLinejoin="round">
      <Path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z" />
    </Svg>
  );
}
