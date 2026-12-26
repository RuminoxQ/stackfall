/* STACKFALL offline copy: always tries the network first, uses the saved copy when there is no internet */
const CACHE = 'stackfall-v3';
const FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })));
  })());
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('stackfall-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  const key = page ? new URL('./', self.registration.scope).href : u.origin + u.pathname;
  e.respondWith((async () => {
    const c = await caches.open(CACHE); const hit = await c.match(key);
    const net = fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); e.waitUntil(c.put(key, k)); } return r; });
    if (!hit) return net;
    net.catch(() => {});
    // slow venue Wi-Fi: don't wait more than 4 seconds when there is a saved copy
    return Promise.race([net.catch(() => hit), new Promise((ok) => setTimeout(() => ok(hit), 4000))]);
  })());
});
