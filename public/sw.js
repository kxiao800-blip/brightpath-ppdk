/* BrightPath PPDK service worker (T7.1 / PRD §8 offline cold start).
 *
 * Strategy:
 *  - app shell (login route + manifest + icons + the whole picture gallery)
 *    is precached, so a fully closed app reopens with airplane mode ON;
 *  - navigations are network-first with a timeout, then fall back to the
 *    cached route and finally to the cached "/" shell;
 *  - same-origin static assets are cache-first (immutable Next chunks);
 *  - /api/* is NEVER cached: those responses are authorized, dynamic data
 *    (the v1 cache-first bug served stale teacher data and is guarded here);
 *  - the page can ask for extra URLs to be cached after download
 *    (T7.5 course download: pictures/audio of assigned activities).
 */
const CACHE = "brightpath-shell-v3";
const NETWORK_TIMEOUT_MS = 4000;

const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/gallery/apple.svg",
  "/gallery/baby.svg",
  "/gallery/bag.svg",
  "/gallery/ball.svg",
  "/gallery/car.svg",
  "/gallery/cat.svg",
  "/gallery/circle.svg",
  "/gallery/cup.svg",
  "/gallery/dog.svg",
  "/gallery/father.svg",
  "/gallery/fish.svg",
  "/gallery/flower.svg",
  "/gallery/letter-a.svg",
  "/gallery/letter-b.svg",
  "/gallery/letter-c.svg",
  "/gallery/mother.svg",
  "/gallery/shoe.svg",
  "/gallery/spoon.svg",
  "/gallery/square.svg",
  "/gallery/star.svg",
  "/gallery/sun.svg",
  "/gallery/triangle.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  const urls = data.urls.filter(
    (url) => typeof url === "string" && url.startsWith("/")
  );
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(urls.map((url) => cache.add(url).catch(() => null)))
    )
  );
});

function networkFirst(request) {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, NETWORK_TIMEOUT_MS);

    fetch(request)
      .then((response) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        resolve(response);
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      });
  }).then(async (fresh) => {
    if (fresh) return fresh;
    return (
      (await caches.match(request)) ||
      (await caches.match("/")) ||
      new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } })
    );
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Authorized, dynamic data must never be served from cache.
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(
            () =>
              new Response("Offline", {
                status: 503,
                headers: { "content-type": "text/plain" },
              })
          )
    )
  );
});
