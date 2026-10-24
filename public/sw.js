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
const CACHE = "brightpath-shell-v5";
const NETWORK_TIMEOUT_MS = 4000;

const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/gallery/apple.jpg",
  "/gallery/apple.svg",
  "/gallery/baby.png",
  "/gallery/baby.svg",
  "/gallery/bag.jpg",
  "/gallery/bag.svg",
  "/gallery/ball.jpg",
  "/gallery/ball.svg",
  "/gallery/banana.jpg",
  "/gallery/bird.jpg",
  "/gallery/book.jpg",
  "/gallery/boy.png",
  "/gallery/bread.jpg",
  "/gallery/butterfly.jpg",
  "/gallery/car.jpg",
  "/gallery/car.svg",
  "/gallery/cat.jpg",
  "/gallery/cat.svg",
  "/gallery/chair.jpg",
  "/gallery/circle.png",
  "/gallery/circle.svg",
  "/gallery/cloud.png",
  "/gallery/crescent.png",
  "/gallery/cup.jpg",
  "/gallery/cup.svg",
  "/gallery/diamond.png",
  "/gallery/dog.jpg",
  "/gallery/dog.svg",
  "/gallery/door.png",
  "/gallery/ear.png",
  "/gallery/egg.jpg",
  "/gallery/elephant.jpg",
  "/gallery/eye.png",
  "/gallery/father.png",
  "/gallery/father.svg",
  "/gallery/fish.jpg",
  "/gallery/fish.svg",
  "/gallery/flower.png",
  "/gallery/flower.svg",
  "/gallery/frog.jpg",
  "/gallery/girl.png",
  "/gallery/hand.png",
  "/gallery/happy.png",
  "/gallery/hat.jpg",
  "/gallery/heart.png",
  "/gallery/hexagon.png",
  "/gallery/kite.png",
  "/gallery/letter-a.svg",
  "/gallery/letter-b.svg",
  "/gallery/letter-c.svg",
  "/gallery/letter-d.svg",
  "/gallery/letter-e.svg",
  "/gallery/letter-f.svg",
  "/gallery/lion.jpg",
  "/gallery/milk.jpg",
  "/gallery/mother.png",
  "/gallery/mother.svg",
  "/gallery/nose.png",
  "/gallery/octagon.png",
  "/gallery/orange.jpg",
  "/gallery/oval.png",
  "/gallery/parallelogram.png",
  "/gallery/pencil.jpg",
  "/gallery/pentagon.png",
  "/gallery/puzzle-jungle.jpg",
  "/gallery/puzzle-jungle.svg",
  "/gallery/puzzle-sea.jpg",
  "/gallery/puzzle-sea.svg",
  "/gallery/puzzle-space.jpg",
  "/gallery/puzzle-space.svg",
  "/gallery/rabbit.jpg",
  "/gallery/rain.png",
  "/gallery/rectangle.png",
  "/gallery/rice.jpg",
  "/gallery/sad.png",
  "/gallery/semicircle.png",
  "/gallery/shirt.jpg",
  "/gallery/shoe.jpg",
  "/gallery/shoe.svg",
  "/gallery/socks.jpg",
  "/gallery/spoon.jpg",
  "/gallery/spoon.svg",
  "/gallery/square.png",
  "/gallery/square.svg",
  "/gallery/star.png",
  "/gallery/star.svg",
  "/gallery/sun.png",
  "/gallery/sun.svg",
  "/gallery/table.jpg",
  "/gallery/trapezoid.png",
  "/gallery/tree.png",
  "/gallery/triangle.png",
  "/gallery/triangle.svg",
  "/gallery/window.png",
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
