// Sammlung, Ansichten: Kartenliste mit Suche und Filter, Kartenseite, Exemplare, Import-Vorschau
const KF = Object.assign({ seg: 'cards', q: '', col: '', typ: '', rar: '', set: '', st: '', sort: 'name', view: 'list' }, ls.get('kolset', {}), { q: '' });
const saveKF = () => ls.set('kolset', KF);
const RAR = [['common', 'Common'], ['uncommon', 'Uncommon'], ['rare', 'Rare'], ['mythic', 'Mythic']];
const KTYPE = [['Creature', 'Kreaturen'], ['Planeswalker', 'Planeswalker'], ['Battle', 'Schlachten'], ['Instant', 'Spontanzauber'], ['Sorcery', 'Hexereien'], ['Enchantment', 'Verzauberungen'], ['Artifact', 'Artefakte'], ['Land', 'Länder']];
const typeOf = c => { const t = (c?.t || '').split(' // ')[0]; return t.includes('Land') ? 'Land' : (KTYPE.find(([k]) => t.includes(k)) || ['?'])[0]; };
const KSORT = [['name', 'Name'], ['mana', 'Manakosten'], ['price', 'Preis'], ['new', 'Zuletzt dazu'], ['q', 'Anzahl']];
const PAGE = 60; // so viele Zeilen auf einmal, der Rest folgt beim Scrollen
const deckById = id => K.decks.find(d => d.id === id);
const frontName = n => n.split(' // ')[0];

