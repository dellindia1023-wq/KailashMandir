/* Service worker — network-first for HTML, JS/CSS, icons & manifest, plus native PWA phone notifications */
const CACHE_NAME = "kailash-temple-pwa-v7";
const RUNTIME_DATA_CACHE = "kailash-temple-runtime-v2";

const PRECACHE_ASSETS = [
  "/manifest.json?v=7",
  "/favicon.png?v=7",
  "/apple-touch-icon.png?v=7",
  "/logo.png?v=7",
  "/icons/icon-192x192.png?v=7",
  "/icons/icon-512x512.png?v=7",
  "/icons/icon-maskable-192x192.png?v=7",
  "/icons/icon-maskable-512x512.png?v=7",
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

// Native Web Push event handler
self.addEventListener("push", (event) => {
  let payload = {
    title: "Kailash Mahadev Mandir, Agra",
    body: "Har Har Mahadev · New temple update received.",
    url: "/",
    tag: "kailash-temple-push",
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || parsed.message || payload.body,
        url: parsed.data?.url || parsed.url || "/",
        tag: parsed.tag || payload.tag,
      };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/icon-maskable-192x192.png?v=7",
      badge: "/icons/icon-192x192.png?v=7",
      tag: payload.tag,
      vibrate: [140, 70, 140],
      data: { url: payload.url },
    })
  );
});

// Deep-link to exact temple / role page when user taps phone notification
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client && typeof client.navigate === "function") {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

const isNavigation = (request) =>
  request.mode === "navigate" ||
  request.headers.get("accept")?.includes("text/html");

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  if (isNavigation(event.request)) {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match("/index.html").then((r) => r || caches.match("/") || Response.error())
      )
    );
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request).then((r) => r || Response.error()))
    );
    return;
  }

  const isTempleReadApi =
    url.hostname.includes("supabase.co") &&
    url.pathname.includes("/rest/v1/") &&
    /aarti_schedule|darshan_schedule|pujas|events|homepage_settings|about_settings|festival_darshan_passes|temple_deities|temple_sanctum_settings|yatra_guide_items|panchang_overrides|temple_notification_rules/i.test(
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
          .catch(() => cache.match(event.request).then((r) => r || Response.error()))
      )
    );
    return;
  }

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
        .catch(() => caches.match(event.request).then((r) => r || Response.error()))
    );
    return;
  }

  // Let browser handle external/Supabase REST requests natively unless cached
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((r) => r || Response.error()))
  );
});
