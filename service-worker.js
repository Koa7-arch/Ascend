// ASCEND service worker — caches the app shell only. It never touches IndexedDB (your records).
const VERSION = '0.1.0';
const CACHE = `ascend-shell-v${VERSION}`;
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/base.css",
  "./css/components.css",
  "./css/themes.css",
  "./js/app.js",
  "./js/backup.js",
  "./js/calc.js",
  "./js/db.js",
  "./js/logs.js",
  "./js/metrics.js",
  "./js/recommendations.js",
  "./js/router.js",
  "./js/seed.js",
  "./js/state.js",
  "./js/theme-boot.js",
  "./js/ui.js",
  "./js/modules/about.js",
  "./js/modules/campaign.js",
  "./js/modules/data.js",
  "./js/modules/domain.js",
  "./js/modules/domains.js",
  "./js/modules/goal.js",
  "./js/modules/goals.js",
  "./js/modules/home.js",
  "./js/modules/journal-entry.js",
  "./js/modules/journal.js",
  "./js/modules/more.js",
  "./js/modules/onboarding.js",
  "./js/modules/progress.js",
  "./js/modules/settings.js",
  "./js/modules/tasks.js",
  "./js/modules/today.js",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/icon.svg",
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Fetch fresh copies (bypass HTTP cache) so a new version never mixes old files.
    await cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('ascend-shell-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never intercept third-party requests

  // Navigations: serve cached shell (offline-first), refresh in background.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match('./index.html');
      if (cached) return cached;
      try { return await fetch(req); } catch { return new Response('<h1>Offline</h1><p>Open ASCEND once while online to install it.</p>', { headers: { 'Content-Type': 'text/html' }, status: 503 }); }
    })());
    return;
  }

  // Static assets: cache-first; fall back to network; cache new same-origin GETs from our scope.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res.ok && url.pathname.startsWith(new URL(self.registration.scope).pathname)) cache.put(req, res.clone());
      return res;
    } catch {
      return new Response('', { status: 504, statusText: 'Offline and not cached' });
    }
  })());
});
