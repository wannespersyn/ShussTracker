/**
 * App shell layout
 *
 * Route group (app): every signed-in screen. Redirects to onboarding without
 * a session, renders the bottom nav, and paints the remembered crew's game
 * theme (`data-game`, lib/rules.ts) so BeerToss crews get their own accent.
 * From 1 Dec to 6 Jan it also marks the Christmas season (`data-season`)
 * and lets a little snow fall behind the top of every screen, unless the
 * crew switched the Christmas look off (lib/board.ts, lib/season.ts).
 * Data: the look comes from a cross-request cache (lib/crew-look.ts).
 */
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveLook } from "@/lib/crew-look";
import { BottomNav } from "@/components/layout/BottomNav";
import { XmasSnow } from "@/components/xmas/Xmas";
import { xmasSeasonAt } from "@/lib/season";

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/onboarding");
  const { theme, xmas } = await getActiveLook();
  const christmas = xmas && xmasSeasonAt() !== null;

  return (
    <div className="relative flex-1 flex flex-col" data-game={theme} data-season={christmas ? "xmas" : undefined}>
      {children}
      {christmas && <XmasSnow />}
      <BottomNav currentUserId={session.user.id} />
    </div>
  );
}