// ---- Karten nach Namen zusammengefasst, gefiltert, sortiert
function kolList() {
  const q = plain(KF.q), out = [];
  for (const [n, items] of byName()) {
    const c = C[items[0].sid] || N[n], fr = sum(items, free);
    if (q && !plain(n).includes(q) && !plain(c?.t || '').includes(q) && !plain(c?.o || '').includes(q)) continue;
    if (KF.col && !(KF.col === 'K' ? c && !c.ci : c?.ci.includes(KF.col))) continue;
    if (KF.typ && typeOf(c) !== KF.typ) continue;
    if (KF.rar && !items.some(i => (C[i.sid] || {}).r === KF.rar)) continue;
    if (KF.set && !items.some(i => i.set === KF.set)) continue;
    if (KF.st === 'free' ? !fr : KF.st === 'deck' ? fr === sum(items, i => i.q) : false) continue;
    out.push({ n, items, c, q: sum(items, i => i.q), fr });
  }
  const by = { name: () => 0, mana: (a, b) => (a.c?.v ?? 99) - (b.c?.v ?? 99), price: (a, b) => Math.max(...b.items.map(priceOf)) - Math.max(...a.items.map(priceOf)), new: (a, b) => Math.max(...b.items.map(i => i.at)) - Math.max(...a.items.map(i => i.at)), q: (a, b) => b.q - a.q }[KF.sort];
  return out.sort((a, b) => by(a, b) || a.n.localeCompare(b.n));
}
// Regeltext: {T}, {G} … als Mana-Symbole
const rules = o => esc(o).replace(/\{([^}]{1,5})\}/g, (_, x) => `<i class="ms ms-cost ms-${{ T: 'tap', Q: 'untap' }[x] || x.toLowerCase().replaceAll('/', '')}" role="img" aria-label="${x}"></i>`);
const homes = l => { const d = [...new Set(l.flatMap(i => Object.keys(i.in || {})))]; return d.length > 1 ? d.length + ' Decks' : deckById(d[0])?.name || 'Deck'; };
const thumb = sid => sid ? `<span class="th"><img src="${cardImg(sid, 'small')}" alt="" loading="lazy" onerror="this.remove()"></span>` : '<span class="th"></span>';
const setIc = (s, r = '') => `<i class="ss ss-${esc(s)} r-${esc(r)}" aria-hidden="true"></i>`;
const foilTx = f => f === 'foil' ? ' · Foil' : f === 'etched' ? ' · Etched' : '';
function kolRow({ n, items, c, q, fr }) {
  const i = items[0], pr = Math.max(...items.map(priceOf)), more = new Set(items.map(x => x.sid)).size - 1;
  if (KF.view === 'grid') return `<button class="tile kt" data-a="kcard" data-n="${esc(n)}" aria-label="${esc(n)}, ${q} vorhanden"><img src="${cardImg(i.sid)}" alt="" loading="lazy">${q > 1 ? `<span class="mk nr">${q}</span>` : ''}${KF.sort === 'price' && pr ? `<span class="mk eur">${euro(pr)}</span>` : ''}</button>`;
  return `<button class="row kc" data-a="kcard" data-n="${esc(n)}">${thumb(i.sid)}<span class="t"><em>${esc(frontName(n))}</em><small>${fr < q ? `${fr ? fr + ' frei · ' : ''}in ${esc(homes(items))} · ` : ''}${setIc(i.set, c?.r)} ${esc(i.set.toUpperCase())} ${esc(i.no)}${foilTx(i.foil)}${more ? ` · +${more}` : ''}</small></span><span class="r"><span class="mp">${c ? mana(c.m) : ''}${pr ? `<span class="pr">${euro(pr)}</span>` : ''}</span><b class="qty">${KF.st === 'free' ? fr : KF.st === 'deck' ? q - fr : q}</b></span></button>`;
}
const chipsOf = () => [KF.col && ['col', CN[KF.col] === 'Grau' ? 'Farblos' : CN[KF.col]], KF.typ && ['typ', KTYPE.find(t => t[0] === KF.typ)?.[1]], KF.rar && ['rar', RAR.find(t => t[0] === KF.rar)?.[1]], KF.set && ['set', KF.set.toUpperCase()]].filter(Boolean);
let kolNow = []; // aktuelles Ergebnis, zum Nachladen beim Scrollen
function kolBody() {
  kolNow = kolList(); const lim = top_().lim || PAGE, f = chipsOf();
  if (!kolNow.length) return empty('search', 'Nichts gefunden', KF.q ? 'Nicht in deiner Sammlung. Du kannst in allen Magic-Karten suchen.' : 'Kein Treffer mit diesen Filtern.', KF.q ? btn('In allen Karten suchen', 'kfind', { d: { q: KF.q }, art: 'sec' }) : btn('Filter entfernen', 'kclear', { art: 'sec' }));
  const head = f.length || KF.q ? `<p class="gf lead">${kolNow.length} ${kolNow.length === 1 ? 'Treffer' : 'Treffer'}</p>` : '';
  return `${head}<div id="klist" class="${KF.view === 'grid' ? 'grid g3' : 'list'}">${kolNow.slice(0, lim).map(kolRow).join('')}</div>`;
}
V.kol = () => {
  const n = sum(K.items, i => i.q), decks = KF.seg === 'decks', f = chipsOf();
  if (kState !== 'ok') return { title: 'Sammlung', html: kState === 'wait' ? '<p class="sub" role="status">Sammlung wird geladen …</p>' : empty('album', 'Sammlung nicht lesbar', 'Der Speicher antwortet gerade nicht. Deine Karten sind nicht gelöscht. Öffne die App noch einmal.', btn('Neu laden', 'reload', { art: 'sec' })) };
  const right = `<button data-a="scan" aria-label="Karten scannen">${ic('scan')}</button><button data-a="${decks ? 'dnew' : 'kadd'}" aria-label="${decks ? 'Neues Deck' : 'Karten hinzufügen'}">${ic('plus')}</button>`;
  const head = `${seg('kseg', KF.seg, [['cards', 'Karten'], ['decks', 'Decks'], ['buy', 'Kaufliste']], '', 'Bereich')}`;
  if (KF.seg === 'buy') return { title: 'Sammlung', right, html: head + buyPage() };
  if (decks) return { title: 'Sammlung', right, html: head + deckList() };
  if (!n) return { title: 'Sammlung', right, html: head + empty('album', 'Noch keine Karten', 'Hol deine Sammlung aus ManaBox oder scanne die ersten Karten.', `<label class="btn">ManaBox-Datei wählen<input type="file" data-csv accept=".csv,text/csv,text/plain" hidden></label>${btn('Karten scannen', 'scan', { art: 'sec' })}`) };
  const load = filling ? `<div class="notice" role="status"><span><b>Kartendaten laden</b>${filling.n} von ${filling.of}${bar(filling.n / filling.of * 100)}</span></div>` : '';
  return { title: 'Sammlung', right, html: `${head}${worthHead()}
  <div class="findrow">${searchField('kq', 'kq', KF.q, 'Name, Typ oder Text')}<button class="fbtn${f.length ? ' on' : ''}" data-a="kfilter" aria-label="Filter und Sortierung${f.length ? `, ${f.length} aktiv` : ''}">${ic('filter')}${f.length ? `<b>${f.length}</b>` : ''}</button></div>
  <div class="chips st3">${[['', 'Alle', n], ['free', 'Frei', sum(K.items, free)], ['deck', 'In Decks', sum(K.items, used)]].map(([k, l, q]) => `<button class="chip ${KF.st === k ? 'on' : ''}" aria-pressed="${KF.st === k}" data-a="kst" data-k="${k}">${l}<small>${q.toLocaleString('de')}</small></button>`).join('')}</div>
  ${f.length ? `<div class="chips act">${f.map(([k, l]) => `<button class="chip on" data-a="kunset" data-k="${k}" aria-label="Filter ${esc(l)} entfernen">${esc(l)}<span aria-hidden="true">×</span></button>`).join('')}</div>` : ''}${load}<div id="kbody">${kolBody()}</div>` };
};
V.kol.more = () => { // von core.js gerufen, wenn das Seitenende naht: nur anhängen, nichts neu zeichnen
  const t = top_(), lim = t.lim || PAGE, l = $('#klist'); if (KF.seg !== 'cards' || !l || lim >= kolNow.length) return;
  t.lim = lim + PAGE; l.insertAdjacentHTML('beforeend', kolNow.slice(lim, t.lim).map(kolRow).join(''));
};
const kolTop = () => { top_().lim = 0; };
A.reload = () => location.reload();
A.kseg = d => { KF.seg = d.k; saveKF(); kolTop(); refresh(); };
let kqT; I.kq = v => { KF.q = v; clearTimeout(kqT); kqT = setTimeout(() => { kolTop(); const b = $('#kbody'); if (b) b.innerHTML = kolBody(); }, 120); };
A.kunset = d => { KF[d.k] = ''; saveKF(); kolTop(); refresh(); };
A.kst = d => { KF.st = d.k; saveKF(); kolTop(); refresh(); };
A.kclear = () => { KF.col = KF.typ = KF.rar = KF.set = KF.st = ''; saveKF(); kolTop(); refresh(); };
A.kset = d => { KF[d.f] = !['sort', 'view'].includes(d.f) && KF[d.f] === d.k ? '' : d.k; saveKF(); kolTop(); refresh(); };
A.kfilter = () => sheet('Filter', () => {
  const pick = (f, opts) => `<div class="chips">${opts.map(([k, l]) => `<button class="chip ${KF[f] === k ? 'on' : ''}" aria-pressed="${KF[f] === k}" data-a="kset" data-f="${f}" data-k="${k}">${l}</button>`).join('')}</div>`;
  const sets = [...new Map(K.items.map(i => [i.set, C[i.sid]?.sn || i.set.toUpperCase()]))].sort((a, b) => a[1].localeCompare(b[1]));
  return `${gh('Sortieren nach', '', 1)}${pick('sort', KSORT)}${gh('Ansicht', '', 1)}${seg('kset', KF.view, [['list', 'Liste'], ['grid', 'Bilder']], 'data-f="view"', 'Ansicht')}
  ${gh('Farbe', '', 1)}${manaPick('kset', c => KF.col === c, CK, 'data-f="col"')}
  ${gh('Kartentyp', '', 1)}${pick('typ', KTYPE)}${gh('Seltenheit', '', 1)}${pick('rar', RAR)}
  ${gh('Set', '', 1)}${list(row({ a: 'ksets', text: KF.set ? esc(sets.find(s => s[0] === KF.set)?.[1] || KF.set) : 'Alle Sets', end: sets.length, nav: 1 }))}
  ${chipsOf().length ? btns(btn('Alle Filter entfernen', 'kclear', { art: 'sec' })) : ''}`;
});
A.ksets = () => sheet('Set', () => list([['', 'Alle Sets'], ...[...new Map(K.items.map(i => [i.set, C[i.sid]?.sn || i.set.toUpperCase()]))].sort((a, b) => a[1].localeCompare(b[1]))].map(([k, l]) => row({ a: 'ksetpick', d: { k }, text: `${k ? setIc(k) + ' ' : ''}${esc(l)}`, end: KF.set === k ? ic('check', 22) : '' }))), { sub: true });
A.ksetpick = d => { KF.set = d.k; saveKF(); kolTop(); A.shback(); refresh(); };

