// Built files have content hashes in their names, so a stored copy is always right. The page itself is fetched fresh when online.
const NAME = '__NAME__', CACHE = NAME + '__VERSION__';
const FILES = __FILES__;
const SHELL = ['./', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'sabr-logo.svg'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...SHELL, ...FILES])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(NAME) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreVary: true })));
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then((hit) => hit || fetch(e.request)));
});
