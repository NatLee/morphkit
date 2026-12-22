/* MorphKit service worker — app-shell offline cache.
 * Two strategies. Files whose URL changes with their content are cache-first: the
 * Vite assets (hashed names) and the other hosts (versioned URLs). Everything else
 * (the page, the manifest, the icons) keeps its name when it changes, so it is
 * network-first and the cache is only for being offline.
 * Bump VERSION to drop every old cache on activate. */
const VERSION = 'morphkit-v1';

/* Vite's folder for files with a hash in their name (build.assetsDir) */
const HASHED = '/assets/';

/* cross-origin hosts worth caching (fonts, the ffmpeg.wasm core, the OCR engine + language data) */
const CACHEABLE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'unpkg.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(['./'])).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Fetches, and keeps a copy under `key` for next time. */
async function fetchAndKeep(req, key) {
  const res = await fetch(req);
  if (res.ok) {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(key, copy));
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const navigation = req.mode === 'navigate';
  if (!navigation && !sameOrigin && !CACHEABLE_HOSTS.includes(url.hostname)) return;

  const key = navigation ? './' : req; // one page, whatever the address says
  const neverChanges = !navigation && (!sameOrigin || url.pathname.includes(HASHED));
  e.respondWith(
    neverChanges
      ? caches.match(key).then((hit) => hit || fetchAndKeep(req, key))
      : fetchAndKeep(req, key).catch(async (err) => {
          const hit = await caches.match(key);
          if (hit) return hit;
          throw err;
        })
  );
});
