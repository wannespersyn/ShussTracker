/**
 * Beta data access: per-user opt-in and feature switches, beta feedback
 * (stored in the shared `feedback` table with `feature` + `rating` set).
 * Callers authorize first; these functions trust the
 * userId they get.
 */
import { cache } from "react";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { feedback, users } from "@/lib/db/schema";
import { betaEnabled, type BetaKey, type BetaState } from "@/lib/beta";

/** One read per request, however many components ask. */
export const getBetaState = cache(async (userId: string): Promise<BetaState> => {
  const row = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { betaOptIn: true, betaJoinedAt: true, betaDisabled: true },
  });
  return { optIn: row?.betaOptIn ?? false, joinedAt: row?.betaJoinedAt ?? null, disabled: row?.betaDisabled ?? [] };
});

/** Gate for feature code: true only if the user is in the beta and hasn't
 * switched this feature off. */
export async function hasBeta(userId: string, key: BetaKey): Promise<boolean> {
  return betaEnabled(await getBetaState(userId), key);
}

/** Joining resets `betaJoinedAt` so the "new" badge only counts features
 * added since; leaving keeps it, which is how admin counts "left". */
export async function setBetaOptIn(userId: string, on: boolean) {
  await db
    .update(users)
    .set(on ? { betaOptIn: true, betaJoinedAt: new Date() } : { betaOptIn: false })
    .where(eq(users.id, userId));
}

export async function setBetaFeature(userId: string, key: BetaKey, on: boolean) {
  await db
    .update(users)
    .set({
      betaDisabled: on
        ? sql`array_remove(${users.betaDisabled}, ${key})`
        : sql`array_append(array_remove(${users.betaDisabled}, ${key}), ${key})`,
    })
    .where(eq(users.id, userId));
}

export async function submitBetaFeedback(input: {
  userId: string;
  groupId?: string | null;
  feature: string;
  rating: number | null;
  text: string;
}) {
  await db.insert(feedback).values({
    userId: input.userId,
    groupId: input.groupId ?? null,
    type: "other",
    feature: input.feature,
    rating: input.rating,
    text: input.text,
  });
}
