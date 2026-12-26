// Draft: Packs verteilen
const MODES = [
  ['random', 'Komplett zufällig', 'Jeder bekommt sofort zwei zufällige Packs.'],
  ['snake', 'Snake-Draft', 'Alle Packs liegen offen. Gewählt wird reihum und dann in umgekehrter Reihenfolge zurück.'],
  ['three', 'Eins aus drei', 'Du ziehst drei zufällige Packs, behältst eins, der Rest geht zurück.'],
  ['half', 'Halb Zufall, halb Wahl', 'Das erste Pack ist Zufall, das zweite suchst du passend dazu aus.'],
  ['ban', 'Bannen und wählen', 'Jeder streicht zuerst ein Pack, dann folgt ein Snake-Draft.'],
  ['free', 'Freie Auswahl', 'Ohne Reihenfolge. Jeder nimmt, was er möchte.']
];
const DS = Object.assign({ n: 2, mode: 'random', noDup: true, diff: false, src: 'cube', rep: 0, repM: 'pack' }, ls.get('draftset', {}));
let X = ls.get('draft', null);
const saveDS = () => ls.set('draftset', DS), saveX = () => ls.set('draft', X);
const srcPool = () => DS.src === 'cube' ? inPool() : Object.keys(P).filter(i => P[i].set === DS.src && !P[i].open);
const uniq = (ids, dup) => dup ? new Set(ids.map(i => P[i].theme)).size : ids.length;

const modeOf = k => MODES.find(m => m[0] === k) || MODES[0];
V.draft = () => {
  const pool = srcPool(), have = uniq(pool, DS.noDup), need = DS.n * 2 + (DS.mode === 'ban' ? DS.n : 0), dl = S.play.drafts;
  const runs = Array.from({ length: DS.n }, (_, i) => hist(names[i]).length), mx = Math.min(10, Math.max(...runs)), rep = Math.min(DS.rep, mx), m = modeOf(DS.mode);
  const lock = !mx ? 'Geht, sobald ein Spieler mit eigenem Namen schon einmal gedraftet hat' : !rep ? 'Aus' : `Niemand bekommt, was er in ${rep === 1 ? 'der letzten Runde' : `den letzten ${rep} Runden`} hatte`;
  const old = d => `<button class="row" data-a="dopen" data-id="${d.id}">${pair(d.taken[0])}<span class="t">${d.names.map(esc).join(', ')}<small>${esc(modeOf(d.mode)[1])} · ${new Date(d.at).toLocaleDateString('de')}</small></span>${chev}</button>`;
  return { title: 'Draft', html: `${X ? notice('Draft läuft', `${esc(modeOf(X.mode)[1])}, ${X.names.map(esc).join(', ')}`, '<em>Weiter</em>', 'dresume') : ''}
  ${gh('Spieler')}${list(`<div class="segrow">${seg('dn', DS.n, [2, 3, 4, 5, 6, 7, 8].map(n => [n, n]), '', 'Anzahl Spieler')}</div>`, nameRows(DS.n))}
  ${gh('Modus')}${list(row({ a: 'dmodes', text: m[1], sub: m[2], nav: 1 }))}
  ${gh('Packs')}${list(row({ a: 'dsrc', text: 'Auswahl aus', end: `${DS.src === 'cube' ? 'Mein Cube' : esc(setName(DS.src))} (${pool.length})`, nav: 1 }),
    sw('dopt', DS.noDup, 'Jedes Thema nur einmal', '', 'data-k="noDup"'), sw('dopt', DS.diff, 'Immer zwei Farben', 'Kein Spieler bekommt zwei Packs derselben Farbe', 'data-k="diff"'),
    ['random', 'half'].includes(DS.mode) && `<div class="row"><span class="t">Letzte Runden sperren<small>${lock}</small></span><span class="stepper"><button data-a="drep" data-d="-1" ${rep ? '' : 'disabled'} aria-label="Weniger Runden">−</button><b>${rep}</b><button data-a="drep" data-d="1" ${rep < mx ? '' : 'disabled'} aria-label="Mehr Runden">+</button></span></div>${rep ? `<div class="segrow">${seg('drepm', DS.repM, [['pack', 'Einzelne Packs'], ['combo', 'Gleiche Kombination']], '', 'Was gesperrt wird')}</div>` : ''}`)}
  ${have < need ? `<p class="gf danger" role="status">Dafür brauchst du mindestens ${need} ${DS.noDup ? 'verschiedene Themen' : 'Packs'}, in der Auswahl sind ${have}.</p>` : ''}
  ${dl.length ? gh('Letzte Drafts') + list(dl.slice(0, 10).map(old)) : ''}
  ${cta(btn('Draft starten', 'dstart', { off: have < need, art: X ? 'sec' : '' }))}` };
};
A.dmodes = () => sheet('Modus', () => list(MODES.map(([k, l, s]) => row({ a: 'dmode', d: { k }, text: l, sub: s, end: DS.mode === k ? ic('check', 22) : '' }))), { cancel: true });
A.dmode = d => { DS.mode = d.k; saveDS(); closeSheet(); refresh(); }; A.dn = d => { DS.n = +d.k; saveDS(); refresh(); };
A.drep = d => { const mx = Math.min(10, Math.max(...Array.from({ length: DS.n }, (_, i) => hist(names[i]).length))); DS.rep = Math.max(0, Math.min(mx, Math.min(DS.rep, mx) + +d.d)); saveDS(); refresh(); };
A.drepm = d => { DS.repM = d.k; saveDS(); refresh(); };
A.dopt = d => { DS[d.k] = !DS[d.k]; saveDS(); refresh(); };
A.dsrc = () => sheet('Auswahl aus', () => list([['cube', 'Mein Cube'], ...D.sets].map(([k, l]) => row({ a: 'dsrcset', d: { k }, text: esc(l), sub: `${k === 'cube' ? inPool().length : D.packs.filter(p => p[1] === k).length} Packs`, end: DS.src === k ? ic('check', 22) : '' }))) + '<p class="gf">Welche Packs im Cube sind, stellst du beim jeweiligen Pack ein.</p>', { cancel: true });
A.dsrcset = d => { DS.src = d.k; saveDS(); closeSheet(); refresh(); };

