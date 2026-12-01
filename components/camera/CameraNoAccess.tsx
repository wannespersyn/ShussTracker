/**
 * CameraNoAccess
 *
 * Shown on the camera screens to players an admin hasn't invited: the
 * camera is invite-only because what it logs becomes training data.
 */
import Link from "next/link";
import { Screen } from "@/components/v2";
import type { Dictionary } from "@/lib/i18n";

export function CameraNoAccess({ t }: Readonly<{ t: Dictionary }>) {
  return (
    <Screen className="justify-center items-center text-center gap-4">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--color-gold)" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </svg>
      <h1 className="font-display font-extrabold text-3xl uppercase">{t.camLive.noAccessTitle}</h1>
      <p className="font-body text-sm text-soft max-w-80">{t.camLive.noAccessBody}</p>
      <Link href="/feedback" className="h-12 px-5 rounded-lg bg-amber text-ink flex items-center font-heading font-extrabold tracking-[0.06em] uppercase">
        {t.feedback.title}
      </Link>
    </Screen>
  );
}
