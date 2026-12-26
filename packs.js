// Sammlung: Packs, Varianten, eigene Packs, Auseinandersortieren
let D = null; const P = {}, TH = {};        // P: alle Packs nach id, TH: Themen mit mehreren Varianten
const TYPE = [['C', 'Kreaturen'], ['P', 'Planeswalker'], ['I', 'Spontanzauber'], ['S', 'Hexereien'], ['E', 'Verzauberungen'], ['A', 'Artefakte'], ['X', 'Weitere Karten'], ['L', 'Länder']];
let cardIdx = {};
function indexPacks() {
  for (const k in P) delete P[k]; for (const k in TH) delete TH[k];
  if (!cardIdx.Plains) D.cards.forEach((c, i) => { cardIdx[c[0].toLowerCase()] = c; });
  cardIdx.Plains = 1;
  for (const [id, set, theme, v, col, cl, key] of D.packs) {
    P[id] = { id, set, theme, v, col, cards: cl.map(([i, n]) => ({ c: D.cards[i], n })), key: key.map(i => D.cards[i][0]), name: v ? `${theme} ${v}` : theme };
    if (v) { const t = id.replace(/-\d+$/, ''); (TH[t] ||= []).push(id); }
  }
  for (const t in TH) { const a = P[TH[t][0]]; P[t] = { id: t, set: a.set, theme: a.theme, v: 0, col: a.col, open: true, vars: TH[t], cards: [], key: [], name: a.theme }; }
  for (const c of S.col.custom) P[c.id] = { ...c, set: 'custom', theme: c.name, v: 0, key: [], cards: c.list.map(([n, name]) => ({ n, c: typeof cardIdx[name.toLowerCase()] === 'object' ? cardIdx[name.toLowerCase()] : [name, '', 'X', 0] })) };
}
const themeId = id => id.replace(/-\d+$/, '') in TH ? id.replace(/-\d+$/, '') : id;
const setName = s => s === 'custom' ? 'Eigenes Pack' : D.sets.find(x => x[0] === s)?.[1] || s;
const mana = m => m ? `<span class="m">${(m.split(' // ')[0].match(/\{[^}]+\}/g) || []).map(x => `<i class="ms ms-cost ms-${x.slice(1, -1).toLowerCase().replaceAll('/', '')}"></i>`).join('')}</span>` : '';
const TI = { C: 'creature', P: 'planeswalker', I: 'instant', S: 'sorcery', E: 'enchantment', A: 'artifact', L: 'land', X: 'token' };
const inPool = () => Object.keys(S.col.pool).filter(id => P[id] && S.col.own[id]);
const keyLine = p => p.open ? 'Variante noch offen' : p.key.length ? p.key.map(esc).join(' · ') : `${p.cards.reduce((s, c) => s + c.n, 0)} Karten`;
// Woran erkennt man diese Variante? Karten, die nur hier drin sind, sonst was im Vergleich fehlt
const varLines = {};
function varLine(id) {
  if (varLines[id]) return varLines[id];
  const nm = i => P[i].cards.filter(x => x.c[2] !== 'L').map(x => x.c[0]), me = nm(id), sib = TH[themeId(id)].filter(x => x !== id).map(nm);
  const rare = P[id].key, only = me.filter(n => !sib.some(s => s.includes(n))).sort((a, b) => rare.includes(b) - rare.includes(a));
  const miss = sib.length ? sib[0].filter(n => !me.includes(n) && sib.every(s => s.includes(n))) : [];
  return varLines[id] = only.length ? 'Nur hier: ' + only.slice(0, 3).map(esc).join(' · ') : miss.length ? 'Ohne ' + miss.slice(0, 2).map(esc).join(' · ') : keyLine(P[id]);
}

