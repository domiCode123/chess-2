const CACHE_NAME = "chess2-v32";

const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./src/app.js",
  "./src/audio.js",
  "./src/p2p.js",
  "./src/storage.js",
  "./src/engine/constants.js",
  "./src/engine/hooks.js",
  "./src/engine/state.js",
  "./src/engine/replay.js",
  "./src/engine/rules.js",
  "./src/engine/cards-catalog.js",
  "./src/engine/cards-catalog-extra.js",
  "./src/engine/cards.js",
  "./src/engine/victory-cards.js",
  "./src/engine/ai.js",
  "./src/engine/ai-worker.js",
  "./src/ui/pieces.js",
  "./src/ui/board.js",
  "./src/ui/fx.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          ASSETS.map((asset) =>
            fetch(new Request(asset, { cache: "reload" })).then((response) => {
              if (!response.ok) {
                throw new Error(`Failed to cache ${asset}: ${response.status}`);
              }
              return cache.put(asset, response);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

async function fetchAndCache(req, cacheName) {
  const response = await fetch(req, { cache: "no-cache" });
  if (response && response.status === 200 && response.type === "basic") {
    const cache = await caches.open(cacheName);
    cache.put(req, response.clone());
  }
  return response;
}

function networkFirstWithTimeout(req, timeoutMs = 3000) {
  return caches.match(req).then((cached) => {
    const networkPromise = fetchAndCache(req, CACHE_NAME);

    if (!cached) {
      return networkPromise.catch(() => {
        if (req.mode === "navigate") {
          return caches.match("./index.html");
        }
        return new Response("Offline", { status: 503 });
      });
    }

    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(cached);
        }
      }, timeoutMs);

      networkPromise
        .then((response) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(response);
          }
        })
        .catch(() => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            if (req.mode === "navigate") {
              resolve(caches.match("./index.html").then((fallback) => fallback || cached));
            } else {
              resolve(cached);
            }
          }
        });
    });
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes("/icons/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((response) => {
            if (response && response.status === 200 && response.type === "basic") {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return response;
          })
          .catch(() => new Response("Offline", { status: 503 }));
      })
    );
    return;
  }

  event.respondWith(networkFirstWithTimeout(req, 3000));
});
