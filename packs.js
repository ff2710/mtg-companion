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
const cls = col => col.length === 1 ? col : 'M';
const pip = p => `<span class="pip ${p.col ? cls(p.col) : ''}" aria-label="${p.col ? [...p.col].map(c => COL[c]).join(', ') : 'Farblos'}">${ms(symb(p))}</span>`;
const mana = m => m ? `<span class="m">${(m.split(' // ')[0].match(/\{[^}]+\}/g) || []).map(x => `<i class="ms ms-cost ms-${x.slice(1, -1).toLowerCase().replaceAll('/', '')}"></i>`).join('')}</span>` : '';
const TI = { C: 'creature', P: 'planeswalker', I: 'instant', S: 'sorcery', E: 'enchantment', A: 'artifact', L: 'land', X: 'token' };
const inPool = () => Object.keys(S.col.pool).filter(id => P[id] && S.col.own[id]);
const keyLine = p => p.open ? 'Variante noch offen' : p.key.length ? p.key.map(esc).join(' · ') : `${p.cards.reduce((s, c) => s + c.n, 0)} Karten`;

const F = { seg: 'own', set: 'j25', col: '', q: '' };
function packList() {
  const q = F.q.trim().toLowerCase(), c = S.col;
  let l = F.seg === 'own' ? Object.keys(c.own) : F.seg === 'wish' ? Object.keys(c.wish) : Object.keys(P).filter(id => P[id].set === F.set && !P[id].open);
  l = l.map(id => P[id]).filter(p => p && (!F.col || p.col.includes(F.col)) && (!q || p.name.toLowerCase().includes(q) || p.cards.some(x => x.c[0].toLowerCase().includes(q))));
  if (!l.length) return `<div class="empty"><b>${q || F.col ? 'Nichts gefunden' : F.seg === 'wish' ? 'Wunschliste ist leer' : 'Noch keine Packs'}</b>${q || F.col ? 'Ändere die Suche oder den Farbfilter.' : 'Unter „Alle“ kannst du Packs hinzufügen.'}</div>`;
  const g = {}; l.sort((a, b) => a.theme.localeCompare(b.theme) || a.v - b.v).forEach(p => (g[p.col.length === 1 ? p.col : 'M'] ||= []).push(p));
  return ['W', 'U', 'B', 'R', 'G', 'M'].filter(k => g[k]).map(k => `<div class="gh"><span>${ms(k === 'M' ? 'multicolor' : k.toLowerCase())}${COL[k] || 'Mehrfarbig und farblos'}</span><span>${g[k].length}</span></div><div class="grid ${F.seg === 'all' ? 'g3' : ''}">${g[k].map(p => tile(p, 'pack', F.seg === 'all' ? (c.own[p.id] ? 'Besitz' : c.wish[p.id] || c.wish[themeId(p.id)] ? 'Wunsch' : '') : F.seg === 'own' && !c.pool[p.id] ? 'pausiert' : '')).join('')}</div>`).join('');
}
const openVars = () => Object.keys(S.col.own).filter(id => P[id]?.open);
V.packs = () => {
  const own = Object.keys(S.col.own).filter(id => P[id]).length, o = openVars().length;
  return {
    title: 'Packs', right: `<button data-a="custom" aria-label="Eigenes Pack anlegen">${ic('plus')}</button>`,
    html: `<p class="sub">${own} im Besitz, ${inPool().length} im Cube, ${Object.keys(S.col.wish).filter(i => P[i]).length} auf der Wunschliste</p>
    <label class="search">${ic('search', 20)}<input type="search" id="pq" data-i="pq" value="${esc(F.q)}" placeholder="Pack oder Karte suchen" autocomplete="off"></label>
    ${seg('pseg', F.seg, [['own', 'Meine'], ['wish', 'Wunschliste'], ['all', 'Alle']])}
    ${F.seg === 'all' ? `<div class="chips sets">${D.sets.map(s => `<button class="chip ${F.set === s[0] ? 'on' : ''}" data-a="pset" data-k="${s[0]}"><i class="ss ss-${s[0]}" style="font-size:20px"></i>${esc(s[1])}</button>`).join('')}</div>` : ''}
    <div class="chips">${Object.keys(COL).map(c => `<button data-a="pcol" data-k="${c}" aria-label="${COL[c]}" aria-pressed="${F.col === c}" style="min-width:44px;min-height:44px;display:flex;align-items:center;justify-content:center"><span class="pip ${c} ${F.col && F.col !== c ? 'off' : ''}" style="width:40px;height:40px;font-size:24px">${ms(c.toLowerCase())}</span></button>`).join('')}</div>
    ${F.seg === 'own' && o ? `<button class="note" style="margin:14px 0 0" data-a="vars"><span><b>${o} ${o === 1 ? 'Pack' : 'Packs'} ohne Variante</b>Kurz zuordnen, dann siehst du die richtigen Kartenlisten.</span>${chev}</button>` : ''}
    <div id="plist">${packList()}</div>`
  };
};
A.pseg = d => { F.seg = d.k; refresh(); }; A.pset = d => { F.set = d.k; refresh(); };
A.pcol = d => { F.col = F.col === d.k ? '' : d.k; refresh(); };
I.pq = v => { F.q = v; $('#plist').innerHTML = packList(); };
A.pack = d => go('pack', { id: d.id });

