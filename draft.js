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

V.draft = () => {
  const pool = srcPool(), have = uniq(pool, DS.noDup), need = DS.n * 2 + (DS.mode === 'ban' ? DS.n : 0), dl = S.play.drafts, runs = Array.from({ length: DS.n }, (_, i) => hist(names[i]).length), mx = Math.min(10, Math.max(...runs)), rep = Math.min(DS.rep, mx);
  return { title: 'Draft', html: `${X ? `<button class="note" data-a="dresume">${ic('draft', 30)}<span><b>Draft läuft</b>${esc(MODES.find(m => m[0] === X.mode)[1])}, ${X.names.map(esc).join(', ')}</span>${chev}</button>` : ''}
  <div class="gh" style="padding-top:4px">Modus</div><div class="list">${MODES.map(([k, l, s]) => `<button class="row" data-a="dmode" data-k="${k}" role="radio" aria-checked="${DS.mode === k}"><span class="t">${l}<small>${s}</small></span><span class="ck ${DS.mode === k ? 'on' : ''}">${ic('check', 18)}</span></button>`).join('')}</div>
  <div class="gh">Spieler</div><div class="list"><div class="segrow">${seg('dn', DS.n, [2, 3, 4, 5, 6, 7, 8].map(n => [n, n]))}</div>${nameRows(DS.n)}</div>
  <div class="gh">Packs</div><div class="list"><button class="row" data-a="dsrc"><span class="t">Auswahl aus</span><span class="r">${DS.src === 'cube' ? 'Mein Cube' : esc(setName(DS.src))} (${pool.length})${chev}</span></button>
  ${sw('dopt', DS.noDup, 'Jedes Thema nur einmal', '', 'data-k="noDup"')}${sw('dopt', DS.diff, 'Immer zwei Farben', 'Kein Spieler bekommt zwei Packs derselben Farbe', 'data-k="diff"')}</div>
  ${['random', 'half'].includes(DS.mode) ? `<div class="gh">Wiederholungen vermeiden</div><div class="list"><div class="row"><span class="t">Letzte Runden sperren<small>${mx ? rep ? `Niemand bekommt, was er in den letzten ${rep === 1 ? 'Runde' : rep + ' Runden'} hatte`.replace('den letzten Runde', 'der letzten Runde') : 'Aus' : 'Geht, sobald ein Spieler mit eigenem Namen schon einmal gedraftet hat'}</small></span><span class="stepper"><button data-a="drep" data-d="-1" ${rep ? '' : 'disabled'} aria-label="Weniger Runden">−</button><b>${rep}</b><button data-a="drep" data-d="1" ${rep < mx ? '' : 'disabled'} aria-label="Mehr Runden">+</button></span></div>${rep ? `<div class="segrow">${seg('drepm', DS.repM, [['pack', 'Einzelne Packs'], ['combo', 'Nur gleiche Kombination']])}</div>` : ''}</div>${mx ? `<p class="gf">Gespielte Runden: ${runs.map((n, i) => isNamed(names[i]) ? `${esc(nameOf(i))} ${n}` : '').filter(Boolean).join(', ')}</p>` : ''}` : ''}
  ${have < need ? `<p class="gf danger">Dafür brauchst du mindestens ${need} ${DS.noDup ? 'verschiedene Themen' : 'Packs'}, in der Auswahl sind ${have}.</p>` : ''}
  <div class="btns cta"><button class="btn" data-a="dstart" ${have < need ? 'disabled' : ''}>Draft starten</button></div>
  ${dl.length ? `<div class="gh">Letzte Drafts</div><div class="list">${dl.slice(0, 10).map(d => `<button class="row" data-a="dopen" data-id="${d.id}">${pair(d.taken[0])}<span class="t">${d.names.map(esc).join(', ')}<small>${esc(MODES.find(m => m[0] === d.mode)?.[1])} · ${new Date(d.at).toLocaleDateString('de')}</small></span>${chev}</button>`).join('')}</div>` : ''}` };
};
A.dmode = d => { DS.mode = d.k; saveDS(); refresh(); }; A.dn = d => { DS.n = +d.k; saveDS(); refresh(); };
A.drep = d => { const mx = Math.min(10, Math.max(...Array.from({ length: DS.n }, (_, i) => hist(names[i]).length))); DS.rep = Math.max(0, Math.min(mx, Math.min(DS.rep, mx) + +d.d)); saveDS(); refresh(); };
A.drepm = d => { DS.repM = d.k; saveDS(); refresh(); };
A.dopt = d => { DS[d.k] = !DS[d.k]; saveDS(); refresh(); };
A.dsrc = () => sheet('Auswahl aus', () => `<div class="list">${[['cube', 'Mein Cube'], ...D.sets].map(([k, l]) => `<button class="row" data-a="dsrcset" data-k="${k}"><span class="t">${esc(l)}<small>${k === 'cube' ? inPool().length : D.packs.filter(p => p[1] === k).length} Packs</small></span>${DS.src === k ? `<span class="act">${ic('check', 22)}</span>` : ''}</button>`).join('')}</div><p class="gf">Welche Packs im Cube sind, stellst du beim jeweiligen Pack ein.</p>`);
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
A.dstart = () => { if (X && X.step + X.taken.flat().length) return ask('Neuen Draft starten?', 'Der laufende Draft wird verworfen.', 'Neu starten', startDraft); startDraft(); };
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
A.dresume = () => go('dplay');
const deckName = ids => ids.map(i => P[i]?.name || '?').join(' + ');

