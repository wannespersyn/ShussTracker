/**
 * ServiceWorkerRegister
 *
 * Registers public/sw.js in production only. In development the worker is
 * unregistered and its caches cleared: dev chunks under /_next/static/ have
 * no content hash, so the worker's cache-first strategy would serve stale
 * client code and cause hydration mismatches.
 */
"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .then(() => ("caches" in window ? caches.keys() : []))
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return null;
}
