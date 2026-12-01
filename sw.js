// T.E.A. Field Tools — Service Worker
// Caches every tool so the whole hub works offline once it has been opened online.
// Bump CACHE_VERSION on any deploy so phones pick up the new files.
const CACHE_VERSION = 'tea-tools-v2026-12-02-manhole';
const BASE = '/tea-tools/';

const PRECACHE = [
  '', 'index.html', 'tea-tools-hub.html', 'manifest.webmanifest',
  'tea-tools.css', 'tea-tools.js', 'tea-pwa.js', 'tea-haul-tracker.html',
  'tea-icon-192.png', 'tea-icon-512.png', 'tea-icon-180.png',
  // Field tools
  'tea-tool-pipe-slope.html', 'tea-tool-cut-fill.html', 'tea-tool-truck-load.html',
  'tea-tool-compaction.html', 'tea-tool-shoring.html', 'tea-tool-bedding.html',
  'tea-tool-daily-log.html', 'tea-tool-crew-cost.html', 'tea-tool-basement-excavation.html',
  'tea-tool-lot-grading.html', 'tea-tool-land-clearing.html', 'tea-tool-swell-shrink.html',
  'tea-tool-stockpile-volume.html', 'tea-tool-trench-volume.html',
  // PM tools
  'tea-tool-unit-price.html', 'tea-tool-bid-summary.html', 'tea-tool-change-order.html',
  'tea-tool-plan-measure.html', 'tea-tool-pipe-takeoff.html', 'tea-tool-manhole-build.html',
  'vendor/pdfjs/pdf.min.js', 'vendor/pdfjs/pdf.worker.min.js', 'vendor/pdfjs/pdf-lib.min.js',
  // Academy (pro) tools — cached only after a member opens them
].map(p => BASE + p);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(cache =>
      // addAll fails the whole install on one 404 — add individually so one missing file can't block the rest
      Promise.all(PRECACHE.map(url => cache.add(url).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

// Strategy:
//  - Same-origin pages & assets: stale-while-revalidate (instant load, silently refresh in background)
//  - Google Fonts: cache-first (they never change for a given URL)
//  - Everything else: network, fall back to cache
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req));
    return;
  }
});

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(req, { ignoreSearch: true });
  const network = fetch(req).then(res => {
    if (res && res.status === 200) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  if (cached) { network; return cached; }
  const res = await network;
  if (res) return res;
  // Offline and never cached: fall back to the hub so the app shell still opens
  return (await cache.match(BASE + 'tea-tools-hub.html')) || Response.error();
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res && (res.status === 200 || res.type === 'opaque')) cache.put(req, res.clone());
    return res;
  } catch (e) { return Response.error(); }
}
