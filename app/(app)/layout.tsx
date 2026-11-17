/**
 * App shell layout
 *
 * Route group (app): every signed-in screen. Redirects to onboarding without
 * a session, renders the bottom nav, and paints the remembered crew's game
 * theme (`data-game`, lib/rules.ts) so BeerToss crews get their own accent.
 * Data: the look comes from a cross-request cache (lib/crew-look.ts).
 */
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveLook } from "@/lib/crew-look";
import { BottomNav } from "@/components/layout/BottomNav";

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/onboarding");
  const { theme } = await getActiveLook();

  return (
    <div className="flex-1 flex flex-col" data-game={theme}>
      {children}
      <BottomNav currentUserId={session.user.id} />
    </div>
  );
}
