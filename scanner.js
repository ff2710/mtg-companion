/* Kartenscanner: Kamerabild -> Kartenname lesen -> Ausgabe (Set und Nummer) lesen -> Stapel zum Übernehmen.
   Alles läuft auf dem Gerät, Kamerabilder verlassen es nicht. Nur die Texterkennung (Tesseract, rund 8 MB)
   und die Namensliste von Scryfall werden beim ersten Mal geladen und bleiben gespeichert. */
const OCR = { js: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js', worker: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js', core: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1', lang: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int' };
let ocr = null, scan = null; // scan = { list, last, seen, gone, stream } solange der Scanner offen ist

// ---- Namen finden, auch wenn einzelne Buchstaben falsch gelesen sind
let names_ = null; // { list, tri: Dreiergruppe -> Nummern }
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const tris = s => { const x = `  ${s} `, o = new Set(); for (let i = 0; i < x.length - 2; i++) o.add(x.slice(i, i + 3)); return o; };
function indexNames(all) {
  const list = [], tri = new Map();
  for (const n of all) { const p = plain(n.split(' // ')[0]); if (p.length < 2) continue; const k = list.length, t = tris(p); list.push({ n, p, c: t.size }); for (const x of t) { const a = tri.get(x); a ? a.push(k) : tri.set(x, [k]); } }
  names_ = { list, tri };
}
async function loadNames() {
  if (names_) return;
  let l = await dbGet('names'); // höchstens 30 Tage alt
  if (!l || Date.now() - l.at > 2592e6) { try { const r = await sf('catalog/card-names'); if (r.ok) { l = { at: Date.now(), all: (await r.json()).data }; dbSet('names', l); } } catch { } }
  indexNames(l?.all || Object.keys(N)); // ohne Netz wenigstens die eigenen Karten
}
function lev(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; }
function findName(text) { // -> { n, s: Sicherheit 0 bis 1 } oder null
  const t = plain(text), T = tris(t), hits = new Map(); if (t.length < 3) return null;
  for (const x of T) for (const k of names_.tri.get(x) || []) hits.set(k, (hits.get(k) || 0) + 1);
  const best = [...hits].map(([k, h]) => [names_.list[k], 2 * h / (T.size + names_.list[k].c)]).sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([x]) => { let s = 0; const w = t.split(' '); for (let i = 0; i < w.length; i++) for (let j = i + 1; j <= w.length; j++) { const u = w.slice(i, j).join(' '); if (Math.abs(u.length - x.p.length) < 5) s = Math.max(s, 1 - lev(u, x.p) / Math.max(u.length, x.p.length) - (t.length - u.length) * .012); } return { n: x.n, s }; }) // Reste vom Rand abziehen
    .sort((a, b) => b.s - a.s || b.n.length - a.n.length);
  const long = best[0] && best.find(x => x.s > .82 && x.n !== best[0].n && plain(x.n).includes(plain(best[0].n))); if (long) { best.splice(best.indexOf(long), 1); best.unshift({ ...long, s: Math.min(.92, long.s) }); return best[0]; } // „Young Red Dragon“, nicht „Red Dragon“; muss sich beim zweiten Lesen bestätigen
  return best[0] && best[0].s >= .72 && (!best[1] || best[0].s - best[1].s > .02 || best[0].s > .95) ? best[0] : null;
}

