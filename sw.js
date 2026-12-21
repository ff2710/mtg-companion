// Offline-Betrieb: App-Dateien immer frisch laden, ohne Netz aus dem Speicher. Kartenbilder und Schriften bleiben gespeichert.
const APP = 'mtgc-app-v1', IMG = 'mtgc-bilder-v1';
const FILES = ['./', 'core.js', 'szene.js', 'walkers.js', 'life.js', 'packs.js', 'draft.js', 'turnier.js', 'statistik.js', 'jumpstart.js', 'start.js', 'data.json', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  if (u.origin === location.origin) return e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(APP).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
  if (u.hostname === 'cards.scryfall.io' || u.hostname === 'cdn.jsdelivr.net') e.respondWith(caches.open(IMG).then(async c => {
    const hit = await c.match(e.request); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok || r.type === 'opaque') { c.put(e.request, r.clone()).catch(() => {}); c.keys().then(k => { if (k.length > 220) c.delete(k.find(x => x.url.includes('cards.scryfall.io'))); }); } return r;
  }));
});
