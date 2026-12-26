/* Grundlagen: Helfer, Speicher, Abgleich, Navigation, Fenster, Rückfragen, Ereignisse.
   Kurznamen, die in allen Dateien gelten:
     S  gespeicherte Daten (col Sammlung, play Drafts und Turniere, stat Statistik)
     L  laufende Partie (life.js)      X  laufender Draft (draft.js)
     D  Kartendaten aus data.json      P  alle Packs nach id (packs.js)
     V  Ansichten: V.name(params) -> { title, html, right?, bare?, late? }, late = Titel erst nach so vielen Pixeln zeigen
     A  Klick-Aktionen, ausgelöst durch data-a="name"      I  Eingaben, ausgelöst durch data-i="name"
   Neuer Bereich unter Jumpstart: ein Eintrag in SECTIONS (unten) und eine Ansicht V.<id>, mehr nicht. */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const rnd = n => { const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uid = () => Date.now().toString(36) + rnd(4e9).toString(36);
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const COL = { W: 'Weiß', U: 'Blau', B: 'Schwarz', R: 'Rot', G: 'Grün' };

const ls = {
  get(k, d) { try { const v = localStorage.getItem('mtgc.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v, quiet) { try { localStorage.setItem('mtgc.' + k, JSON.stringify(v)); return true; } catch { if (!quiet) fullWarn(); return false; } }
};
// Speichern fehlgeschlagen: sofort melden, danach höchstens alle 15 Sekunden erneut
let fullAt = 0;
function fullWarn() { if (Date.now() - fullAt < 15000) return; fullAt = Date.now(); setTimeout(() => toast('Nicht gesichert: Der Speicher ist voll. Entferne ein eigenes Hintergrundbild.', 6000)); }
// Bleibt neben den Bildern genug Platz für Spielstände und Statistik?
function hasRoom() { try { localStorage.setItem('mtgc.probe', 'x'.repeat(300000)); return true; } catch { return false; } finally { try { localStorage.removeItem('mtgc.probe'); } catch { } } }

// Startbestand aus Mappe1.xlsx. Ohne Nummer = Variante noch offen.
function seedCol() {
  const own = ['neer-do-wells', 'bookworms', 'beasts', 'enchanted', 'ghastly', 'bloody', 'legion', 'stalwart', 'angels', 'armed', 'giddyap', 'drowned', 'surprise', 'soaring', 'inventive', 'icky', 'grave-robbers', 'explorers', 'copied', 'stoked', 'zealots'];
  const wish = ['illusions', 'wizards', 'elves-4', 'dinosaurs-1', 'dinosaurs-2', 'landfall', 'encounter', 'goblins-1', 'goblins-2', 'goblins-4', 'dragons', 'vampires-3', 'nefarious'];
  const m = l => Object.fromEntries(l.map(x => ['j25-' + x, 1]));
  return { own: m(own), pool: m(own), wish: m(wish), note: {}, custom: [], at: 0 };
}
// S.col = Sammlung, S.play = Drafts & Turniere. Beide werden (wenn möglich) übers Konto synchronisiert.
const S = { col: ls.get('col', null) || seedCol(), play: ls.get('play', null) || { drafts: [], tours: [], at: 0 }, stat: ls.get('stat', null) || { log: [], at: 0 } };
const PARTS = ['col', 'play', 'stat'];
const names = ls.get('names', ['Spieler 1', 'Spieler 2', 'Spieler 3', 'Spieler 4', 'Spieler 5', 'Spieler 6', 'Spieler 7', 'Spieler 8']);
const saveNames = () => ls.set('names', names);

const sync = { doc: {}, seen: {}, busy: {}, again: {}, on: false };
function save(part) { S[part].at = Date.now(); ls.set(part, S[part]); push(part); }
async function push(part) {
  if (!sync.doc[part] || !sync.seen[part]) return;
  if (sync.busy[part]) { sync.again[part] = 1; return; }
  sync.busy[part] = 1;
  try { await sync.doc[part].set({ at: S[part].at, json: JSON.stringify(S[part]) }); } catch { sync.on = false; }
  sync.busy[part] = 0;
  if (sync.again[part]) { sync.again[part] = 0; push(part); }
}
async function startSync() {
  if (!window.claude?.use) return;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = await user?.id(); if (!db || !id) return;
    for (const part of PARTS) {
      sync.doc[part] = db.doc('data/users/' + id + '/' + part);
      sync.doc[part].onSnapshot(s => {
        if (s.metadata?.fromCache) return;
        sync.seen[part] = 1; sync.on = true;
        const r = s.exists ? s.data() : null;
        if (part === 'stat') {                  // Statistik nie überschreiben, sondern Einträge zusammenführen
          let o = []; try { o = r ? JSON.parse(r.json).log : []; } catch { }
          const m = new Map(o.map(e => [e.id, e])); let neu = 0;
          for (const e of S.stat.log) { const f = m.get(e.id); if (!f || e.u > f.u) { m.set(e.id, e); neu = 1; } }
          S.stat.log = [...m.values()].sort((a, b) => a.at - b.at).slice(-1500); ls.set('stat', S.stat);
          if (neu) save('stat'); if (ready) refresh(); return;
        }
        if (r && r.at > S[part].at) {
          try { S[part] = JSON.parse(r.json); } catch { return; }
          ls.set(part, S[part]); if (ready) { indexPacks(); if (part === 'play') migrateTours(); refresh(); }
        } else if (S[part].at > (r?.at || 0)) push(part);
      }, () => { sync.on = false; });
    }
  } catch { }
}

// ---- Abgleich: geänderte Stellen anpassen statt alles neu zu bauen.
// So laufen Übergänge (Schalter, Segmente), und Fokus und Bilder bleiben erhalten.
const keyOf = e => e.id || (e.tagName === 'IMG' ? e.getAttribute('src') : [e.dataset?.a, e.dataset?.id, e.dataset?.k, e.dataset?.n].join('|'));
const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.nodeType !== 1 || keyOf(a) === keyOf(b));
function patch(a, b) {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a === document.activeElement || a.type === 'file') return;
  if (a.tagName === 'INPUT' && a.value !== b.value) a.value = b.value;
  if (a.tagName === 'TEXTAREA' && a.defaultValue !== b.defaultValue) a.value = a.defaultValue = b.defaultValue;
}
function morph(live, next) {
  const a = [...live.childNodes], b = [...next.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) live.append(n);
    else if (!alike(o, n)) o.replaceWith(n);
    else if (n.nodeType === 1) { patch(o, n); if (o.tagName !== 'TEXTAREA') morph(o, n); }
    else if (o.data !== n.data) o.data = n.data;
  });
  a.slice(b.length).forEach(n => n.remove());
}
function draw_(el, html, same) {
  if (!same) { el.innerHTML = html; return; }
  const t = document.createElement('template'); t.innerHTML = html; morph(el, t.content);
}

