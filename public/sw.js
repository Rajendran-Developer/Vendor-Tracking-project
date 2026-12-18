// Minimal PWA service worker.
// This app is data-driven (live vendor/PO/invoice records via authenticated
// API calls), so it deliberately does NOT cache API responses or app pages —
// that would risk serving stale financial data or broken auth state. It only
// caches static, immutable assets to speed up repeat loads and installs, and
// shows a friendly offline page when navigation fails with no connection.

const CACHE_NAME = "vt-static-v1";
const STATIC_ASSETS = ["/icons/icon-192.png", "/icons/icon-512.png", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never cache API calls or app pages — always hit the network so data stays live.
  if (url.pathname.startsWith("/api/")) return;

  // Static assets under /_next/static are content-hashed and safe to cache-first.
  if (url.pathname.startsWith("/_next/static/") || STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        return res;
      }))
    );
    return;
  }

  // Page navigations: network-first, fall back to a minimal offline notice.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            "<!doctype html><html><head><meta charset='utf-8'><title>Offline</title></head><body style='font-family:sans-serif;padding:2rem;text-align:center'><h1>You're offline</h1><p>Reconnect to continue using the IT Procurement system.</p></body></html>",
            { headers: { "Content-Type": "text/html" } }
          )
      )
    );
  }
});