V.dplay = () => {
  if (!X) return { title: 'Draft', html: '<div class="empty">Kein laufender Draft.</div>' };
  const free = X.mode === 'free', t = free ? { p: X.who, k: 'pick' } : X.turns[X.step], undo = X.undo.length ? '<button data-a="dundo">Rückgängig</button>' : '', full = free && X.taken[X.who].length >= 2;
  const mine = X.taken[t.p], ids = X.offer || avail(X, t.p).sort((a, b) => 'WUBRG'.indexOf(P[a].col) - 'WUBRG'.indexOf(P[b].col) || P[a].name.localeCompare(P[b].name));
  const verb = t.k === 'ban' ? 'streicht ein Pack' : `wählt Pack ${mine.length + 1} von 2`;
  let h = free ? `<div class="chips" style="padding:0 0 12px">${X.names.map((n, i) => `<button class="chip ${i === X.who ? 'on' : ''}" data-a="dwho" data-n="${i}">${esc(n)} ${X.taken[i].length}/2</button>`).join('')}</div>` : '';
  h += `<div class="turn" aria-live="polite"><b>${esc(X.names[t.p])} ${full ? 'ist fertig' : verb}</b>${mine.length ? 'Bisher: ' + esc(deckName(mine)) : t.k === 'ban' ? 'Das Pack ist für alle raus.' : 'Tippe ein Pack an, um die Karten zu sehen.'}${free ? '' : `<div class="order">${X.turns.map((u, i) => `<span class="${i < X.step ? 'past' : i === X.step ? 'now' : ''}">${esc(X.names[u.p])}</span>`).join('')}</div>`}</div>`;
  if (full) h += `<div class="list">${mine.map(i => `<div class="row">${pip(P[i])}<span class="t">${esc(P[i].name)}</span><button class="act" data-a="dgive" data-id="${i}" style="min-height:44px">Zurücklegen</button></div>`).join('')}</div>`;
  else if (X.offer) h += `<div class="offers">${ids.map((i, k) => tile(P[i], 'dsee', '', `animation-delay:${k * 110}ms`)).join('')}</div>`;
  else h += `<div class="grid g3">${ids.map(i => tile(P[i], 'dsee')).join('')}</div>`;
  if (X.bans.length) h += `<p class="gf">Gestrichen: ${X.bans.map(i => esc(P[i].name)).join(', ')}</p>`;
  return { title: MODES.find(m => m[0] === X.mode)[1], right: undo, html: h };
};
A.dwho = d => { X.who = +d.n; saveX(); refresh(); };
A.dsee = ({ id }) => { const ban = !X.turns.length ? 0 : X.turns[X.step].k === 'ban', who = X.names[X.turns.length ? X.turns[X.step].p : X.who]; sheet(P[id].name, () => `${hero(P[id])}<div class="btns" style="margin-top:12px"><button class="btn" data-a="dtake" data-id="${id}">${ban ? 'Streichen' : `Für ${esc(who)} nehmen`}</button></div>${P[id].open ? '<p class="gf">Bei diesem Pack ist die Variante noch nicht zugeordnet, deshalb fehlt die Kartenliste.</p>' : cardLists(P[id])}`); };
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
function redealAs(d) { const o = shuffle(d.names.map((_, i) => i)); X = { ...d, id: uid(), at: Date.now(), mode: 'random', pool: d.src === 'cube' ? inPool() : d.pool || Object.keys(P).filter(i => P[i].set === d.src && !P[i].open), taken: d.names.map(() => []), bans: [] }; if (uniq(X.pool, X.noDup) < o.length * 2) { X = null; return toast('Dafür sind nicht mehr genug Packs da.'); } X.old = olds(X.names, Math.max(1, X.rep || 0)); if (tab !== 'draft') { keep(); tab = 'draft'; ls.set('tab', tab); } dealRandom(X, [...o, ...o.reverse()]); finishDraft(); }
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
function drawBox(html) { $('#draw')?.remove(); const e = document.createElement('div'); e.id = 'draw'; e.innerHTML = html; document.body.append(e); $('#app').inert = true; return e; }
function drawOff() { DW = null; $('#draw')?.remove(); $('#app').inert = false; }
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
A.dwsee = () => { const q = P[DW.list[DW.i][1]]; sheet(q.name, () => `${hero(q)}${q.open ? '<p class="gf">Bei diesem Pack ist die Variante noch nicht zugeordnet, deshalb fehlt die Kartenliste.</p>' : cardLists(q)}`); };
// „Eins aus drei“: mischen, dann ploppen die drei Packs auf der Seite auf
async function popOffer() { if (await mix(X.offer)) { drawOff(); $('#page .offers')?.classList.add('pop3'); } }
A.dopen = ({ id }) => go('dres', { id });
V.dres = ({ id }) => {
  const d = S.play.drafts.find(x => x.id === id); if (!d) return { title: 'Ergebnis', html: '<div class="empty">Nicht gefunden.</div>' };
  return { title: 'Decks', html: `${d.names.map((n, i) => `<div class="gh" style="${i ? '' : 'padding-top:8px'}"><span style="font:700 22px/1.2 var(--disp);color:var(--ink)">${esc(n)}</span></div><div class="grid" style="margin-bottom:10px">${d.taken[i].map(k => P[k] ? tile(P[k], 'pack') : '<div class="empty">Gelöschtes Pack</div>').join('')}</div><div class="list"><button class="row act" data-a="split" data-x="${d.taken[i][0]}" data-y="${d.taken[i][1]}">Nach dem Spiel auseinandersortieren</button></div>`).join('')}
  ${d.mode === 'random' ? `<div class="btns"><button class="btn sec" data-a="dagain" data-id="${id}">Neu auslosen</button></div>` : ''}<div class="btns cta"><button class="btn" data-a="dplay" data-id="${id}">Losspielen</button></div>` };
};
const pair = ids => ids?.length ? `<span class="pair">${ids.map(i => P[i] ? `<span class="mini">${face(P[i])}</span>` : '').join('')}</span>` : '';
const packCols = d => d.taken.reduce((used, ids, i) => { const c = [...ids.map(k => P[k]?.col || '').join(''), ...CK].find(c => !used.includes(c)); used.push(c); return used; }, []);
// Losspielen: Einzelspiel oder Turnier
A.dplay = ({ id }) => {
  const n = S.play.drafts.find(x => x.id === id).names.length; if (n > 4) return A.tnew({ id });
  const o = (a, t, sub, bo) => `<button class="row" data-a="${a}" data-id="${id}" data-bo="${bo || 1}"><span class="t">${t}<small>${sub}</small></span>${chev}</button>`;
  sheet('Losspielen', () => `<div class="gh">Einzelspiel</div><div class="list">${n === 2 ? o('dgame', 'Best of 1', 'Ein Spiel entscheidet', 1) + o('dgame', 'Best of 3', 'Wer zuerst zwei Spiele gewinnt', 3) : o('dgame', 'Eine Partie', 'Alle ' + n + ' spielen gegeneinander')}</div><div class="gh">Mehrere Runden</div><div class="list">${o('tnew', 'Turnier', n === 2 ? 'Duell über mehrere Runden' : 'Jeder gegen jeden oder K.-o.')}</div>`, 'Abbrechen');
};
A.dgame = ({ id, bo }) => { closeSheet(); const d = S.play.drafts.find(x => x.id === id); startGame({ names: d.names, start: 20, cmd: false, col: packCols(d), pk: d.taken, draft: id, js: true, ser: d.names.length === 2 ? series(+bo) : null }); };
A.dagain = ({ id }) => {
  const d = S.play.drafts.find(x => x.id === id), n = d.names.length, o = shuffle([...Array(n).keys()]), x = { ...d, pool: (d.pool || inPool()).filter(i => P[i] && (P[i].set !== 'custom' || S.col.own[i])), bans: [], taken: d.names.map(() => []), old: olds(d.names, d.rep || 0, 'd' + id) };
  if (uniq(x.pool, x.noDup) < n * 2) return toast('Dafür sind nicht mehr genug Packs da.');
  dealRandom(x, [...o, ...o.reverse()]); d.taken = x.taken; save('play'); logDeal(id, d.names, d.taken); refresh(); $('#page').scrollTop = 0; drawDeal(d);
};