const F = { seg: 'own', set: 'j25', col: '', q: '' };
const varsOwned = t => (TH[t] || []).filter(v => S.col.own[v]).length;
function packTile(p) { // Markierung und Zeile darunter
  const c = S.col;
  if (F.seg !== 'all') return tile(p, 'pack', '', { sub: F.seg === 'own' && !c.pool[p.id] ? 'pausiert' : '' });
  const n = p.open ? varsOwned(p.id) : 0, mark = c.own[p.id] || n ? 'own' : c.wish[p.id] || c.wish[themeId(p.id)] || p.vars?.some(v => c.wish[v]) ? 'wish' : '';
  return tile(p, 'pack', mark, { sub: p.open ? n ? `${n} von ${p.vars.length}` : `${p.vars.length} Varianten` : '' });
}
function packList() {
  const q = F.q.trim().toLowerCase(), c = S.col, all = F.seg === 'all';
  // „Alle“: Varianten eines Themas stehen gebündelt, bei einer Suche einzeln
  let l = F.seg === 'own' ? Object.keys(c.own) : F.seg === 'wish' ? Object.keys(c.wish) : Object.keys(P).filter(id => P[id].set === F.set && (q ? !P[id].open : P[id].open || !P[id].v));
  l = l.map(id => P[id]).filter(p => p && (!F.col || p.col.includes(F.col)) && (!q || p.name.toLowerCase().includes(q) || p.cards.some(x => x.c[0].toLowerCase().includes(q))));
  if (!l.length) return q || F.col ? empty('search', 'Nichts gefunden', 'Ändere die Suche oder den Farbfilter.')
    : F.seg === 'wish' ? empty('heart', 'Wunschliste ist leer', 'Unter „Alle“ setzt du Packs auf die Liste.', btn('Alle Packs ansehen', 'pseg', { d: { k: 'all' }, art: 'sec' }))
    : empty('packs', 'Noch keine Packs', 'Trage ein, welche Packs du besitzt.', btn('Alle Packs ansehen', 'pseg', { d: { k: 'all' }, art: 'sec' }));
  const g = {}; l.sort((a, b) => a.theme.localeCompare(b.theme) || a.v - b.v).forEach(p => (g[p.col.length === 1 ? p.col : 'M'] ||= []).push(p));
  return ['W', 'U', 'B', 'R', 'G', 'M'].filter(k => g[k]).map(k => `${gh(ms(k === 'M' ? 'multicolor' : k.toLowerCase()) + (COL[k] || 'Mehrfarbig und farblos'), g[k].length, 1)}<div class="grid ${all ? 'g3' : ''}">${g[k].map(packTile).join('')}</div>`).join('');
}
const openVars = () => Object.keys(S.col.own).filter(id => P[id]?.open);
V.packs = () => {
  const own = Object.keys(S.col.own).filter(id => P[id]).length, o = openVars().length, wish = Object.keys(S.col.wish).filter(i => P[i]).length;
  return {
    title: 'Packs', right: `<button data-a="custom" aria-label="Eigenes Pack anlegen">${ic('plus')}</button>`,
    html: `<p class="sub">${own} im Besitz · ${inPool().length} im Cube · ${wish} auf der Wunschliste</p>
    ${searchField('pq', 'pq', F.q, 'Pack oder Karte suchen')}
    ${seg('pseg', F.seg, [['own', 'Meine'], ['wish', 'Wunschliste'], ['all', 'Alle']], '', 'Welche Packs')}
    <div class="filter">${F.seg === 'all' ? `<div class="chips sets">${D.sets.map(s => `<button class="chip ${F.set === s[0] ? 'on' : ''}" aria-pressed="${F.set === s[0]}" data-a="pset" data-k="${s[0]}"><i class="ss ss-${s[0]}" aria-hidden="true"></i>${esc(s[1])}</button>`).join('')}</div>` : ''}
    ${manaPick('pcol', c => F.col === c)}</div>
    ${F.seg === 'own' && o ? notice(`${o} ${o === 1 ? 'Pack' : 'Packs'} ohne Variante`, 'Kurz zuordnen, dann stimmen die Kartenlisten.', chev, 'vars') : ''}
    <div id="plist">${packList()}</div>`
  };
};
A.pseg = d => { F.seg = d.k; refresh(); }; A.pset = d => { F.set = d.k; refresh(); };
A.pcol = d => { F.col = F.col === d.k ? '' : d.k; refresh(); };
I.pq = v => { F.q = v; $('#plist').innerHTML = packList(); };
A.pack = d => go('pack', { id: d.id });

