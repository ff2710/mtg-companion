/* Offline-Betrieb.
   App: startet immer aus dem Speicher, also auch ohne Netz sofort. Kurz nach dem Öffnen werden im
   Hintergrund alle Dateien neu geholt und nur gemeinsam ausgetauscht. Eine neue Fassung ist damit
   beim nächsten Öffnen da, und nie laufen alte und neue Dateien durcheinander.
   Bilder und Symbolschriften: einmal geladen, danach aus dem Speicher.
   Neue Datei in der App? Hier in FILES eintragen. */
const APP = 'mtgc-app-v2', IMG = 'mtgc-bilder-v1';
const FILES = ['./', 'styles.css', 'core.js', 'ui.js', 'szene.js', 'walkers.js', 'life.js', 'packs.js', 'draft.js', 'turnier.js', 'statistik.js', 'jumpstart.js', 'sammlung.js', 'preise.js', 'karten.js', 'decks.js', 'kaufliste.js', 'scanner.js', 'start.js', 'data.json', 'manifest.webmanifest', 'icon-192.png'];
const FONTS = ['mana-font@1.18.0/css/mana.min.css', 'keyrune@3.20.0/css/keyrune.min.css'].map(x => 'https://cdn.jsdelivr.net/npm/' + x);

async function fetchAll() { // alles oder nichts
  const got = await Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); return [f, new Response(await r.arrayBuffer(), { headers: r.headers })]; })); // ganz lesen, sonst blockieren sich die Downloads
  const c = await caches.open(APP); await Promise.all(got.map(([f, r]) => c.put(f, r)));
}
async function fetchFonts() { // CSS und die darin genannten Schriftdateien
  const c = await caches.open(IMG);
  for (const u of FONTS) {
    if (await c.match(u)) continue;
    const r = await fetch(u); if (!r.ok) continue;
    const css = await r.clone().text(), find = x => [...css.matchAll(new RegExp(`url\\(["']?([^"')]+\\.${x}\\b[^"')]*)`, 'g'))].map(m => new URL(m[1], u).href.split('#')[0]);
    const w = find('woff2').length ? find('woff2') : find('woff'); // Keyrune hat woff2, Mana nur woff
    await Promise.all(w.map(async f => { const x = await fetch(f); if (x.ok) await c.put(f, x); }));
    await c.put(u, r);
  }
}
self.addEventListener('install', e => e.waitUntil(fetchAll().then(() => { fetchFonts().catch(() => {}); return self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mtgc-app-') && x !== APP).map(x => caches.delete(x)))).then(() => self.clients.claim())));

let puts = 0; // Kartenbilder begrenzen, die ältesten zuerst weg
const trim = async c => { const k = (await c.keys()).filter(x => x.url.includes('cards.scryfall.io')); await Promise.all(k.slice(0, Math.max(0, k.length - 1200)).map(x => c.delete(x))); };
let last = 0; // höchstens einmal je Minute nach Neuem sehen
const later = async () => { if (Date.now() - last < 6e4) return; last = Date.now(); await new Promise(r => setTimeout(r, 4000)); await fetchAll().catch(() => {}); await fetchFonts().catch(() => {}); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  if (u.origin === location.origin) {
    const page = e.request.mode === 'navigate'; if (page) e.waitUntil(later());
    return e.respondWith(caches.open(APP).then(c => c.match(page ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
  }
  if (u.hostname === 'cards.scryfall.io' || u.hostname === 'cdn.jsdelivr.net') e.respondWith(caches.open(IMG).then(async c => {
    const hit = await c.match(e.request); if (hit) return hit;
    const r = await fetch(u.href, { mode: 'cors', credentials: 'omit' }); if (r.ok) { c.put(e.request, r.clone()).catch(() => {}); if (++puts % 50 === 0) trim(c); } return r;
  }));
});
