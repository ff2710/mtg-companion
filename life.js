// Startbildschirm und Lebenszähler
const CK = ['W', 'U', 'B', 'R', 'G', 'K'];
const CN = { ...COL, K: 'Grau' };
const LS = Object.assign({ n: 2, start: 20, cmd: false, seat: 'side', col: ['U', 'R', 'G', 'W'], bg: ['sym', 'sym', 'sym', 'sym'], timer: true, prof: {}, sf: {}, nm: null, fmt: 'std' }, ls.get('lifeset', {}));
// Plätze am Tisch: nach jedem Start wieder leer, bekannte Spieler stehen im Spielerfenster zur Auswahl
function resetSlots() { LS.nm = ['', '', '', '']; LS.col = ['U', 'R', 'G', 'W']; LS.bg = ['sym', 'sym', 'sym', 'sym']; }
if (!LS.nm) { resetSlots(); LS.fmt = LS.start === 20 && !LS.cmd ? 'std' : LS.start === 40 && LS.cmd ? 'cmd' : 'own'; }
const pn = i => (LS.nm[i] || '').trim() || 'Spieler ' + (i + 1);
let L = ls.get('game', null), rem = ls.get('rem', null);
const saveGame = () => ls.set('game', L), saveLS = () => ls.set('lifeset', LS);
const gl = c => ms(c === 'K' ? 'c' : c.toLowerCase());

// ---- Hintergründe: 'sf:id' Commander-Karte, 'sym' Symbol, 'scene' Landschaft, 'pw:0' Planeswalker, 'own:id' eigenes Bild
const pwUrl = i => PW[i] ? `https://cards.scryfall.io/art_crop/front/${PW[i][1][0]}/${PW[i][1][1]}/${PW[i][1]}.jpg` : '';
let pwOk = null;                                  // null = noch nicht geprüft
function pwTest() { if (pwOk !== null) return; if (window.claude) { pwOk = false; return; } const i = new Image(); i.onload = () => { pwOk = true; if (sheetOpen()) drawSheet(); }; i.onerror = () => { pwOk = false; if (sheetOpen()) drawSheet(); }; i.src = pwUrl(0); }
const own = ls.get('imgs', []);
const sfOk = u => /^https:\/\/cards\.scryfall\.io\//.test(u || '') ? u : '';
function bgHtml(bg, col) {
  const wm = `<div class="wm">${gl(col)}</div>`;
  if (bg === 'scene') return `<div class="bgi sc">${scene(col)}</div>`;
  let u = ''; if (bg?.startsWith('pw:')) u = pwUrl(+bg.slice(3)); else if (bg?.startsWith('sf:')) u = esc(sfOk(LS.sf[bg.slice(3)]?.u)); else if (bg?.startsWith('own:')) { u = ls.get('img.' + bg.slice(4), ''); if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u)) u = ''; }
  return wm + (u ? `<div class="bgi"><img src="${u}" alt="" onerror="this.parentNode.remove()"></div>` : '');
}
const prof = n => isNamed(n) && LS.prof[key(n)] || null;

// Spielerprofile aus einer Sicherung, nur bekannte Werte; eigene Fotos gibt es auf dem neuen Gerät nicht
function loadLife(o) {
  const sf = {}; for (const [k, c] of Object.entries(o.sf || {})) if (/^[\w-]+$/.test(k) && sfOk(c?.u)) sf[k] = { n: String(c.n), a: String(c.a), u: c.u };
  const bg = b => b === 'scene' || /^pw:\d+$/.test(b) || (/^sf:/.test(b) && sf[b.slice(3)]) || (/^own:/.test(b) && own.includes(b.slice(4))) ? b : 'sym', col = c => CK.includes(c) ? c : 'K';
  LS.sf = { ...LS.sf, ...sf }; for (const [k, p] of Object.entries(o.prof)) LS.prof[k] = { n: String(p?.n || k), col: col(p?.col), bg: bg(p?.bg) };
  saveLS();
}

// ---- Startbildschirm
V.life = () => {
  const n = LS.n, orb = [...'WUBRG'].map((c, i) => `<i class="orb ${c}" style="--a:${i * 72 - 90}deg">${ms(c.toLowerCase())}</i>`).join('');
  const again = !L && rem && rem.names.some(isNamed);
  const seat = i => `<button class="seat ${LS.col[i]} ${LS.bg[i] !== 'sym' ? 'pic' : ''}" data-a="pedit" data-n="${i}" aria-label="${esc(pn(i))}, Name und Hintergrund wählen">${bgHtml(LS.bg[i], LS.col[i])}<span>${esc(pn(i))}${LS.nm[i].trim() ? '' : '<small>Wer spielt?</small>'}</span></button>`;
  return { title: 'Leben', bare: true, html: `
  <section class="gate"><button class="gear" data-a="settings" aria-label="Einstellungen">${ic('gear')}</button>
    <div class="portal">${orb}<button data-a="lcustom" aria-label="Startleben ${LS.start}, ändern"><b>${LS.start}</b><span>Startleben ${ic('pen', 14)}</span></button></div></section>
  <div class="setup">
    ${L ? `<button class="notice main one" data-a="resume"><span><b>Partie läuft</b>${L.p.map(p => esc(p.name) + ' ' + minus(p.life)).join(' · ')}</span><em>Weiter</em></button>`
      : again ? `<button class="notice one" data-a="again"><span><b>Letzte Partie</b>${rem.names.map(esc).join(' · ')}</span><em>Revanche</em></button>` : ''}
    <div class="seats n${n}">${Array.from({ length: n }, (_, i) => seat(i)).join('')}</div>
    <div class="list"><div class="segrow">${seg('lfmt', LS.fmt, [['std', 'Standard'], ['cmd', 'Commander'], ['own', 'Eigenes']], '', 'Format')}</div>
      ${segline('Spieler', seg('lset', n, [[2, '2'], [3, '3'], [4, '4']], 'data-f="n"', 'Anzahl Spieler'))}
      ${n > 2 ? segline('Sitze', seg('lseat', LS.seat, [['side', 'Seitlich'], ['opp', 'Gegenüber']], '', 'Sitzordnung')) : ''}
      ${sw('ltimer', LS.timer, 'Zug-Timer')}</div>
    ${btn('Partie starten', 'lstartgo', { art: L ? 'sec' : '' })}</div>` };
};
const drawStart = () => { if (tab === 'life' && stacks.life.length === 1) refresh(); };
A.lset = d => { LS[d.f] = +d.k; saveLS(); refresh(); };
A.lfmt = d => { if (d.k === 'own') return A.lcustom(); LS.fmt = d.k; LS.cmd = d.k === 'cmd'; LS.start = LS.cmd ? 40 : 20; saveLS(); refresh(); };
A.lseat = d => { LS.seat = d.k; saveLS(); refresh(); };
A.ltimer = () => { LS.timer = !LS.timer; saveLS(); refresh(); };
const fmtOf = () => { LS.fmt = LS.start === 20 && !LS.cmd ? 'std' : LS.start === 40 && LS.cmd ? 'cmd' : 'own'; saveLS(); };
A.lcmd = () => { LS.cmd = !LS.cmd; fmtOf(); refresh(); };
A.llife = d => { LS.start = +d.k; fmtOf(); refresh(); };
A.lcustom = () => sheet('Eigenes Format', () => `<div class="list">${segrow('Startleben', seg('llife', LS.start, [[20, '20'], [25, '25'], [30, '30'], [40, '40']], '', 'Startleben'))}<label class="row"><span class="t">Anderer Wert</span><input type="number" inputmode="numeric" id="lstart" data-i="lstart" value="${LS.start}" min="1" max="999"></label>${sw('lcmd', LS.cmd, 'Commander-Schaden', 'Zieht automatisch Leben ab')}</div>`, { onClose: drawStart });
I.lstart = v => { const n = Math.round(+v); if (n >= 1 && n <= 999) { LS.start = n; fmtOf(); } };
A.resume = () => { closeSheet(); openLife(); };
A.lstartgo = () => startGame({ names: Array.from({ length: LS.n }, (_, i) => pn(i)), start: LS.start, cmd: LS.cmd, col: [...LS.col], bg: [...LS.bg], slots: true });