const cardRow = (c, n, r = '') => `<button class="row" data-a="card" data-n="${esc(c[0])}"><span class="t">${n > 1 ? n + '× ' : ''}${esc(c[0])}</span>${r || mana(c[1])}</button>`;
const byType = cards => TYPE.map(([k, l]) => [ms(TI[k]) + l, cards.filter(x => x.c[2] === k).sort((a, b) => a.c[3] - b.c[3])]).filter(x => x[1].length);
const cardLists = p => byType(p.cards).map(([l, cs]) => gh(l, cs.reduce((s, x) => s + x.n, 0)) + list(cs.map(x => cardRow(x.c, x.n)))).join('');
function hero(p) { // Kopf einer Packseite: Front-Karte, Name, Manakurve
  const cv = Array(7).fill(0); p.cards.forEach(x => { if (x.c[2] !== 'L' && x.c[2] !== 'X') cv[Math.min(6, x.c[3])] += x.n; }); const mx = Math.max(...cv);
  const curve = `<div class="curve" role="img" aria-label="Manakurve">${cv.map((n, i) => `<div>${n || ''}<i style="height:${n / mx * 34 + 1}px"></i>${i === 6 ? '6+' : i}</div>`).join('')}</div>`;
  return `<div class="show ${cls(p.col)}">${face(p)}<b>${esc(p.name)}</b><p>${p.open ? `${p.vars.length} Varianten` : keyLine(p)}</p>${mx ? curve : ''}</div>`;
}
V.pack = ({ id }) => {
  const p = P[id], c = S.col, d = `data-id="${esc(id)}"`; if (!p) return { title: 'Pack', html: empty('packs', 'Nicht gefunden', 'Dieses Pack gibt es nicht mehr.') };
  const status = p.open && varsOwned(id) ? '' : [sw('own', c.own[id], 'In meinem Besitz', p.open && c.own[id] ? 'Welche Variante ist noch offen' : '', d), c.own[id] ? sw('pool', c.pool[id], 'Im Cube', 'Kommt bei Drafts mit in die Auswahl', d) : sw('wish', c.wish[id], 'Auf der Wunschliste', '', d)];
  let h = hero(p) + gh('Status') + list(status, `<label class="row"><input type="text" id="note" data-i="note" ${d} value="${esc(c.note[id])}" placeholder="Notiz, z. B. Lagerort" aria-label="Notiz"></label>`);
  if (p.open) h += gh('Welche Variante hast du?') + list(p.vars.map(v => varRow(v, true))) + '<p class="gf">Hake eine oder mehrere an. Tippe auf den Text, um die Kartenliste zu sehen.</p>';
  else {
    h += btns(btn('Mit anderem Pack sortieren', 'splitpick', { d: { id }, art: 'sec' })) + cardLists(p);
    const sib = (TH[themeId(id)] || []).filter(x => x !== id);
    if (sib.length) h += gh('Andere Varianten') + list(sib.map(x => row({ a: 'pack', d: { id: x }, text: esc(P[x].name), sub: varLine(x), nav: 1 })));
    if (p.set === 'custom') h += gh('Eigenes Pack') + list(row({ a: 'custom', d: { id }, icon: 'pen', text: 'Bearbeiten' }), row({ a: 'cdel', d: { id }, icon: 'trash', text: 'Löschen', danger: 1 }));
  }
  return { title: p.name, late: 270, html: h + `<p class="gf">${esc(setName(p.set))}</p>` };
};
A.own = ({ id }) => { const c = S.col; if (c.own[id]) { delete c.own[id]; delete c.pool[id]; } else { c.own[id] = c.pool[id] = 1; delete c.wish[id]; const t = themeId(id); if (t !== id) { delete c.own[t]; delete c.pool[t]; } } save('col'); refresh(); };
A.pool = ({ id }) => { const c = S.col; c.pool[id] ? delete c.pool[id] : c.pool[id] = 1; save('col'); refresh(); };
A.wish = ({ id }) => { const c = S.col; c.wish[id] ? delete c.wish[id] : c.wish[id] = 1; save('col'); refresh(); };
I.note = (v, { id }) => { if (v) S.col.note[id] = v; else delete S.col.note[id]; save('col'); };

