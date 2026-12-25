// Built files have content hashes in their names, so a stored copy is always right. The page itself is fetched fresh when online.
const NAME = '__NAME__', CACHE = NAME + '__VERSION__', PHOTOS = NAME + 'photos-__PHOTOS__';
const FILES = __FILES__;
const SHELL = ['./', 'manifest.webmanifest', 'icon.svg?3', 'app2-192.png', 'sabr-logo.svg'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...SHELL, ...FILES])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(NAME) && k !== CACHE && k !== PHOTOS).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreVary: true })));
  if (/\/(photos|shop)\//.test(e.request.url)) return e.respondWith(photo(e.request));
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then((hit) => hit || fetch(e.request)));
});
/** Photographs are kept once they have been seen, never fetched ahead. With no connection, one that was not seen leaves its place empty. */
async function photo(request) {
  const cache = await caches.open(PHOTOS), hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  try { const got = await fetch(request); if (got.ok) cache.put(request, got.clone()); return got; }
  catch { return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"/>', { headers: { 'content-type': 'image/svg+xml' } }); }
}
