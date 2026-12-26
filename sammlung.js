/* Sammlung, Datenteil: eigene Karten, Kartendaten von Scryfall, Import und Export.
   K  { items, decks }   items = Exemplare, je Zeile gleiche Ausgabe und gleicher Zustand:
        { id, sid Scryfall-ID, n Name, set, no Nummer, q Anzahl, foil '' | 'foil' | 'etched', lang, cond, bin Ordner, at, buy Kaufpreis je Karte, in { deckId: Anzahl } }
        frei = q minus alles, was in Decks steckt. decks: siehe decks.js.
   C  Kartendaten nach Scryfall-ID, N dieselben nach Kartenname. Reiner Zwischenspeicher, lässt sich jederzeit neu laden.
   Beides liegt in IndexedDB, weil tausende Karten nicht in den kleinen localStorage passen. */

// ---- Speicher
const db = new Promise(res => { try { const r = indexedDB.open('mtgc', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch { res(null); } });
const dbDo = async (mode, f) => { const d = await db; if (!d) throw new Error('kein Speicher'); return new Promise((res, rej) => { const t = d.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error); }); };
const dbGet = k => dbDo('readonly', s => s.get(k)).catch(() => undefined);
const dbSet = (k, v) => dbDo('readwrite', s => s.put(v, k)).then(() => true, () => { fullWarn(); return false; });

let K = { items: [], decks: [] }, C = {}, N = {};
const card = n => N[n] || null;
let idx = null; // Exemplare nach Kartenname, wird bei jeder Änderung neu aufgebaut
const byName = () => { if (!idx) { idx = new Map(); for (const i of K.items) { const a = idx.get(i.n); a ? a.push(i) : idx.set(i.n, [i]); } } return idx; };
const itemsOf = n => byName().get(n) || [];
const used = i => Object.values(i.in || {}).reduce((s, x) => s + x, 0);
const free = i => i.q - used(i);
const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
const ownQ = n => sum(itemsOf(n), i => i.q), freeQ = n => sum(itemsOf(n), free), inDeckQ = (n, d) => sum(itemsOf(n), i => i.in?.[d] || 0);
let kState = 'wait'; // 'wait' lädt noch, 'ok', 'err' Speicher nicht lesbar. Gesichert wird nur bei 'ok', sonst könnte Leeres das Echte überschreiben
let kBusy = false, kDirty = false;
async function saveK() { // sofort sichern; was währenddessen dazukommt, folgt direkt danach
  idx = null; if (kState !== 'ok') return; kDirty = true; if (kBusy) return; kBusy = true;
  while (kDirty) { kDirty = false; await dbSet('k', K); } kBusy = false;
}
const saveC = () => { const keep = new Set([...K.items.map(i => i.sid), ...K.decks.flatMap(d => d.list.map(l => l.sid)), ...Object.values(K.want || {}).map(w => w.sid)]); return dbSet('c', Object.fromEntries(Object.entries(C).filter(([id]) => keep.has(id)))); }; // Suchtreffer nicht aufheben
function indexC() { N = {}; for (const id in C) { const c = C[id]; p = eurOf(c), o = N[c.n] && eurOf(N[c.n]); if (!N[c.n] || (p && (!o || p < o))) N[c.n] = c; } }
async function loadK() {
  let k, c; try { if (!await db) throw 0; [k, c] = await Promise.all(['k', 'c'].map(x => dbDo('readonly', s => s.get(x)))); } catch { kState = 'err'; return; }
  kState = 'ok'; if (k?.items) K = k; const u = await dbGet('undo'); if (u && Date.now() - u.at < 864e5) undoK = u.k; if (c) C = c; idx = null; indexC(); }

// ---- Kartendaten
const FMT = [['commander', 'Commander'], ['standard', 'Standard'], ['pioneer', 'Pioneer'], ['modern', 'Modern'], ['pauper', 'Pauper'], ['legacy', 'Legacy'], ['free', 'Ohne Format']];
function slim(c) { // nur was die App braucht
  const f = c.card_faces || [], two = !!f[0]?.image_uris;
  return { id: c.id, n: c.name, m: c.mana_cost || f.map(x => x.mana_cost).filter(Boolean).join(' // '), v: c.cmc || 0, t: c.type_line || f[0]?.type_line || '', o: c.oracle_text || f.map(x => x.oracle_text).join('\n//\n'), ci: (c.color_identity || []).join(''), r: c.rarity, s: c.set, sn: c.set_name, no: c.collector_number, eur: +(c.prices?.eur || 0), eurf: +(c.prices?.eur_foil || 0), cm: c.cardmarket_id || 0, gc: +!!c.game_changer, two, by: c.artist || '', pm: (c.produced_mana || []).join(''), l: FMT.slice(0, 6).map(([k]) => ({ legal: 'j', banned: 'b', restricted: 'r' })[c.legalities?.[k]] || 'n').join(''), at: Date.now() };
}
const cardImg = (id, size = 'normal', side = 'front') => `https://cards.scryfall.io/${size}/${side}/${id[0]}/${id[1]}/${id}.jpg`;
const SFY = 'https://api.scryfall.com/';
// Scryfall erlaubt zwei Anfragen je Sekunde. Alles läuft deshalb nacheinander durch dieselbe Schranke,
// und wenn der Dienst bremst (429), ist eine Minute Pause.
let sfGate = Promise.resolve(), sfPause = 0;
function sf(path, body) {
  const run = sfGate.then(async () => {
    if (Date.now() < sfPause) throw new Error('Pause');
    const r = await fetch(path.startsWith('https:') ? path : SFY + path, { signal: AbortSignal.timeout?.(12000), ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    if (r.status === 429) { sfPause = Date.now() + 6e4; setTimeout(fillCards, 61e3); throw new Error('Pause'); }
    return r;
  });
  sfGate = run.catch(() => {}).then(() => new Promise(r => setTimeout(r, 520))); return run;
}
const keepCards = l => { l.forEach(c => { C[c.id] = slim(c); }); indexC(); };
// Lädt Karten in Blöcken zu 75. ids: [{ id }] | [{ name }] | [{ set, collector_number }]. Liefert, was nicht gefunden wurde.
async function fetchCards(ids, step = () => {}) {
  const miss = [];
  for (let i = 0; i < ids.length; i += 75) {
    const r = await sf('cards/collection', { identifiers: ids.slice(i, i + 75) }); if (!r.ok) throw new Error('Scryfall ' + r.status);
    const j = await r.json(); keepCards(j.data); miss.push(...(j.not_found || [])); step(Math.min(ids.length, i + 75), ids.length);
  }
  if (ids.length) await saveC();
  return miss;
}
// ---- Commander: Game Changers und gebannte Karten, offizielle Listen über Scryfall. Sie ändern sich mehrmals im Jahr,
// deshalb eigene Listen, die wöchentlich neu geholt werden. Bis sie da sind, gelten die Angaben in den Kartendaten (gc, l).
let GC = null, gcBusy = false; // { at, n: Game Changers, b: gebannt }, beides Set mit Kartennamen
const isGC = n => GC ? GC.n.has(n) : !!N[n]?.gc;
const isBan = n => GC ? GC.b.has(n) : N[n]?.l?.[0] === 'b';
async function loadGC() {
  if (gcBusy || kState !== 'ok' || !(K.items.length || K.decks.length)) return; gcBusy = true;
  const names_ = async q => { const n = []; let u = 'cards/search?unique=cards&q=' + encodeURIComponent(q); while (u) { const r = await sf(u); if (!r.ok) throw 0; const j = await r.json(); n.push(...j.data.map(c => c.name)); u = j.has_more ? j.next_page : ''; } return n; };
  try {
    if (!GC) { const s = await dbGet('gc'); if (s?.n?.length && s.b?.length) { GC = { at: s.at, n: new Set(s.n), b: new Set(s.b) }; refresh(); } }
    if (!GC || Date.now() - GC.at > 7 * 864e5) {
      const n = await names_('is:gamechanger'), b = await names_('banned:commander');
      if (n.length && b.length) { GC = { at: Date.now(), n: new Set(n), b: new Set(b) }; refresh(); await dbSet('gc', { at: GC.at, n, b }); }
    }
  } catch { } // ohne Netz bleibt der letzte Stand
  gcBusy = false;
}
let filling = false, kDataHint = 0;
window.addEventListener('online', () => fillCards()); document.addEventListener('visibilitychange', () => { if (!document.hidden && kState === 'ok') fillCards(); });
async function fillCards() { // fehlende Kartendaten im Hintergrund nachladen
  if (window.claude) return; loadPrices(); loadGC(); if (filling) return; const need = [...new Set([...K.items.map(i => i.sid), ...K.decks.flatMap(d => d.list.map(l => l.sid)), ...Object.values(K.want || {}).map(w => w.sid)])].filter(id => id && C[id]?.cm === undefined); if (!need.length) return;
  filling = { n: 0, of: need.length }; refresh();
  try { await fetchCards(need.map(id => ({ id })), n => { filling.n = n; refresh(); }); } catch { if (kDataHint++ < 1) toast('Einige Kartendaten fehlen noch. Sie laden von selbst nach.', 3500); }
  filling = false; if (K.decks.some(d => d.fresh)) K.decks.forEach(guessDeck); refresh();
}

// ---- Import: ManaBox-CSV
function csv(text) { // mit Anführungszeichen und Umbrüchen in Feldern, Trennzeichen , oder ;
  const s = text.replace(/^\uFEFF/, ''), sep = (s.split('\n')[0].match(/;/g) || []).length > (s.split('\n')[0].match(/,/g) || []).length ? ';' : ',', rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === sep) { r.push(f); f = ''; } else if (c === '\n') { r.push(f.replace(/\r$/, '')); rows.push(r); r = []; f = ''; } else f += c;
  }
  if (f || r.length) { r.push(f.replace(/\r$/, '')); rows.push(r); }
  return rows.filter(r => r.some(x => x));
}
const LAGE = { mint: 'M', near_mint: 'NM', excellent: 'EX', good: 'GD', light_played: 'LP', played: 'PL', poor: 'PO' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function readManaBox(text) { // -> { items, decks: Namen } oder null
  const [head, ...rows] = csv(text); if (!head) return null;
  const at = Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), i])); if (!('name' in at) || !('quantity' in at) || !('scryfall id' in at)) return null;
  const items = [], decks = new Set(); let bad = 0;
  for (const r of rows) {
    const g = k => (r[at[k]] || '').trim(), sid = g('scryfall id').toLowerCase(), q = Math.min(9999, parseInt(g('quantity')) || 0); if (!UUID.test(sid) || q < 1 || !g('name')) { bad++; continue; }
    const buy = parseFloat(g('purchase price')), deck = g('binder type') === 'deck' ? g('binder name') : ''; if (deck) decks.add(deck);
    items.push({ id: uid(), sid, n: g('name'), set: g('set code').toLowerCase(), no: g('collector number'), q, foil: { foil: 'foil', etched: 'etched' }[g('foil')] || '', lang: g('language') || 'en', cond: LAGE[g('condition')] || 'NM', bin: deck ? '' : g('binder name'), at: Date.parse(g('added')) || Date.now(), ...(buy > 0 && /^(EUR)?$/.test(g('purchase price currency')) && { buy }), in: {}, deck });
  }
  return items.length ? { items, decks: [...decks], bad } : null;
}
// ---- Decks aus der Datei. Ein Deck merkt sich seinen ManaBox-Namen (src) und den Inhalt beim letzten Import (base).
// Hat man es seitdem in der App geändert, bleibt die App-Fassung, außer man wählt in der Vorschau die Datei.
const inhalt = m => JSON.stringify([...m].filter(x => x[1] > 0).sort((a, b) => a[0] < b[0] ? -1 : 1));
const deckMap = d => { const m = new Map(); for (const l of d.list) if (l.b !== 'maybe') m.set(l.n, (m.get(l.n) || 0) + l.q); return m; };
const fileMap = (items, name) => { const m = new Map(); for (const i of items) if (i.deck === name) m.set(i.n, (m.get(i.n) || 0) + i.q); return m; };
const deckFor = name => K.decks.find(d => d.src === name) || K.decks.find(d => !d.src && d.name === name);
// 'neu' | 'gleich' | 'datei' nur die Datei ist anders | 'app' in der App geändert
function deckState(items, name) { const d = deckFor(name); if (!d) return 'neu'; const f = inhalt(fileMap(items, name)), k = inhalt(deckMap(d)); return f === k ? 'gleich' : d.base === k ? 'datei' : 'app'; }
function takeFile(d, items) { // Mengen aus der Datei übernehmen, Bereiche, Ausgaben und Aufgaben behalten
  const m = fileMap(items, d.src); d.list = d.list.filter(l => l.b === 'maybe' || m.has(l.n));
  for (const [n, q] of m) { const l = d.list.filter(x => x.n === n && x.b !== 'maybe'); let x = q - sum(l, y => y.q); if (!l.length) d.list.push({ n, sid: items.find(i => i.deck === d.src && i.n === n).sid, q, b: 'main' }); else if (x > 0) l[0].q += x; else for (const y of l.reverse()) { const w = Math.min(y.q, -x); y.q -= w; x += w; } }
  d.list = d.list.filter(l => l.q > 0); d.base = inhalt(m);
}
// Übernehmen. replace: Bestand austauschen, sonst dazulegen. pick: { Deckname: true } nimmt trotz Änderungen die Datei.
function takeImport({ items, decks }, replace, pick = {}) {
  const ids = {};
  for (const name of decks) {
    const st = deckState(items, name); let d = deckFor(name);
    if (!d) K.decks.push(d = { id: uid(), name, src: name, fmt: 'free', list: [], built: true, at: Date.now(), fresh: true });
    d.src = name; ids[name] = d.id; if (st === 'neu' || pick[name] || (replace && st !== 'app')) takeFile(d, items);
  }
  if (replace) K.items = [];
  for (const { deck, ...i } of items) { i.in = deck ? { [ids[deck]]: i.q } : {}; const same = !replace && K.items.find(x => x.sid === i.sid && x.foil === i.foil && x.lang === i.lang && x.cond === i.cond && x.bin === i.bin); if (same) { mixBuy(same, i.q, i.buy); same.q += i.q; for (const k in i.in) same.in[k] = (same.in[k] || 0) + i.in[k]; } else K.items.push(i); }
  idx = null; syncAll(); saveK(); fillCards();
}
// n Exemplare einer Karte in ein Deck stecken bzw. herausnehmen. Liefert, wie viele es wurden.
function place(deck, n, q) { let k = 0; for (const i of itemsOf(n)) { const x = Math.min(free(i), q - k); if (x > 0) { (i.in ||= {})[deck] = (i.in[deck] || 0) + x; k += x; } } return k; }
function unplace(deck, n, q = 1e9) { let k = 0; for (const i of itemsOf(n)) { const x = Math.min(i.in?.[deck] || 0, q - k); if (x > 0) { i.in[deck] -= x; if (!i.in[deck]) delete i.in[deck]; k += x; } } return k; }
const syncAll = () => { for (const nur of [true, false]) for (const d of K.decks) syncDeck(d, nur); }; // erst Überzähliges freigeben, dann auffüllen