// Varianten zuordnen. link: der Text öffnet die Variante, sonst hakt die ganze Zeile an
const varRow = (v, link) => {
  const on = !!S.col.own[v], a = `data-id="${v}" role="checkbox" aria-checked="${on}" aria-label="${esc(P[v].name)}"`, ck = `<span class="ck ${on ? 'on' : ''}">${ic('check', 18)}</span>`, t = `<span class="t">Variante ${P[v].v}<small>${varLine(v)}</small></span>`;
  return link ? `<div class="row pair2"><button class="ckb" data-a="var" ${a}>${ck}</button><button class="open" data-a="pack" data-id="${v}">${t}${chev}</button></div>` : `<button class="row" data-a="var" ${a}>${ck}${t}</button>`;
};
A.var = ({ id }) => {
  const c = S.col, t = themeId(id);
  if (c.own[id]) { delete c.own[id]; delete c.pool[id]; if (!TH[t].some(x => c.own[x])) c.own[t] = c.pool[t] = 1; } else { c.own[id] = c.pool[id] = 1; delete c.wish[id]; delete c.own[t]; delete c.pool[t]; if (c.note[t]) { c.note[id] ||= c.note[t]; delete c.note[t]; } }
  save('col'); refresh();
};
let varT = [];
A.vars = () => {
  varT = openVars().sort((a, b) => P[a].theme.localeCompare(P[b].theme));
  sheet(() => `Varianten · ${varT.filter(t => !S.col.own[t]).length} von ${varT.length}`, () => `<p class="sub mid">Hake an, welche du besitzt. Du erkennst sie an diesen Karten.</p>${varT.map(t => gh(esc(P[t].theme), S.col.own[t] ? '' : 'Zugeordnet') + list(TH[t].map(v => varRow(v)))).join('')}
  ${openVars().length ? btns(btn('Ich habe überall alle Varianten', 'varall', { art: 'sec' })) : ''}`);
};
A.varall = () => { const o = openVars(); ask('Alle Varianten eintragen?', `Bei ${o.length} ${o.length === 1 ? 'Thema' : 'Themen'} wird jede Variante als Besitz eingetragen.`, 'Eintragen', () => { const c = S.col; for (const t of o) { delete c.own[t]; delete c.pool[t]; TH[t].forEach(v => { c.own[v] = c.pool[v] = 1; delete c.wish[v]; }); } save('col'); refresh(); toast('Alle Varianten eingetragen'); }, false); };

// Karte
const KIND = { C: 'Kreatur', P: 'Planeswalker', I: 'Spontanzauber', S: 'Hexerei', E: 'Verzauberung', A: 'Artefakt', L: 'Land' };
A.card = ({ n }) => {
  const c = cardIdx[n.toLowerCase()], known = Array.isArray(c), own_ = itemsOf(n)[0]?.sid || N[n]?.id, img = own_ ? cardImg(own_) : `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(n)}&format=image&version=normal`;
  sheet(n, () => `${window.claude ? '' : `<span class="cardimg"><span>${esc(n)}</span><img src="${img}" alt="${esc(n)}" onerror="this.remove()"></span>`}
  ${list(known && KIND[c[2]] && `<div class="row"><span class="t">Typ</span><span class="r">${KIND[c[2]]}</span></div>`, known && c[1] && `<div class="row"><span class="t">Manakosten</span>${mana(c[1])}</div>`,
    `<a class="row" target="_blank" rel="noopener" href="https://scryfall.com/search?q=${encodeURIComponent('!"' + n + '"')}"><span class="t">Auf Scryfall ansehen</span>${chev}</a>`)}${known && c[2] !== 'L' && !$('#draw') ? inPacks(n) : ''}`, { sub: sheetOpen() });
};
const packRow = (p, a, d) => row({ a, d, text: pip(p) + esc(p.name), nav: 1 });
const inPacks = n => { const l = Object.keys(S.col.own).map(i => P[i]).filter(p => p?.cards.some(x => x.c[0] === n)); return l.length ? gh('In deinen Packs') + list(l.map(p => packRow(p, 'pack', { id: p.id }))) : ''; };

