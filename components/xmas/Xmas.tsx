/**
 * Christmas decorations
 *
 * The end-of-year look (1 Dec – 6 Jan, lib/season.ts): a Santa hat to put on
 * a logo, avatar or rank, a string of lights, a snowflake icon and a light
 * snowfall behind a screen. Pure SVG, decorative (aria-hidden) and static,
 * so nothing moves for people who prefer reduced motion.
 *
 * Exports: XmasHat, XmasLights, Snowflake, XmasSnow
 */
import type { CSSProperties } from "react";

/** A floppy Santa hat; position it absolutely over whatever wears it. */
export function XmasHat({ width = 26, className, style }: Readonly<{ width?: number; className?: string; style?: CSSProperties }>) {
  return (
    <svg aria-hidden="true" width={width} height={Math.round((width * 22) / 33)} viewBox="9 4 33 22" className={className} style={style}>
      <path d="M12.5 21.5 C12.8 13.5 17.5 6.8 24.5 6.2 C30.5 5.7 35 8.6 37.6 13.6 C34.6 11.6 31.6 11.4 30 12.8 C31.6 15.2 33 17.8 33.8 20.4 Z" fill="#D9443A" />
      <path d="M30 12.8 C31.6 15.2 33 17.8 33.8 20.4 L29.2 20.9 C29.4 17.8 29.5 15 30 12.8 Z" fill="#A8312A" />
      <rect x="11" y="19.4" width="24" height="5" rx="2.5" fill="#F3F1EA" transform="rotate(-4 23 21.8)" />
      <circle cx="37.4" cy="14.4" r="3.3" fill="#F3F1EA" />
    </svg>
  );
}

/** A string of lights hanging in three loops, full width. */
export function XmasLights({ className }: Readonly<{ className?: string }>) {
  return (
    <svg aria-hidden="true" viewBox="0 0 358 34" preserveAspectRatio="none" className={className} style={{ width: "100%", height: 34 }}>
      <path d="M0 3 Q59.7 25 119.3 3 Q179.0 25 238.7 3 Q298.3 25 358.0 3" stroke="#4A4D52" strokeWidth="1.2" fill="none" /><circle cx="23.9" cy="19.0" r="8" fill="var(--color-gold)" opacity=".18" /><circle cx="59.7" cy="23.0" r="8" fill="#FFF1CF" opacity=".18" /><circle cx="95.5" cy="19.0" r="8" fill="#DDE3EA" opacity=".18" /><circle cx="143.2" cy="19.0" r="8" fill="var(--color-gold)" opacity=".18" /><circle cx="179.0" cy="23.0" r="8" fill="#FFF1CF" opacity=".18" /><circle cx="214.8" cy="19.0" r="8" fill="#DDE3EA" opacity=".18" /><circle cx="262.5" cy="19.0" r="8" fill="var(--color-gold)" opacity=".18" /><circle cx="298.3" cy="23.0" r="8" fill="#FFF1CF" opacity=".18" /><circle cx="334.1" cy="19.0" r="8" fill="#DDE3EA" opacity=".18" /><g transform="translate(23.9 10.0) rotate(7.5)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="var(--color-gold)" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(59.7 14.0) rotate(0.0)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="#FFF1CF" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(95.5 10.0) rotate(-7.5)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="#DDE3EA" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(143.2 10.0) rotate(7.5)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="var(--color-gold)" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(179.0 14.0) rotate(0.0)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="#FFF1CF" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(214.8 10.0) rotate(-7.5)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="#DDE3EA" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(262.5 10.0) rotate(7.5)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="var(--color-gold)" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(298.3 14.0) rotate(0.0)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="#FFF1CF" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g><g transform="translate(334.1 10.0) rotate(-7.5)"><rect x="-1.8" y="-.5" width="3.6" height="4" rx=".8" fill="#2E3033" /><path d="M0 3.2 C2.9 4.6 4 8.6 0 13.6 C-4 8.6 -2.9 4.6 0 3.2 Z" fill="#DDE3EA" /><path d="M-1.2 6 C-1.6 7.6 -1.4 9.2 -.6 10.6" stroke="#FFFFFF" strokeWidth=".9" fill="none" strokeLinecap="round" opacity=".6" /></g>
    </svg>
  );
}

/** Six-armed snowflake icon in the current text colour. */
export function Snowflake({ className, size = 20 }: Readonly<{ className?: string; size?: number }>) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 12L12 2M12 6.8L9.74 4.54M12 6.8L14.26 4.54M12 4L10.59 2.59M12 4L13.41 2.59M12 12L20.66 7M16.5 9.4L17.33 6.31M16.5 9.4L19.59 10.23M18.93 8L19.45 6.07M18.93 8L20.86 8.52M12 12L20.66 17M16.5 14.6L19.59 13.77M16.5 14.6L17.33 17.69M18.93 16L20.86 15.48M18.93 16L19.45 17.93M12 12L12 22M12 17.2L14.26 19.46M12 17.2L9.74 19.46M12 20L13.41 21.41M12 20L10.59 21.41M12 12L3.34 17M7.5 14.6L6.67 17.69M7.5 14.6L4.41 13.77M5.07 16L4.55 17.93M5.07 16L3.14 15.48M12 12L3.34 7M7.5 9.4L4.41 10.23M7.5 9.4L6.67 6.31M5.07 8L3.14 8.52M5.07 8L4.55 6.07" />
    </svg>
  );
}

const FLAKES: [number, number, number, number][] = [
  [6, 4, 2, 0.45], [25, 10, 1.5, 0.3], [38, 2, 2.5, 0.4], [55, 8, 1.5, 0.3], [69, 3, 2, 0.4],
  [85, 11, 1.5, 0.25], [94, 5, 2.5, 0.35], [14, 20, 1.5, 0.2], [77, 22, 1.5, 0.2], [47, 17, 1.5, 0.2],
];

/** Light snow across the top of a screen, behind its content. */
export function XmasSnow() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 26" preserveAspectRatio="xMidYMin slice" className="pointer-events-none absolute inset-x-0 top-0 h-60 w-full">
      {FLAKES.map(([x, y, r, o], i) => (
        <circle key={i} cx={x} cy={y} r={r / 4} fill="var(--color-cream)" opacity={o} />
      ))}
    </svg>
  );
}