// ---- Navigation: jeder Tab und jeder Bereich hat seinen eigenen Stapel
const TABS = [{ id: 'life', title: 'Leben', icon: 'heart' }, { id: 'js', title: 'Jumpstart', icon: 'bolt' }, { id: 'kol', title: 'Sammlung', icon: 'album' }];
const V = {}, A = {}, I = {};
// Bereiche unter Jumpstart. Kachel, Stapel und Zurück-Weg entstehen daraus; was auf der Kachel steht, sagt TILE in jumpstart.js
const SECTIONS = [{ id: 'draft', title: 'Draft', icon: 'draft' }, { id: 'tour', title: 'Turnier', icon: 'cup' }, { id: 'packs', title: 'Packs', icon: 'packs', wide: true }, { id: 'stat', title: 'Statistik', icon: 'chart', wide: true }];
const SEC = SECTIONS.map(s => s.id), rootOf = k => SEC.includes(k) ? 'js' : k;
let tab = ls.get('tab', 'life'), ready = false, lastJs = 'js', shown = '';
if (!TABS.some(t => t.id === rootOf(tab))) tab = 'life';
const stacks = Object.fromEntries([...TABS.map(t => t.id), ...SEC].map(k => [k, [{ v: k }]]));
const top_ = () => stacks[tab].at(-1);
const canBack = () => stacks[tab].length > 1 || SEC.includes(tab);