const cardRow = (c, n, r = '') => `<button class="row" data-a="card" data-n="${esc(c[0])}"><span class="t">${n > 1 ? n + '× ' : ''}${esc(c[0])}</span>${r || mana(c[1])}</button>`;
const byType = cards => TYPE.map(([k, l]) => [ms(TI[k]) + l, cards.filter(x => x.c[2] === k).sort((a, b) => a.c[3] - b.c[3])]).filter(x => x[1].length);
const cardLists = p => byType(p.cards).map(([l, cs]) => `<div class="gh"><span>${l}</span><span>${cs.reduce((s, x) => s + x.n, 0)}</span></div><div class="list">${cs.map(x => cardRow(x.c, x.n)).join('')}</div>`).join('');
function hero(p, extra = '') {
  const cv = Array(7).fill(0); p.cards.forEach(x => { if (x.c[2] !== 'L' && x.c[2] !== 'X') cv[Math.min(6, x.c[3])] += x.n; }); const mx = Math.max(...cv);
  return `<div class="show ${p.col ? cls(p.col) : 'M'}">${face(p)}<h2>${esc(p.name)}</h2><p>${p.open ? `${p.vars.length} mögliche Varianten` : keyLine(p)}</p>${mx ? `<div class="curve" role="img" aria-label="Manakurve">${cv.map((n, i) => `<div>${n || ''}<i style="height:${n / mx * 34 + 1}px"></i>${i === 6 ? '6+' : i}</div>`).join('')}</div>` : ''}${extra}</div>`;
}
V.pack = ({ id }) => {
  const p = P[id], c = S.col; if (!p) return { title: 'Pack', html: '<div class="empty">Dieses Pack gibt es nicht mehr.</div>' };
  let h = hero(p) + `<div class="gh">Status</div><div class="list">${sw('own', c.own[id], 'In meinem Besitz', '', `data-id="${id}"`)}${c.own[id] ? sw('pool', c.pool[id], 'Im Cube', 'Kommt bei Drafts mit in die Auswahl', `data-id="${id}"`) : sw('wish', c.wish[id], 'Auf der Wunschliste', '', `data-id="${id}"`)}
  <label class="row"><input type="text" id="note" data-i="note" data-id="${id}" value="${esc(c.note[id])}" placeholder="Notiz, z. B. Lagerort oder getauschte Karte" aria-label="Notiz"></label></div>`;
  if (p.open) h += `<div class="gh">Welche Variante hast du?</div><div class="list">${p.vars.map(v => varRow(v)).join('')}</div><p class="gf">Erkennbar an den seltenen Karten. Du kannst auch mehrere auswählen.</p>`;
  else {
    h += `<div class="btns"><button class="btn sec" data-a="splitpick" data-id="${id}">Mit anderem Pack auseinandersortieren</button></div>` + cardLists(p);
    const sib = (TH[themeId(id)] || []).filter(x => x !== id);
    if (sib.length) h += `<div class="gh">Andere Varianten</div><div class="list">${sib.map(x => `<button class="row" data-a="pack" data-id="${x}"><span class="t">${esc(P[x].name)}<small>${keyLine(P[x])}</small></span>${chev}</button>`).join('')}</div>`;
    if (p.set === 'custom') h += `<div class="gh">Eigenes Pack</div><div class="list"><button class="row act" data-a="custom" data-id="${id}">Bearbeiten</button><button class="row danger" data-a="cdel" data-id="${id}">Löschen</button></div>`;
  }
  return { title: p.name, html: h + `<p class="gf">${esc(setName(p.set))}</p>` };
};
A.own = ({ id }) => { const c = S.col; if (c.own[id]) { delete c.own[id]; delete c.pool[id]; } else { c.own[id] = c.pool[id] = 1; delete c.wish[id]; const t = themeId(id); if (t !== id) { delete c.own[t]; delete c.pool[t]; } } save('col'); refresh(); };
A.pool = ({ id }) => { const c = S.col; c.pool[id] ? delete c.pool[id] : c.pool[id] = 1; save('col'); refresh(); };
A.wish = ({ id }) => { const c = S.col; c.wish[id] ? delete c.wish[id] : c.wish[id] = 1; save('col'); refresh(); };
I.note = (v, { id }) => { if (v) S.col.note[id] = v; else delete S.col.note[id]; save('col'); };

