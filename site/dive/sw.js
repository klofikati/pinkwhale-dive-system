/* Pinkwhale Dive PWA worker. Scoped to /dive/; keeps its cache separate from the PWC site worker. */
const VERSION = "pwds-20261206-v11";
const TILE_CACHE = "pwds-tiles";
const CORE = [
  "/dive/",
  "/dive/manifest.webmanifest",
  "/dive/app.css?v=8",
  "/dive/app.js?v=10",
  "/apps.css?v=1",
  "/logbook/",
  "/divemap/",
  "/data/dive-sites.json",
  "/img/whale-logo.png",
  "/icons/icon-192.png",
  "/icons/apple-touch-icon.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/shared/dive-core/logbook-store.js?v=1",
  "/shared/dive-core/map-store.js?v=1",
  "/shared/dive-core/backup-formats.js?v=1",
  "/shared/dive-core/format-core.js?v=2",
  "/shared/dive-ui/dom.js?v=2",
  "/shared/dive-ui/logbook-screen.js?v=2",
  "/shared/dive-ui/map-screen.js?v=2"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(VERSION)
      .then(function (cache) { return Promise.all(CORE.map(function (url) { return cache.add(url).catch(function () {}); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf("pwds-") === 0 && key !== VERSION && key !== TILE_CACHE;
      }).map(function (key) { return caches.delete(key); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);

  if (url.hostname === "tile.openstreetmap.org") {
    event.respondWith(
      caches.open(TILE_CACHE).then(function (cache) {
        return cache.match(request).then(function (cached) {
          if (cached) return cached;
          return fetch(request).then(function (response) {
            if (response && (response.ok || response.type === "opaque")) cache.put(request, response.clone()).catch(function () {});
            return response;
          }).catch(function () { return cached || Response.error(); });
        });
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && url.pathname.indexOf("/dive/") === 0) {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) caches.open(VERSION).then(function (cache) { cache.put(request, response.clone()); });
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) { return cached || caches.match("/dive/"); });
      })
    );
    return;
  }

  event.respondWith(
    caches.open(VERSION).then(function (cache) {
      return cache.match(request).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          if (response && response.ok) cache.put(request, response.clone()).catch(function () {});
          return response;
        }).catch(function () { return cached || Response.error(); });
      });
    })
  );
});