function render(anim, from = 0) {
  if (rootOf(tab) === 'js') lastJs = tab;
  const st = stacks[tab], cur = top_(), p = $('#page'), { v, sub, html, kind } = pageOf(st);
  const id = [tab, st.length, cur.v, cur.id, cur.n].join('/'), same = !anim && id === shown; shown = id;
  const old = anim && ready && !reduced() ? p.cloneNode(true) : null, oldY = p.scrollTop;
  draw_(p, html, same);
  p.dataset.late = v.late || ''; p.className = 'page' + kind;
  p.scrollTop = cur.y || 0; navState();
  if (old) slide(p, old, oldY, anim, from);
  drawTabs(); toastPos();
}
// Inhalt der obersten Seite eines Stapels
function pageOf(st) {
  const cur = st.at(-1), v = V[cur.v](cur), sub = st.length > 1;
  cur.title = v.title; const up = sub ? st.at(-2).title || '' : 'Jumpstart'; // Zurück-Knopf nennt die vorige Seite, wenn Platz ist
  const back = sub || SEC.includes(cur.v) ? `<button data-a="back" aria-label="Zurück zu ${esc(up)}">${ic('back', 22)}${up.length && up.length < 12 && up.length + v.title.length < (innerWidth < 380 ? 0 : 22) ? esc(up) : 'Zurück'}</button>` : '<span></span>';
  const nav = `<header class="nav">${back}<b>${esc(v.title)}</b><span class="nr_">${v.right || ''}</span></header>`;
  return { v, sub, html: v.bare ? v.html : nav + (sub ? '' : `<h1>${esc(v.title)}</h1>`) + v.html, kind: (v.bare ? ' home' : '') + (!sub || v.late ? ' late' : '') };
}
// Seitenwechsel: die alte Seite bleibt als Abbild liegen und gleitet mit
let slideT; function slide(p, old, y, anim, from) {
  clearTimeout(slideT); document.querySelectorAll('.ghost, .under').forEach(e => e.remove()); p.classList.remove('push', 'pop'); void p.offsetWidth;
  old.removeAttribute('id'); old.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  old.classList.remove('push', 'pop'); old.classList.add('ghost', anim); old.inert = true; old.style.transform = ''; old.style.setProperty('--from', from + 'px');
  p.after(old); old.scrollTop = y; p.classList.add(anim);
  slideT = setTimeout(() => { old.remove(); p.classList.remove(anim); }, 360);
}
function navState() { const p = $('#page'), y = p.scrollTop; p.classList.toggle('scrolled', y > 8); p.classList.toggle('titled', y > (+p.dataset.late || 44)); }
$('#page').addEventListener('scroll', () => { navState(); const p = $('#page'); if (p.scrollHeight - p.scrollTop - p.clientHeight < 900) V[top_().v].more?.(); }, { passive: true });
function drawTabs() { // Tableiste, darüber auf allen Seiten außer Leben die laufende Partie
  const t = top_(), run = L && tab !== 'life' && !(t.v === 'tournament' && L.match?.t === t.id); // dort steht schon „Partie fortsetzen“
  $('#app').classList.toggle('running', !!run);
  draw_($('#foot'), (run ? `<button class="mini" data-a="resume"><span><b>Partie läuft</b>${L.p.map(p => esc(p.name) + ' ' + minus(p.life)).join(' · ')}</span><em>Weiter</em></button>` : '')
    + `<nav id="tabs" aria-label="Bereiche">${TABS.map(t => { const on = t.id === rootOf(tab); return `<button data-a="tab" data-k="${t.id}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${ic(t.icon)}${t.title}</button>`; }).join('')}</nav>`, true);
  const now = $('#page .order .now, #page .hchips .on'); if (now) now.parentNode.scrollLeft = now.offsetLeft - 80; // wer dran ist, bleibt im Blick
}
const keep = () => { top_().y = $('#page').scrollTop; };
const setTab = k => { tab = k; ls.set('tab', k); };
function go(v, o = {}) { keep(); stacks[tab].push({ v, ...o }); closeSheet(); render('push'); }
function toTab(k, stack, anim) { keep(); setTab(k); if (stack) stacks[k] = stack; closeSheet(); render(anim); }
function refresh() { if (!ready) return; keep(); render(); if (sheetOpen()) drawSheet(); }
function goBack(from) { if (stacks[tab].length > 1) stacks[tab].pop(); else { stacks[tab][0].y = 0; setTab('js'); } render('pop', from); }
A.back = () => goBack();
A.sec = d => { keep(); setTab(d.k); stacks[tab].length = 1; stacks[tab][0].y = 0; render('push'); };
A.tab = d => {
  if (d.k === 'js' && rootOf(tab) !== 'js') return toTab(lastJs);
  if (d.k === 'js' && tab !== 'js') { keep(); setTab('js'); return render('pop'); }
  if (d.k !== tab) return toTab(d.k);
  if (stacks[tab].length > 1) { stacks[tab].length = 1; stacks[tab][0].y = 0; render('pop'); } else $('#page').scrollTo({ top: 0, behavior: 'smooth' });
};

// ---- Fenster (Sheets), stapelbar
// sheet(titel, inhalt, optionen): titel und inhalt sind Text bzw. Funktionen, die bei jedem Zeichnen neu laufen.
//   (nichts)  Änderungen wirken sofort, rechts steht „Fertig“
//   cancel    es gibt eine Auswahl oder einen Hauptknopf: links „Abbrechen“ (oder eigener Text)
//   ok        { text, a, d?, off? }: Bestätigen rechts oben, off() sperrt es
//   sub       öffnet über dem bisherigen Fenster, links geht es dorthin zurück
//   onClose   läuft nach dem Schließen
const sheets = [];
let shT, shFoc = null, shShown = null;
const sheetOpen = () => sheets.length > 0;
const shTitle = s => typeof s.title === 'function' ? s.title() : s.title;
function sheet(title, fn, o = {}) {
  if (!sheets.length) shFoc = document.activeElement;
  if (!o.sub) sheets.length = 0;
  if (sheets.length) sheets.at(-1).y = $('#sc').scrollTop;
  sheets.push({ title, fn, ...o }); clearTimeout(shT);
  const s = $('#sheet'), h = $('#sh'); s.classList.remove('closing'); s.classList.add('open'); h.style.transform = h.style.transition = '';
  setInert(); drawSheet(); h.focus({ preventScroll: true });
}
function drawHead() {
  const s = sheets.at(-1), up = sheets.at(-2), ok = s.ok;
  const left = up ? `<button data-a="shback">${ic('back', 20)}${esc(shTitle(up))}</button>` : s.cancel ? `<button data-a="close">${s.cancel === true ? 'Abbrechen' : s.cancel}</button>` : '<span></span>';
  const right = ok ? `<button class="ok" data-a="${ok.a}"${attrs(ok.d)}${ok.off?.() ? ' disabled' : ''}>${ok.text}</button>` : s.cancel ? '<span></span>' : '<button class="ok" data-a="close">Fertig</button>';
  draw_($('#grab'), `${left}<b id="sht">${esc(shTitle(s))}</b>${right}`, true);
}
function drawSheet() {
  const s = sheets.at(-1), sc = $('#sc'), same = shShown === s; shShown = s;
  drawHead(); draw_(sc, s.fn(), same); if (!same) sc.scrollTop = 0; shState();
}
const shState = () => $('#sh').classList.toggle('scrolled', $('#sc').scrollTop > 4);
$('#sc').addEventListener('scroll', shState, { passive: true });
A.shback = () => { sheets.pop(); drawSheet(); $('#sc').scrollTop = sheets.at(-1).y || 0; $('#sh').focus({ preventScroll: true }); };
function closeSheet() {
  if (!sheets.length) return;
  const cb = sheets.map(s => s.onClose).filter(Boolean), s = $('#sheet'); sheets.length = 0; shShown = null; setInert();
  if (reduced()) s.classList.remove('open'); else { s.classList.add('closing'); clearTimeout(shT); shT = setTimeout(() => { s.classList.remove('open', 'closing'); $('#sh').style.transform = ''; }, 260); }
  shFoc?.isConnected && shFoc.focus?.({ preventScroll: true }); shFoc = null;
  cb.forEach(f => f());
}
A.close = () => closeSheet();
// Was hinter einem Fenster, Dialog oder dem Zähler liegt, ist nicht bedienbar
function setInert() {
  const al = $('#alert').classList.contains('open'), li = $('#life').classList.contains('open');
  $('#app').inert = al || sheetOpen() || li || !!$('#draw') || !!$('#scan'); if ($('#scan')) $('#scan').inert = al || sheetOpen(); $('#life').inert = al || sheetOpen(); $('#sheet').inert = al;
}
{ // nach unten ziehen zum Schließen, am Griff oder am oberen Ende des Inhalts
  const sh = $('#sh'), sc = $('#sc'); let y0 = null, x0 = 0, dy = 0, on = false, t0 = 0;
  sh.addEventListener('touchstart', e => {
    const t = e.touches[0]; on = false; dy = 0; x0 = t.clientX; t0 = Date.now();
    y0 = e.touches.length === 1 && !e.target.closest('textarea') && ($('#grab').contains(e.target) || sc.scrollTop <= 0) ? t.clientY : null;
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (y0 === null) return; const t = e.touches[0], d = t.clientY - y0;
    if (!on) { if (d < -4 || Math.abs(t.clientX - x0) > Math.abs(d) + 6) { y0 = null; return; } if (d < 8) return; on = true; sh.style.transition = 'none'; document.activeElement?.blur?.(); }
    e.preventDefault(); dy = Math.max(0, d - 8); sh.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const end = () => {
    if (y0 === null || !on) { y0 = null; return; }
    y0 = null; on = false; sh.style.transition = 'transform var(--med) var(--ease)';
    if (dy > 110 || (dy > 36 && dy / (Date.now() - t0) > .6)) { sh.style.transform = 'translateY(100%)'; closeSheet(); } else sh.style.transform = '';
  };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
  const vv = window.visualViewport; // Tastatur: Fenster rückt darüber
  vv?.addEventListener('resize', () => { const k = Math.max(0, $('#sheet').clientHeight - vv.height * vv.scale - vv.offsetTop); sh.style.setProperty('--kb', (sheetOpen() && k > 80 ? k : 0) + 'px'); if (k > 80 && sc.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: 'center' }); });
}
if (matchMedia('(display-mode:standalone)').matches || navigator.standalone) { // vom linken Rand wischen = zurück
  const p = $('#page'); let x0 = null, y0 = 0, dx = 0, t0 = 0, un = null;
  const under = () => { // vorige Seite liegt beim Ziehen schon darunter
    const st = stacks[tab], own = st.length > 1, c = own && st.pop(), s = own ? st : stacks.js; un = document.createElement('main'); un.inert = true;
    try { const o = pageOf(s); un.className = 'page under' + o.kind; un.innerHTML = o.html; un.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); } finally { if (c) st.push(c); } p.before(un); un.scrollTop = s.at(-1).y || 0; p.classList.add('drag');
  };
  p.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = e.touches.length === 1 && t.clientX < 26 && canBack() ? t.clientX : null; y0 = t.clientY; dx = 0; t0 = Date.now(); }, { passive: true });
  p.addEventListener('touchmove', e => { if (x0 === null) return; const t = e.touches[0]; if (!un && Math.abs(t.clientY - y0) > 12) { x0 = null; return; } dx = Math.max(0, t.clientX - x0); if (dx > 6 || un) { e.preventDefault(); if (!un) under(); p.style.transform = `translateX(${dx}px)`; } }, { passive: false });
  const end = () => { if (x0 === null) return; x0 = null; if (!un) return; const u = un; un = null; if (dx > 110 || (dx > 40 && dx / (Date.now() - t0) > .5)) { u.remove(); p.classList.remove('drag'); p.style.transform = ''; return goBack(dx); } p.style.transition = 'transform var(--med) var(--ease)'; p.style.transform = ''; setTimeout(() => { u.remove(); p.style.transition = ''; p.classList.remove('drag'); }, 220); };
  p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
}

