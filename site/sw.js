/* Pinkwhale Club service worker. Network first for pages (so updates show at once), cached copy when offline. */
const V = 'pwc-20261205-v53.18';
const CORE = ['/v53/', '/', '/book/', '/logbook/', '/style.css', '/slides.js', '/img/whale-logo.png', '/icons/icon-192.png', '/offline/', '/divemap/', '/data/dive-sites.json', '/diver/', '/diver/diver.css?v=7', '/diver/onboarding.js?v=3', '/diver/centre-operations.js?v=1', '/diver/centre-operations.css?v=1', '/diver/centre-pricing.js?v=1', '/diver/centre-pricing.css?v=1', '/diver/brand.css?v=2', '/diver/dates.js?v=1', '/diver/theme.css?v=2', '/apps.css?v=1', '/diver/avatar.js?v=1', '/diver/media.js?v=1', '/diver/ocr.js?v=1', '/diver/diver.js?v=12', '/shared/dive-core/logbook-store.js?v=1', '/shared/dive-core/map-store.js?v=1', '/shared/dive-core/backup-formats.js?v=1', '/shared/dive-core/format-core.js?v=1', '/shared/dive-ui/dom.js?v=1', '/shared/dive-ui/logbook-screen.js?v=1', '/shared/dive-ui/map-screen.js?v=1', '/diver/branding.js?v=1', '/diver/branding.css?v=1', '/diver/js/safety.js?v=7', '/diver/js/core/db.js', '/diver/js/core/legacy.js', '/diver/js/core/snapshot.js', '/diver/js/core/ui.js', '/dive-centre/', '/dive-centre/centre.css?v=6c3', '/dive-centre/centre.js?v=6c3', '/dive-centre/rules.js?v=6c3', '/dive-centre/store.js?v=6c3'];
const TILES = 'pwc-tiles';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
/* Delete only this worker's own older versions (pwc-2…). Other caches on the origin (pwc-tiles, the /dive/ app's pwds-…) are left alone. */
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pwc-2') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'tile.openstreetmap.org') {
    e.respondWith(caches.open(TILES).then(c => c.match(r).then(m => m || fetch(r).then(res => { c.put(r, res.clone()); return res; }).catch(() => m || Response.error()))));
    return;
  }
  if (u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('/offline/'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => {
    const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => m);
    return m || net;
  }));
});
