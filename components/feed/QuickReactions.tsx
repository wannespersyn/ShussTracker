/**
 * QuickReactions
 *
 * Reaction buttons right on a feed highlight, so people react without
 * opening the game. Counts update at once; the server action stores the
 * toggle (and notifies like on the game page).
 *
 * Data: toggleReactionAction (crew members only).
 */
"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { ReactionIcon, REACTION_LABEL } from "@/components/game/ReactionIcon";
import { toggleReactionAction } from "@/app/(app)/game/[gameId]/actions";
import type { Reaction, ReactionTally } from "@/lib/db/activity";

export function QuickReactions({ gameId, initial }: Readonly<{ gameId: string; initial: ReactionTally[] }>) {
  const [tally, setTally] = useState(initial);
  const [, startTransition] = useTransition();

  function toggle(reaction: Reaction) {
    setTally((all) =>
      all.map((r) => (r.reaction === reaction ? { ...r, reactedByMe: !r.reactedByMe, count: r.count + (r.reactedByMe ? -1 : 1) } : r)),
    );
    startTransition(async () => {
      try {
        await toggleReactionAction(gameId, reaction);
      } catch {
        setTally(initial);
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {tally.map((r) => (
        <button
          key={r.reaction}
          type="button"
          onClick={() => toggle(r.reaction)}
          aria-pressed={r.reactedByMe}
          aria-label={`${REACTION_LABEL[r.reaction]} (${r.count})`}
          className={cn(
            "h-9 px-3 rounded-pill border flex items-center gap-1.5 font-heading font-bold text-sm",
            r.reactedByMe ? "border-gold bg-gold/14 text-gold" : "border-line-strong text-soft",
          )}
        >
          <ReactionIcon reaction={r.reaction} className="w-4 h-4" />
          {r.count}
        </button>
      ))}
    </div>
  );
}
