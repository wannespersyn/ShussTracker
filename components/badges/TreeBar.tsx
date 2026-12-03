/**
 * TreeBar (web)
 *
 * Home's "Deck the tree · crew" bar under the Christmas board banner (design
 * Home, theme Christmas): the crew's mama this season of 24, what's left, and
 * a link to your badges. Same as the app's TreeBar.
 *
 * Exports: TreeBar
 */
import Link from "next/link";
import { format, type Dictionary } from "@/lib/i18n";
import { BadgeIcon } from "@/components/badges/BadgeIcon";

export function TreeBar({ tree, href, t }: Readonly<{ tree: { mama: number; need: number; mine: number; got: boolean }; href: string; t: Dictionary }>) {
  const b = t.bdg;
  const left = Math.max(0, tree.need - tree.mama);
  const line = left > 0 ? format(b.treeToGo, { n: left }) : tree.mine > 0 ? b.treeDone : b.treeDoneNeed;
  const pct = Math.round(Math.min(1, tree.mama / tree.need) * 100);
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 rounded-[16px] bg-surface-deep border border-line text-cream">
      <BadgeIcon id="deck-the-tree" got={tree.got || left === 0} size={36} className="shrink-0" />
      <span className="flex-1 min-w-0 flex flex-col gap-1.25">
        <span className="flex justify-between items-baseline gap-2">
          <span className="font-heading font-bold text-[13px] tracking-[0.12em] uppercase text-muted truncate">{b.treeKicker}</span>
          <span className="font-display font-extrabold text-base">
            {Math.min(tree.mama, tree.need)}/{tree.need}
          </span>
        </span>
        <span className="h-1.5 rounded-full bg-chip overflow-hidden">
          <span className="block h-full bg-gold" style={{ width: `${pct}%` }} />
        </span>
        <span className="font-body text-xs text-soft truncate">{line}</span>
      </span>
    </Link>
  );
}