// ---- Texterkennung
const addScript = src => new Promise((res, rej) => { if (window.Tesseract) return res(); const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = rej; document.head.append(s); });
async function loadOcr() { if (ocr) return; await addScript(OCR.js); ocr = await Tesseract.createWorker('eng', 1, { workerPath: OCR.worker, corePath: OCR.core, langPath: OCR.lang }); }
// Ausschnitt der Karte (Anteile von Breite und Höhe) als Graustufen mit gestrecktem Kontrast, dunkle Schrift auf Hell
function strip(src, box, [x0, y0, x1, y1], h) {
  const w = Math.round(h * (x1 - x0) * box.w / ((y1 - y0) * box.h)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, box.x + x0 * box.w, box.y + y0 * box.h, (x1 - x0) * box.w, (y1 - y0) * box.h, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data, hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) { const v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11 | 0; d[i] = v; hist[v]++; }
  const q = f => { let s = 0; for (let v = 0; v < 256; v++) if ((s += hist[v]) >= w * h * f) return v; return 255; }, lo = q(.02), hi = Math.max(lo + 30, q(.98)), inv = q(.5) < (lo + hi) / 2;
  for (let i = 0; i < d.length; i += 4) { let v = Math.max(0, Math.min(255, (d[i] - lo) * 255 / (hi - lo))); if (inv) v = 255 - v; d[i] = d[i + 1] = d[i + 2] = v; }
  g.putImageData(im, 0, 0); return c;
}
async function readName(src, box) { await ocr.setParameters({ tessedit_pageseg_mode: '7' }); for (const b of [[.055, .035, .80, .105], [.055, .02, .80, .12]]) { const { data } = await ocr.recognize(strip(src, box, b, 72)), f = findName(data.text); if (f) return f; if (data.confidence > heard.c) heard = { t: data.text, c: data.confidence }; } return null; }
let heard = { t: '', c: 0 }; // bestlesbarer Text, zu dem kein englischer Name passt
async function readFoot(src, box) { await ocr.setParameters({ tessedit_pageseg_mode: '6' }); return (await ocr.recognize(strip(src, box, [.03, .915, .50, .985], 150))).data.text.toUpperCase(); }

// ---- Ausgabe bestimmen: Set und Nummer vom unteren Rand mit den bekannten Ausgaben vergleichen
const prints = {};
async function printsOf(n) {
  if (prints[n]) return prints[n];
  const r = await sf(`cards/search?unique=prints&order=released&q=${encodeURIComponent(`!"${n.split(' // ')[0]}" game:paper`)}`); if (r.status === 404) return prints[n] = []; if (!r.ok) throw new Error('Scryfall ' + r.status);
  const l = (await r.json()).data; keepCards(l); return prints[n] = l.map(c => c.id);
}
function pickPrint(ids, foot) { // -> [id, sicher]
  if (!ids.length) return ['', false];
  const words = foot.split(/[^A-Z0-9]+/), nums = words.filter(w => /\d/.test(w)).map(w => w.replace(/[OQ]/g, '0').replace(/[IL]/g, '1').replace(/^[A-Z]?0*/, ''));
  const s = ids.map(id => { const c = C[id]; return [id, (nums.includes(c.no.toUpperCase()) ? 2 : 0) + (words.includes(c.s.toUpperCase()) ? 2 : words.some(w => w.length === c.s.length && lev(w, c.s.toUpperCase()) === 1) ? 1 : 0)]; }).sort((a, b) => b[1] - a[1]);
  if (s[0][1] >= 2 && (!s[1] || s[0][1] > s[1][1])) return [s[0][0], s[0][1] >= 3];
  return [ids.find(id => K.items.some(i => i.sid === id)) || ids.find(id => /^\d+$/.test(C[id].no) && C[id].s.length === 3) || ids[0], ids.length === 1]; // unsicher: eigene Ausgabe, sonst neueste gewöhnliche
}