// Welche Packs darf Spieler p jetzt nehmen?
function avail(x, p, strict = true) {
  const used = new Set([...x.taken.flat(), ...x.bans]), th = new Set(x.noDup ? x.taken.flat().map(i => P[i]?.theme) : []), mine = x.taken[p].map(i => P[i]?.col).join('');
  const l = x.pool.filter(i => P[i] && !used.has(i) && !th.has(P[i].theme));
  if (!x.diff || !strict || !mine) return l;
  const f = l.filter(i => ![...P[i].col].some(c => mine.includes(c)));
  return f.length ? f : l;                       // lieber gleiche Farbe als gar kein Pack
}
const same = (a, b) => a === b || (themeId(a) === themeId(b) && !!(P[a]?.open || P[b]?.open));
const sameDeck = (a, b) => a.length === b.length && (a.every((x, i) => same(x, b[i])) || (a.length === 2 && same(a[0], b[1]) && same(a[1], b[0])));
// x.old[p] = frühere Decks von Spieler p, x.repM = 'pack' (keins der Packs) oder 'combo' (nicht dieselbe Kombination)
function dealRandom(x, ps) {
  let best = null, bestBad = 1e9, why = '';
  const oldHit = (y, p, id) => (y.old?.[p] || []).some(dk => y.repM === 'combo' ? sameDeck([...y.taken[p], id], dk) : dk.some(o => same(o, id)));
  for (let t = 0; t < 200 && bestBad; t++) {
    const y = { ...x, taken: x.taken.map(a => [...a]) }; let bad = 0, w = '';
    for (const p of ps) {
      const all = avail(y, p); if (!all.length) { bad += 100; continue; }
      const mine = y.taken[p].map(i => P[i].col).join(''), ok = all.filter(i => !oldHit(y, p, i)), a = ok.length ? ok : all, id = a[rnd(a.length)];
      if (!ok.length) { bad += 3; w = 'Der Cube reicht nicht, um alle Wiederholungen zu vermeiden.'; }
      if (x.diff && [...P[id].col].some(c => mine.includes(c))) { bad++; w ||= 'Nicht überall waren zwei Farben möglich.'; }
      y.taken[p].push(id);
    }
    if (bad < bestBad) { best = y; bestBad = bad; why = w; }
  }
  x.taken = best.taken; if (bestBad) toast(why);
}
const olds = (ns, rep, not) => ns.map(n => hist(n, not).slice(0, rep));
const draftRuns = () => !!X && X.step + X.taken.flat().length > 0;
A.dstart = () => { if (draftRuns()) return ask('Neuen Draft starten?', 'Der laufende Draft wird verworfen.', 'Neu starten', startDraft); startDraft(); };
function startDraft() {
  const n = DS.n, all = [...Array(n).keys()], o = shuffle(all), rev = [...o].reverse(), t = (l, k) => l.map(p => ({ p, k }));
  X = { id: uid(), at: Date.now(), mode: DS.mode, names: all.map(nameOf), noDup: DS.noDup, diff: DS.diff, src: DS.src, pool: srcPool(), rep: DS.rep, repM: DS.repM, order: o, step: 0, offer: null, taken: all.map(() => []), bans: [], undo: [], turns: [], who: 0 };
  X.old = olds(X.names, X.rep);
  if (X.mode === 'random') { dealRandom(X, [...o, ...rev]); return finishDraft(); }
  if (X.mode === 'half') { dealRandom(X, o); X.turns = t(rev, 'pick'); }
  if (X.mode === 'snake') X.turns = [...t(o, 'pick'), ...t(rev, 'pick')];
  if (X.mode === 'three') X.turns = [...t(o, 'offer'), ...t(rev, 'offer')];
  if (X.mode === 'ban') X.turns = [...t(rev, 'ban'), ...t(o, 'pick'), ...t(rev, 'pick')];
  offer(); saveX(); go('dplay');
  if (X.offer) popOffer(); if (X.mode === 'half') draw(X.names.map((n, p) => [p, X.taken[p][0], 'zieht das erste Pack']), X.names, 'Weiter zur Wahl');
}
function offer() { const t = X.turns[X.step]; X.offer = t?.k === 'offer' ? shuffle(avail(X, t.p)).slice(0, 3) : null; }
A.dresume = () => tab === 'draft' ? go('dplay') : toTab('draft', [{ v: 'draft' }, { v: 'dplay' }], 'push');
const deckName = ids => ids.map(i => P[i]?.name || '?').join(' + ');

