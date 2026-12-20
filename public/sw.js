/* Service worker — network-first for HTML, JS/CSS, icons & manifest so logo/deploy updates apply immediately */
const CACHE_NAME = "kailash-temple-pwa-v6";
const RUNTIME_DATA_CACHE = "kailash-temple-runtime-v1";

const PRECACHE_ASSETS = [
  "/manifest.json?v=6",
  "/favicon.png?v=6",
  "/apple-touch-icon.png?v=6",
  "/logo.png?v=6",
  "/icons/icon-192x192.png?v=6",
  "/icons/icon-512x512.png?v=6",
  "/icons/icon-maskable-192x192.png?v=6",
  "/icons/icon-maskable-512x512.png?v=6",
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
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== RUNTIME_DATA_CACHE)
            .map((key) => caches.delete(key))
        )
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

  // Runtime offline resilience for public temple schedules, pujas, and darshan info
  const isTempleReadApi =
    url.hostname.includes("supabase.co") &&
    url.pathname.includes("/rest/v1/") &&
    /aarti_schedule|darshan_schedule|pujas|events|homepage_settings|about_settings|festival_darshan_passes|temple_deities|temple_sanctum_settings|yatra_guide_items|panchang_overrides/i.test(
      url.pathname
    );

  if (isTempleReadApi) {
    event.respondWith(
      caches.open(RUNTIME_DATA_CACHE).then((cache) =>
        fetch(event.request)
          .then((response) => {
            if (response.ok) {
              cache.put(event.request, response.clone());
            }
            return response;
          })
          .catch(() => cache.match(event.request))
      )
    );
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
