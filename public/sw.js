/* Lexika service worker: the app opens instantly and offline; card pictures are kept on the phone. */
const SHELL = 'lexika-shell-v6';
const PICS = 'lexika-pics-v2'; // v1 could hold failed pictures (opaque responses): dropped
const MAX_PICS = 600;

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['./', './index.html', './icon-192.png', './icons/emblem-std.webp']).catch(() => {}))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== SHELL && k !== PICS) await caches.delete(k);
  await self.clients.claim();
})()));

async function trim() {
  const c = await caches.open(PICS); const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_PICS; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Wikipedia pictures: cache first (they never change for a given URL)
  if (url.hostname === 'upload.wikimedia.org' || url.hostname === 'thumb.wikimedia.org') {
    e.respondWith(caches.open(PICS).then(async (c) => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) { c.put(req, res.clone()); trim(); } // never keep an error (a 429 would stick forever)
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return; // APIs (Wikipedia, Supabase) always go to the network
  // the page itself: network first so a new version shows up at once, cache when offline
  if (req.mode === 'navigate') {
    // no-cache: always ask the server (GitHub keeps pages 10 min in the browser cache otherwise)
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => { if (res.ok) caches.open(SHELL).then((c) => c.put('./index.html', res.clone())); return res; }).catch(() => caches.match('./index.html')));
    return;
  }
  // hashed build files, fonts, icons: cache first
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) caches.open(SHELL).then((c) => c.put(req, res.clone())); return res; })));
});