// ---- Zustand einer Karte, überall gleich: frei, in Deck X, fehlt
function where(n) { // „4 vorhanden · 2 in Elfen · 2 frei“
  const q = ownQ(n); if (!q) return 'Nicht in deiner Sammlung';
  const d = K.decks.map(x => [x, inDeckQ(n, x.id)]).filter(x => x[1]), f = freeQ(n);
  return [`${q} vorhanden`, ...d.map(([x, k]) => `${k} in ${esc(x.name)}`), f && d.length ? `${f} frei` : ''].filter(Boolean).join(' · ');
}
// Game Changer und gebannte Karten: in Commander-Decks am Namen und auf dem Bild, auf der Kartenseite immer. In der Sammlungsliste bewusst nicht
const FLAG = { ban: 'Gebannt in Commander', gc: 'Game Changer' };
const flagOf = n => isBan(n) ? 'ban' : isGC(n) ? 'gc' : '';
const flagIn = (d, n) => d?.fmt === 'commander' ? flagOf(n) : '';
const nameIn = (d, n) => { const f = flagIn(d, n); return f ? `<em class="g ${f}"><span>${esc(frontName(n))}</span>${ic(f, 16).replace('aria-hidden="true"', `role="img" aria-label="${FLAG[f]}"`)}</em>` : `<em>${esc(frontName(n))}</em>`; };
const flagMark = (d, n) => { const f = flagIn(d, n); return f ? `<span class="mk flag ${f}">${ic(f, 16)}</span>` : ''; };
const flagPill = n => { const f = flagOf(n); return f ? `<p class="flagp ${f}"><span>${ic(f, 16)}${FLAG[f]}</span></p>` : ''; };
A.kcard = d => go('kcard', { n: d.n, sid: d.id });
V.kcard = ({ n, sid }) => {
  const its = itemsOf(n), c = C[sid] || C[its[0]?.sid] || N[n], id = sid || its[0]?.sid || c?.id; if (!id) return { title: frontName(n), html: empty('album', 'Karte nicht geladen', 'Prüfe die Verbindung und versuche es noch einmal.') };
  const decks = K.decks.filter(d => d.list.some(x => x.n === n));
  const face_ = top_().back && c?.two ? 'back' : 'front';
  return { title: frontName(n), late: 380, html: `<div class="kimg">${cardPic(id, n, face_)}${c?.two ? `<button class="flip" data-a="kflip" aria-label="Karte umdrehen">${ic('again')}</button>` : ''}</div>
  <h2 class="kname">${esc(frontName(n))}</h2>${flagPill(n)}<p class="sub mid">${where(n)}</p>
  ${btns(btn('Einem Deck zuordnen', 'kassign', { d: { n } }))}
  ${its.length ? gh('Exemplare') + list(its.map(i => row({ a: 'kedit', d: { id: i.id }, text: `${setIc(i.set, C[i.sid]?.r)} ${esc(C[i.sid]?.sn || i.set.toUpperCase())}`, sub: [`Nr. ${esc(i.no)}`, i.foil ? foilTx(i.foil).slice(3) : '', esc(i.lang.toUpperCase()), i.cond, i.bin && esc(i.bin)].filter(Boolean).join(' · '), end: `<span class="vv"><b>×${i.q}</b>${priceOf(i) ? `<span class="gain">${euro(priceOf(i) * i.q)}</span>` : ''}</span>`, nav: 1 })), row({ a: 'kmore', d: { n }, icon: 'plus', text: 'Exemplar hinzufügen' })) : btns(btn('Zur Sammlung hinzufügen', 'kmore', { d: { n }, art: 'sec', icon: 'plus' }))}
  ${list(`<div class="row"><span class="t">Auf der Kaufliste<small>Zusätzlich zu dem, was Decks brauchen</small></span>${stepper(wants()[n]?.q || 0, 'bwant', { n, id })}</div>`)}
  ${decks.length ? gh('In Decks') + list(decks.map(d => row({ a: 'dopenk', d: { id: d.id }, text: esc(d.name), sub: d.built ? `${inDeckQ(n, d.id)} von ${sum(d.list.filter(x => x.n === n), x => x.q)} im Deck` : 'Geplant', nav: 1 }))) : ''}
  ${c ? priceBox(c) + gh('Karte') + list(`<div class="row"><span class="t">Typ</span><span class="r wrap">${esc(c.t)}</span></div>`, c.m && `<div class="row"><span class="t">Manakosten</span>${mana(c.m)}</div>`, `<a class="row" target="_blank" rel="noopener" href="https://scryfall.com/card/${esc(c.s)}/${encodeURIComponent(c.no)}"><span class="t">Auf Scryfall ansehen</span>${chev}</a>`) + (c.o ? `<p class="gf oracle">${rules(c.o)}</p>` : '') : ''}` };
};
A.kflip = () => { top_().back = !top_().back; refresh(); };
// Kartenbild mit Name als Platzhalter, solange es lädt oder kein Netz da ist
const cardPic = (id, n, side = 'front') => `<span class="cardimg"><span>${esc(frontName(n))}</span><img src="${cardImg(id, 'normal', side)}" alt="${esc(n)}" onerror="this.remove()"></span>`;