// ---- Kamera. Ein einziger Stream, solange der Scanner offen ist. Am iPhone bewährt (aus LandHunt übernommen):
// Vorschau auf eine Leinwand zeichnen statt <video> zu zeigen (iOS staucht es sonst), Sensormaße im Querformat anfragen,
// nach Hintergrund oder Anruf still weitermachen und erst nach kurzem Warten neu anfragen.
const camErr = e => ({ NotAllowedError: ['Kamera nicht erlaubt', 'Erlaube sie in den iPhone-Einstellungen unter „Apps“, „Safari“, „Kamera“ und öffne den Scanner dann neu.'], NotFoundError: ['Keine Kamera gefunden', 'Such die Karte stattdessen über ihren Namen.'], SecurityError: ['Kamera nicht verfügbar', 'Sie funktioniert nur über eine sichere Adresse (https).'] }[e?.name] || ['Kamera startet nicht', 'Vielleicht benutzt sie gerade eine andere App.']);
async function camStart() {
  const s = scan; if (!s || s.starting) return; s.starting = true; s.err = null; s.stream?.getTracks().forEach(t => t.stop());
  try {
    if (!navigator.mediaDevices) throw new DOMException('', 'SecurityError');
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
    if (scan !== s) return st.getTracks().forEach(t => t.stop());
    s.stream = st; const t = st.getVideoTracks()[0]; t.addEventListener('ended', camResume); t.addEventListener('mute', camResume);
    s.caps = t.getCapabilities?.() || {}; if (s.caps.zoom?.max >= 2) camZoom(2); // die Hauptkamera stellt unter rund 15 cm nicht scharf: mit 2x darf man weiter weg sein
    s.video.srcObject = st; await s.video.play().catch(() => {});
  } catch (e) { if (scan === s) { s.err = camErr(e); s.denied = e?.name === 'NotAllowedError'; } }
  s.starting = false; if (scan === s) scanUi();
}
async function camResume() {
  const s = scan; if (!s || document.hidden || s.starting) return; if (s.err) return s.denied ? undefined : camStart();
  const t = s.stream?.getVideoTracks()[0]; if (t?.readyState === 'live') { s.video.play().catch(() => {}); if (!t.muted) return; await new Promise(r => setTimeout(r, 1500)); if (scan !== s || document.hidden || (t.readyState === 'live' && !t.muted)) return; }
  camStart();
}
document.addEventListener('visibilitychange', camResume); window.addEventListener('pageshow', camResume);
const camSet = c => scan?.stream?.getVideoTracks()[0]?.applyConstraints({ advanced: [c] }).catch(() => {});
function camZoom(z) { const c = scan.caps.zoom; scan.zoom = Math.min(c.max, Math.max(c.min, z)); camSet({ zoom: scan.zoom }); }
A.scz = () => { camZoom(scan.zoom >= 2 ? 1 : 2); scanUi(); };
A.sct = () => { scan.torch = !scan.torch; camSet({ torch: scan.torch }); scanUi(); };

// Lage im Bild: Vorschau und Erkennung benutzen dieselbe Rechnung, sonst passt der Rahmen nicht zum Gelesenen
const CARD_W = .8, RIM = 1.22; // Anteil der Kartenbreite am Bild, Rand um den Rahmen für die Kantensuche
function stageOf(v) { const w = v.videoWidth, h = v.videoHeight, W = Math.min(w, h * 3 / 4), H = W * 4 / 3; return { x: (w - W) / 2, y: (h - H) / 2, w: W, h: H }; } // sichtbarer Ausschnitt, immer 3:4
function cardBox(s) { const w = s.w * CARD_W, h = w * 88 / 63; return { x: s.x + (s.w - w) / 2, y: s.y + (s.h - h) / 2, w, h }; }