// Varianten zuordnen
const varRow = v => `<button class="row" data-a="var" data-id="${v}" role="checkbox" aria-checked="${!!S.col.own[v]}"><span class="ck ${S.col.own[v] ? 'on' : ''}">${ic('check', 18)}</span><span class="t">Variante ${P[v].v}<small>${keyLine(P[v])}</small></span></button>`;
A.var = ({ id }) => {
  const c = S.col, t = themeId(id);
  if (c.own[id]) { delete c.own[id]; delete c.pool[id]; if (!TH[t].some(x => c.own[x])) c.own[t] = c.pool[t] = 1; } else { c.own[id] = c.pool[id] = 1; delete c.wish[id]; delete c.own[t]; delete c.pool[t]; if (c.note[t]) { c.note[id] ||= c.note[t]; delete c.note[t]; } }
  save('col'); if (top_().v === 'pack' && !sheetFn && c.own[id]) { top_().id = id; toast('Zugeordnet'); } refresh();
};
let varT = [];
A.vars = () => { varT = openVars().sort((a, b) => P[a].theme.localeCompare(P[b].theme)); sheet('Varianten zuordnen', () => `<p class="sub" style="margin:0">Hake an, welche du besitzt. Du erkennst sie an diesen seltenen Karten.</p><div class="btns" style="margin:0"><button class="btn sec" data-a="varall">Ich habe überall alle Varianten</button></div>${varT.map(t => `<div class="gh"><span>${esc(P[t].theme)}</span></div><div class="list">${TH[t].map(varRow).join('')}</div>`).join('')}`); };
A.varall = () => { const c = S.col; for (const t of openVars()) { delete c.own[t]; delete c.pool[t]; TH[t].forEach(v => { c.own[v] = c.pool[v] = 1; delete c.wish[v]; }); } save('col'); refresh(); toast('Alle Varianten eingetragen'); };

