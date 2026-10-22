"use client";

import { useEffect } from "react";

/**
 * Registers the PWA service worker (public/sw.js) for offline cold start.
 *
 * Production only: dev server chunk URLs are stable, so a cache-first service
 * worker would keep serving yesterday's JavaScript and leave the app stuck on
 * the loading screen. In development we instead remove any registration and
 * cached shell left behind by an earlier session.
 *
 * First visit caveat: the page loads its JavaScript before the worker takes
 * control, so those chunks would miss the cache and a later cold start offline
 * would show a blank shell. After activation we therefore hand the worker the
 * chunk URLs the page actually used, filling the cache for the next start.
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

    navigator.serviceWorker
      .register("/sw.js")
      .then(async (registration) => {
        await navigator.serviceWorker.ready;
        const worker = registration.active ?? navigator.serviceWorker.controller;
        if (!worker) return;

        const urls = new Set<string>();
        for (const entry of performance.getEntriesByType("resource")) {
          try {
            const url = new URL(entry.name);
            if (url.origin === window.location.origin && url.pathname.startsWith("/_next/static/")) {
              urls.add(url.pathname + url.search);
            }
          } catch {
            // ignore malformed entries
          }
        }
        if (urls.size > 0) {
          worker.postMessage({ type: "CACHE_URLS", urls: [...urls] });
        }
      })
      .catch((error) => {
        console.error("Service worker registration failed:", error);
      });
  }, []);

  return null;
}