// Auseinandersortieren. Der Stand wird je Paar gesichert: SORT[paar] = { 'pack|karte': 1 }
const SORT = ls.get('sort', {}), pairKey = (a, b) => [a, b].sort().join('+');
function saveSort(k, v) { delete SORT[k]; if (v) SORT[k] = v; const ks = Object.keys(SORT); if (ks.length > 12) delete SORT[ks[0]]; ls.set('sort', SORT); }
A.splitpick = ({ id }) => sheet('Zweites Pack', () => { const l = Object.keys(S.col.own).map(i => P[i]).filter(p => p && !p.open && p.id !== id).sort((a, b) => a.name.localeCompare(b.name)); return l.length ? list(l.map(p => packRow(p, 'split', { x: id, y: p.id }))) : empty('packs', 'Kein zweites Pack', 'Ordne zuerst die Varianten deiner Packs zu.'); }, { cancel: true });
A.split = ({ x, y }) => {
  const o = [x, y].find(i => P[i]?.open);
  if (o) { closeSheet(); toast('Wähle zuerst, welche Variante du hast.'); return go('pack', { id: o }); }
  go('split', { pa: x, pb: y, f: 'all' });
};
V.split = s => {
  const a = P[s.pa], b = P[s.pb]; if (!a || !b) return { title: 'Sortieren', html: empty('packs', 'Ein Pack fehlt', 'Eines der beiden Packs gibt es nicht mehr.') };
  const k = pairKey(a.id, b.id), ck = SORT[k] || {}, id = r => r.p.id + '|' + r.c[0];
  const rows = [a, b].flatMap(p => p.cards.map(c => ({ ...c, p }))).sort((p, q) => p.c[0].localeCompare(q.c[0])), tot = rows.reduce((t, r) => t + r.n, 0), ok = rows.reduce((t, r) => t + (ck[id(r)] ? r.n : 0), 0);
  const same_ = cls(a.col) === cls(b.col), tag = p => `<span class="tag ${cls(p.col)}${same_ && p === b ? ' line' : ''}">${esc(p.name)}</span>`;
  const line = r => { const on = !!ck[id(r)]; return `<button class="row ${on ? 'done' : ''}" data-a="splitck" data-k="${esc(id(r))}" role="checkbox" aria-checked="${on}"><span class="ck ${on ? 'on' : ''}">${ic('check', 18)}</span><span class="t">${r.n > 1 ? r.n + '× ' : ''}${esc(r.c[0])}</span>${tag(r.p)}</button>`; };
  return { title: 'Sortieren', html: `<div class="turn" aria-live="polite"><b>${ok === tot ? 'Alles sortiert' : `${ok} von ${tot} sortiert`}</b>${esc(a.name)} und ${esc(b.name)}${bar(ok / tot * 100)}</div>
  ${seg('splitf', s.f, [['all', 'Beide'], ['a', esc(a.name)], ['b', esc(b.name)]], '', 'Welche Karten')}<p class="gf lead">Tippe eine Karte an, sobald sie auf dem richtigen Stapel liegt.</p>
  ${list(rows.filter(r => s.f === 'all' || r.p === (s.f === 'a' ? a : b)).map(line))}${ok ? btns(btn('Neu beginnen', 'splitnew', { d: { k }, art: 'sec' })) : ''}` };
};
A.splitf = d => { top_().f = d.k; refresh(); };
A.splitck = d => { const s = top_(), k = pairKey(s.pa, s.pb), c = { ...SORT[k] }; if (c[d.k]) delete c[d.k]; else c[d.k] = 1; saveSort(k, c); refresh(); };
A.splitnew = d => ask('Neu beginnen?', 'Alle Haken bei diesen beiden Packs werden entfernt.', 'Neu beginnen', () => { saveSort(d.k); refresh(); });