// Karte
A.card = ({ n }) => { const c = cardIdx[n.toLowerCase()], q = encodeURIComponent(n); sheet(n, () => `${window.claude ? '' : `<img src="https://api.scryfall.com/cards/named?exact=${q}&format=image&version=normal" alt="" onerror="this.remove()" style="display:block;width:min(100%,320px);margin:0 auto 16px;border-radius:16px">`}<div class="list">${Array.isArray(c) ? `<div class="row"><span class="t">Typ</span><span class="r">${{ C: 'Kreatur', P: 'Planeswalker', I: 'Spontanzauber', S: 'Hexerei', E: 'Verzauberung', A: 'Artefakt', L: 'Land', X: '' }[c[2]]}</span></div>${c[1] ? `<div class="row"><span class="t">Manakosten</span>${mana(c[1])}</div>` : ''}` : ''}<a class="row act" style="text-decoration:none" target="_blank" rel="noopener" href="https://scryfall.com/search?q=${encodeURIComponent('!"' + n + '"')}"><span class="t">Bild und Text auf Scryfall</span>${chev}</a></div>${Array.isArray(c) && c[2] !== 'L' ? inPacks(n) : ''}`); };
const inPacks = n => { const l = Object.keys(S.col.own).map(i => P[i]).filter(p => p?.cards.some(x => x.c[0] === n)); return l.length ? `<div class="gh">In deinen Packs</div><div class="list">${l.map(p => `<button class="row" data-a="pack" data-id="${p.id}">${pip(p)}<span class="t">${esc(p.name)}</span>${chev}</button>`).join('')}</div>` : ''; };

// Auseinandersortieren
A.splitpick = ({ id }) => sheet('Zweites Pack', () => `<div class="list">${Object.keys(S.col.own).map(i => P[i]).filter(p => p && !p.open && p.id !== id).sort((a, b) => a.name.localeCompare(b.name)).map(p => `<button class="row" data-a="split" data-x="${id}" data-y="${p.id}">${pip(p)}<span class="t">${esc(p.name)}</span>${chev}</button>`).join('') || '<div class="empty">Ordne zuerst die Varianten deiner Packs zu.</div>'}</div>`);
A.split = ({ x, y }) => {
  const o = [x, y].find(i => P[i]?.open);
  if (o) { closeSheet(); toast('Wähle zuerst, welche Variante du hast.'); return go('pack', { id: o }); }
  go('split', { pa: x, pb: y, f: 'all', ck: {} });
};
V.split = s => {
  const a = P[s.pa], b = P[s.pb]; if (!a || !b) return { title: 'Sortieren', html: '<div class="empty">Ein Pack fehlt.</div>' };
  const rows = [...a.cards.map(c => ({ ...c, w: 'a' })), ...b.cards.map(c => ({ ...c, w: 'b' }))].sort((p, q) => p.c[0].localeCompare(q.c[0])), tot = rows.reduce((t, r) => t + r.n, 0), ok = rows.reduce((t, r) => t + (s.ck[r.w + r.c[0]] ? r.n : 0), 0);
  const vis = rows.filter(r => s.f === 'all' || r.w === s.f);
  return { title: 'Auseinandersortieren', html: `<div class="turn"><b>${ok} von ${tot} Karten sortiert</b>${esc(a.name)} und ${esc(b.name)}</div>${seg('splitf', s.f, [['all', 'Beide'], ['a', esc(a.name)], ['b', esc(b.name)]])}<p class="gf" style="padding-bottom:12px">Alphabetisch. Tippe eine Karte an, sobald sie auf dem richtigen Stapel liegt.</p><div class="list">${vis.map(r => { const k = r.w + r.c[0], on = s.ck[k]; return `<button class="row ${on ? 'done' : ''}" data-a="splitck" data-k="${esc(k)}" role="checkbox" aria-checked="${!!on}"><span class="ck ${on ? 'on' : ''}">${ic('check', 18)}</span><span class="t">${r.n > 1 ? r.n + '× ' : ''}${esc(r.c[0])}</span><span class="tag ${r.w}">${esc((r.w === 'a' ? a : b).name)}</span></button>`; }).join('')}</div>` };
};
A.splitf = d => { top_().f = d.k; refresh(); }; A.splitck = d => { const c = top_().ck; c[d.k] = !c[d.k]; refresh(); };

