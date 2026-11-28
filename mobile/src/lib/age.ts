/**
 * Age check (16+)
 *
 * Whether this phone confirmed the user is 16 or older. Asked once after
 * signing in (route /age); stored on the device, read synchronously at
 * startup so the root layout can guard the routes without a flash.
 *
 * Exports: useAgeConfirmed, confirmAge
 */
import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

const KEY = "shussapp.age16";

function read(): boolean {
  try {
    return SecureStore.getItem(KEY) === "yes";
  } catch {
    return false;
  }
}

let confirmed = read();
const listeners = new Set<() => void>();

/** Remember that the user is 16 or older. */
export function confirmAge() {
  confirmed = true;
  SecureStore.setItemAsync(KEY, "yes").catch(() => {});
  listeners.forEach((l) => l());
}

export function useAgeConfirmed(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => confirmed,
  );
}
