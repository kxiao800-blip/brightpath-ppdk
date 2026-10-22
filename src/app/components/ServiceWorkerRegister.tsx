"use client";

import { useEffect } from "react";

/**
 * Registers the PWA service worker (public/sw.js) for offline cold start.
 *
 * Production only: dev server chunk URLs are stable, so a cache-first service
 * worker would keep serving yesterday's JavaScript and leave the app stuck on
 * the loading screen. In development we instead remove any registration and
 * cached shell left behind by an earlier session.
 */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((entry) => entry.unregister())))
        .then(() => (typeof caches === "undefined" ? [] : caches.keys()))
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .catch(() => {
          // Dev cleanup is best-effort; never block the app on it.
        });
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  }, []);

  return null;
}
