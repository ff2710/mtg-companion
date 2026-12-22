// Grundlagen: Speicher, Navigation, Sheets, kleine Helfer
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const rnd = n => { const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uid = () => Date.now().toString(36) + rnd(1e6).toString(36);
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const COL = { W: 'Weiß', U: 'Blau', B: 'Schwarz', R: 'Rot', G: 'Grün' };

const ls = {
  get(k, d) { try { const v = localStorage.getItem('mtgc.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mtgc.' + k, JSON.stringify(v)); } catch { } }
};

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

// ---- Icons
const I_ = {
  heart: '<path d="M12 20s-7.5-4.6-9-9.3C1.9 7 4.3 4.5 7.2 4.500c2 0 3.7 1.1 4.8 2.9 1.1-1.8 2.8-2.9 4.8-2.9 2.9 0 5.3 2.5 4.2 6.200C19.5 15.4 12 20 12 20z"/>',
  packs: '<rect x="8" y="3.5" width="12" height="15" rx="2.2"/><path class="ln" d="M5 7v11.500A2.5 2.5 0 0 0 7.5 21H16"/>',
  draft: '<path class="ln" d="M4 7h3.500c5 0 5 10 10 10H21M4 17h3.500c1.7 0 2.8-1.2 3.7-2.700M13.8 9.700C14.7 8.2 15.8 7 17.5 7H21M18.5 4.5 21 7l-2.5 2.500M18.5 14.5 21 17l-2.5 2.5"/>',
  cup: '<path d="M7.5 4h9v5.500a4.5 4.5 0 0 1-9 0zM7.5 5.500H4c0 3.5 1.5 5 3.9 5.300M16.5 5.500H20c0 3.5-1.5 5-3.9 5.300M12 14v4M8.5 20.500h7M9.5 20.500c0-1.6 1-2.5 2.5-2.500s2.5.9 2.5 2.5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.7 8.700h.01M15.3 8.700h.01M12 12h.01M8.7 15.300h.01M15.3 15.300h.01" stroke-width="2.8"/>',
  menu: '<path d="M5 7.500h14M5 12h14M5 16.500h14"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  chart: '<path d="M5 20v-7h3.500v7zM10.25 20V5h3.500v15zM15.5 20v-10.500H19V20z"/>', clock: '<circle class="ln" cx="12" cy="13" r="7.5"/><path class="ln" d="M12 9v4.200l2.6 1.600M9.5 3h5"/>', seat: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  C: '<path d="M17.4 7.1A7.3 7.3 0 1 0 17.4 16.9" stroke-width="3.8" stroke-linecap="butt" fill="none"/>',
  who: '<circle cx="12" cy="8.5" r="3.7"/><path class="ln" d="M4.8 19.5c.8-3.6 3.5-5.5 7.2-5.5s6.4 1.9 7.2 5.5"/>',
  back: '<path d="M14.5 5 8 12l6.5 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5.5 12.5 4.2 4.300L18.5 7.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  shield: '<path d="M12 3.5 19 6v5.500c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>'
};
const ic = (n, s) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${I_[n]}</svg>`;
const chev = '<svg class="chev" viewBox="0 0 8 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m1.5 1.5 5 5-5 5"/></svg>';

// ---- Navigation: jeder Tab hat seinen eigenen Stapel
const TABS = [['life', 'Leben', 'heart'], ['js', 'Jumpstart', '']];
const SEC = ['draft', 'tour', 'packs', 'stat'];   // Bereiche unter Jumpstart, jeder mit eigenem Stapel
const V = {};                       // V.name(params) -> {title, html, back?, right?, big?}
const A = {}, I = {};               // Klick- und Eingabe-Aktionen
let tab = ls.get('tab', 'life'), ready = false;
if (tab !== 'js' && !SEC.includes(tab)) tab = 'life';
let lastJs = 'js';
const stacks = { life: [{ v: 'life' }], draft: [{ v: 'draft' }], tour: [{ v: 'tour' }], packs: [{ v: 'packs' }], stat: [{ v: 'stat' }], js: [{ v: 'js' }] };
const top_ = () => stacks[tab].at(-1);
function render(anim) {
  if (tab !== 'life') lastJs = tab;
  const st = stacks[tab], cur = top_(), p = $('#page'), v = V[cur.v](cur);
  const back = st.length > 1 || SEC.includes(tab) ? `<button data-a="back">${ic('back', 22)}${st.length > 1 ? 'Zurück' : 'Jumpstart'}</button>` : '<span></span>';
  p.innerHTML = v.bare ? v.html : `<header class="nav">${back}<b>${st.length > 1 ? esc(v.title) : ''}</b><span>${v.right || ''}</span></header>${st.length > 1 ? '' : `<h1>${esc(v.title)}</h1>`}${v.html}`;
  const fix = v.bare ? 'home' : ''; p.className = fix; if (anim) { void p.offsetWidth; p.className = (fix + ' ' + anim).trim(); }
  p.scrollTop = cur.y || 0;
  $('#tabs').innerHTML = TABS.map(([k, l, i]) => `<button data-a="tab" data-k="${k}" class="${(k === 'life') === (tab === 'life') ? 'on' : ''}"${(k === 'life') === (tab === 'life') ? ' aria-current="page"' : ''}>${i ? ic(i) : '<i class="ss ss-jmp" aria-hidden="true"></i>'}${l}</button>`).join('');
}
const keep = () => { top_().y = $('#page').scrollTop; };
function go(v, o = {}) { keep(); stacks[tab].push({ v, ...o }); closeSheet(); render('push'); }
function toTab(k, stack) { keep(); tab = k; ls.set('tab', k); if (stack) stacks[k] = stack; closeSheet(); render(); }
function refresh() { if (!ready) return; keep(); render(); if (sheetFn) drawSheet(); }
A.back = () => { if (stacks[tab].length > 1) stacks[tab].pop(); else { stacks[tab][0].y = 0; tab = 'js'; ls.set('tab', tab); } render('pop'); };
A.sec = d => { keep(); tab = d.k; ls.set('tab', tab); stacks[tab].length = 1; stacks[tab][0].y = 0; render('push'); };
A.tab = d => {
  if (d.k === 'js' && tab === 'life') return toTab(lastJs);
  if (d.k === 'js' && tab !== 'js') { tab = 'js'; ls.set('tab', tab); return render('pop'); }
  if (d.k !== tab) return toTab(d.k);
  if (stacks[tab].length > 1) { stacks[tab].length = 1; stacks[tab][0].y = 0; render('pop'); } else $('#page').scrollTo({ top: 0, behavior: 'smooth' });
};

// ---- Sheets
let sheetFn = null, shT, shFoc = null, shBtn = 'Fertig';
function sheet(title, fn, btn = 'Fertig') {
  if (!sheetFn) shFoc = document.activeElement; shBtn = btn; clearTimeout(shT);
  sheetFn = () => ({ title, html: fn() }); const s = $('#sheet'), h = $('#sh'); s.classList.remove('closing'); s.classList.add('open'); h.style.transform = h.style.transition = '';
  $('#app').inert = $('#life').inert = true; drawSheet(); $('#sc').scrollTop = 0; h.focus({ preventScroll: true });
}
function drawSheet() { const s = sheetFn(), y = $('#sc').scrollTop; $('#grab').innerHTML = `<div><b>${esc(s.title)}</b><button data-a="close">${shBtn}</button></div>`; $('#sc').innerHTML = s.html; $('#sc').scrollTop = y; }
function closeSheet() {
  if (!sheetFn) return; sheetFn = null; const s = $('#sheet'); $('#app').inert = $('#life').inert = false;
  if (reduced()) s.classList.remove('open'); else { s.classList.add('closing'); clearTimeout(shT); shT = setTimeout(() => { s.classList.remove('open', 'closing'); $('#sh').style.transform = ''; }, 210); }
  shFoc?.isConnected && shFoc.focus?.({ preventScroll: true }); shFoc = null;
}
A.close = closeSheet;
{ // nach unten ziehen zum Schließen, am Griff oder am oberen Ende des Inhalts
  const sh = $('#sh'), sc = $('#sc'); let y0 = null, x0 = 0, dy = 0, on = false, t0 = 0;
  sh.addEventListener('touchstart', e => { const t = e.touches[0]; on = false; dy = 0; y0 = e.touches.length === 1 && !e.target.closest('textarea') && ($('#grab').contains(e.target) || sc.scrollTop <= 0) ? t.clientY : null; x0 = t.clientX; t0 = Date.now(); }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (y0 === null) return; const t = e.touches[0], d = t.clientY - y0;
    if (!on) { if (d < -4 || Math.abs(t.clientX - x0) > Math.abs(d) + 6) { y0 = null; return; } if (d < 8) return; on = true; sh.style.transition = 'none'; document.activeElement?.blur?.(); }
    e.preventDefault(); dy = Math.max(0, d - 8); sh.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const end = () => { if (y0 === null || !on) { y0 = null; return; } y0 = null; on = false; sh.style.transition = 'transform .22s'; if (dy > 110 || (dy > 36 && dy / (Date.now() - t0) > .6)) { sh.style.transform = 'translateY(100%)'; A.close(); } else sh.style.transform = ''; };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
  const vv = window.visualViewport; // Tastatur: Fenster rückt darüber
  vv?.addEventListener('resize', () => { const k = Math.max(0, $('#sheet').clientHeight - vv.height * vv.scale - vv.offsetTop); sh.style.setProperty('--kb', (sheetFn && k > 80 ? k : 0) + 'px'); if (k > 80 && sc.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: 'center' }); });
}
if (matchMedia('(display-mode:standalone)').matches || navigator.standalone) { // vom linken Rand wischen = zurück
  const p = $('#page'); let x0 = null, y0 = 0, dx = 0;
  p.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = e.touches.length === 1 && t.clientX < 26 && (stacks[tab].length > 1 || SEC.includes(tab)) ? t.clientX : null; y0 = t.clientY; dx = 0; }, { passive: true });
  p.addEventListener('touchmove', e => { if (x0 === null) return; const t = e.touches[0]; if (!dx && Math.abs(t.clientY - y0) > 12) { x0 = null; return; } dx = Math.max(0, t.clientX - x0); if (dx > 6) { e.preventDefault(); p.style.transform = `translateX(${dx}px)`; } }, { passive: false });
  const end = () => { if (x0 === null) return; x0 = null; p.style.transform = ''; if (dx > 90) A.back(); };
  p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
}
let askYes = null, askFoc = null;
function ask(title, text, yes, fn, danger = true) { // Rückfrage als Dialog in der Bildschirmmitte
  askYes = fn; askFoc = document.activeElement; const e = $('#alert');
  e.innerHTML = `<div role="alertdialog" aria-modal="true" aria-labelledby="alt" aria-describedby="alx"><b id="alt">${esc(title)}</b><p id="alx">${esc(text)}</p><button data-a="askno" id="alno">Abbrechen</button><button data-a="askyes" class="${danger ? 'danger' : ''}">${esc(yes)}</button></div>`;
  e.classList.add('open'); $('#alno').focus({ preventScroll: true });
}
const askOff = () => { $('#alert').classList.remove('open'); askFoc?.focus?.({ preventScroll: true }); };
A.askno = askOff; A.askyes = () => { const f = askYes; askOff(); closeSheet(); f(); };
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2400); }

// ---- Flache Magic-Symbole (mana-font, keyrune) und Front-Karten
const ms = c => `<i class="ms ms-${c}" aria-hidden="true"></i>`;
const FRONT = { j25: 'fj25', j22: 'fj22', jmp: 'fjmp', tle: 'jtla', msh: 'fmsc' }; // Scryfall-Sets der Front-Karten
const ART = ls.get('art', {}), artTry = {}, norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
async function loadArt(set) {                 // eine Anfrage pro Set, danach aus dem Speicher
  if (!FRONT[set] || ART[set] || artTry[set] || window.claude) return; artTry[set] = 1;
  try {
    const m = {}; let u = 'https://api.scryfall.com/cards/search?unique=prints&q=set:' + FRONT[set];
    while (u) { const r = await fetch(u); if (!r.ok) throw 0; const j = await r.json(); for (const c of j.data) if (c.image_uris?.normal) m[norm(c.name)] ||= c.image_uris.normal; u = j.has_more ? j.next_page : null; }
    ART[set] = m; ls.set('art', ART); refresh();
  } catch { }
}
const symb = p => p.col.length === 1 ? p.col.toLowerCase() : p.col ? 'multicolor' : 'c';
function face(p) {                            // Front-Karte, ohne Netz als flache Zeichnung
  loadArt(p.set); const u = ART[p.set]?.[norm(p.theme)], w = Math.max(...p.theme.split(' ').map(x => x.length), 6);
  return `<span class="face ${p.col ? cls(p.col) : ''}"><span class="art">${ms(symb(p))}</span><span class="cap" style="--cs:${Math.min(p.theme.includes(' ') ? 9 : 11.5, 104 / w).toFixed(1)}cqw">${esc(p.theme)}</span><span class="cap2">${p.set in FRONT ? `<i class="ss ss-${p.set}"></i>` : ms(symb(p))}</span>${u?.startsWith('https://cards.scryfall.io/') ? `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
}
const tile = (p, a, tag = '', st = '') => `<button class="tile" data-a="${a}" data-id="${p.id}" aria-label="${esc(p.name)}${tag ? ', ' + tag : ''}" style="${st}">${face(p)}${p.v || p.open ? `<span class="bd">${p.v || '?'}</span>` : ''}${tag ? `<span class="bd l">${tag}</span>` : ''}</button>`;

// ---- Bausteine
const sw = (a, on, label, sub, data = '') => `<button class="row" role="switch" aria-checked="${!!on}" data-a="${a}" ${data}><span class="t">${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="sw"></span></button>`;
const seg = (a, cur, opts, data = '') => `<div class="seg">${opts.map(([k, l]) => `<button data-a="${a}" data-k="${k}" ${data} class="${String(k) === String(cur) ? 'on' : ''}" aria-pressed="${String(k) === String(cur)}">${l}</button>`).join('')}</div>`;
const nameRows = (n, extra = () => '') => Array.from({ length: n }, (_, i) => `<div class="row">${extra(i)}<input type="text" id="nm${i}" data-i="name" data-n="${i}" value="${esc(names[i])}" maxlength="18" autocomplete="off" aria-label="Name Spieler ${i + 1}">${allNames().length ? `<button class="act pk" data-a="nmpick" data-n="${i}" aria-label="Bekannten Spieler für Platz ${i + 1} wählen">${ic('who', 24)}</button>` : ''}</div>`).join('');
A.nmpick = d => sheet('Spieler ' + (+d.n + 1), () => `<div class="list">${allNames().map(x => `<button class="row" data-a="nmset" data-n="${d.n}" data-k="${esc(x)}">${emb(x)}<span class="t">${esc(x)}</span>${key(x) === key(names[+d.n]) ? `<span class="act">${ic('check', 22)}</span>` : ''}</button>`).join('')}</div>`, 'Abbrechen');
A.nmset = d => { const i = +d.n, j = names.findIndex((y, k) => k !== i && key(y) === key(d.k)); if (j >= 0) names[j] = isNamed(names[i]) ? names[i] : 'Spieler ' + (j + 1); names[i] = d.k; saveNames(); closeSheet(); refresh(); }; // schon vergeben: Plätze tauschen
I.name = (v, d) => { names[+d.n] = v; saveNames(); };
const isNamed = n => !!n?.trim() && !/^spieler\s*\d*$/i.test(n.trim());
const key = n => n.trim().toLowerCase();
const nameOf = i => (names[i] || '').trim() || 'Spieler ' + (i + 1);

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b.dataset, b, e); });
document.addEventListener('input', e => { const b = e.target.closest('[data-i]'); if (b) I[b.dataset.i](b.value, b.dataset, b); });
document.addEventListener('focusin', e => { if (e.target.matches('input[data-i=name],input[type=number]')) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#alert').classList.contains('open')) askOff(); else if (sheetFn) closeSheet(); } if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
