/**
 * SeasonBadges
 *
 * The three end-of-year badges on a profile (lib/season-badges.ts): earned
 * ones in gold, the rest dashed with what it takes; Winterstreak shows
 * progress. Server component.
 */
import { format, type Dictionary } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { SeasonBadge, SeasonBadgeKey } from "@/lib/season-badges";
import { Snowflake } from "@/components/xmas/Xmas";

function BadgeIcon({ k }: Readonly<{ k: SeasonBadgeKey }>) {
  if (k === "winterStreak") return <Snowflake size={26} />;
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {k === "xmasShuss" ? (
        <>
          <path d="M12 3 6 11h3l-4 6h14l-4-6h3z" />
          <path d="M12 17v4" />
        </>
      ) : (
        <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
      )}
    </svg>
  );
}

export function SeasonBadges({ badges, t }: Readonly<{ badges: SeasonBadge[]; t: Dictionary }>) {
  const X = t.xbadge;
  const got = badges.filter((b) => b.got).length;
  return (
    <section aria-label={format(X.title, { n: got })} className="flex flex-col gap-2">
      <span className="flex items-center gap-2 font-heading font-bold text-[17px] tracking-[0.06em] uppercase">
        <Snowflake size={18} className="text-gold" />
        {format(X.title, { n: got })}
      </span>
      <div className="grid grid-cols-3 gap-2">
        {badges.map((b) => (
          <div
            key={b.key}
            title={X[`${b.key}Desc`]}
            className={cn(
              "aspect-square rounded-[14px] flex flex-col items-center justify-center gap-1.5 p-1.5 text-center",
              b.got ? "bg-gold/10 border border-gold text-gold" : "bg-surface-deep border border-dashed border-cream/14 text-[#5b6460]",
            )}
          >
            <BadgeIcon k={b.key} />
            <span className="font-body font-bold text-[11px] leading-tight">{X[b.key]}</span>
            {!b.got && b.need > 1 && <span className="font-body text-[10px] text-muted">{format(X.progress, { h: b.have, n: b.need })}</span>}
            <span className="sr-only">{X[`${b.key}Desc`]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