// Eigene Packs
let CP = null;
A.custom = ({ id }) => {
  const o = S.col.custom.find(c => c.id === id);
  CP = o ? { ...o, text: o.list.map(([n, t]) => n + ' ' + t).join('\n') } : { id: 'custom-' + uid(), name: '', col: '', text: '' };
  sheet(o ? 'Pack bearbeiten' : 'Eigenes Pack', () => `${list(`<label class="row"><input type="text" id="cname" data-i="cname" placeholder="Name des Packs" aria-label="Name des Packs" value="${esc(CP.name)}" maxlength="40"></label>`)}
  ${gh('Farben', '', 1)}${manaPick('ccol', c => CP.col.includes(c))}
  ${gh('Kartenliste')}${list(`<textarea id="clist" data-i="clist" rows="10" aria-label="Kartenliste" placeholder="1 Serra Angel&#10;1 Pacifism&#10;7 Plains">${esc(CP.text)}</textarea>`)}<p class="gf">Eine Karte pro Zeile, englischer Name. Die Anzahl davor ist optional.</p>`, { cancel: true, ok: { text: 'Sichern', a: 'csave', off: () => !CP.name.trim() } });
};
I.cname = v => { CP.name = v; drawHead(); }; I.clist = v => { CP.text = v; };
A.ccol = d => { CP.col = [...'WUBRG'].filter(c => c === d.k ? !CP.col.includes(c) : CP.col.includes(c)).join(''); drawSheet(); };
A.csave = () => {
  if (!CP.name.trim()) return;
  const list = CP.text.split('\n').map(l => l.trim().match(/^(?:(\d{1,2})x?\s+)?(.+)$/i)).filter(Boolean).map(m => { const c = cardIdx[m[2].toLowerCase()]; return [+(m[1] || 1), Array.isArray(c) ? c[0] : m[2]]; });
  const o = { id: CP.id, name: CP.name.trim(), col: CP.col, list }, i = S.col.custom.findIndex(c => c.id === o.id), neu = i < 0;
  if (neu) { S.col.custom.push(o); S.col.own[o.id] = S.col.pool[o.id] = 1; } else S.col.custom[i] = o;
  save('col'); indexPacks(); closeSheet(); const n = list.reduce((s, x) => s + x[0], 0); toast(n === 20 ? 'Gesichert' : `Gesichert mit ${n} Karten (üblich sind 20)`); neu ? go('pack', { id: o.id }) : refresh();
};
A.cdel = ({ id }) => ask('Pack löschen?', `„${P[id].name}“ wird endgültig entfernt.`, 'Löschen', () => { const c = S.col; c.custom = c.custom.filter(x => x.id !== id); delete c.own[id]; delete c.pool[id]; delete c.note[id]; save('col'); indexPacks(); if (X?.pool.includes(id)) { X = null; saveX(); } A.back(); });