// ---- Scanner öffnen, zeichnen, schließen
A.scan = () => {
  closeSheet(); if (scan) return; const e = document.createElement('div'); e.id = 'scan'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Karten scannen');
  e.innerHTML = `<header><button data-a="scx">Abbrechen</button><b>Scannen</b><span id="sctools"></span></header><div class="stage"><canvas></canvas><div class="frame"></div><p id="scsay" role="status"></p></div><div id="scout"></div>`;
  $('#app').after(e); const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.className = 'camv'; e.append(v); v.addEventListener('pause', camResume);
  scan = { el: e, video: v, list: [], hit: null, last: null, say: 'Texterkennung wird geladen …', caps: {}, zoom: 1, snap: null };
  dbGet('scan').then(l => { if (scan === s0 && l?.length && !s0.list.length) { s0.list = l; s0.last = l.at(-1); scanUi(); toast(`${sum(l, x => x.q)} Karten vom letzten Mal sind noch im Stapel`, 3500); } }); const s0 = scan;
  setInert(); scanUi(); camStart(); scanDraw(scan); const s = scan;
  Promise.all([loadNames(), loadOcr()]).then(() => { s.ready = true; s.say = 'Karte in den Rahmen legen'; }, () => { s.fail = true; }).then(() => { if (scan === s) { scanUi(); if (s.ready) scanLoop(s); } });
};
function scanDraw(s) { // Vorschau, höchstens 30 Bilder je Sekunde
  if (scan !== s) return; const v = s.video, c = $('canvas', s.el); requestAnimationFrame(() => scanDraw(s)); if (document.hidden || !v.videoWidth || v.readyState < 2 || performance.now() - (s.t || 0) < 32) return; s.t = performance.now();
  const g = stageOf(v), W = Math.min(720, Math.round(c.clientWidth * 2)); if (c.width !== W) { c.width = W; c.height = W * 4 / 3; } c.getContext('2d').drawImage(v, g.x, g.y, g.w, g.h, 0, 0, c.width, c.height);
}
function scanUi() {
  const s = scan; if (!s) return; const n = sum(s.list, x => x.q), l = s.last, msg = s.fail ? ['Texterkennung nicht geladen', 'Beim ersten Mal braucht der Scanner Internet.'] : s.err;
  $('#sctools').innerHTML = `${s.caps.torch ? `<button data-a="sct" aria-pressed="${!!s.torch}" aria-label="Licht">${ic('flash')}</button>` : ''}${s.caps.zoom?.max >= 2 ? `<button data-a="scz" aria-label="Zoom ${s.zoom}-fach, umschalten">${s.zoom}×</button>` : ''}`;
  $('#scsay').textContent = msg ? '' : s.say; s.el.classList.toggle('hit', !!s.flash); $('.stage', s.el).classList.toggle('off', !!msg);
  $('#scout').innerHTML = msg ? empty('scan', msg[0], msg[1], btns(btn('Noch einmal', 'scagain', { art: 'sec' }), btn('Karte suchen', 'scfind', { art: 'sec' })))
    : l ? `<div class="list">${scanRow(l)}</div>${btn(n === 1 ? 'Karte prüfen und übernehmen' : `${n} Karten prüfen`, 'sclist')}` : `<p class="gf mid">${s.ready ? 'Die Karte flach hinlegen, der Rahmen soll sie knapp umschließen. Es geht auch mit Hülle, solange nichts spiegelt.' : 'Beim ersten Mal lädt der Scanner rund 8 MB. Danach geht es sofort los.'}</p>`;
}
const scanRow = x => { const c = C[x.sid]; return `<div class="row kc"><button class="pk" data-a="scprint" data-id="${x.id}">${thumb(x.sid)}<span class="t"><em>${esc(frontName(x.n))}</em><small class="st">${c ? `${setIc(c.s, c.r)} ${esc(c.s.toUpperCase())} ${esc(c.no)}${x.lang === 'de' ? ' · DE' : ''}` : 'Ausgabe fehlt noch, antippen'}${c && !x.sure ? ' · Ausgabe prüfen' : ''}</small></span></button>${stepper(x.q, 'scq', { id: x.id })}</div>`; };
A.scagain = () => { const s = scan; if (s.fail) { scanEnd(); return A.scan(); } camStart(); scanUi(); };
A.scfind = () => { scanEnd(); A.kfind({}); };
function scanEnd() { const s = scan; if (!s) return; scan = null; s.stream?.getTracks().forEach(t => t.stop()); s.video.srcObject = null; s.el.remove(); setInert(); }
A.scx = () => { const n = sum(scan.list, x => x.q); if (!n) return scanEnd(); ask('Scan verwerfen?', `${n} ${n === 1 ? 'gescannte Karte wird' : 'gescannte Karten werden'} nicht übernommen.`, 'Verwerfen', () => { dbSet('scan', []); scanEnd(); }); };
A.scq = d => { const s = scan, x = s.list.find(y => y.id === d.id); x.q += +d.d; if (x.q < 1) { s.list = s.list.filter(y => y !== x); s.last = s.list.at(-1) || null; } keepScan(s); scanUi(); if (sheetOpen()) s.list.length ? drawSheet() : closeSheet(); };
A.scprint = d => { const x = scan.list.find(y => y.id === d.id); choosePrint(x.n, sid => { x.sid = sid; x.sure = true; keepScan(scan); scanUi(); if (scan.review) A.sclist(); }); };
A.sclist = () => { scan.review = true; sheet('Gescannt', () => `${list(scan.list.map(scanRow))}${gh('Für alle')}${list(sw('scfoil', scan.foil, 'Foil'), `<label class="row"><span class="t">Ordner</span><input type="text" class="rt" id="scbin" data-i="scbin" value="${esc(scan.bin || '')}" placeholder="freiwillig" maxlength="40"></label>`)}`, { cancel: 'Weiter scannen', ok: { text: 'Übernehmen', a: 'sctake' }, onClose: () => { if (scan) scan.review = false; } }); };
A.scfoil = () => { scan.foil = !scan.foil; drawSheet(); }; I.scbin = v => { scan.bin = v; };
A.sctake = () => { // nur Karten mit geklärter Ausgabe übernehmen, der Rest bleibt im Stapel
  const s = scan, ok = s.list.filter(x => C[x.sid]), rest = s.list.filter(x => !C[x.sid]), n = sum(ok, x => x.q); if (!n) return toast('Die Ausgaben fehlen noch. Tippe eine Karte an oder warte kurz.', 3500);
  for (const x of ok) { addItem(x.sid, x.q, { lang: x.lang || 'en', foil: s.foil ? 'foil' : '', bin: s.bin || '' }); idx = null; fillBuilt(x.n); } saveK(); s.list = rest; s.last = rest.at(-1) || null; keepScan(s); closeSheet(); if (!rest.length) scanEnd(); else scanUi(); refresh();
  toast(`${n} ${n === 1 ? 'Karte' : 'Karten'} in der Sammlung${rest.length ? `, ${rest.length} ohne Ausgabe ${rest.length === 1 ? 'wartet' : 'warten'} noch` : ''}`, rest.length ? 4000 : 2400);
};
const keepScan = s => dbSet('scan', s.list.map(({ id, n, sid, q, lang, sure }) => ({ id, n, sid, q, lang, sure }))); // überlebt, wenn iOS die App beendet
async function retryPrints(s) { // Ausgaben nachholen, wenn Scryfall gerade nicht antwortete
  const x = s.list.find(y => !C[y.sid]); if (!x || s.retry || Date.now() < sfPause || Date.now() - (s.tried || 0) < 8000) return; s.retry = true; s.tried = Date.now();
  try { const ids = await printsOf(x.n); if (!C[x.sid] && ids.length) { [x.sid] = pickPrint(ids, ''); x.sure = false; keepScan(s); if (scan === s) { scanUi(); if (scan.review && sheetOpen()) drawSheet(); } } } catch { } s.retry = false;
}
// ---- Erkennungsschleife: ruhiges Bild abwarten, Namen lesen, Treffer bestätigen, dann erst die nächste Karte
function look(v, b) { const c = look.c ||= document.createElement('canvas'); c.width = 24; c.height = 32; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(v, b.x, b.y, b.w, b.h, 0, 0, 24, 32); const d = g.getImageData(0, 0, 24, 32).data, o = new Uint8Array(768); for (let i = 0; i < 768; i++) o[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; return o; }
const diff = (a, b) => { if (!a || !b) return 99; let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
const plainLook = o => { const m = o.reduce((a, b) => a + b, 0) / o.length; return Math.sqrt(o.reduce((a, b) => a + (b - m) ** 2, 0) / o.length) < 12; }; // leerer Tisch
const say = (s, t) => { if (s.say !== t) { s.say = t; if (scan === s) scanUi(); } };
const nap = ms => new Promise(r => setTimeout(r, ms));
async function scanLoop(s) {
  while (scan === s) {
    await nap(120); retryPrints(s); const v = s.video; if (scan !== s) return; if (document.hidden || sheetOpen() || s.err || !v.videoWidth || v.readyState < 2) continue;
    const box = cardBox(stageOf(v)), now = look(v, box), moved = diff(now, s.prev); s.prev = now;
    if (s.done && diff(now, s.done) > 14) { s.done = null; s.doneName = ''; say(s, 'Nächste Karte'); }
    if (moved > 6 || s.done) continue; // in Bewegung oder schon gelesen
    const shot = document.createElement('canvas'); shot.width = Math.round(box.w * RIM); shot.height = Math.round(box.h * RIM); shot.getContext('2d').drawImage(v, box.x - box.w * (RIM - 1) / 2, box.y - box.h * (RIM - 1) / 2, box.w * RIM, box.h * RIM, 0, 0, shot.width, shot.height); // Standbild, während gelesen wird
    try {
      let { f, boxes } = await readCard(shot, { x: box.w * (RIM - 1) / 2, y: box.h * (RIM - 1) / 2, w: box.w, h: box.h }); if (scan !== s) return;
      if (!f) for (const b of boxes.slice(0, 2)) if ((f = await byFoot(await readFoot(shot, b)))) break; if (!f && s.miss > 0) f = await byGerman(heard.t); if (scan !== s) return;
      if (!f) { s.miss = (s.miss || 0) + 1; if (s.miss > 3) say(s, plainLook(now) ? 'Karte in den Rahmen legen' : 'Näher ran oder mehr Licht'); continue; }
      s.miss = 0; if (f.s < .93 && s.hit !== f.n) { s.hit = f.n; continue; } // unsicher: ein zweites Mal gleich lesen
      s.hit = null; const x = { id: uid(), n: f.n, sid: f.sid || itemsOf(f.n)[0]?.sid || N[f.n]?.id || '', q: 1, lang: f.lang || 'en', sure: !!f.sid }; s.done = now; navigator.vibrate?.(30);
      s.last = x; s.list.push(x); keepScan(s); s.say = frontName(f.n); s.flash = true; scanUi(); setTimeout(() => { s.flash = false; if (scan === s) s.el.classList.remove('hit'); }, 500);
      if (!f.sid) try { const ids = await printsOf(f.n); if (!ids.length) { s.list = s.list.filter(y => y !== x); s.last = s.list.at(-1) || null; s.done = null; continue; } // keine gedruckte Karte, also verlesen
        const p = await readPrint(shot, boxes, ids); if (!x.sure && p.sid) { x.sid = p.sid; x.sure = p.sure; } if (/[•*.·\s]DE\b/.test(p.foot)) x.lang = 'de'; } catch { }
      const same = s.list.find(y => y !== x && y.sid && y.sid === x.sid && y.lang === x.lang); if (same && s.list.includes(x)) { same.q += x.q; s.list = s.list.filter(y => y !== x); s.list.push(s.list.splice(s.list.indexOf(same), 1)[0]); s.last = same; } // gleiche Karte noch einmal
      keepScan(s); if (scan === s) scanUi();
    } catch { s.miss = (s.miss || 0) + 1; }
    shot.width = 0;
  }
}
// Kartenrand im Bild suchen (bis 10 % neben dem Rahmen), damit nicht millimetergenau gezielt werden muss
function snapBox(src, b, reach) {
  const W = 220, k = W / src.width, H = Math.round(src.height * k), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, at = (x, y) => { const i = (y * W + x) * 4; return d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; };
  const colS = x => { let s = 0; for (let y = H * .25 | 0; y < H * .75; y += 2) s += Math.abs(at(x + 1, y) - at(x - 1, y)); return s / (H * .25); }, rowS = y => { let s = 0; for (let x = W * .2 | 0; x < W * .8; x += 2) s += Math.abs(at(x, y + 1) - at(x, y - 1)); return s / (W * .3); };
  const edge = (f, mid, r, out) => { let best = null, m = 0; const l = []; for (let i = -r; i <= r; i++) { const p = Math.round(mid) + i; if (p < 1 || p > (f === colS ? W : H) - 2) continue; const v = f(p); l.push([p, v]); m = Math.max(m, v); } if (m < 14) return null; for (const [p, v] of out > 0 ? l.reverse() : l) if (v > m * .6) { best = p; break; } return best / k; }; // äußerste kräftige Kante
  const r = W * reach, L_ = edge(colS, b.x * k, r, -1), R = edge(colS, (b.x + b.w) * k, r, 1), T = edge(rowS, b.y * k, r, -1), B = edge(rowS, (b.y + b.h) * k, r, 1); const x = L_ ?? b.x, y = T ?? b.y, w = (R ?? b.x + b.w) - x, h = (B ?? b.y + b.h) - y;
  return Math.abs(w / h - 63 / 88) < .015 ? { x, y, w, h } : null; // enger geprüft, sonst rastet der innere Rahmen der Karte ein
}
// Deutscher Kartenname: Scryfall fragen, höchstens einmal je gelesenem Text und nicht öfter als alle zwei Sekunden
const german = {}; let gerAt = 0;
async function byGerman(text) {
  const t = plain(text), w = t.split(' ').filter(x => x.length > 3).sort((a, b) => b.length - a.length).slice(0, 2); if (!w.length || w[0].length < 5 || heard.c < 55) return null;
  for (const x of w) { if (!german[x]) { if (Date.now() - gerAt < 2000) return null; gerAt = Date.now(); const r = await sf('cards/search?unique=cards&q=' + encodeURIComponent(`lang:de name:${x} game:paper`)); german[x] = r.ok ? (await r.json()).data.map(c => { keepCards([c]); return { n: c.name, p: plain((c.printed_name || c.card_faces?.[0]?.printed_name || '').split(' // ')[0]) }; }) : []; }
    const hit = german[x].map(c => ({ n: c.n, s: Math.max(...[0, 1, 2].map(k => { const u = t.split(' ').slice(0, c.p.split(' ').length + k).join(' '); return 1 - lev(u, c.p) / Math.max(u.length, c.p.length); })) })).sort((a, b) => b.s - a.s)[0]; if (hit?.s > .74) return { ...hit, s: Math.max(.94, hit.s), lang: 'de' }; }
  return null;
}
// Mehrere mögliche Lagen probieren, bis der Name lesbar ist -> { f, boxes: brauchbarste Lage zuerst }
async function readCard(src, b) {
  const small = { x: b.x + b.w * .05, y: b.y + b.h * .05, w: b.w * .9, h: b.h * .9 }, all = [snapBox(src, b, .045), b, snapBox(src, b, .1), small].filter(Boolean);
  heard = { t: '', c: 0 }; for (const x of all) { const f = await readName(src, x); if (f) return { f, boxes: [x, ...all.filter(y => y !== x)] }; }
  return { f: null, boxes: all };
}
async function readPrint(src, boxes, ids) { let best = ['', false], foot = ''; for (const b of boxes.slice(0, 3)) { const t = await readFoot(src, b); foot += '\n' + t; const p = pickPrint(ids, t); if (!best[0] || p[1]) best = p; if (p[1]) break; } return { sid: best[0], sure: best[1], foot }; }
// Fremdsprachige Karten: Name passt nicht, aber unten stehen Nummer, Set und Sprache
const footSeen = {};
async function byFoot(foot) {
  const m = foot.match(/\b([A-Z0-9]{3})\s*[^A-Z0-9\s]{0,2}\s*(DE|FR|IT|ES|EN)\b/), no = foot.match(/\b0*(\d{1,4})\b(?:\s*\/\s*\d+)?/); if (!m || !no) return null; const k = m[1] + ' ' + no[1]; footSeen[k] = (footSeen[k] || 0) + 1; if (footSeen[k] !== 2 && !footSeen['=' + k]) return null; // erst beim zweiten gleichen Lesen fragen
  if (!footSeen['=' + k]) { const r = await sf('cards/collection', { identifiers: [{ set: m[1].toLowerCase(), collector_number: no[1] }] }), c = r.ok && (await r.json()).data[0]; if (!c) return null; keepCards([c]); footSeen['=' + k] = c.id; }
  const c = C[footSeen['=' + k]]; return c ? { n: c.n, s: 1, sid: c.id, lang: m[2].toLowerCase() } : null;
}