V.dplay = () => {
  if (!X) return { title: 'Draft', html: empty('draft', 'Kein laufender Draft', 'Starte einen neuen über „Draft“.') };
  const free = X.mode === 'free', t = free ? { p: X.who, k: 'pick' } : X.turns[X.step], full = free && X.taken[X.who].length >= 2;
  const mine = X.taken[t.p], ids = X.offer || avail(X, t.p).sort((a, b) => 'WUBRG'.indexOf(P[a].col) - 'WUBRG'.indexOf(P[b].col) || P[a].name.localeCompare(P[b].name));
  const verb = full ? 'ist fertig' : t.k === 'ban' ? 'streicht ein Pack' : `wählt Pack ${mine.length + 1} von 2`;
  const hint = mine.length ? 'Bisher: ' + esc(deckName(mine)) : t.k === 'ban' ? 'Das Pack ist für alle raus.' : 'Tippe ein Pack an, um die Karten zu sehen.';
  const order = free ? '' : `<div class="order">${X.turns.map((u, i) => `<span class="${i < X.step ? 'past' : i === X.step ? 'now' : ''}">${esc(X.names[u.p])}</span>`).join('')}</div>`;
  let h = `<div class="turn" aria-live="polite"><b>${esc(X.names[t.p])} ${verb}</b>${hint}${order}</div>`;
  if (free && X.names.length > 4) h = `<div class="hchips" role="radiogroup" aria-label="Spieler">${X.names.map((n, i) => `<button role="radio" aria-checked="${i === X.who}" class="chip ${i === X.who ? 'on' : ''}" data-a="dwho" data-n="${i}">${esc(n)} ${X.taken[i].length}/2</button>`).join('')}</div>` + h;
  else if (free) h = `<div class="seg top" role="radiogroup" aria-label="Spieler" style="--n:${X.names.length};--i:${X.who}">${X.names.map((n, i) => `<button role="radio" aria-checked="${i === X.who}" class="${i === X.who ? 'on' : ''}" data-a="dwho" data-n="${i}"><span>${esc(n)} ${X.taken[i].length}/2</span></button>`).join('')}</div>` + h;
  if (full) h += list(mine.map(i => `<div class="row">${pip(P[i])}<span class="t">${esc(P[i].name)}</span><button class="link" data-a="dgive" data-id="${i}">Zurücklegen</button></div>`));
  else h += `<div class="${X.offer ? 'offers' : 'grid g3'}">${ids.map(i => tile(P[i], 'dsee')).join('')}</div>`;
  if (X.bans.length) h += `<p class="gf">Gestrichen: ${X.bans.map(i => esc(P[i].name)).join(', ')}</p>`;
  return { title: modeOf(X.mode)[1], right: X.undo.length ? `<button data-a="dundo" aria-label="Letzte Wahl zurücknehmen">${ic('undo', 24)}</button>` : '', html: h };
};
A.dwho = d => { X.who = +d.n; saveX(); refresh(); };
const openHint = '<p class="gf">Bei diesem Pack ist die Variante noch nicht zugeordnet, deshalb fehlt die Kartenliste.</p>';
A.dsee = ({ id }) => {
  const ban = X.turns.length && X.turns[X.step].k === 'ban', who = X.names[X.turns.length ? X.turns[X.step].p : X.who];
  sheet(P[id].name, () => `${hero(P[id])}${btn(ban ? 'Streichen' : `Für ${esc(who)} nehmen`, 'dtake', { d: { id } })}${P[id].open ? openHint : cardLists(P[id])}`, { cancel: true });
};
const snap = () => { X.undo.push(JSON.stringify([X.step, X.offer, X.taken, X.bans, X.who])); };
A.dtake = ({ id }) => {
  const free = X.mode === 'free', t = free ? { p: X.who, k: 'pick' } : X.turns[X.step];
  if (!X.offer && !avail(X, t.p, t.k !== 'ban').includes(id)) return; snap();
  if (t.k === 'ban') X.bans.push(id); else X.taken[t.p].push(id);
  X.step++; closeSheet();
  if (X.taken.every(a => a.length >= 2)) return finishDraft();
  if (free) { if (X.taken[X.who].length >= 2) X.who = X.taken.findIndex(a => a.length < 2); } else offer();
  saveX(); top_().y = 0; $('#page').scrollTop = 0; render(); if (X.offer) popOffer();
};
A.dgive = ({ id }) => { snap(); X.taken[X.who] = X.taken[X.who].filter(i => i !== id); saveX(); refresh(); };
A.dundo = () => { [X.step, X.offer, X.taken, X.bans, X.who] = JSON.parse(X.undo.pop()); saveX(); refresh(); };
const logDeal = (id, ns, pk) => addLog({ id: 'd' + id, at: Date.now(), k: 'd', ns, pk: pk.map(a => [...a]) });
function redealAs(d) { closeSheet(); const o = shuffle(d.names.map((_, i) => i)), x = { ...d, id: uid(), at: Date.now(), mode: 'random', pool: d.src === 'cube' ? inPool() : d.pool || Object.keys(P).filter(i => P[i].set === d.src && !P[i].open), taken: d.names.map(() => []), bans: [] }; if (uniq(x.pool, x.noDup) < o.length * 2) return toast('Dafür sind nicht mehr genug Packs da.'); X = x; X.old = olds(X.names, Math.max(1, X.rep || 0)); if (tab !== 'draft') { keep(); setTab('draft'); } dealRandom(X, [...o, ...o.reverse()]); finishDraft(); }
function finishDraft() {
  const d = { id: X.id, at: X.at, mode: X.mode, names: X.names, taken: X.taken, src: X.src, noDup: X.noDup, diff: X.diff, rep: X.rep, repM: X.repM, pool: X.pool };
  S.play.drafts = [d, ...S.play.drafts.filter(x => x.id !== d.id)].slice(0, 20); X = null; saveX(); save('play'); closeSheet();
  logDeal(d.id, d.names, d.taken);
  keep(); stacks.draft = [stacks.draft[0], { v: 'dres', id: d.id }]; render('push'); if (d.mode === 'random') drawDeal(d);
}
// Zufallspacks ziehen: kurz mischen, dann jedes Pack einzeln zeigen. Man kann es ansehen oder gleich weitergehen.
let DW = null;
const drawDeal = d => draw(d.names.flatMap((n, p) => d.taken[p].map((id, k) => [p, id, `zieht Pack ${k + 1} von ${d.taken[p].length}`])), d.names, 'Zu den Decks');
const mixing = () => `<div class="dwm" role="status"><span class="dwk">${'<i><i class="ss ss-jmp" aria-hidden="true"></i></i>'.repeat(3)}</span><b>Mischen und ziehen …</b></div>`;
const eager = p => face(p).replace('loading="lazy"', '');
function drawBox(html) { $('#draw')?.remove(); const e = document.createElement('div'); e.id = 'draw'; e.innerHTML = html; document.body.append(e); setInert(); return e; }
function drawOff() { DW = null; $('#draw')?.remove(); setInert(); }
// mindestens 0,9 s mischen und dabei die Bilder vorladen, höchstens 2 s auf das erste warten
async function mix(ids) {
  const e = drawBox(mixing()), pre = ids.map(i => { const u = eager(P[i]).match(/<img src="([^"]+)"/)?.[1]; if (!u) return null; const m = new Image(); m.src = u; return m.decode().catch(() => { }); });
  const zz = ms => new Promise(r => setTimeout(r, ms)); await Promise.all([zz(900), Promise.race([pre[0], zz(2000)])]); return e.isConnected;
}
async function draw(list, names, last) { closeSheet(); const me = DW = { list, names, last, i: 0 }; if (await mix(list.map(x => x[1])) && DW === me) drawShow(); }
function drawShow() {
  const { list, names, last, i } = DW, [p, id, what] = list[i], end = i === list.length - 1;
  drawBox(`<div class="dwt"><span></span><span>${i + 1} / ${list.length}</span>${end ? '<span></span>' : '<button data-a="dwskip">Überspringen</button>'}</div><div class="dwh" aria-live="polite"><b>${esc(names[p])}</b><small>${what}</small></div><button class="dwc" data-a="dwsee" aria-label="${esc(P[id].name)} ansehen">${eager(P[id])}</button><div class="dwb"><button class="btn sec" data-a="dwsee">Ansehen</button><button class="btn" data-a="dwnext">${end ? last : 'Nächstes Pack'}</button></div>`);
  DW.t = performance.now();
}
A.dwnext = () => { if (!DW || performance.now() - DW.t < 250) return; if (++DW.i < DW.list.length) drawShow(); else drawOff(); }; // kurze Sperre gegen Doppeltippen
A.dwskip = drawOff;
A.dwsee = () => { const q = P[DW.list[DW.i][1]]; sheet(q.name, () => `${hero(q)}${q.open ? openHint : cardLists(q)}`); };
// „Eins aus drei“: mischen, dann ploppen die drei Packs auf der Seite auf
async function popOffer() { if (await mix(X.offer)) { drawOff(); $('#page .offers')?.classList.add('pop3'); } }
A.dopen = ({ id }) => go('dres', { id });
V.dres = ({ id }) => {
  const d = S.play.drafts.find(x => x.id === id); if (!d) return { title: 'Decks', html: empty('draft', 'Nicht gefunden', 'Dieser Draft ist nicht mehr gespeichert.') };
  const deck = (n, i) => `<h2 class="gh big">${esc(n)}</h2><div class="grid">${d.taken[i].map(k => P[k] ? tile(P[k], 'pack') : '<div class="gf">Gelöschtes Pack</div>').join('')}</div>${btns(btn('Nach dem Spiel sortieren', 'split', { d: { x: d.taken[i][0], y: d.taken[i][1] }, art: 'sec' }))}`;
  return { title: 'Decks', right: d.mode === 'random' ? `<button data-a="dagain" data-id="${id}" aria-label="Neu auslosen">${ic('dice')}</button>` : '', html: d.names.map(deck).join('') + cta(btn('Losspielen', 'dplay', { d: { id } })) };
};
const pair = ids => ids?.length ? `<span class="pair">${ids.map(i => P[i] ? `<span class="pface">${face(P[i])}</span>` : '').join('')}</span>` : '';
const packCols = d => d.taken.reduce((used, ids, i) => { const c = [...ids.map(k => P[k]?.col || '').join(''), ...CK].find(c => !used.includes(c)); used.push(c); return used; }, []);
// Losspielen: Einzelspiel oder Turnier
A.dplay = ({ id }) => {
  const n = S.play.drafts.find(x => x.id === id).names.length; if (n > 4) return A.tnew({ id });
  const o = (a, text, sub, bo = 1) => row({ a, d: { id, bo }, text, sub, nav: 1 });
  sheet('Losspielen', () => `${gh('Einzelspiel')}${list(n === 2 ? [o('dgame', 'Best of 1', 'Ein Spiel entscheidet'), o('dgame', 'Best of 3', 'Wer zuerst zwei Spiele gewinnt', 3)] : o('dgame', 'Eine Partie', `Alle ${n} spielen gegeneinander`))}
  ${gh('Mehrere Runden')}${list(o('tnew', 'Turnier', n === 2 ? 'Duell über mehrere Runden' : 'Jeder gegen jeden oder K.-o.'))}`, { cancel: true });
};
A.dgame = ({ id, bo }) => { closeSheet(); const d = S.play.drafts.find(x => x.id === id); startGame({ names: d.names, start: 20, cmd: false, col: packCols(d), pk: d.taken, draft: id, js: true, ser: d.names.length === 2 ? series(+bo) : null }); };
A.dagain = ({ id }) => ask('Neu auslosen?', 'Alle Spieler bekommen neue Packs. Die jetzigen Decks werden ersetzt.', 'Auslosen', () => dealAgain(id), false);
function dealAgain(id) {
  const d = S.play.drafts.find(x => x.id === id), n = d.names.length, o = shuffle([...Array(n).keys()]), x = { ...d, pool: (d.pool || inPool()).filter(i => P[i] && (P[i].set !== 'custom' || S.col.own[i])), bans: [], taken: d.names.map(() => []), old: olds(d.names, d.rep || 0, 'd' + id) };
  if (uniq(x.pool, x.noDup) < n * 2) return toast('Dafür sind nicht mehr genug Packs da.');
  dealRandom(x, [...o, ...o.reverse()]); d.taken = x.taken; save('play'); logDeal(id, d.names, d.taken); refresh(); $('#page').scrollTop = 0; drawDeal(d);
}

