/**
 * Pending games (offline queue)
 *
 * Games logged without a connection are kept in a JSON file on the phone
 * and sent to POST /api/v1/games once the API answers again. Sync runs
 * when the Log tab opens and after every successful save; a game the API
 * refuses for good (4xx) is dropped so the queue can't get stuck.
 *
 * Exports: PendingGame, enqueueGame, pendingGames, usePendingGames, syncPendingGames
 */
import { useSyncExternalStore } from "react";
import { File, Paths } from "expo-file-system";
import { api, ApiError } from "@/api/client";

export type PendingGame = {
  id: string;
  crewId: string;
  /** "Lars & Robbe" — winners and losers, for the list on the offline screen. */
  winners: string;
  losers: string;
  at: string;
  body: unknown;
};

const file = new File(Paths.document, "pending-games.json");

function load(): PendingGame[] {
  try {
    return file.exists ? (JSON.parse(file.textSync()) as PendingGame[]) : [];
  } catch {
    return [];
  }
}

let queue = load();
const listeners = new Set<() => void>();

function save(next: PendingGame[]) {
  queue = next;
  try {
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(next));
  } catch {
    // Disk full or similar: the queue still lives in memory until the app closes.
  }
  listeners.forEach((l) => l());
}

export const pendingGames = () => queue;

export function enqueueGame(game: Omit<PendingGame, "id" | "at">) {
  save([...queue, { ...game, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString() }]);
}

export function usePendingGames(): PendingGame[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => queue,
  );
}

let syncing = false;
/** Send queued games in order; stops at the first network failure. Returns how many synced. */
export async function syncPendingGames(): Promise<number> {
  if (syncing || queue.length === 0) return 0;
  syncing = true;
  let sent = 0;
  try {
    for (const g of [...queue]) {
      try {
        await api("/games", { method: "POST", body: g.body });
        sent++;
        save(queue.filter((x) => x.id !== g.id));
      } catch (e) {
        if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 401) {
          save(queue.filter((x) => x.id !== g.id));
          continue;
        }
        break;
      }
    }
  } finally {
    syncing = false;
  }
  return sent;
}