// ---- Rückfrage in der Bildschirmmitte und kurze Meldung
let askYes = null, askFoc = null;
let askNo = null; // läuft bei „Abbrechen“
function ask(title, text, yes, fn, danger = true, no = null) {
  askNo = no;
  askYes = fn; askFoc = document.activeElement; const e = $('#alert');
  e.innerHTML = `<div role="alertdialog" aria-modal="true" aria-labelledby="alt" aria-describedby="alx" tabindex="-1"><b id="alt">${esc(title)}</b><p id="alx">${esc(text)}</p><button data-a="askno" id="alno">Abbrechen</button><button data-a="askyes" class="yes${danger ? ' danger' : ''}">${esc(yes)}</button></div>`;
  e.classList.add('open'); setInert(); e.firstChild.focus({ preventScroll: true });
}
const askOff = () => { $('#alert').classList.remove('open'); setInert(); askFoc?.isConnected && askFoc.focus?.({ preventScroll: true }); };
A.askno = () => { const f = askNo; askOff(); f?.(); }; A.askyes = () => { const f = askYes; askOff(); closeSheet(); f(); };
let toastT; function toastPos() { // über Leiste und Hauptknopf der gerade sichtbaren Seite
  const f = [$('#foot'), $('#page .cta')].filter(Boolean).map(x => x.getBoundingClientRect().top);
  $('#toast').style.bottom = sheetOpen() || $('#scan') || $('#draw') || $('#life').classList.contains('open') ? '' : innerHeight - Math.min(...f) + 12 + 'px';
}
// act: { text, fn } zeigt einen Knopf in der Meldung
let toastAct = null; A.toastact = () => { const f = toastAct; $('#toast').classList.remove('on', 'act'); toastAct = null; f?.(); };
function toast(t, ms = 2400, act) { const e = $('#toast'); toastPos(); e.textContent = t; toastAct = act?.fn; if (act) e.insertAdjacentHTML('beforeend', `<button data-a="toastact">${act.text}</button>`); e.classList.toggle('act', !!act); e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on', 'act'), ms); }

// ---- Spielernamen für Draft und Turnier
A.nmpick = d => sheet('Spieler ' + (+d.n + 1), () => list(allNames().map(x => row({ a: 'nmset', d: { n: d.n, k: x }, text: emb(x) + esc(x), end: key(x) === key(names[+d.n]) ? ic('check', 22) : '' }))), { cancel: true });
A.nmset = d => { const i = +d.n, j = names.findIndex((y, k) => k !== i && key(y) === key(d.k)); if (j >= 0) names[j] = isNamed(names[i]) ? names[i] : 'Spieler ' + (j + 1); names[i] = d.k; saveNames(); closeSheet(); refresh(); }; // schon vergeben: Plätze tauschen
I.name = (v, d) => { names[+d.n] = v; saveNames(); };
const isNamed = n => !!n?.trim() && !/^spieler\s*\d*$/i.test(n.trim());
const key = n => n.trim().toLowerCase();
const nameOf = i => (names[i] || '').trim() || 'Spieler ' + (i + 1);

// ---- Ereignisse
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b.dataset, b, e); });
document.addEventListener('input', e => { const b = e.target.closest('[data-i]'); if (b) I[b.dataset.i](b.value, b.dataset, b); });
document.addEventListener('focusin', e => { if (e.target.matches('input[data-i=name],input[type=number]')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#alert').classList.contains('open')) askOff(); else if (sheetOpen()) closeSheet(); } if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
document.addEventListener('touchstart', () => { }, { passive: true }); // iOS zeigt :active nur mit einem Touch-Horcher