// ---- Exemplar bearbeiten
const LANGS = ['en', 'de', 'fr', 'it', 'es', 'ja'];
A.kedit = ({ id }) => {
  const get = () => K.items.find(i => i.id === id);
  sheet(() => frontName(get()?.n || ''), () => {
    const i = get(); if (!i) return ''; const u = used(i), L_ = LANGS.includes(i.lang) ? LANGS : [i.lang, ...LANGS.slice(0, 5)];
    return `<p class="sub mid">${setIc(i.set)} ${esc(C[i.sid]?.sn || i.set.toUpperCase())} · Nr. ${esc(i.no)}</p>
    ${list(`<div class="row"><span class="t">Anzahl${u ? `<small>${u} davon in Decks</small>` : ''}</span>${stepper(i.q, 'kq_', { id }, { min: Math.max(1, u) })}</div>`,
      `<div class="segrow">${seg('kprop', i.foil, [['', 'Normal'], ['foil', 'Foil'], ['etched', 'Etched']], `data-id="${id}" data-f="foil"`, 'Ausführung')}</div>`,
      segrow('Zustand', seg('kprop', i.cond, ['M', 'NM', 'EX', 'GD', 'LP', 'PL', 'PO'].map(x => [x, x]), `data-id="${id}" data-f="cond"`, 'Zustand')),
      segrow('Sprache', seg('kprop', i.lang, L_.map(x => [x, x.toUpperCase()]), `data-id="${id}" data-f="lang"`, 'Sprache')),
      `<label class="row"><span class="t">Ordner</span><input type="text" class="rt" id="kbin" data-i="kbin" data-id="${id}" value="${esc(i.bin)}" placeholder="z. B. Tauschordner" maxlength="40"></label>`,
      `<label class="row"><span class="t">Kaufpreis<small>Je Karte in Euro</small></span><input type="text" inputmode="decimal" class="rt" id="kbuy" data-i="kbuy" data-id="${id}" value="${i.buy ? i.buy.toLocaleString('de', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) : ''}" placeholder="unbekannt" maxlength="9"></label>`,
      priceOf(i) && `<div class="row"><span class="t">Wert</span><span class="r"><span class="vv"><b>${euro(priceOf(i) * i.q)}</b>${gainTx(val(x => x.q, [i]))}</span></span></div>`)}
    ${btns(btn('Exemplar entfernen', 'kdel', { d: { id }, art: 'danger', icon: 'trash' }))}`;
  });
};
const stepper = (q, a, d, { min = 0, max = 9999 } = {}) => `<span class="stepper"><button data-a="${a}"${attrs({ ...d, d: -1 })} ${q <= min ? 'disabled' : ''} aria-label="Weniger">−</button><b>${q}</b><button data-a="${a}"${attrs({ ...d, d: 1 })} ${q >= max ? 'disabled' : ''} aria-label="Mehr">+</button></span>`;
const editItem = (id, f) => { const i = K.items.find(x => x.id === id); if (i) { f(i); saveK(); refresh(); } };
A.kq_ = d => editItem(d.id, i => { i.q = Math.max(1, used(i), i.q + +d.d); });
A.kprop = d => editItem(d.id, i => { i[d.f] = d.k; });
I.kbin = (v, d) => { const i = K.items.find(x => x.id === d.id); if (i) { i.bin = v; saveK(); } };
I.kbuy = (v, d) => { const i = K.items.find(x => x.id === d.id), n = parseFloat(v.replace(',', '.')); if (i) { if (n > 0) i.buy = n; else delete i.buy; saveK(); } };
A.kdel = ({ id }) => { const i = K.items.find(x => x.id === id), u = used(i); ask('Exemplar entfernen?', `${i.q}× ${frontName(i.n)} ${u ? `wird gelöscht und fehlt dann in ${u === 1 ? 'einem Deck' : 'Decks'}.` : 'wird aus der Sammlung gelöscht.'}`, 'Entfernen', () => { K.items = K.items.filter(x => x.id !== id); saveK(); refresh(); }); };
function addItem(sid, q = 1, o = {}) { // gleiche Ausgabe im gleichen Zustand zusammenlegen
  const c = C[sid]; if (!c) return null; const { buy = eurOf(c, o.foil), ...p } = o, n = { foil: '', lang: 'en', cond: 'NM', bin: '', ...p };
  const same = K.items.find(i => i.sid === sid && ['foil', 'lang', 'cond', 'bin'].every(k => i[k] === n[k]));
  if (same) { mixBuy(same, q, buy); same.q += q; same.at = Date.now(); saveK(); return same; }
  const i = { id: uid(), sid, n: c.n, set: c.s, no: c.no, q, at: Date.now(), ...(buy && { buy }), in: {}, ...n }; K.items.push(i); saveK(); saveC(); return i;
}
// Ausgabe wählen: Liste aller Drucke. done(sid) läuft nach der Wahl
let printPick = null;
function choosePrint(n, done, sub) {
  let ids = null, err = ''; printPick = done;
  sheet('Welche Ausgabe?', () => ids ? list(ids.map(id => { const c = C[id]; return `<button class="row kc" data-a="kprint" data-id="${id}">${thumb(id)}<span class="t"><em>${esc(c.sn)}</em><small>${setIc(c.s, c.r)} ${esc(c.s.toUpperCase())} ${esc(c.no)}</small></span><span class="r">${eurOf(c) ? euro(eurOf(c)) : ''}</span></button>`; })) : err ? empty('search', 'Gerade nicht erreichbar', err) : '<p class="sub mid" role="status">Ausgaben werden geladen …</p>', { cancel: true, sub });
  printsOf(n).then(l => { ids = l; }, () => { err = 'Prüfe die Verbindung und versuche es gleich noch einmal.'; }).then(() => { if (sheetOpen() && printPick === done) drawSheet(); });
}
A.kprint = d => { const f = printPick; closeSheet(); f(d.id); };
A.kmore = ({ n }) => choosePrint(n, sid => { const i = addItem(sid); if (!i) return; refresh(); toast(`${frontName(i.n)} hinzugefügt`); A.kedit({ id: i.id }); });