// Einstellungen
A.settings = () => go('settings');
V.settings = () => {
  const at = ls.get('bk', 0);
  return { title: 'Einstellungen', html: `${gh('Sicherung')}${list(
    row({ a: 'export', icon: 'save', text: 'Sicherung speichern', sub: at ? `Zuletzt am ${new Date(at).toLocaleDateString('de')}` : 'Noch nie gesichert' }),
    `<label class="row">${ic('open', 22)}<span class="t">Sicherung laden</span><input type="file" id="bkfile" accept=".json,application/json,text/plain" hidden></label>`,
    row({ a: 'bktext', icon: 'text', text: 'Als Text', sub: 'Kopieren oder einfügen', nav: 1 }))}
  <p class="gf">${window.claude ? 'Dein Claude-Konto gleicht die Daten ab. Für den Umzug in eine andere Version der App brauchst du die Sicherung.' : 'Deine Daten liegen nur auf diesem Gerät. Sichere sie, bevor du auf ein neues iPhone wechselst oder die App löschst.'} Eigene Fotos und die laufende Partie sind nicht dabei.</p>
  ${gh('Jumpstart-Packs')}${list(row({ a: 'reset', icon: 'again', text: 'Auf Startbestand zurücksetzen', danger: 1 }))}
  ${window.claude ? gh('Teilen') + '<claude-share></claude-share>' : ''}
  ${gh('App')}${list(row({ a: 'about', icon: 'help', text: 'Über MTG Companion', nav: 1 }))}` };
};
A.about = () => sheet('Über', () => `<div class="info"><p>MTG Companion ist ein inoffizielles Fan-Projekt. Es ist nicht von Wizards of the Coast geprüft oder unterstützt.</p><b>Decklisten</b><p>Wizards of the Coast, über das Projekt magic-preconstructed-decks. Kartendaten: magic-search-engine.</p><b>Bilder</b><p>Karten und Planeswalker: Scryfall, © Wizards of the Coast.</p><b>Symbole</b><p>Mana und Keyrune von Andrew Gioia.</p></div>`);
const backup = () => JSON.stringify({ app: 'mtgc', col: S.col, play: S.play, stat: S.stat, names, life: LS, ...(kState === 'ok' && { kol: K }) });
const backedUp = () => { ls.set('bk', Date.now()); refresh(); };
A.export = async () => {
  if (await shareFile(new File([backup()], `MTG-Companion-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' }))) backedUp();
};
// Datei über das Teilen-Menü sichern, sonst herunterladen. false = abgebrochen
async function shareFile(f) {
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); toast('Gesichert'); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); toast('Als Datei gespeichert'); return true;
}
A.bktext = () => sheet('Als Text', () => `<div class="btns">${btn('Sicherung kopieren', 'bkcopy', { art: 'sec' })}</div>${gh('Einfügen')}${list('<textarea id="imp" data-i="imp" rows="7" aria-label="Sicherung einfügen" placeholder="Kopierte Sicherung hier einfügen"></textarea>')}`, { cancel: true, ok: { text: 'Übernehmen', a: 'doimport', off: () => !$('#imp')?.value.trim() } });
I.imp = () => drawHead();
A.bkcopy = async () => { try { await navigator.clipboard.writeText(backup()); backedUp(); toast('Kopiert. Füge es z. B. in Notizen ein.'); } catch { toast('Kopieren ist hier nicht erlaubt.'); } };
A.doimport = () => restore($('#imp').value);
document.addEventListener('change', async e => { if (e.target.id === 'bkfile' && e.target.files[0]) { const t = await e.target.files[0].text().catch(() => ''); e.target.value = ''; restore(t); } });
// Prüfen, nachfragen, ersetzen
function restore(text) {
  let o; try { o = JSON.parse(text); if (o.app !== 'mtgc' || !o.col?.own || !Array.isArray(o.col.custom) || !Array.isArray(o.play?.drafts) || !Array.isArray(o.play?.tours)) throw 0; } catch { return toast('Das ist keine gültige Sicherung.'); }
  const n = Object.keys(S.col.own).filter(i => P[i]).length, g = logs('gm').length;
  ask('Sicherung übernehmen?', `Ersetzt ${n} ${n === 1 ? 'Pack' : 'Packs'}, ${g} ${g === 1 ? 'Partie' : 'Partien'} und alle Drafts und Turniere${o.kol?.items ? ` sowie ${sum(K.items, i => i.q)} Karten und ${K.decks.length} Decks` : ''} auf diesem Gerät.`, 'Ersetzen', () => {
    S.col = o.col; S.play = o.play; if (Array.isArray(o.stat?.log)) { S.stat = o.stat; save('stat'); }
    for (const k of ['pool', 'wish', 'note']) S.col[k] ||= {};
    if (Array.isArray(o.names)) { o.names.slice(0, 8).forEach((n, i) => { if (typeof n === 'string') names[i] = n; }); saveNames(); }
    if (o.life?.prof) loadLife(o.life);
    if (Array.isArray(o.kol?.items) && Array.isArray(o.kol.decks)) { K = { ...o.kol, items: o.kol.items.filter(i => UUID.test(i?.sid) && i.n && i.q > 0), decks: o.kol.decks.filter(d => d?.id && Array.isArray(d.list)) }; kState = 'ok'; undoK = null; dbSet('undo', null); syncAll(); saveK(); fillCards(); }
    save('col'); save('play'); indexPacks(); migrateTours(); refresh(); toast('Übernommen');
  });
}
A.reset = () => ask('Jumpstart-Packs zurücksetzen?', 'Besitz und Wunschliste gehen auf den Startbestand zurück. Notizen und eigene Packs werden gelöscht.', 'Zurücksetzen', () => { S.col = seedCol(); save('col'); indexPacks(); refresh(); });
