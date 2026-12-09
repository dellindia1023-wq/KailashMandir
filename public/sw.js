/* Service worker — network-first for HTML, JS/CSS, icons & manifest so logo/deploy updates apply immediately */
const CACHE_NAME = "kailash-temple-pwa-v4";

const PRECACHE_ASSETS = [
  "/manifest.json?v=4",
  "/favicon.png?v=4",
  "/apple-touch-icon.png?v=4",
  "/logo.png?v=4",
  "/icons/icon-192x192.png?v=4",
  "/icons/icon-512x512.png?v=4",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

const isNavigation = (request) =>
  request.mode === "navigate" ||
  request.headers.get("accept")?.includes("text/html");

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // HTML / SPA routes — always fetch fresh
  if (isNavigation(event.request)) {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match("/index.html").then((r) => r || caches.match("/"))
      )
    );
    return;
  }

  // Vite hashed bundles — never serve stale cache
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Icons, logos & manifest — network-first so updated brand assets take effect immediately
  const isBrandAsset =
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.png" ||
    url.pathname === "/apple-touch-icon.png" ||
    url.pathname === "/logo.png" ||
    url.pathname === "/manifest.json";

  if (isBrandAsset) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Other static requests — network with cache fallback
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