// ---- Hinzufügen und Import
A.kadd = () => sheet('Karten hinzufügen', () => `${list(row({ a: 'scan', icon: 'scan', text: 'Karten scannen', sub: 'Mit der Kamera', nav: 1 }), row({ a: 'kfind', icon: 'search', text: 'Karte suchen', sub: 'In allen Magic-Karten', nav: 1 }))}
  ${gh('ManaBox')}${list(`<label class="row">${ic('open', 22)}<span class="t">CSV-Datei importieren<small>In ManaBox: Sammlung, „…“, Exportieren</small></span><input type="file" data-csv accept=".csv,text/csv,text/plain" hidden></label>`, row({ a: 'kexport', icon: 'save', text: 'Als CSV sichern', sub: 'Passt auch wieder in ManaBox', off: !K.items.length }), undoK && row({ a: 'kundo', icon: 'undo', text: 'Letzten Import zurücknehmen' }), row({ a: 'settings', icon: 'gear', text: 'Einstellungen und Sicherung', nav: 1 }))}`, { cancel: true });
document.addEventListener('change', async e => { if (!e.target.matches('[data-csv]') || !e.target.files[0]) return; const t = await e.target.files[0].text().catch(() => ''); e.target.value = ''; previewImport(readManaBox(t)); });
let imp = null; // offener Import: { items, decks, mode }
function previewImport(r) {
  if (!r) return toast('Das ist keine ManaBox-Datei. Exportiere die Sammlung dort als CSV.', 4000);
  const had = K.items.length > 0, k = i => [i.sid, i.foil, i.lang, i.cond].join(), count = l => l.reduce((m, i) => m.set(k(i), (m.get(k(i)) || 0) + i.q), new Map()), a = count(K.items), b = count(r.items); let plus = 0, less = 0;
  for (const [x, q] of b) plus += Math.max(0, q - (a.get(x) || 0)); for (const [x, q] of a) less += Math.max(0, q - (b.get(x) || 0));
  imp = { ...r, mode: 'new', pick: {} }; const n = sum(r.items, i => i.q);
  sheet('Import prüfen', () => `${list(`<div class="row"><span class="t">Karten in der Datei</span><span class="r">${n}</span></div>`, had && `<div class="row"><span class="t">${imp.mode === 'new' ? 'Kommen dazu' : 'Werden dazugelegt'}</span><span class="r">${(x => x ? '+' + x : 'keine')(imp.mode === 'new' ? plus : n)}</span></div>`, had && imp.mode === 'new' && `<div class="row"><span class="t">Fallen weg</span><span class="r">${less ? '−' + less : 'keine'}</span></div>`, r.bad && `<div class="row"><span class="t">Nicht erkannt<small>Zeilen ohne Kartennummer oder Anzahl</small></span><span class="r">${r.bad}</span></div>`)}
  ${had ? `${gh('Bisherige Sammlung')}${seg('kimode', imp.mode, [['new', 'Abgleichen'], ['add', 'Dazulegen']], '', 'Bisherige Sammlung')}<p class="gf">${imp.mode === 'new' ? 'Danach hast du genau die Karten aus der Datei. Decks, die du nur hier angelegt hast, bleiben.' : 'Alles aus der Datei kommt zusätzlich in die Sammlung.'}</p>` : ''}
  ${r.decks.length ? gh('Decks aus der Datei', r.decks.length) + list(r.decks.map(n => { const st = deckState(r.items, n), q = sum(r.items.filter(i => i.deck === n), i => i.q), d = deckFor(n);
    if (st === 'app') return `<div class="segrow"><span>${esc(d.name)}<small> · in der App geändert</small></span>${seg('kipick', imp.pick[n] ? 'file' : 'app', [['app', 'App behalten'], ['file', 'Datei nehmen']], `data-n="${esc(n)}"`, d.name)}</div>`;
    return `<div class="row"><span class="t">${esc(d?.name || n)}<small>${{ neu: 'Neu', gleich: 'Unverändert', datei: 'Wird aktualisiert' }[st]}</small></span><span class="r">${q} Karten</span></div>`; })) : ''}`, { cancel: true, ok: { text: 'Übernehmen', a: 'kimport' } });
}
A.kipick = d => { imp.pick[d.n] = d.k === 'file'; drawSheet(); };
A.kimode = d => { imp.mode = d.k; drawSheet(); };
let undoK = null; // Stand vor dem letzten Import, einen Tag lang
A.kimport = () => { undoK = JSON.stringify(K); dbSet('undo', { at: Date.now(), k: undoK }); navigator.storage?.persist?.(); takeImport(imp, imp.mode === 'new', imp.pick); const n = sum(imp.items, i => i.q); imp = null; KF.seg = 'cards'; closeSheet(); kolTop(); refresh(); toast(`${n} Karten übernommen`); };
A.kundo = () => ask('Import zurücknehmen?', 'Sammlung und Decks sind danach wieder wie vor dem Import. Was du seitdem geändert hast, geht verloren.', 'Zurücknehmen', () => { closeSheet(); K = JSON.parse(undoK); undoK = null; dbSet('undo', null); saveK(); refresh(); });
A.kexport = async () => {
  closeSheet(); const q = x => /[",\n]/.test(x) ? `"${String(x).replace(/"/g, '""')}"` : x, cond = Object.fromEntries(Object.entries(LAGE).map(([a, b]) => [b, a])), out = [['Binder Name', 'Binder Type', 'Name', 'Set code', 'Set name', 'Collector number', 'Foil', 'Rarity', 'Quantity', 'Scryfall ID', 'Condition', 'Language', 'Purchase price', 'Purchase price currency', 'Added']];
  for (const i of K.items) { const c = C[i.sid], put = (name, type, n) => n > 0 && out.push([name, type, i.n, i.set.toUpperCase(), c?.sn || '', i.no, i.foil || 'normal', c?.r || '', n, i.sid, cond[i.cond] || 'near_mint', i.lang, i.buy ? i.buy.toFixed(2) : '', i.buy ? 'EUR' : '', new Date(i.at).toISOString()]); for (const d in i.in) put(deckById(d)?.name || 'Deck', 'deck', i.in[d]); put(i.bin || 'Sammlung', 'binder', free(i)); }
  await shareFile(new File([out.map(r => r.map(q).join(',')).join('\n')], 'MTG-Sammlung.csv', { type: 'text/csv' }));
};
