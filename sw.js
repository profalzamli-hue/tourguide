// Built files have content hashes in their names, so a stored copy is always right. The page itself is fetched fresh when online.
const NAME = 'tourguide-', CACHE = NAME + 'afcde35b85f8', PHOTOS = NAME + 'photos-3ee90c0dc991';
const FILES = ["assets/__vite-browser-external-CMgrOKyr.js","assets/__vite-browser-external-DzFmJKgy.js","assets/alexandria-arabic-wght-normal-BMWQQIfH.woff2","assets/alexandria-latin-ext-wght-normal-CJ9LaFMc.woff2","assets/alexandria-latin-wght-normal-9GNYQ01K.woff2","assets/alexandria-vietnamese-wght-normal-DvU6pLYV.woff2","assets/board-C6Vce66V.js","assets/green-P7glh-z8.webp","assets/guide-DXBKbvSL.css","assets/guide-Dm2eby5k.js","assets/ibm-plex-sans-arabic-arabic-400-normal-CyU-ddYS.woff2","assets/ibm-plex-sans-arabic-arabic-500-normal-C4MQITzh.woff2","assets/ibm-plex-sans-arabic-arabic-600-normal-0pRdybE_.woff2","assets/ibm-plex-sans-arabic-cyrillic-ext-400-normal-KAuemXZb.woff2","assets/ibm-plex-sans-arabic-cyrillic-ext-500-normal-OtpNIXEE.woff2","assets/ibm-plex-sans-arabic-cyrillic-ext-600-normal-ABNWglN6.woff2","assets/ibm-plex-sans-arabic-latin-400-normal-Bo5KPYvw.woff2","assets/ibm-plex-sans-arabic-latin-500-normal-Cd6jVIg7.woff2","assets/ibm-plex-sans-arabic-latin-600-normal-KrqB56Mw.woff2","assets/ibm-plex-sans-arabic-latin-ext-400-normal-BpLfq-63.woff2","assets/ibm-plex-sans-arabic-latin-ext-500-normal-Ck_W4G78.woff2","assets/ibm-plex-sans-arabic-latin-ext-600-normal-DjDAeNQD.woff2","assets/index-BMJ8J7qc.css","assets/index-vvO9b2xL.js","assets/memfs2opfs-CaXiv8OG.js","assets/motif-i0w18IZV.svg","assets/nodefs-DcDyazoR.js","assets/opfs-ahp-BdmkU3LT.js","assets/plan-BqXj4S0k.js","assets/plan-D6855WbV.css","assets/plan-DFnamoyf.js","assets/quartz-down-D5aLSpTd.svg","assets/quartz-up-DSzFOjcz.svg","assets/reem-kufi-arabic-wght-normal-CONOMtUz.woff2","assets/reem-kufi-extra-wght-normal-BWzhLXxM.woff2","assets/reem-kufi-latin-ext-wght-normal-CjiXuZTX.woff2","assets/reem-kufi-latin-wght-normal-DMcoosJ0.woff2","assets/reem-kufi-vietnamese-wght-normal-Cw4m-ARQ.woff2","assets/server-BsKcArm2.js","assets/shop-Cp-e_8Bi.css","assets/shop-Dqo46a1E.js","assets/study-C4gPj3Fm.js","assets/study-P9OtHuSl.css","assets/terms-78b4Pp7Q.css","assets/terms-CnLIcjoD.js"];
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