// Spieler bearbeiten
let live = false;                                  // true = Spieler der laufenden Partie statt Startbildschirm
const cur = i => live && L ? L.p[i] : { col: LS.col[i], bg: LS.bg[i], name: LS.nm[i] };
const setSlot = (i, o) => {
  const c = cur(i), v = { col: o.col || c.col, bg: o.bg || c.bg };
  if (isNamed(c.name)) LS.prof[key(c.name)] = { n: c.name.trim(), ...v };
  if (live && L) { Object.assign(L.p[i], v); if (rem && !L.match) { rem.col[i] = v.col; rem.bg[i] = v.bg; ls.set('rem', rem); } saveGame(); openLife(); } else { LS.col[i] = v.col; LS.bg[i] = v.bg; }
  saveLS();
};
A.pedit = d => { live = false; editor(+d.n); };
A.ledit = d => { live = true; editor(+d.n); };
A.lbg = () => sheet('Hintergrund', () => `<div class="list">${L.p.map((p, i) => `<button class="row" data-a="ledit" data-n="${i}"><span class="mseat"><span class="seat ${p.col}">${bgHtml(p.bg, p.col)}</span></span><span class="t">${esc(p.name)}</span>${chev}</button>`).join('')}</div>`, { sub: true });
function editor(i) {
  CS = { q: '', res: [], msg: '', i, art: '' }; pwTest();
  sheet(live ? L.p[i].name : 'Spieler ' + (i + 1), () => {
    const { col, bg } = cur(i), known = live ? [] : freeNames(i).slice(0, 12);
    const T = (k, inner, l, by = '') => `<button class="bgt ${bg === k ? 'on' : ''}" data-a="pbg" data-n="${i}" data-k="${k}" aria-label="${esc(l)}" aria-pressed="${bg === k}"><div class="seat ${col}">${inner}</div><b>${esc(l)}</b>${by ? `<small>${esc(by)}</small>` : ''}</button>`;
    const who = live ? '' : `${known.length ? `${gh('Bekannte Spieler', '', 1)}<div class="chips">${known.map(x => `<button class="chip" data-a="pknown" data-n="${i}" data-k="${esc(x)}"><span class="pip ${prof(x)?.col || 'K'}">${gl(prof(x)?.col || 'K')}</span>${esc(x)}</button>`).join('')}</div>${gh('Neuer Name')}` : ''}
      <div class="list"><label class="row"><input type="text" id="pnm" data-i="pname" data-n="${i}" value="${esc(LS.nm[i])}" placeholder="Name eingeben" maxlength="18" autocomplete="off" aria-label="Name"></label></div>${known.length ? '' : '<p class="gf">Die App merkt sich Name, Farbe und Hintergrund fürs nächste Mal.</p>'}`;
    const online = window.claude ? gh('Commander und Planeswalker') + `<p class="gf">Die Suche nach deinem Commander und ${PW.length} Planeswalker sind eingebaut. Innerhalb von Claude dürfen die Bilder nicht geladen werden, auf einer eigenen Webseite schon.</p>`
      : `${gh('Commander', '', 1)}${searchField('cmdq', 'cmdq', CS.q, 'Commander suchen, z. B. Atraxa')}<div id="cmdres">${cmdRes()}</div>
      ${gh('Planeswalker', '', 1)}${pwOk ? `<div class="bgs">${PW.map((p, k) => T('pw:' + k, `<img src="${pwUrl(k)}" alt="" loading="lazy">`, p[0].split(',')[0], p[2])).join('')}</div>` : `<p class="gf">${pwOk === null ? 'Bilder werden geladen …' : 'Die Bilder sind gerade nicht erreichbar.'}</p>`}`;
    return `${who}${gh('Farbe', '', 1)}${manaPick('pcolr', c => c === col, CK, `data-n="${i}"`)}
    ${gh('Hintergrund', '', 1)}<div class="bgs">${T('sym', bgHtml('sym', col), 'Symbol')}${T('scene', bgHtml('scene', col), 'Landschaft')}${own.map((id, k) => T('own:' + id, bgHtml('own:' + id, col), 'Bild ' + (k + 1))).join('')}<label class="bgt"><div class="seat add">${ic('plus', 34)}</div><b>Eigenes Bild</b><input type="file" accept="image/*" id="pfile" data-n="${i}" hidden></label></div>
    ${bg.startsWith('own:') ? btns(btn('Dieses Bild entfernen', 'pimgdel', { d: { n: i }, art: 'danger', icon: 'trash' })) : ''}${online}`;
  }, live ? { sub: true } : { onClose: drawStart });
}
// Bekannte Spieler, die noch auf keinem anderen Platz sitzen
const freeNames = i => allNames().filter(x => !LS.nm.slice(0, LS.n).some((y, k) => k !== i && key(y) === key(x)) && key(x) !== key(LS.nm[i]));
// Commander-Suche direkt bei Scryfall
let CS = { q: '', res: [], msg: '', i: 0, art: '' }, csT, csN = 0;
function cmdRes() {
  const at = cur(CS.i).bg, cid = at?.startsWith('sf:') ? at.slice(3) : '', sel = cid && LS.sf[cid], l = CS.res.length ? CS.res : sel ? [{ id: cid, ...sel }] : [];
  return `${CS.msg ? `<p class="gf" role="status">${esc(CS.msg)}</p>` : ''}${l.length ? `<div class="bgs two">${l.map(c => `<button class="bgt ${c.id === cid ? 'on' : ''}" data-a="csel" data-k="${esc(c.id)}" aria-pressed="${c.id === cid}"><div class="seat"><img src="${esc(sfOk(c.u))}" alt="" loading="lazy"></div><b>${esc(c.n)}</b><small>${esc(c.a)}</small></button>`).join('')}</div>` : ''}${sel && CS.art !== sel.n ? `${btns(btn('Andere Illustrationen zeigen', 'cart', { art: 'sec' }))}` : ''}`;
}
const cmdDraw = () => { const e = $('#cmdres'); if (e) e.innerHTML = cmdRes(); };
async function cmdFind(q, uniq) {
  const n = ++csN, get = x => sf('cards/search?order=edhrec&unique=' + uniq + '&q=' + encodeURIComponent(x));
  CS.msg = 'Suche läuft …'; CS.res = []; cmdDraw();
  try {
    let r = await get('is:commander ' + q); if (r.status === 404 && uniq === 'cards') r = await get('is:commander lang:any ' + q);
    if (n !== csN) return; if (r.status === 404) { CS.msg = 'Kein Commander gefunden.'; return cmdDraw(); } if (!r.ok) throw 0;
    const j = await r.json(); if (n !== csN) return;
    CS.res = j.data.map(c => ({ id: c.id, n: c.name.split(' // ')[0], a: c.artist || 'unbekannt', u: c.image_uris?.art_crop || c.card_faces?.[0]?.image_uris?.art_crop })).filter(c => sfOk(c.u)).slice(0, 24); CS.msg = CS.res.length ? '' : 'Kein Commander gefunden.';
  } catch { if (n !== csN) return; CS.msg = 'Scryfall ist gerade nicht erreichbar.'; }
  cmdDraw();
}
const cmdName = q => 'name:"' + q.replace(/["\\]/g, ' ').trim() + '"';
I.cmdq = v => { CS.q = v; CS.art = ''; clearTimeout(csT); csN++; if (v.trim().length < 3) { CS.res = []; CS.msg = v.trim() ? 'Mindestens drei Buchstaben.' : ''; return cmdDraw(); } csT = setTimeout(() => cmdFind(cmdName(v), 'cards'), 400); };
A.csel = d => { const c = CS.res.find(x => x.id === d.k); if (!c) return; LS.sf[c.id] = { n: c.n, a: c.a, u: c.u }; setSlot(CS.i, { bg: 'sf:' + c.id }); const used = new Set([...LS.bg, ...Object.values(LS.prof).map(p => p.bg), ...(L?.p.map(p => p.bg) || [])]); for (const k in LS.sf) if (!used.has('sf:' + k)) delete LS.sf[k]; saveLS(); refresh(); };
A.cart = () => { const s = LS.sf[cur(CS.i).bg.slice(3)]; CS.art = s.n; cmdFind('!"' + s.n.replace(/"/g, '') + '"', 'art'); }
A.pcolr = d => { setSlot(+d.n, { col: d.k }); refresh(); };
A.pbg = d => { setSlot(+d.n, { bg: d.k }); refresh(); };
I.pname = (v, d) => { LS.nm[+d.n] = v; saveLS(); };
A.pknown = d => { const i = +d.n, p = prof(d.k); LS.nm[i] = d.k; if (p) { LS.col[i] = p.col; LS.bg[i] = p.bg; } saveLS();
  // gleich zum nächsten freien Platz, solange noch bekannte Spieler übrig sind
  const next = Array.from({ length: LS.n }, (_, k) => (i + 1 + k) % LS.n).find(k => !LS.nm[k].trim());
  if (next !== undefined && freeNames(next).length) { drawStart(); editor(next); } else closeSheet();
};
A.pimgdel = d => { const i = +d.n, id = cur(i).bg.slice(4); own.splice(own.indexOf(id), 1); ls.set('imgs', own); try { localStorage.removeItem('mtgc.img.' + id); } catch { } LS.bg = LS.bg.map(b => b === 'own:' + id ? 'sym' : b); for (const k in LS.prof) if (LS.prof[k].bg === 'own:' + id) LS.prof[k].bg = 'sym'; saveLS(); if (L) { L.p.forEach(p => { if (p.bg === 'own:' + id) p.bg = 'sym'; }); saveGame(); if (live) openLife(); } refresh(); };
document.addEventListener('change', async e => {
  if (e.target.id === 'pnm') { const i = +e.target.dataset.n, p = prof(LS.nm[i]); if (p) { LS.col[i] = p.col; LS.bg[i] = p.bg; saveLS(); setTimeout(refresh, 250); } else setSlot(i, {}); }
  if (e.target.id !== 'pfile' || !e.target.files[0]) return;
  const n = +e.target.dataset.n, u = URL.createObjectURL(e.target.files[0]), im = new Image();
  im.onload = () => {
    const f = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * f; c.height = im.height * f; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    const id = uid(), data = c.toDataURL('image/jpeg', .74), ok = ls.set('img.' + id, data, true) && hasRoom();
    if (!ok) { try { localStorage.removeItem('mtgc.img.' + id); } catch { } return toast('Der Speicher ist voll. Entferne zuerst ein anderes Bild.'); }
    own.push(id); ls.set('imgs', own); setSlot(n, { bg: 'own:' + id }); refresh();
  };
  im.onerror = () => { URL.revokeObjectURL(u); toast('Dieses Bild konnte nicht gelesen werden.'); }; im.src = u;
});

// ---- Partie
// Läuft schon eine Partie, erst nachfragen
const startGame = o => L?.log.length ? ask('Neue Partie starten?', `Die laufende Partie (${L.p.map(p => p.name + ' ' + p.life).join(', ')}) wird ohne Ergebnis verworfen.`, 'Neu starten', () => newGame(o)) : newGame(o);
function newGame(o) {
  if (o.slots) { for (let i = 0; i < o.names.length; i++) if (isNamed(o.names[i])) LS.prof[key(o.names[i])] = { n: o.names[i], col: o.col[i], bg: o.bg[i] }; resetSlots(); saveLS(); }
  L = { id: uid(), at: Date.now(), p: o.names.map((name, i) => ({ name, col: o.col[i], bg: o.bg?.[i] || prof(name)?.bg || 'sym', life: o.start, cmd: {}, pk: o.pk?.[i] || [], ms: 0, tn: 0 })), start: o.start, cmd: o.cmd, seat: LS.seat, timer: LS.timer, turn: null, cur: 0, pause: false, first: null, log: [], match: o.match || null, draft: o.draft || null, js: !!(o.js || o.match), ser: o.ser || null, fresh: true, asked: false };
  if (!o.match) { rem = { names: L.p.map(p => p.name), col: L.p.map(p => p.col), bg: L.p.map(p => p.bg), pk: L.p.map(p => p.pk), start: L.start, cmd: L.cmd, match: null, draft: L.draft, js: L.js, bo: L.ser?.bo || 1 }; ls.set('rem', rem); }
  saveGame(); closeSheet(); openLife();
  if (!ls.get('tip', 0)) { ls.set('tip', 1); toast('Tippen zählt 1, Halten zählt 10', 4500); }
}
const series = bo => bo === 3 ? { bo: 3, w: [0, 0], ms: [0, 0], tn: [0, 0], id: uid() } : null;
const wins = i => { const g = L.match && tour(L.match.t)?.rounds[L.match.r]?.[L.match.m], w = L.ser ? L.ser.w : g && tour(L.match.t).bo === 3 ? g.s : null; if (!w) return ''; const n = w[i]; return `<i class="wn" aria-label="${n} von 2 Spielen gewonnen">${'●'.repeat(Math.min(2, n))}${'○'.repeat(Math.max(0, 2 - n))}</i>`; };
const lost = p => p.life <= 0 || Object.values(p.cmd).some(x => x >= 21);

// Display wach halten: Wake Lock, sonst ein stiller Mini-Clip in Dauerschleife
let wake = null, wakeV = null, wakeOk = false;
async function wakeOn() {
  if (!$('#life').classList.contains('open') || document.hidden) return;
  try { if (navigator.wakeLock) { if (!wake || wake.released) wake = await navigator.wakeLock.request('screen'); wakeOk = true; if (!$('#life').classList.contains('open')) wakeOff(); return; } } catch { }
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; wakeV ||= Object.assign(document.createElement('video'), { src: 'wach.mp4', loop: true, playsInline: true }); wakeV.setAttribute('playsinline', ''); wakeV.style.cssText = 'position:fixed;width:1px;height:1px;opacity:.01;left:0;top:0;pointer-events:none'; if (!wakeV.isConnected) document.body.append(wakeV); await wakeV.play(); wakeOk = true; } catch { wakeOk = false; }
}
function wakeOff() { try { wake?.release(); } catch { } wake = null; wakeV?.pause(); wakeOk = false; }
document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeOn(); });

let isWide = false;
function openLife() {
  isWide = innerWidth > innerHeight;
  const n = L.p.length, side = n > 2 && L.seat === 'side' && innerHeight > innerWidth, el = $('#life');
  const rot = n === 2 ? [180, 0] : side ? (n === 3 ? [90, -90, 0] : [90, -90, 90, -90]) : (n === 3 ? [180, 180, 0] : [180, 180, 0, 0]);
  const tpl = n === 2 ? '1fr 1fr / minmax(0,1fr)' : n === 3 ? '1.25fr 1fr / minmax(0,1fr) minmax(0,1fr)' : '1fr 1fr / minmax(0,1fr) minmax(0,1fr)', wide = i => n === 3 && i === 2 ? 'grid-column:1/3;' : '';
  // Auf welcher Seite des Kopfes liegt die Mittelleiste? hl links, hr rechts, hm mittig (Feld über volle Breite)
  const hub = i => n === 2 || (n === 3 && i === 2) ? 'hm' : (side ? [0, 3] : [1, 2]).includes(i) ? 'hr' : 'hl';
  const half = i => !side && hub(i) !== 'hm';
  el.style.gridTemplate = tpl; document.documentElement.style.setProperty('--hy', n === 3 ? 'calc(var(--st) + (100% - var(--st)) * .555)' : 'calc(50% + var(--st) / 2)');
  // Feld des Gegners q im Commander-Fenster von Spieler i; das eigene zeigt das aktuelle Leben
  const source = (p, i, q, j) => j === i
    ? `<div class="ct me" style="${wide(i)}"><div class="tin"><div class="cq">${esc(p.name)}</div><div class="cn mel"></div></div></div>`
    : `<div class="ct ${q.col} ${q.bg !== 'sym' ? 'pic' : ''}" style="${wide(j)}"><div class="tin">${bgHtml(q.bg, q.col)}<button class="z mi" data-z="cmd" data-j="${j}" data-d="-1" aria-label="Weniger Schaden von ${esc(q.name)}"><span>−</span></button><button class="z pu" data-z="cmd" data-j="${j}" data-d="1" aria-label="Mehr Schaden von ${esc(q.name)}"><span>+</span></button><div class="cq">${esc(q.name)}</div><div class="cn" data-v="cmd" data-j="${j}"></div></div></div>`;
  const cmdBox = (p, i) => `<div class="cm r${rot[i] === -90 ? 270 : rot[i]}" role="group" aria-label="Commander-Schaden an ${esc(p.name)}"><div class="in ct_"><span class="ch">Commander-Schaden</span></div><div class="cw"><div class="cg" style="grid-template:${tpl}">${L.p.map((q, j) => source(p, i, q, j)).join('')}</div><button class="cx" data-a="cmclose" data-n="${i}" style="top:${n === 3 ? 55.5 : 50}%" aria-label="Fertig">${ic('check', 24)}</button></div></div>`;
  el.innerHTML = L.p.map((p, i) => `<section class="pl ${p.col} ${hub(i)} ${side && hub(i) !== 'hm' ? 'side' : ''} ${half(i) ? 'half' : ''} ${p.bg !== 'sym' ? 'pic' : ''}" data-p="${i}" role="group" aria-label="${esc(p.name)}" style="${wide(i)}--rot:${rot[i]}deg"><div class="in">${bgHtml(p.bg, p.col)}
    <button class="z mi" data-z="life" data-d="-1" aria-label="${esc(p.name)}: Leben minus 1"><span>−</span></button><button class="z pu" data-z="life" data-d="1" aria-label="${esc(p.name)}: Leben plus 1"><span>+</span></button>
    <div class="hd"><span class="nm">${esc(p.name)}</span>${wins(i)}<span class="dl"></span></div><div class="num" aria-hidden="true"></div><span class="sr" aria-live="polite"></span>
    <button class="tm" data-a="turn" data-n="${i}"></button><div class="outby"></div>
    ${L.cmd ? `<button class="cb" data-a="cmopen" data-n="${i}" aria-label="Commander-Schaden an ${esc(p.name)}"><span class="cbs"></span><span class="bigc">${ic('shield', 24)}</span></button>` : ''}<div class="flash"></div></div>
    ${L.cmd ? cmdBox(p, i) : ''}</section>`).join('') + '<div id="hub"></div>';
  el.classList.add('open'); setInert(); L.p.forEach((_, i) => drawP(i)); drawT(); drawHub(); wakeOn();
}
// Mitte: vor der ersten Änderung auslosen, danach zurücknehmen
function drawHub() {
  const h = $('#hub'); if (!h || !L) return;
  draw_(h, `${L.touched || L.log.length ? `<button data-a="undo"${L.log.length ? '' : ' disabled'} aria-label="Letzte Änderung zurücknehmen">${ic('undo')}</button>` : `<button data-a="roll" class="${L.fresh ? 'hot' : ''}" aria-label="Zufällig auslosen, wer anfängt">${ic('dice')}</button>`}<button data-a="lmenu" aria-label="Menü">${ic('menu')}</button>`, true);
}
function hideLife() { $('#life').classList.remove('open'); wakeOff(); setInert(); }
function closeLife() { hideLife(); saveGame(); refresh(); }
const short = q => { const c = [...q.name]; return L.p.some(x => x !== q && [...x.name][0].toLowerCase() === c[0].toLowerCase()) ? c.slice(0, 2).join('') : c[0]; }; // Ben und Bea: zwei Buchstaben
const pel = i => $(`#life [data-p="${i}"]`);
// Wodurch ist ein Spieler ausgeschieden?
const outBy = p => { if (!lost(p)) return ''; const j = Object.keys(p.cmd).find(k => p.cmd[k] >= 21); return '<b>Ausgeschieden</b>' + (j === undefined ? '' : `${p.cmd[j]} Schaden von ${esc(L.p[j].name)}`); };
function drawP(i) {
  const e = pel(i), p = L.p[i]; if (!e) return;
  const r = e.getBoundingClientRect(), s = e.classList.contains('side'), w = s ? r.height : r.width, h = s ? r.width : r.height, len = String(p.life).length;
  e.style.setProperty('--fs', Math.round(Math.min(h * (s ? .54 : .58), w / (len * .62 + (e.classList.contains('half') ? .55 : 1.1)), 210)) + 'px');
  $('.num', e).textContent = minus(p.life); $('.sr', e).textContent = `${p.name}, ${minus(p.life)} Leben`; $('.outby', e).innerHTML = outBy(p);
  $('.nm', e).innerHTML = (L.first === i ? ic('star') : '') + esc(p.name);
  if (e.classList.contains('dead') !== lost(p)) { e.classList.toggle('dead'); drawT(); } // ausgeschieden: kein „Zug starten“ mehr
  if (L.cmd) {
    const hits = L.p.map((q, j) => [q, p.cmd[j] || 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); // ab drei nur die höchste und die Zahl der übrigen
    $('.cbs', e).innerHTML = hits.slice(0, hits.length > 2 || innerHeight < 700 ? 1 : 2).map(([q, v]) => `<i class="${q.col}${v >= 18 ? ' warn' : ''}"><span>${esc(short(q))}</span>${v}</i>`).join('') + (hits.length > 2 || (innerHeight < 700 && hits.length > 1) ? `<i class="K">+${hits.length - 1}</i>` : '');
    $('.mel', e).textContent = minus(p.life);
  }
  e.querySelectorAll('[data-v]').forEach(b => { const v = p.cmd[b.dataset.j] || 0; b.textContent = v; b.classList.toggle('kill', v >= 18); });
}
// Kurzer Ausschlag der Zahl, startet bei schnellen Tippfolgen neu
const bump = i => { if (!reduced()) $('.num', pel(i))?.animate([{ transform: 'none' }, { transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); };
const dT = {}, dV = {};
function change(i, k, j, d) {
  const p = L.p[i];
  if (k === 'life') p.life += d;
  else { const o = p.cmd[j] || 0; d = Math.max(-o, d); if (!d) return; p.cmd[j] = o + d; p.life -= d; }
  const now = Date.now(), l = L.log.at(-1); L.touched = true; // ab jetzt liegt in der Mitte nie mehr der Würfel
  if (l && l.i === i && l.k === k && l.j === j && now - l.t < 1500) { l.d += d; l.t = now; if (!l.d) L.log.pop(); } else L.log.push({ i, k, j, d, t: now });
  if (L.log.length > 300) L.log.shift();
  L.fresh = false; drawHub(); bump(i);
  { dV[i] = (dV[i] || 0) + (k === 'cmd' ? -d : d); const e = $('.dl', pel(i)); e.textContent = (dV[i] > 0 ? '+' : '') + minus(dV[i]); e.classList.toggle('on', dV[i] !== 0); clearTimeout(dT[i]); dT[i] = setTimeout(() => { dV[i] = 0; e.classList.remove('on'); }, 1600); }
  drawP(i); saveGame(); checkEnd();
}
let endT; function checkEnd() {
  clearTimeout(endT); const a = L.p.map((p, i) => i).filter(i => !lost(L.p[i]));
  if (a.length !== 1) { L.asked = false; return; } if (L.asked) return;
  endT = setTimeout(() => { if (!L || !$('#life').classList.contains('open')) return; L.asked = true; L.p.forEach((_, i) => $('.cm', pel(i))?.classList.remove('on')); saveGame(); winSheet(a[0]); }, 1500);
}
{ // Tippen = 1, Halten = größere Schritte. Mehrere Finger gleichzeitig möglich.
  const el = $('#life'), P = new Map();
  const act = (b, m) => change(+b.closest('.pl').dataset.p, b.dataset.z, b.dataset.j || '', +b.dataset.d * m);
  el.addEventListener('pointerdown', e => {
    wakeOk || wakeOn();
    const b = e.target.closest('[data-z]'); if (!b || e.button) return;
    const s = { b, held: false }; b.classList.add('dn');
    const big = b.dataset.z === 'life' ? 10 : 5;
    s.t = setTimeout(function rep() { s.held = true; act(b, big); s.t = setTimeout(rep, 550); }, 520);
    P.set(e.pointerId, s);
  });
  const end = ok => e => { const s = P.get(e.pointerId); if (!s) return; P.delete(e.pointerId); clearTimeout(s.t); s.b.classList.remove('dn'); if (ok && !s.held) act(s.b, 1); };
  el.addEventListener('pointerup', end(true)); el.addEventListener('pointercancel', end(false));
  el.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (b && e.detail === 0) act(b, 1); }); // Tastatur
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  addEventListener('resize', () => { if (!el.classList.contains('open')) return; const w = innerWidth > innerHeight; if (w !== isWide) openLife(); else L.p.forEach((_, i) => drawP(i)); });
}
A.cmopen = d => $('.cm', pel(d.n)).classList.add('on'); // eigene Karte bleibt unscharf dahinter sichtbar
A.cmclose = d => $('.cm', pel(d.n)).classList.remove('on');

// ---- Zug-Timer: läuft nur, solange der Zähler offen ist
const mmss = t => { const s = Math.floor(t / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function drawT() { if (!L) return; L.p.forEach((p, i) => { const b = $('.tm', pel(i)); if (!b) return; const me = L.turn === i; b.hidden = !(L.timer && (me || (L.turn === null && !lost(p)))); b.classList.toggle('run', me); b.innerHTML = me ? (L.pause ? 'II ' : '') + mmss(L.cur) + ic('next') : pel(i).clientWidth < 186 ? ic('clock') : 'Zug starten'; b.setAttribute('aria-label', me ? `Zug von ${p.name} beenden` : p.name + ' beginnt den ersten Zug'); }); }
let tl = 0, ts = 0;
setInterval(() => { const n = Date.now(), d = n - tl; tl = n; if (!L || !L.timer || L.turn === null || L.pause || lost(L.p[L.turn]) || d > 3000 || document.hidden || !$('#life').classList.contains('open')) return; L.cur += d; L.p[L.turn].ms += d; drawT(); if (++ts % 10 === 0) saveGame(); }, 1000);
const ring = () => L.p.length === 4 ? [0, 1, 3, 2] : L.p.map((_, i) => i);
function startTurn(i) { L.turn = i; L.cur = 0; L.pause = false; L.p[i].tn++; saveGame(); drawT(); }
A.turn = d => { if (L.pause) { L.pause = false; saveGame(); return drawT(); } const i = +d.n; if (L.turn === null) { if (L.first === null) { L.first = i; L.p.forEach((_, x) => drawP(x)); } return startTurn(i); } const r = ring(); let k = r.indexOf(i); do k = (k + 1) % r.length; while (lost(L.p[r[k]]) && r[k] !== i); startTurn(r[k]); };
A.tpause = () => { L.pause = !L.pause; saveGame(); drawT(); drawSheet(); };
A.ttog = () => { L.timer = LS.timer = !L.timer; saveLS(); saveGame(); drawT(); drawSheet(); };

let rolling = false;
A.roll = () => L.touched || L.log.length || L.p.some(p => p.tn > 1) ? ask('Neu auslosen?', 'Die Partie läuft schon. Startspieler und aktueller Zug werden neu bestimmt.', 'Auslosen', roll, false) : roll();
function roll() {
  if (rolling) return; closeSheet();
  const live = L.p.map((_, i) => i).filter(i => !lost(L.p[i])), ids = live.length ? live : L.p.map((_, i) => i), win = ids[rnd(ids.length)], rg = ring().filter(i => ids.includes(i));
  rolling = true; let k = 0; const steps = reduced() ? 0 : rg.length * 4 + rg.indexOf(win);
  const show = i => L.p.forEach((_, x) => pel(x)?.classList.toggle('hi', x === i));
  (function step() {
    if (!L || !pel(0)) { rolling = false; return; }
    if (k <= steps && steps) { show(rg[k % rg.length]); k++; return setTimeout(step, 60 + 320 * (k / steps) ** 3); }
    show(-1); rolling = false; L.first = win; L.fresh = false; drawHub(); if (L.timer && L.p.every(p => p.tn < 2)) { L.p.forEach(p => { p.tn = p.ms = 0; }); startTurn(win); } saveGame();
    L.p.forEach((_, x) => drawP(x)); const f = $('.flash', pel(win)); f.textContent = L.p[win].name + ' fängt an'; f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 1900);
  })();
}
A.lmenu = () => sheet('Partie', () => `${list(
  row({ a: 'roll', icon: 'mix', text: 'Auslosen, wer anfängt' }),
  row({ a: 'dice', icon: 'dice', text: 'Würfel und Münze', nav: 1 }),
  row({ a: 'lbg', icon: 'image', text: 'Hintergrund ändern', nav: 1 }),
  row({ a: 'llog', icon: 'list', text: 'Verlauf', nav: 1 }))}
  ${gh('Zug-Timer')}${list(sw('ttog', L.timer, 'Timer anzeigen', 'Tippe auf die Zeit, um den Zug weiterzugeben'), L.timer && L.turn !== null && sw('tpause', L.pause, 'Pausieren'))}
  ${wakeOk ? '' : '<p class="gf">Das Display kann ausgehen. Stelle in den iPhone-Einstellungen die automatische Sperre höher.</p>'}
  ${gh('Partie')}${list(
    row({ a: 'lexit', icon: 'exit', text: 'Zur Übersicht', sub: 'Die Partie bleibt gespeichert' }),
    row({ a: 'lreset', icon: 'again', text: 'Von vorn beginnen', sub: L.js ? 'Ohne Ergebnis einzutragen' : '' }),
    row({ a: 'lwin', icon: 'flag', text: L.js ? 'Ergebnis eintragen' : 'Partie beenden', nav: L.js }),
    L.js && row({ a: 'lend', icon: 'trash', text: 'Partie verwerfen', danger: 1 }))}`);
A.undo = () => {
  const l = L.log.pop(); if (!l) return; const p = L.p[l.i], was = p.life;
  if (l.k === 'cmd') { p.cmd[l.j] -= l.d; p.life += l.d; } else p.life -= l.d;
  const e = $('.dl', pel(l.i)); e.textContent = `${minus(was)} → ${minus(p.life)}`; e.classList.add('on'); // zeigt kurz, was zurückgenommen wurde
  clearTimeout(dT[l.i]); dV[l.i] = 0; dT[l.i] = setTimeout(() => e.classList.remove('on'), 1600);
  drawP(l.i); bump(l.i); drawHub(); saveGame(); checkEnd();
};
A.lreset = () => ask('Von vorn beginnen?', L.js ? 'Der Stand wird gelöscht und kein Ergebnis eingetragen. Spieler und Decks bleiben gleich.' : 'Der Stand wird gelöscht. Die Spieler bleiben gleich.', 'Neu beginnen', () => newGame({ names: L.p.map(p => p.name), col: L.p.map(p => p.col), bg: L.p.map(p => p.bg), pk: L.p.map(p => p.pk), start: L.start, cmd: L.cmd, match: L.match, draft: L.draft, js: L.js, ser: L.ser }));
A.lexit = () => { closeSheet(); closeLife(); };
const endGame = () => { L = null; saveGame(); hideLife(); refresh(); };
A.lend = () => L.log.length ? ask('Partie verwerfen?', 'Der Stand wird gelöscht und kein Ergebnis eingetragen.', 'Verwerfen', endGame) : (closeSheet(), endGame());
// Freie Partie: beenden ohne Ergebnis. Jumpstart: Sieger wählen
A.lwin = () => {
  if (!L.js) return L.log.length ? ask('Partie beenden?', L.p.map(p => p.name + ' ' + minus(p.life)).join(', '), 'Beenden', endFree, false) : (closeSheet(), endFree());
  sheet('Wer gewinnt?', () => list(L.p.map((p, i) => row({ a: 'lwon', d: { n: i }, text: `<span class="pip big ${p.col}">${gl(p.col)}</span>${esc(p.name)}`, end: minus(p.life) }))) + (L.match ? '' : list(row({ a: 'lwon', d: { n: -1 }, text: 'Unentschieden' }))), { sub: true });
};
function endFree() { rem = { names: L.p.map(p => p.name), col: L.p.map(p => p.col), bg: L.p.map(p => p.bg), pk: L.p.map(p => p.pk), start: L.start, cmd: L.cmd, match: null, draft: L.draft, js: false, bo: 1 }; ls.set('rem', rem); endGame(); }
A.lfree = () => { closeSheet(); endFree(); };
A.rematch = () => { closeSheet(); endFree(); A.again(); };
// Partieende: ein Fenster mit Sieger, Endstand und dem nächsten Schritt
const winSheet = i => { const min = Math.max(1, Math.round((Date.now() - L.at) / 6e4)); sheet('Partie zu Ende', () => `<div class="banner ${L.p[i].col}">${bgHtml(L.p[i].bg, L.p[i].col)}<div class="who"><span class="pip big ${L.p[i].col}">${gl(L.p[i].col)}</span><b>${esc(L.p[i].name)} gewinnt</b></div></div>
  ${list(L.p.map(p => `<div class="row"><span class="t">${esc(p.name)}</span><span class="r">${minus(p.life)} Leben</span></div>`), `<div class="row"><span class="t">Dauer</span><span class="r">${min} ${min === 1 ? 'Minute' : 'Minuten'}</span></div>`)}
  ${L.js ? btns(btn('Ergebnis eintragen', 'lwon', { d: { n: i } })) : btns(btn('Revanche', 'rematch'), btn('Partie beenden', 'lfree', { art: 'sec' }))}`, { cancel: 'Weiterspielen' }); };
A.lwon = d => {
  const w = +d.n, m = L.match, tm = { ms: L.p.map(p => Math.round(p.ms / 1000)), tn: L.p.map(p => p.tn) }, prev = rem;
  rem = { names: L.p.map(p => p.name), col: L.p.map(p => p.col), bg: L.p.map(p => p.bg), pk: L.p.map(p => p.pk), start: L.start, cmd: L.cmd, match: m, draft: L.draft };
  if (m) {
    const fin = addWin(m, w, tm);
    if (fin) { L = null; saveGame(); closeSheet(); hideLife(); toTab('tour', [{ v: 'tour' }, { v: 'tournament', id: m.t }]); } else { newGame(rem); toast('Eingetragen. Nächstes Spiel!'); }
    rem = prev; return;
  }
  closeSheet();
  if (L.js) {
    const s = L.ser, one = rem.names.map((_, i) => +(i === w));
    if (s) { // Best of 3: nach jedem Spiel sichern, Unentschieden wird wiederholt
      if (w >= 0) s.w[w]++; tm.ms.forEach((v, i) => { s.ms[i] += v; s.tn[i] += tm.tn[i]; });
      if (s.w[0] + s.w[1]) addLog({ id: 'g' + s.id, at: Date.now(), k: 'g', js: 1, ns: rem.names, s: [...s.w], dr: 0, pk: rem.pk, ms: [...s.ms], tn: [...s.tn] });
      if (Math.max(...s.w) < 2) { newGame({ ...rem, js: true, ser: s }); return toast(w < 0 ? 'Unentschieden, das Spiel wird wiederholt' : `${s.w.join(' : ')} – nächstes Spiel!`); }
    } else addLog({ id: 'g' + L.id, at: Date.now(), k: 'g', js: 1, ns: rem.names, s: one, dr: +(w < 0), pk: rem.pk, ...tm });
  }
  const js = L.js, sc = L.ser ? ' ' + [L.ser.w[w], L.ser.w[1 - w]].join(' : ') : ''; rem = { ...rem, match: null, js, bo: L.ser?.bo || 1 }; ls.set('rem', rem);
  endGame();
  sheet(w < 0 ? 'Unentschieden' : rem.names[w] + ' gewinnt' + sc, () => `<p class="sub mid">${rem.names.some(isNamed) ? 'In der Statistik eingetragen.' : 'Für die Statistik brauchen Spieler eigene Namen.'}</p>${btns(
    btn('Revanche' + (rem.pk[0].length ? ' mit denselben Decks' : ''), 'again'),
    rem.draft && S.play.drafts.some(x => x.id === rem.draft) && btn('Neue Decks auslosen', 'redeal', { art: 'sec' }))}`);
};
A.again = () => startGame({ ...rem, ser: series(rem.bo) });
A.redeal = () => { const d = S.play.drafts.find(x => x.id === rem.draft); draftRuns() ? ask('Neue Decks auslosen?', 'Der laufende Draft wird verworfen.', 'Neu auslosen', () => redealAs(d)) : redealAs(d); };
// Würfel und Münze: flach gezeichnet, W6 mit Augen
let die = { n: 6, v: 6, done: false };
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const DS_ = { // Umriss, Innenkanten, Höhe der Zahl
  4: ['50,8 95,88 5,88', '', 68], 8: ['50,4 92,50 50,96 8,50', 'M8 50 50 66 92 50M50 4 50 66', 47], 10: ['50,4 94,42 94,58 50,96 6,58 6,42', 'M50 4 24 56 50 70 76 56ZM24 56 6 58M76 56 94 58M50 70 50 96', 50],
  12: ['50,4 79,13 97,37 97,63 79,87 50,96 21,87 3,63 3,37 21,13', 'M50 23 76 42 66 72 34 72 24 42ZM50 23 50 4M76 42 97 37M66 72 79 87M34 72 21 87M24 42 3 37', 52], 20: ['50,3 92,26 92,74 50,97 8,74 8,26', 'M50 22 78 70 22 70ZM50 22 50 3M50 22 92 26M50 22 8 26M78 70 92 26M78 70 92 74M78 70 50 97M22 70 50 97M22 70 8 74M22 70 8 26', 56]
};
const dieSvg = (n, v) => n === 6 ? `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="5" y="5" width="90" height="90" rx="20" fill="var(--die)"/>${PIPS[v].map(p => `<circle cx="${26 + (p - 1) % 3 * 24}" cy="${26 + Math.floor((p - 1) / 3) * 24}" r="8.5" fill="var(--dieink)"/>`).join('')}</svg>`
  : `<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${DS_[n][0]}" fill="var(--die)" stroke="var(--die)" stroke-width="5" stroke-linejoin="round"/><path d="${DS_[n][1]}" fill="none" stroke="var(--edge)" stroke-width="1.5" stroke-linejoin="round"/><text x="50" y="${DS_[n][2]}" text-anchor="middle" dominant-baseline="central" font-size="${n === 20 || n === 12 ? 25 : 28}" font-weight="700" fill="var(--dieink)">${v}</text></svg>`;
const coinHtml = v => `<div class="coin" style="transform:rotateY(${v === 2 ? 180 : 0}deg)"><div><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#d9bd84"/><circle cx="50" cy="50" r="40" fill="none" stroke="#a88d57" stroke-width="2"/><path d="M27 65 23 36l15 12 12-19 12 19 15-12-4 29zM27 70h46v5H27z" fill="#1d1403"/></svg></div><div><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#c4a76c"/><circle cx="50" cy="50" r="40" fill="none" stroke="#957a45" stroke-width="2"/><text x="50" y="51" text-anchor="middle" dominant-baseline="central" font-size="50" font-weight="700" fill="#1d1403">1</text></svg></div></div>`;
const dieBtn = n => `<svg viewBox="0 0 100 100" aria-hidden="true">${n === 2 ? '<circle cx="50" cy="50" r="47" fill="var(--die)"/><circle cx="50" cy="50" r="41" fill="none" stroke="var(--edge)" stroke-width="2"/>' : n === 6 ? '<rect x="7" y="7" width="86" height="86" rx="19" fill="var(--die)"/>' : `<polygon points="${DS_[n][0]}" fill="var(--die)" stroke="var(--die)" stroke-width="5" stroke-linejoin="round"/>`}<text x="50" y="${n === 4 ? 66 : 51}" text-anchor="middle" dominant-baseline="central" font-size="${n === 2 ? 23 : 27}" font-weight="700" fill="var(--dieink)">${n === 2 ? 'Münze' : 'W' + n}</text></svg>`;
const dieTxt = () => !die.done ? '' : die.n === 2 ? (die.v === 1 ? 'Kopf' : 'Zahl') : `${die.v} auf dem W${die.n}`;
A.dice = () => { clearInterval(dieT); die = { n: 6, v: 6, done: false }; sheet('Würfel und Münze', () => `<div class="throw"><div id="die">${die.n === 2 ? coinHtml(die.v) : dieSvg(die.n, die.v)}</div><p id="dieres" role="status">${dieTxt()}</p></div><div class="dies">${[4, 6, 8, 10, 12, 20, 2].map(n => `<button data-a="throw" data-n="${n}" aria-label="${n === 2 ? 'Münze werfen' : 'W' + n + ' werfen'}">${dieBtn(n)}</button>`).join('')}</div>`, { sub: true }); };
let dieT; A.throw = d => {
  clearInterval(dieT); const n = +d.n, v = rnd(n) + 1, was = die.n === 2 ? die.v : 1, el = $('#die'); if (!el) return;
  die = { n, v, done: reduced() }; drawSheet(); if (reduced()) return;
  const e = $('#die'), me = die, fin = () => { if (die !== me) return; me.done = true; const r = $('#dieres'); if (r) r.textContent = dieTxt(); };
  if (n === 2) {
    e.animate([{ transform: 'none' }, { transform: 'translateY(-30px) scale(1.06)', easing: 'ease-in' }, { transform: 'none' }], { duration: 900, easing: 'ease-out' });
    $('.coin', e).animate([{ transform: `rotateY(${was === 2 ? 180 : 0}deg)` }, { transform: `rotateY(${1440 + (v === 2 ? 180 : 0)}deg)` }], { duration: 900, easing: 'cubic-bezier(.25,.6,.35,1)' }).onfinish = fin; return;
  }
  let k = 0; e.innerHTML = dieSvg(n, rnd(n) + 1);
  e.animate([{ transform: 'translate(-70px,-24px) rotate(-300deg) scale(.8)' }, { transform: 'translate(12px,0) rotate(14deg) scale(1.06)', offset: .75 }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.2,.7,.3,1)' });
  dieT = setInterval(() => { const x = $('#die'); if (!x || die !== me) return clearInterval(dieT); if (++k < 6) x.innerHTML = dieSvg(n, rnd(n) + 1); else { clearInterval(dieT); x.innerHTML = dieSvg(n, v); fin(); } }, 95);
};
A.llog = () => sheet('Verlauf', () => L.log.length ? list([...L.log].reverse().map(l => `<div class="row"><span class="pip ${L.p[l.i].col}">${gl(L.p[l.i].col)}</span><span class="t">${esc(L.p[l.i].name)}<small>${{ life: 'Leben', cmd: 'Commander-Schaden von ' + esc(L.p[l.j]?.name) }[l.k]} · ${new Date(l.t).toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' })}</small></span><span class="r">${(l.d > 0 ? '+' : '−') + Math.abs(l.d)}</span></div>`)) : empty('list', 'Noch keine Änderungen', 'Hier steht später jede Änderung am Lebensstand.'), { sub: true });