// Eigene Packs
let CP = null;
A.custom = ({ id }) => { const o = S.col.custom.find(c => c.id === id); CP = o ? { ...o, text: o.list.map(([n, t]) => n + ' ' + t).join('\n') } : { id: 'custom-' + uid(), name: '', col: '', text: '' }; sheet(o ? 'Pack bearbeiten' : 'Eigenes Pack', () => `<div class="list"><label class="row"><input type="text" id="cname" data-i="cname" placeholder="Name des Packs" value="${esc(CP.name)}" maxlength="40"></label></div>
  <div class="gh">Farben</div><div class="chips" style="padding:0">${Object.keys(COL).map(c => `<button data-a="ccol" data-k="${c}" aria-label="${COL[c]}" aria-pressed="${CP.col.includes(c)}" style="padding:4px"><span class="pip ${c} ${CP.col.includes(c) ? '' : 'off'}" style="width:40px;height:40px;font-size:24px">${ms(c.toLowerCase())}</span></button>`).join('')}</div>
  <div class="gh">Kartenliste</div><div class="list"><textarea id="clist" data-i="clist" rows="10" style="padding:14px 16px;font-size:16px;display:block;resize:none" placeholder="1 Serra Angel&#10;1 Pacifism&#10;7 Plains">${esc(CP.text)}</textarea></div><p class="gf">Eine Karte pro Zeile, englischer Name. Die Anzahl davor ist optional.</p><div class="btns"><button class="btn" data-a="csave">Sichern</button></div>`); };
I.cname = v => CP.name = v; I.clist = v => CP.text = v;
A.ccol = d => { CP.col = [...'WUBRG'].filter(c => c === d.k ? !CP.col.includes(c) : CP.col.includes(c)).join(''); drawSheet(); };
A.csave = () => {
  if (!CP.name.trim()) return toast('Gib dem Pack einen Namen.');
  const list = CP.text.split('\n').map(l => l.trim().match(/^(?:(\d{1,2})x?\s+)?(.+)$/i)).filter(Boolean).map(m => { const c = cardIdx[m[2].toLowerCase()]; return [+(m[1] || 1), Array.isArray(c) ? c[0] : m[2]]; });
  const o = { id: CP.id, name: CP.name.trim(), col: CP.col, list }, i = S.col.custom.findIndex(c => c.id === o.id), neu = i < 0;
  if (neu) { S.col.custom.push(o); S.col.own[o.id] = S.col.pool[o.id] = 1; } else S.col.custom[i] = o;
  save('col'); indexPacks(); closeSheet(); const n = list.reduce((s, x) => s + x[0], 0); toast(n === 20 ? 'Gesichert' : `Gesichert mit ${n} Karten (üblich sind 20)`); neu ? go('pack', { id: o.id }) : refresh();
};
A.cdel = ({ id }) => ask('Pack löschen?', `„${P[id].name}“ wird endgültig entfernt.`, 'Löschen', () => { const c = S.col; c.custom = c.custom.filter(x => x.id !== id); delete c.own[id]; delete c.pool[id]; delete c.note[id]; save('col'); indexPacks(); if (X?.pool.includes(id)) { X = null; saveX(); } A.back(); });

