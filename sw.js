/* STACKFALL offline copy: always tries the network first, uses the saved copy when there is no internet */
const CACHE = 'stackfall-v4';
const FILES = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Bungee&family=Rubik:wght@400;500;700;800&family=JetBrains+Mono:wght@500;700&display=swap';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })));
    try { // save the Latin fonts too
      const r = await fetch(FONTS); const css = await r.clone().text(); await c.put(FONTS, r);
      const urls = [...css.matchAll(/\/\* latin \*\/[^}]*url\((https:[^)]+)\)/g)].map((m) => m[1]);
      await Promise.all([...new Set(urls)].map(async (u) => { const f = await fetch(u); if (f.ok) await c.put(u, f); }));
    } catch (x) {}
  })());
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('stackfall-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE); const hit = await c.match(e.request.url); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok) c.put(e.request.url, r.clone()); return r;
    })());
    return;
  }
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
