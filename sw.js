// Pixel Cabin Service Worker — 3D Mesh (.pmesh.gz) Cache-First + App Shell Network-First
const CACHE_NAME = 'pixel-cabin-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(['./', './index.html', './manifest.webmanifest', './icons/icon-192.png']).catch(() => {}),
    ),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const pathname = url.pathname;

  // Heavy immutable 3D meshes, thumbs & icons -> Cache-First (instant 0ms repeat open)
  const isImmutableAsset =
    pathname.endsWith('.pmesh.gz') ||
    pathname.includes('/thumbs/') ||
    pathname.includes('/icons/') ||
    /\/assets\/.*-[a-zA-Z0-9_-]{6,}\.(js|css)$/.test(pathname);

  if (isImmutableAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      }),
    );
    return;
  }

  // HTML / manifest.json / other app files -> Network-First with cache fallback
  event.respondWith(
    fetch(req)
      .then((fresh) => {
        if (fresh.ok) {
          caches.open(CACHE_NAME).then((cache) => cache.put(req, fresh.clone()));
        }
        return fresh;
      })
      .catch(() => caches.match(req)),
  );
});