// Einstellungen
A.settings = () => go('settings');
V.settings = () => ({ title: 'Einstellungen', html: `<div class="gh">Daten</div><div class="list"><button class="row act" data-a="export">Sicherung kopieren</button><button class="row act" data-a="import">Sicherung einfügen</button></div>
  <div class="info"><h3>Warum sichern?</h3><p>${window.claude ? 'Sammlung, Drafts, Turniere und Statistik gleicht dein Claude-Konto ab. Die Sicherung brauchst du vor allem, um deine Daten in eine andere Version der App mitzunehmen.' : 'Alles, was du einträgst, liegt nur auf diesem Gerät. Löschst du die App vom Home-Bildschirm oder die Website-Daten in Safari, ist es weg.'}</p>
  <h3>Wann?</h3><ul><li>Bevor du aufs neue iPhone wechselst</li><li>Bevor du die App oder Website-Daten löschst</li><li>Beim Umzug zwischen Claude, Safari und Home-Bildschirm, denn jede Version hat ihren eigenen Speicher</li><li>Ab und zu nach einem Turnier</li></ul>
  <h3>Wie?</h3><ol><li>Tippe auf „Sicherung kopieren“.</li><li>Füge den Text in eine Notiz ein oder schick ihn dir selbst.</li><li>Zum Wiederherstellen kopierst du den ganzen Text, tippst hier auf „Sicherung einfügen“ und fügst ihn ein.</li></ol>
  <p>Enthalten sind Packs, Notizen, Drafts, Turniere, Statistik und Spielerprofile. Eigene Fotos und eine laufende Partie fehlen. Beim Einfügen wird der bisherige Stand ersetzt.</p></div>
  <div class="gh">Zurücksetzen</div><div class="list"><button class="row danger" data-a="reset">Sammlung auf Excel-Stand zurücksetzen</button></div>
  ${window.claude ? '<div class="gh">Teilen</div><claude-share></claude-share>' : ''}
  <p class="gf">Decklisten: Wizards of the Coast, über das Projekt magic-preconstructed-decks. Kartendaten: magic-search-engine. Karten- und Planeswalker-Bilder: Scryfall, © Wizards of the Coast. Symbole: Mana und Keyrune von Andrew Gioia. Inoffizielles Fan-Projekt, nicht von Wizards of the Coast geprüft oder unterstützt.</p>` });
A.export = async () => { const t = JSON.stringify({ app: 'mtgc', col: S.col, play: S.play, stat: S.stat, names, life: LS }); try { await navigator.clipboard.writeText(t); toast('Kopiert. Füge es z. B. in Notizen ein.'); } catch { sheet('Sicherung', () => `<p class="sub" style="margin:0">Alles markieren und kopieren.</p><div class="list"><textarea rows="12" readonly style="padding:14px;font-size:16px">${esc(t)}</textarea></div>`); } };
A.import = () => sheet('Sicherung einfügen', () => `<div class="list"><textarea id="imp" rows="8" style="padding:14px 16px;font-size:16px;display:block" placeholder="Hier einfügen"></textarea></div><p class="gf">Ersetzt den bisherigen Stand auf diesem Gerät.</p><div class="btns"><button class="btn" data-a="doimport">Übernehmen</button></div>`);
A.doimport = () => { try { const o = JSON.parse($('#imp').value); if (o.app !== 'mtgc' || !o.col?.own || !Array.isArray(o.col.custom) || !Array.isArray(o.play?.drafts) || !Array.isArray(o.play?.tours)) throw 0; S.col = o.col; S.play = o.play; if (Array.isArray(o.stat?.log)) { S.stat = o.stat; save('stat'); } if (Array.isArray(o.names)) { o.names.slice(0, 8).forEach((n, i) => { if (typeof n === 'string') names[i] = n; }); saveNames(); } if (o.life?.prof) loadLife(o.life); save('col'); save('play'); indexPacks(); migrateTours(); closeSheet(); refresh(); toast('Übernommen'); } catch { toast('Das ist keine gültige Sicherung.'); } };
A.reset = () => ask('Sammlung zurücksetzen?', 'Besitz, Wunschliste, Notizen und eigene Packs werden auf den Stand deiner Excel-Liste gesetzt.', 'Zurücksetzen', () => { S.col = seedCol(); save('col'); indexPacks(); refresh(); });
