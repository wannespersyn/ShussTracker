/**
 * useTournamentLive
 *
 * Loads one v2 tournament (GET /api/v1/tournaments/{id}/live) and refreshes
 * it every 8 s while the screen is focused and the tournament runs, so mats,
 * queue and standings follow the others. `act` sends an action (call next,
 * confirm, …), reloads and tells the crew screens to refresh; it returns
 * false and shows an alert when it fails.
 *
 * Exports: useTournamentLive
 */
import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useFocusEffect } from "expo-router";
import { api, ApiError } from "@/api/client";
import type { TournamentLive } from "@/lib/db/tournament-live";
import { useCrew } from "@/lib/crew";
import { useT } from "@/lib/i18n";
import { useQuery } from "@/lib/useQuery";

const POLL_MS = 8000;

export function useTournamentLive(id: string | undefined) {
  const { t } = useT();
  const { version, invalidate } = useCrew();
  const q = useQuery<{ tournament: TournamentLive }>(id ? `/tournaments/${id}/live` : null, version);
  const [busy, setBusy] = useState<string | null>(null);
  const running = !!q.data && q.data.tournament.status !== "completed";
  const { reload } = q;

  useFocusEffect(
    useCallback(() => {
      if (!running) return;
      const timer = setInterval(() => void reload(), POLL_MS);
      return () => clearInterval(timer);
    }, [running, reload]),
  );

  const act = useCallback(
    async (path: string, body?: unknown, method: "POST" | "PUT" | "PATCH" | "DELETE" = "POST"): Promise<boolean> => {
      if (!id) return false;
      setBusy(path);
      try {
        await api(`/tournaments/${id}${path}`, { method, body: body ?? {} });
        await reload();
        invalidate();
        return true;
      } catch (e) {
        Alert.alert(t.tl.failed, e instanceof ApiError && e.status === 0 ? t.app.offline : (e as Error).message);
        return false;
      } finally {
        setBusy(null);
      }
    },
    [id, reload, invalidate, t],
  );

  return { live: q.data?.tournament ?? null, error: q.error, refreshing: q.refreshing, reload, act, busy };
}
