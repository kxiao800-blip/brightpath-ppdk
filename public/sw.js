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
const CACHE = "brightpath-shell-v12";
const NETWORK_TIMEOUT_MS = 4000;

const APP_SHELL = [
  "/gallery/twemoji/1f0cf.svg",
  "/gallery/twemoji/1f305.svg",
  "/gallery/twemoji/1f306.svg",
  "/gallery/twemoji/1f308.svg",
  "/gallery/twemoji/1f30d.svg",
  "/gallery/twemoji/1f319.svg",
  "/gallery/twemoji/1f31b.svg",
  "/gallery/twemoji/1f31e.svg",
  "/gallery/twemoji/1f326.svg",
  "/gallery/twemoji/1f327.svg",
  "/gallery/twemoji/1f32a.svg",
  "/gallery/twemoji/1f32c.svg",
  "/gallery/twemoji/1f330.svg",
  "/gallery/twemoji/1f331.svg",
  "/gallery/twemoji/1f333.svg",
  "/gallery/twemoji/1f33b.svg",
  "/gallery/twemoji/1f33d.svg",
  "/gallery/twemoji/1f342.svg",
  "/gallery/twemoji/1f347.svg",
  "/gallery/twemoji/1f349.svg",
  "/gallery/twemoji/1f34a.svg",
  "/gallery/twemoji/1f34b.svg",
  "/gallery/twemoji/1f34c.svg",
  "/gallery/twemoji/1f34d.svg",
  "/gallery/twemoji/1f34e.svg",
  "/gallery/twemoji/1f350.svg",
  "/gallery/twemoji/1f352.svg",
  "/gallery/twemoji/1f353.svg",
  "/gallery/twemoji/1f369.svg",
  "/gallery/twemoji/1f36a.svg",
  "/gallery/twemoji/1f370.svg",
  "/gallery/twemoji/1f37d.svg",
  "/gallery/twemoji/1f380.svg",
  "/gallery/twemoji/1f381.svg",
  "/gallery/twemoji/1f382.svg",
  "/gallery/twemoji/1f388.svg",
  "/gallery/twemoji/1f389.svg",
  "/gallery/twemoji/1f392.svg",
  "/gallery/twemoji/1f3a7.svg",
  "/gallery/twemoji/1f3a8.svg",
  "/gallery/twemoji/1f3aa.svg",
  "/gallery/twemoji/1f3ab.svg",
  "/gallery/twemoji/1f3ae.svg",
  "/gallery/twemoji/1f3af.svg",
  "/gallery/twemoji/1f3b2.svg",
  "/gallery/twemoji/1f3b3.svg",
  "/gallery/twemoji/1f3b7.svg",
  "/gallery/twemoji/1f3b8.svg",
  "/gallery/twemoji/1f3ba.svg",
  "/gallery/twemoji/1f3bb.svg",
  "/gallery/twemoji/1f3c0.svg",
  "/gallery/twemoji/1f3c6.svg",
  "/gallery/twemoji/1f3d3.svg",
  "/gallery/twemoji/1f3dd.svg",
  "/gallery/twemoji/1f3df.svg",
  "/gallery/twemoji/1f3e0.svg",
  "/gallery/twemoji/1f3e1.svg",
  "/gallery/twemoji/1f3e5.svg",
  "/gallery/twemoji/1f3e6.svg",
  "/gallery/twemoji/1f3e8.svg",
  "/gallery/twemoji/1f3eb.svg",
  "/gallery/twemoji/1f3f7.svg",
  "/gallery/twemoji/1f3f8.svg",
  "/gallery/twemoji/1f404.svg",
  "/gallery/twemoji/1f406.svg",
  "/gallery/twemoji/1f407.svg",
  "/gallery/twemoji/1f40a.svg",
  "/gallery/twemoji/1f40c.svg",
  "/gallery/twemoji/1f40e.svg",
  "/gallery/twemoji/1f410.svg",
  "/gallery/twemoji/1f411.svg",
  "/gallery/twemoji/1f413.svg",
  "/gallery/twemoji/1f416.svg",
  "/gallery/twemoji/1f418.svg",
  "/gallery/twemoji/1f419.svg",
  "/gallery/twemoji/1f41b.svg",
  "/gallery/twemoji/1f41c.svg",
  "/gallery/twemoji/1f41d.svg",
  "/gallery/twemoji/1f41e.svg",
  "/gallery/twemoji/1f420.svg",
  "/gallery/twemoji/1f422.svg",
  "/gallery/twemoji/1f426.svg",
  "/gallery/twemoji/1f42a.svg",
  "/gallery/twemoji/1f42c.svg",
  "/gallery/twemoji/1f42d.svg",
  "/gallery/twemoji/1f433.svg",
  "/gallery/twemoji/1f437.svg",
  "/gallery/twemoji/1f438.svg",
  "/gallery/twemoji/1f440.svg",
  "/gallery/twemoji/1f442.svg",
  "/gallery/twemoji/1f44b.svg",
  "/gallery/twemoji/1f44d.svg",
  "/gallery/twemoji/1f44e.svg",
  "/gallery/twemoji/1f44f.svg",
  "/gallery/twemoji/1f454.svg",
  "/gallery/twemoji/1f455.svg",
  "/gallery/twemoji/1f456.svg",
  "/gallery/twemoji/1f45a.svg",
  "/gallery/twemoji/1f463.svg",
  "/gallery/twemoji/1f466.svg",
  "/gallery/twemoji/1f46d.svg",
  "/gallery/twemoji/1f48c.svg",
  "/gallery/twemoji/1f49b.svg",
  "/gallery/twemoji/1f4a7.svg",
  "/gallery/twemoji/1f4ac.svg",
  "/gallery/twemoji/1f4b0.svg",
  "/gallery/twemoji/1f4ba.svg",
  "/gallery/twemoji/1f4ca.svg",
  "/gallery/twemoji/1f4cf.svg",
  "/gallery/twemoji/1f4d0.svg",
  "/gallery/twemoji/1f4d2.svg",
  "/gallery/twemoji/1f4d5.svg",
  "/gallery/twemoji/1f4d6.svg",
  "/gallery/twemoji/1f4da.svg",
  "/gallery/twemoji/1f4db.svg",
  "/gallery/twemoji/1f4dd.svg",
  "/gallery/twemoji/1f4de.svg",
  "/gallery/twemoji/1f4f0.svg",
  "/gallery/twemoji/1f4f1.svg",
  "/gallery/twemoji/1f4f7.svg",
  "/gallery/twemoji/1f508.svg",
  "/gallery/twemoji/1f50a.svg",
  "/gallery/twemoji/1f50d.svg",
  "/gallery/twemoji/1f50e.svg",
  "/gallery/twemoji/1f511.svg",
  "/gallery/twemoji/1f514.svg",
  "/gallery/twemoji/1f51f.svg",
  "/gallery/twemoji/1f520.svg",
  "/gallery/twemoji/1f522.svg",
  "/gallery/twemoji/1f524.svg",
  "/gallery/twemoji/1f528.svg",
  "/gallery/twemoji/1f536.svg",
  "/gallery/twemoji/1f537.svg",
  "/gallery/twemoji/1f550.svg",
  "/gallery/twemoji/1f551.svg",
  "/gallery/twemoji/1f552.svg",
  "/gallery/twemoji/1f554.svg",
  "/gallery/twemoji/1f556.svg",
  "/gallery/twemoji/1f558.svg",
  "/gallery/twemoji/1f577.svg",
  "/gallery/twemoji/1f58a.svg",
  "/gallery/twemoji/1f58c.svg",
  "/gallery/twemoji/1f590.svg",
  "/gallery/twemoji/1f5bc.svg",
  "/gallery/twemoji/1f5c2.svg",
  "/gallery/twemoji/1f5d1.svg",
  "/gallery/twemoji/1f5e3.svg",
  "/gallery/twemoji/1f5fa.svg",
  "/gallery/twemoji/1f622.svg",
  "/gallery/twemoji/1f642.svg",
  "/gallery/twemoji/1f64b.svg",
  "/gallery/twemoji/1f680.svg",
  "/gallery/twemoji/1f681.svg",
  "/gallery/twemoji/1f682.svg",
  "/gallery/twemoji/1f68c.svg",
  "/gallery/twemoji/1f68f.svg",
  "/gallery/twemoji/1f690.svg",
  "/gallery/twemoji/1f692.svg",
  "/gallery/twemoji/1f693.svg",
  "/gallery/twemoji/1f695.svg",
  "/gallery/twemoji/1f697.svg",
  "/gallery/twemoji/1f69a.svg",
  "/gallery/twemoji/1f69c.svg",
  "/gallery/twemoji/1f6aa.svg",
  "/gallery/twemoji/1f6b0.svg",
  "/gallery/twemoji/1f6b2.svg",
  "/gallery/twemoji/1f6bd.svg",
  "/gallery/twemoji/1f6bf.svg",
  "/gallery/twemoji/1f6c1.svg",
  "/gallery/twemoji/1f6cf.svg",
  "/gallery/twemoji/1f6d1.svg",
  "/gallery/twemoji/1f6d2.svg",
  "/gallery/twemoji/1f6dd.svg",
  "/gallery/twemoji/1f6f8.svg",
  "/gallery/twemoji/1f912.svg",
  "/gallery/twemoji/1f91d.svg",
  "/gallery/twemoji/1f92b.svg",
  "/gallery/twemoji/1f941.svg",
  "/gallery/twemoji/1f950.svg",
  "/gallery/twemoji/1f952.svg",
  "/gallery/twemoji/1f954.svg",
  "/gallery/twemoji/1f955.svg",
  "/gallery/twemoji/1f956.svg",
  "/gallery/twemoji/1f95b.svg",
  "/gallery/twemoji/1f95d.svg",
  "/gallery/twemoji/1f95e.svg",
  "/gallery/twemoji/1f966.svg",
  "/gallery/twemoji/1f968.svg",
  "/gallery/twemoji/1f96b.svg",
  "/gallery/twemoji/1f96c.svg",
  "/gallery/twemoji/1f973.svg",
  "/gallery/twemoji/1f980.svg",
  "/gallery/twemoji/1f981.svg",
  "/gallery/twemoji/1f986.svg",
  "/gallery/twemoji/1f988.svg",
  "/gallery/twemoji/1f98b.svg",
  "/gallery/twemoji/1f98f.svg",
  "/gallery/twemoji/1f991.svg",
  "/gallery/twemoji/1f992.svg",
  "/gallery/twemoji/1f993.svg",
  "/gallery/twemoji/1f997.svg",
  "/gallery/twemoji/1f9ad.svg",
  "/gallery/twemoji/1f9b7.svg",
  "/gallery/twemoji/1f9c1.svg",
  "/gallery/twemoji/1f9c5.svg",
  "/gallery/twemoji/1f9ca.svg",
  "/gallery/twemoji/1f9cd.svg",
  "/gallery/twemoji/1f9d1.svg",
  "/gallery/twemoji/1f9d2.svg",
  "/gallery/twemoji/1f9e6.svg",
  "/gallery/twemoji/1f9e9.svg",
  "/gallery/twemoji/1f9f1.svg",
  "/gallery/twemoji/1f9f6.svg",
  "/gallery/twemoji/1f9f8.svg",
  "/gallery/twemoji/1f9f9.svg",
  "/gallery/twemoji/1f9fa.svg",
  "/gallery/twemoji/1f9fb.svg",
  "/gallery/twemoji/1f9fc.svg",
  "/gallery/twemoji/1f9fd.svg",
  "/gallery/twemoji/1f9fe.svg",
  "/gallery/twemoji/1fa73.svg",
  "/gallery/twemoji/1fa7a.svg",
  "/gallery/twemoji/1fa81.svg",
  "/gallery/twemoji/1fa88.svg",
  "/gallery/twemoji/1fa90.svg",
  "/gallery/twemoji/1fa91.svg",
  "/gallery/twemoji/1fa9e.svg",
  "/gallery/twemoji/1faa5.svg",
  "/gallery/twemoji/1fab5.svg",
  "/gallery/twemoji/1fac2.svg",
  "/gallery/twemoji/23f3.svg",
  "/gallery/twemoji/2600.svg",
  "/gallery/twemoji/2601.svg",
  "/gallery/twemoji/2602.svg",
  "/gallery/twemoji/260e.svg",
  "/gallery/twemoji/267b.svg",
  "/gallery/twemoji/2696.svg",
  "/gallery/twemoji/26a1.svg",
  "/gallery/twemoji/26bd.svg",
  "/gallery/twemoji/26f5.svg",
  "/gallery/twemoji/2702.svg",
  "/gallery/twemoji/2709.svg",
  "/gallery/twemoji/270b.svg",
  "/gallery/twemoji/270f.svg",
  "/gallery/twemoji/2744.svg",
  "/gallery/twemoji/2753.svg",
  "/gallery/twemoji/2795.svg",
  "/gallery/twemoji/2796.svg",
  "/gallery/twemoji/27a1.svg",
  "/gallery/twemoji/2b05.svg",
  "/gallery/twemoji/2b50.svg",
  "/",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/gallery/apple.jpg",
  "/gallery/baby.png",
  "/gallery/bag.jpg",
  "/gallery/ball.jpg",
  "/gallery/banana.jpg",
  "/gallery/bird.jpg",
  "/gallery/book.jpg",
  "/gallery/boy.png",
  "/gallery/bread.jpg",
  "/gallery/butterfly.jpg",
  "/gallery/car.jpg",
  "/gallery/cat.jpg",
  "/gallery/chair.jpg",
  "/gallery/circle.png",
  "/gallery/cloud.png",
  "/gallery/crescent.png",
  "/gallery/cup.jpg",
  "/gallery/diamond.png",
  "/gallery/dog.jpg",
  "/gallery/door.png",
  "/gallery/ear.png",
  "/gallery/egg.jpg",
  "/gallery/elephant.jpg",
  "/gallery/eye.png",
  "/gallery/father.png",
  "/gallery/fish.jpg",
  "/gallery/flower.png",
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
  "/gallery/letter-g.svg",
  "/gallery/letter-h.svg",
  "/gallery/letter-i.svg",
  "/gallery/letter-j.svg",
  "/gallery/letter-k.svg",
  "/gallery/letter-l.svg",
  "/gallery/letter-m.svg",
  "/gallery/letter-n.svg",
  "/gallery/letter-o.svg",
  "/gallery/letter-p.svg",
  "/gallery/letter-q.svg",
  "/gallery/letter-r.svg",
  "/gallery/letter-s.svg",
  "/gallery/letter-t.svg",
  "/gallery/letter-u.svg",
  "/gallery/letter-v.svg",
  "/gallery/letter-w.svg",
  "/gallery/letter-x.svg",
  "/gallery/letter-y.svg",
  "/gallery/letter-z.svg",
  "/gallery/pattern-1.svg",
  "/gallery/pattern-2.svg",
  "/gallery/pattern-3.svg",
  "/gallery/pattern-4.svg",
  "/gallery/pattern-5.svg",
  "/gallery/pattern-6.svg",
  "/gallery/plus-1-1.svg",
  "/gallery/plus-1-2.svg",
  "/gallery/plus-2-2.svg",
  "/gallery/plus-3-2.svg",
  "/gallery/plus-4-2.svg",
  "/gallery/plus-4-3.svg",
  "/gallery/plus-5-3.svg",
  "/gallery/plus-5-5.svg",
  "/gallery/minus-2-1.svg",
  "/gallery/minus-3-1.svg",
  "/gallery/minus-4-2.svg",
  "/gallery/minus-5-2.svg",
  "/gallery/minus-6-2.svg",
  "/gallery/minus-7-3.svg",
  "/gallery/minus-8-2.svg",
  "/gallery/minus-10-3.svg",
  "/gallery/lion.jpg",
  "/gallery/milk.jpg",
  "/gallery/mother.png",
  "/gallery/nose.png",
  "/gallery/octagon.png",
  "/gallery/orange.jpg",
  "/gallery/oval.png",
  "/gallery/parallelogram.png",
  "/gallery/pencil.jpg",
  "/gallery/pentagon.png",
  "/gallery/puzzle-jungle.jpg",
  "/gallery/puzzle-sea.jpg",
  "/gallery/puzzle-space.jpg",
  "/gallery/rabbit.jpg",
  "/gallery/rain.png",
  "/gallery/rectangle.png",
  "/gallery/rice.jpg",
  "/gallery/sad.png",
  "/gallery/semicircle.png",
  "/gallery/shirt.jpg",
  "/gallery/shoe.jpg",
  "/gallery/socks.jpg",
  "/gallery/spoon.jpg",
  "/gallery/square.png",
  "/gallery/star.png",
  "/gallery/sun.png",
  "/gallery/table.jpg",
  "/gallery/trapezoid.png",
  "/gallery/tree.png",
  "/gallery/triangle.png",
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
          keys.filter((key) => key.startsWith("brightpath-shell-") && key !== CACHE).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  const urls = new Set();
  for (const path of data.urls) {
    if (typeof path !== "string" || !path.startsWith("/")) continue;
    try {
      const url = new URL(path, self.location.origin);
      if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) continue;
      urls.add(url.href);
    } catch {
      // Ignore an invalid asset without interrupting the rest of the download.
    }
  }
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled([...urls].map(async (url) => {
        if (!(await cache.match(url))) await cache.add(url);
      }))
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
