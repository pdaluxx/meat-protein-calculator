// Meat Protein Calculator â€” service worker
// Caches all files including meats.json so the app works fully offline
// on repeat visits.

const CACHE_NAME = "meat-protein-v1";
const URLS_TO_CACHE = [
  "/meat-protein-calculator/",
  "/meat-protein-calculator/index.html",
  "/meat-protein-calculator/css/app.css",
  "/meat-protein-calculator/js/calc.js",
  "/meat-protein-calculator/js/app.js",
  "/meat-protein-calculator/js/storage.js",
  "/meat-protein-calculator/meats.json",
  "/meat-protein-calculator/manifest.json",
  "/meat-protein-calculator/icons/icon-192.png",
  "/meat-protein-calculator/icons/icon-512.png",
  "/meat-protein-calculator/icons/apple-touch-icon.png"
];

// Install: cache everything
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(URLS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) => {
      return Promise.all(
        names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      );
    })
  );
  self.clients.claim();
});

// Fetch: cache-first for all assets (works offline)
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        // Don't cache non-GET or non-success responses
        if (!response || response.status !== 200 || response.type !== "basic") {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, clone);
        });
        return response;
      });
    })
  );
});

