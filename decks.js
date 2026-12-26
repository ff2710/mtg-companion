/* Decks: planen, zusammenstellen, prüfen.
   Deck { id, name, fmt, list: [{ n Name, sid Ausgabe, q Anzahl, b Bereich }], built, cover, at }
   built = false  geplant: belegt keine Karten
   built = true   zusammengestellt: seine Karten stecken im Deck (Exemplar.in[deckId]) und sind nicht mehr frei
   Jede Karte hat überall genau einen von drei Zuständen: frei, in Deck X, fehlt. */
const ZONES = [['cmd', 'Commander'], ['main', 'Hauptdeck'], ['side', 'Sideboard'], ['maybe', 'Vielleicht']];
const fmtName = f => (FMT.find(x => x[0] === f) || FMT.at(-1))[1];
const isBasic = c => /^Basic /.test(c?.t || '');
const lineCard = l => C[l.sid] || N[l.n];
const inDeckLines = d => d.list.filter(l => l.b !== 'maybe');
const deckQ = d => sum(d.list.filter(l => l.b === 'main' || l.b === 'cmd'), l => l.q);
const need = (d, n) => sum(d.list.filter(l => l.n === n && l.b !== 'maybe'), l => l.q);
const have = (d, n) => Math.min(need(d, n), inDeckQ(n, d.id) + freeQ(n)); // so viele sind da: im Deck oder frei
const deckNames = d => [...new Set(inDeckLines(d).map(l => l.n))];
const missing = d => deckNames(d).map(n => ({ n, q: need(d, n) - have(d, n), l: d.list.find(l => l.n === n) })).filter(x => x.q > 0);
const deckCol = d => { const s = new Set(inDeckLines(d).flatMap(l => [...(lineCard(l)?.ci || '')])); return [...'WUBRG'].filter(c => s.has(c)).join(''); };
const cmdOf = d => d.list.filter(l => l.b === 'cmd');
const cmdCol = d => new Set(cmdOf(d).flatMap(l => [...(lineCard(l)?.ci || '')]));
const coverOf = d => d.cover || cmdOf(d)[0]?.sid || (d.list.find(l => { const c = lineCard(l); return c && !c.t.includes('Land') && 'rm'.includes(c.r[0]); }) || d.list[0])?.sid;
const artOf = id => id ? cardImg(id, 'art_crop') : '';
const saveDecks = () => { saveK(); refresh(); };

// Bestand eines Decks an seine Liste angleichen: Fehlendes aus freien Karten holen, Überzähliges freigeben
function syncDeck(d, nurFrei) {
  const names = new Set([...d.list.map(l => l.n), ...K.items.filter(i => i.in?.[d.id]).map(i => i.n)]);
  for (const n of names) { const x = (d.built ? need(d, n) : 0) - inDeckQ(n, d.id); if (x > 0) { if (!nurFrei) place(d.id, n, x); } else if (x < 0) unplace(d.id, n, -x); }
}
function setLine(d, n, sid, q, b = 'main') {
  const l = d.list.find(x => x.n === n && x.b === b);
  if (l) { l.q = q; if (q < 1) d.list.splice(d.list.indexOf(l), 1); } else if (q > 0) d.list.push({ n, sid, q, b });
  syncDeck(d);
}
// Frisch importierte Decks: Commander und Format aus Größe und Namen ableiten
function guessDeck(d) {
  if (!d.fresh || !d.list.every(lineCard)) return; delete d.fresh;
  const single = d.list.every(l => l.q === 1 || isBasic(lineCard(l))); if (!single || deckQ(d) < 80) return saveK();
  d.fmt = 'commander'; const col = deckCol(d), words = plain(d.name).split(' ').filter(w => w.length > 3);
  const l = d.list.filter(l => { const c = lineCard(l); return /Legendary/.test(c.t) && /Creature/.test(c.t) && [...col].every(x => c.ci.includes(x)); }).map(l => [l, words.filter(w => plain(l.n).split(' ').includes(w)).length]).sort((a, b) => b[1] - a[1]);
  if (l[0] && (l[0][1] || l.length === 1)) l[0][0].b = 'cmd'; saveK();
}

// ---- Regeln des Formats
function issues(d) {
  if (d.fmt === 'free' || !d.list.length) return []; const out = [], k = FMT.findIndex(f => f[0] === d.fmt), q = deckQ(d), cmd = d.fmt === 'commander', max = cmd ? 1 : 4;
  if (cmd && !cmdOf(d).length) out.push(['Kein Commander', 'Tippe eine legendäre Kreatur an und mach sie zum Commander.']);
  if (cmd && q > 100) out.push(['Zu viele Karten', `${q - 100} zu viel`]); // zu wenige zeigt schon „91 von 100“
  const names = deckNames(d), card_ = n => lineCard(d.list.find(l => l.n === n)), show = l => l.slice(0, 3).map(n => esc(frontName(n))).join(', ') + (l.length > 3 ? ` und ${l.length - 3} weitere` : '');
  const many = names.filter(n => need(d, n) > max && !isBasic(card_(n)) && !/A deck can have/.test(card_(n)?.o || '')); if (many.length) out.push([`Öfter als ${max}×`, show(many)]);
  const ban = names.filter(n => { const x = card_(n)?.l?.[k] || 'j'; return cmd && GC ? GC.b.has(n) || x === 'n' : 'nb'.includes(x); }); // für Commander gilt die frische Liste
  if (ban.length) out.push([`Nicht erlaubt in ${fmtName(d.fmt)}`, show(ban)]);
  if (cmd && cmdOf(d).length) { const cc = cmdCol(d), off = names.filter(n => [...(card_(n)?.ci || '')].some(c => !cc.has(c))); if (off.length) out.push(['Falsche Farben', show(off)]); }
  if (!cmd && sum(d.list.filter(l => l.b === 'side'), l => l.q) > 15) out.push(['Sideboard zu groß', 'Höchstens 15 Karten.']);
  return out;
}

// ---- Aufgabe einer Karte im Deck: aus dem Regeltext geschätzt, von Hand änderbar (l.role)
const ROLES = [['ramp', 'Mana'], ['draw', 'Karten ziehen'], ['kill', 'Entfernen'], ['wipe', 'Alles räumen'], ['guard', 'Schützen'], ['tutor', 'Suchen'], ['plan', 'Spielplan'], ['land', 'Länder']];
function roleOf(l) {
  if (l.role) return l.role; const c = lineCard(l); if (!c) return 'plan'; const o = c.o.toLowerCase(); if (typeOf(c) === 'Land') return 'land';
  if (/(destroy|exile) all|deals? \S+ damage to each creature|all creatures get -/.test(o)) return 'wipe';
  if (/search your library for [^.]*\bland/.test(o) || (/\{t\}[^.]*: add /.test(o) && c.v < 5) || /create [^.]*treasure/.test(o)) return 'ramp';
  if (/(destroy|exile|counter) target|deals? \S+ damage to (any target|target)|return target [^.]* to (its|their) owner/.test(o)) return 'kill';
  if (/search your library for/.test(o)) return 'tutor'; if (/draws? (a|two|three|four|x|that many) cards?/.test(o)) return 'draw';
  if (/(you control|target creature)[^.]*(hexproof|indestructible|protection from)/.test(o)) return 'guard'; return 'plan';
}
// ---- Ordnen wie in Moxfield: Gruppe, Reihenfolge, Liste oder Bilder. Gilt für alle Decks
const DV = Object.assign({ group: 'type', sort: 'mana', view: 'list' }, ls.get('deckview', {}));
const DGROUP = [['type', 'Typ'], ['mana', 'Manakosten'], ['color', 'Farbe'], ['role', 'Aufgabe'], ['state', 'Zustand']], DSORT = [['mana', 'Manakosten'], ['name', 'Name'], ['price', 'Preis']];
function groupsOf(d, l) { // -> [[Titel, Zeilen]]
  const g = { type: [x => typeOf(lineCard(x)), [...KTYPE, ['?', 'Weitere']]], mana: [x => typeOf(lineCard(x)) === 'Land' ? 'L' : Math.min(7, lineCard(x)?.v || 0), [...Array.from({ length: 8 }, (_, i) => [i, i === 7 ? '7 und mehr' : `${i} Mana`]), ['L', 'Länder']]], color: [x => { const c = lineCard(x)?.ci || ''; return c.length > 1 ? 'M' : c || 'K'; }, [...Object.entries(COL), ['M', 'Mehrfarbig'], ['K', 'Farblos']]], role: [roleOf, ROLES], state: [x => lineState(d, x)[0], [['minus', 'Fehlt'], ['mix', 'In anderem Deck'], ['album', 'Frei'], ['check', 'Im Deck']]] }[DV.group];
  return g[1].map(([k, t]) => [t, l.filter(x => String(g[0](x)) === String(k))]).filter(x => x[1].length);
}
const lineSort = (a, b) => (DV.sort === 'price' ? lineP(b) - lineP(a) : DV.sort === 'mana' ? (lineCard(a)?.v || 0) - (lineCard(b)?.v || 0) : 0) || a.n.localeCompare(b.n);
A.dview = d => sheet('Ansicht', () => `${gh('Gruppieren nach', '', 1)}<div class="chips">${DGROUP.map(([k, l]) => `<button class="chip ${DV.group === k ? 'on' : ''}" aria-pressed="${DV.group === k}" data-a="dvset" data-f="group" data-k="${k}">${l}</button>`).join('')}</div>${gh('Sortieren nach', '', 1)}${seg('dvset', DV.sort, DSORT, 'data-f="sort"', 'Sortieren nach')}${gh('Darstellung', '', 1)}${seg('dvset', DV.view, [['list', 'Liste'], ['grid', 'Bilder'], ['pile', 'Stapel']], 'data-f="view"', 'Darstellung')}`);
A.dvset = d => { DV[d.f] = d.k; ls.set('deckview', DV); refresh(); };

// ---- Zahlen zum Deck
A.dstat = d => go('dstat', { id: d.id });
V.dstat = ({ id }) => {
  const d = deckById(id); if (!d) return V.deck({ id }); const l = d.list.filter(x => x.b === 'main' || x.b === 'cmd'), sp = l.filter(x => typeOf(lineCard(x)) !== 'Land'), nl = sum(l.filter(x => typeOf(lineCard(x)) === 'Land'), x => x.q), ns = sum(sp, x => x.q), n = deckQ(d) - sum(cmdOf(d), x => x.q);
  const pip = Object.fromEntries([...'WUBRG'].map(c => [c, sum(sp, x => (((lineCard(x)?.m || '').match(/\{[^}]+\}/g) || []).filter(m => m.includes(c)).length) * x.q)])), src = Object.fromEntries([...'WUBRG'].map(c => [c, sum(l.filter(x => lineCard(x)?.pm?.includes(c)), x => x.q)])), ps = sum(Object.values(pip), x => x) || 1, ms_ = Math.max(...Object.values(src), 1);
  const main = l.filter(x => x.b === 'main'), lands = sum(main.filter(x => typeOf(lineCard(x)) === 'Land'), x => x.q), p = k => { let r = 1; const lf = i => { let s = 0; for (let j = 2; j <= i; j++) s += Math.log(j); return s; }, ch = (a, b) => b > a || b < 0 ? -Infinity : lf(a) - lf(b) - lf(a - b); r = Math.exp(ch(lands, k) + ch(n - lands, 7 - k) - ch(n, 7)); return r || 0; }, good = p(2) + p(3) + p(4) + p(5);
  const role = ROLES.map(([k, t]) => [t, sum(l.filter(x => roleOf(x) === k), x => x.q)]).filter(x => x[1]), rr = (t, r, s) => `<div class="row"><span class="t">${t}${s ? `<small>${s}</small>` : ''}</span><span class="r">${r}</span></div>`;
  const cv = Array(7).fill(0); d.list.forEach(l => { const c = lineCard(l); if (c && l.b !== 'maybe' && l.b !== 'side' && typeOf(c) !== 'Land') cv[Math.min(6, c.v)] += l.q; }); const mx = Math.max(...cv, 1);
  const bad = issues(d), open = goalOf(d) - deckQ(d);
  return { title: 'Zahlen', html: `<p class="sub">${esc(d.name)}</p>${bad.length || open > 0 ? gh('Prüfen') + list(open > 0 && `<div class="row"><span class="t">Offene Plätze</span><span class="r">${open}</span></div>`, bad.map(([t, y]) => `<div class="row"><span class="t">${t}<small>${y}</small></span></div>`)) : ''}
  ${cv.some(Boolean) ? gh('Manakurve') + `<div class="list pad"><div class="curve" role="img" aria-label="Manakurve: ${cv.map((n, i) => `${n} für ${i === 6 ? '6 und mehr' : i}`).join(', ')}">${cv.map((n, i) => `<div>${n || ''}<i style="height:${n / mx * 44 + 1}px"></i>${i === 6 ? '6+' : i}</div>`).join('')}</div></div>` : ''}${gh('Deck')}${list(rr('Wert', euro(deckWorth(d)), 'Ø 7 Tage auf Cardmarket, mit Sideboard'), d.fmt === 'commander' && bracket(d), rr('Manakosten im Schnitt', ns ? (sum(sp, x => (lineCard(x)?.v || 0) * x.q) / ns).toLocaleString('de', { maximumFractionDigits: 2 }) : '–', 'Ohne Länder'), rr('Länder', nl), n >= 40 && rr('Starthand mit 2 bis 5 Ländern', Math.round(good * 100) + ' %', '7 Karten, ohne Mulligan'))}
  ${sum(Object.values(pip), x => x) ? gh('Farben') + `<div class="list pad colst">${[...'WUBRG'].filter(c => pip[c] || (src[c] && cmdCol(d).has(c))).map(c => `<div><span class="pip ${c}">${gl(c)}</span><span class="cb_"><small>Kosten ${Math.round(pip[c] / ps * 100)} %</small>${bar(pip[c] / ps * 100)}<small>${src[c]} ${src[c] === 1 ? 'Quelle' : 'Quellen'}</small>${bar(src[c] / ms_ * 100)}</span></div>`).join('')}</div>` : ''}
  ${gh('Aufgaben')}${list(role.map(([t, q]) => rr(t, q)))}<p class="gf">Die Aufgaben sind aus dem Regeltext geschätzt. Ändern kannst du sie, wenn du eine Karte im Deck antippst.</p>` };
};

// ---- Übersicht
const goalOf = d => d.fmt === 'commander' ? 100 : d.fmt === 'free' ? 0 : 60;
const deckSub = d => { const m = sum(missing(d), x => x.q), g = goalOf(d), o = g - deckQ(d), f = d.built ? 0 : sum(deckNames(d), n => Math.min(need(d, n), freeQ(n))); return [fmtName(d.fmt), g ? `${deckQ(d)} von ${g}` : `${deckQ(d)} ${deckQ(d) === 1 ? 'Karte' : 'Karten'}`, f && `${f} frei`, m ? m + (m === 1 ? ' fehlt' : ' fehlen') : o > 0 ? `${o} offen` : d.list.length && 'alle da'].filter(Boolean).join(' · '); };
const dots = col => `<span class="dots">${[...col].map(c => `<i class="ms ms-cost ms-${c.toLowerCase()}"></i>`).join('')}</span>`;
function deckList() {
  if (!K.decks.length) return empty('album', 'Noch keine Decks', 'Plane ein Deck aus deinen Karten oder füge eine fertige Liste ein.', btn('Deck planen', 'dnew'));
  const card_ = d => `<button class="dcard" data-a="deck" data-id="${d.id}"><img src="${artOf(coverOf(d))}" alt="" loading="lazy" onerror="this.remove()"><span><b>${esc(d.name)}</b><small>${deckSub(d)}</small></span><span class="dr">${(w => w ? `<b>${euro0(w)}</b>` : '')(deckWorth(d))}${dots(deckCol(d))}</span></button>`;
  const by = b => K.decks.filter(d => !!d.built === b).sort((a, b) => b.at - a.at), g = by(true), p = by(false);
  return readyBox() + (g.length ? gh('Zusammengestellt', g.length, 1) + g.map(card_).join('') : '') + (p.length ? gh('Geplant', p.length, 1) + p.map(card_).join('') : '');
}
A.deck = d => go('deck', { id: d.id });
A.dopenk = d => { KF.seg = 'decks'; go('deck', { id: d.id }); };

// ---- Ein Deck. Zustand je Karte als Symbol und Text
function lineState(d, l) {
  const n = l.n, q = l.q; if (l.b === 'maybe') return ['', where(n)]; if (!q) return ['', 'kommt aus dem Deck'];
  const i = inDeckQ(n, d.id), f = freeQ(n), w = need(d, n); if (d.built && i >= w) return ['check', 'im Deck']; if (i + f >= w) return ['album', 'frei'];
  const miss = w - i - f, other = K.decks.filter(x => x.id !== d.id && inDeckQ(n, x.id));
  return other.length ? ['mix', `in ${esc(other[0].name)}`] : ['minus', w > 1 ? `${miss} von ${w} fehlen` : 'fehlt'];
}
const lineRow = (d, l, edit) => { const c = lineCard(l), [i, t] = lineState(d, l); return edit
  ? `<div class="row kc${l.q ? '' : ' zero'}">${thumb(l.sid)}<span class="t">${nameIn(d, l.n)}<small class="st">${i ? ic(i, 14) : ''}${t}</small></span>${stepper(l.q, 'dq', { id: d.id, n: l.n, b: l.b })}</div>`
  : `<button class="row kc" data-a="dline" data-id="${d.id}" data-n="${esc(l.n)}" data-b="${l.b}">${thumb(l.sid)}<span class="t">${nameIn(d, l.n)}<small class="st">${i ? ic(i, 14) : ''}${t}</small></span><span class="r"><span class="mp">${c ? mana(c.m) : ''}${lineP(l) ? `<span class="pr">${euro(lineP(l))}</span>` : ''}</span><b class="qty">${l.q}</b></span></button>`; };
const lineTile = (d, l) => { const [i, t] = lineState(d, l); return `<button class="tile kt${i === 'minus' || i === 'mix' ? ' off' : ''}" data-a="dline" data-id="${d.id}" data-n="${esc(l.n)}" data-b="${l.b}" aria-label="${esc(frontName(l.n))}, ${l.q}, ${t}${(f => f && ', ' + FLAG[f])(flagIn(d, l.n))}">${flagMark(d, l.n)}<img src="${cardImg(l.sid)}" alt="" loading="lazy">${l.q > 1 ? `<span class="mk nr">${l.q}</span>` : ''}${i === 'minus' || i === 'mix' ? `<span class="mk st_">${ic(i, 14)}<span>${t}</span></span>` : DV.sort === 'price' && lineP(l) ? `<span class="mk eur">${euro(lineP(l))}</span>` : ''}</button>`; };
// Stapel wie in Moxfield: zwei Spalten, jede Gruppe kommt in die kürzere
const pileCols = p => { const h = [0, 0], c = ['', '']; for (const [n, x] of p) { const k = h[0] <= h[1] ? 0 : 1; h[k] += n; c[k] += x; } return `<div class="piles"><div>${c[0]}</div><div>${c[1]}</div></div>`; };
V.deck = ({ id }) => {
  const d = deckById(id); if (!d) return { title: 'Deck', html: empty('album', 'Deck gelöscht', 'Dieses Deck gibt es nicht mehr.') };
  if (!top_().edit && d.list.some(l => l.q < 1)) { d.list = d.list.filter(l => l.q > 0); saveK(); }
  const edit = top_().edit, q = deckQ(d), miss = missing(d), mq = sum(miss, x => x.q), hv = sum(deckNames(d), n => have(d, n)), bad = issues(d), goal = goalOf(d), side = sum(d.list.filter(l => l.b === 'side'), l => l.q);
  const pile = DV.view === 'pile' && !edit, grid = DV.view === 'grid' && !edit, piles = [], sec = (t, ls_) => pile ? (ls_.length && piles.push([1.9 + .27 * ls_.length, `<section>${gh(t, sum(ls_, l => l.q), 1)}<div class="pile">${ls_.sort(lineSort).map(l => lineTile(d, l)).join('')}</div></section>`]), '') : ls_.length ? gh(t, sum(ls_, l => l.q), grid) + (grid ? `<div class="grid g3">${ls_.sort(lineSort).map(l => lineTile(d, l)).join('')}</div>` : list(ls_.sort(lineSort).map(l => lineRow(d, l, edit)))) : '';
  const main = d.list.filter(l => l.b === 'main');
  return { title: d.name, late: 150, right: d.list.length && edit ? `<button data-a="dedit">Fertig</button>` : `<button data-a="dmenu" data-id="${id}" aria-label="Deck-Menü">${ic('more')}</button>`,
    html: `<div class="banner ${cls(deckCol(d))}">${coverOf(d) ? `<img src="${artOf(coverOf(d))}" alt="" onerror="this.remove()">` : ''}<div class="who"><span class="t"><b>${esc(d.name)}</b><small>${fmtName(d.fmt)} · ${d.built ? 'Zusammengestellt' : 'Geplant'}</small></span>${dots(deckCol(d))}</div></div>
    ${d.list.length ? `<p class="sub">${q}${goal ? ` von ${goal}` : ''}${side ? '' : ' Karten'}${side ? ` + ${side} Sideboard` : ''} · ${hv} vorhanden${mq ? ` · ${mq} ${mq === 1 ? 'fehlt' : 'fehlen'}` : ''}</p>${deckStrip(d)}` : ''}
    ${btns(btn('Karten hinzufügen', 'dadd', { d: { id }, icon: 'plus' }))}
    ${d.list.length ? list(!d.built && row({ a: 'dbuild', d: { id }, icon: 'album', text: 'Zusammenstellen', sub: `Legt ${hv} freie ${hv === 1 ? 'Karte' : 'Karten'} ins Deck`, off: !hv }),
      d.built && miss.some(x => freeQ(x.n)) && row({ a: 'dbuild', d: { id }, icon: 'album', text: 'Freie Karten nachlegen' }),
      mq && row({ a: 'dmiss', d: { id }, icon: 'list', text: `${mq} ${mq === 1 ? 'fehlende Karte' : 'fehlende Karten'}`, end: (x => x ? '≈ ' + euro(x) : '')(sum(miss, x => x.q * (cheap(x.n)))), nav: 1 }),
      row({ a: 'dstat', d: { id }, icon: 'chart', text: 'Zahlen und Prüfung', end: bad.length ? `${bad.length} ${bad.length === 1 ? 'Hinweis' : 'Hinweise'}` : '', nav: 1 }),
      row({ a: 'dlife', d: { id }, icon: 'heart', text: 'Mit Lebenszähler spielen', nav: 1 })) : empty('album', 'Noch leer', 'Such dir Karten aus deiner Sammlung oder aus allen Magic-Karten aus.')}
    ${d.list.length > 1 ? `<div class="vbar"><span>Nach ${DGROUP.find(g => g[0] === DV.group)[1]}</span><button data-a="dview">${ic('filter', 20)}Ansicht</button></div>` : ''}
    ${sec('Commander', cmdOf(d))}${groupsOf(d, main).map(([t, l]) => sec(t, l)).join('')}${sec('Sideboard', d.list.filter(l => l.b === 'side'))}${sec('Vielleicht', d.list.filter(l => l.b === 'maybe'))}${pile ? pileCols(piles) : ''}` };
};
A.dedit = () => { top_().edit = !top_().edit; closeSheet(); refresh(); };
A.dq = d => { const k = deckById(d.id), l = k.list.find(x => x.n === d.n && x.b === d.b);
  if (top_().edit && !sheetOpen() && l) { l.q = Math.max(0, l.q + +d.d); syncDeck(k); return saveDecks(); } // Zeile bleibt bis „Fertig“ mit 0 stehen, sonst trifft der nächste Tipp die falsche Karte
  setLine(k, d.n, l?.sid, (l?.q || 0) + +d.d, d.b); saveDecks(); };
A.dbuild = ({ id }) => { const d = deckById(id), was = sum(deckNames(d), n => inDeckQ(n, id)); d.built = true; syncDeck(d); const k = sum(deckNames(d), n => inDeckQ(n, id)) - was; saveDecks(); toast(`${k} ${k === 1 ? 'Karte liegt' : 'Karten liegen'} jetzt im Deck`); };
A.dbreak = ({ id }) => { closeSheet(); ask('Deck auflösen?', 'Alle Karten sind danach wieder frei. Die Liste bleibt als geplantes Deck.', 'Auflösen', () => { const d = deckById(id); d.built = false; syncDeck(d); saveDecks(); }, false); };
A.dlife = ({ id }) => { // Startbildschirm vorbereiten: Startleben, Commander-Schaden, Commander als Hintergrund des ersten Platzes
  const d = deckById(id), sid = coverOf(d), c = C[sid]; LS.fmt = d.fmt === 'commander' ? 'cmd' : 'std'; LS.cmd = LS.fmt === 'cmd'; LS.start = LS.cmd ? 40 : 20;
  if (c) { LS.sf[sid] = { n: c.n, a: c.by || '', u: artOf(sid) }; LS.bg[0] = 'sf:' + sid; LS.col[0] = c.ci[0] || 'K'; } saveLS(); toTab('life', [{ v: 'life' }], 'push');
};

// Eine Zeile bearbeiten
A.dline = ({ id, n, b }) => {
  let zone = b; const d = deckById(id), get = () => d.list.find(x => x.n === n && x.b === zone);
  dl = { id, n, set: z => { const l = get(), o = d.list.find(x => x.n === n && x.b === z); if (!l || z === zone) return; if (o) { o.q += l.q; d.list.splice(d.list.indexOf(l), 1); } else l.b = z; zone = z; syncDeck(d); saveDecks(); } };
  sheet(frontName(n), () => { const l = get(); if (!l) return `<p class="sub mid">Nicht mehr im Deck</p>`; const c = lineCard(l);
    return `${cardPic(l.sid, n)}${flagPill(n)}<p class="sub mid">${where(n)}</p>${list(`<div class="row"><span class="t">Im Deck</span>${stepper(l.q, 'dq', { id, n, b: zone })}</div>`, `<div class="segrow">${seg('dzone', zone, ZONES.filter(z => z[0] !== (d.fmt === 'commander' ? 'side' : 'cmd') || z[0] === zone).map(([k, t]) => [k, k === 'main' ? 'Deck' : k === 'side' ? 'Side' : t]), '', 'Bereich')}</div>`,
      b !== 'cmd' && row({ a: 'drole', d: { id, n }, icon: 'flag', text: 'Aufgabe', end: ROLES.find(r => r[0] === roleOf(l))[1], nav: 1 }), row({ a: 'dprint', d: { id, n, b: zone }, icon: 'image', text: 'Andere Ausgabe', end: C[l.sid] ? esc(C[l.sid].s.toUpperCase()) : '', nav: 1 }),
      row({ a: 'dcover', d: { id, sid: l.sid }, icon: 'image', text: 'Als Titelbild nehmen', end: coverOf(d) === l.sid ? ic('check', 22) : '' }), row({ a: 'kcard', d: { n, id: l.sid }, icon: 'album', text: 'Karte öffnen', nav: 1 }))}${c?.o ? `<p class="gf oracle">${rules(c.o)}</p>` : ''}`; });
};
A.drole = ({ id, n }) => sheet('Aufgabe', () => list(ROLES.map(([k, t]) => row({ a: 'droleset', d: { id, n, k }, text: t, end: roleOf(deckById(id).list.find(x => x.n === n)) === k ? ic('check', 22) : '' }))), { sub: true });
A.droleset = ({ id, n, k }) => { deckById(id).list.filter(x => x.n === n).forEach(l => { l.role = k; }); saveK(); A.shback(); refresh(); };
A.dprint = ({ id, n, b }) => choosePrint(n, sid => { const l = deckById(id).list.find(x => x.n === n && x.b === b); if (l) { l.sid = sid; saveC(); saveDecks(); } });
let dl = null; A.dzone = d => dl.set(d.k);
A.dcover = d => { deckById(d.id).cover = d.sid; saveDecks(); };

// ---- Fehlende Karten
A.dmiss = d => go('dmiss', { id: d.id });
const missText = d => missing(d).map(x => `${x.q} ${x.n}`).join('\n');
V.dmiss = ({ id }) => {
  const d = deckById(id); if (!d) return V.deck({ id }); const m = missing(d), other = m.filter(x => ownQ(x.n)), none = m.filter(x => !ownQ(x.n)), pr = x => cheap(x.n);
  const r = x => `<button class="row kc" data-a="kcard" data-n="${esc(x.n)}" data-id="${x.l.sid}">${thumb(x.l.sid)}<span class="t"><em>${esc(frontName(x.n))}</em><small class="st">${ownQ(x.n) ? ic('mix', 14) + K.decks.filter(k => k.id !== id && inDeckQ(x.n, k.id)).map(k => 'in ' + esc(k.name)).join(', ') : ic('minus', 14) + 'fehlt'}</small></span><span class="r">${pr(x) ? euro(pr(x) * x.q) : ''}<b class="qty">${x.q}</b></span></button>`;
  return { title: 'Fehlende Karten', html: m.length ? `<p class="sub">${sum(m, x => x.q)} Karten${sum(m, pr) ? ` · ab ${euro(sum(m, x => pr(x) * x.q))}` : ''}</p>${none.length ? gh('Nicht in der Sammlung', sum(none, x => x.q)) + list(none.map(r)) : ''}${other.length ? gh('Stecken in anderen Decks', sum(other, x => x.q)) + list(other.map(r)) : ''}${cta(btn('Liste teilen', 'dshare', { d: { id, k: 'miss' }, icon: 'open' }))}` : empty('check', 'Alles da', 'Diesem Deck fehlt keine Karte.') };
};
const deckText = d => ZONES.map(([k, t]) => [t, d.list.filter(l => l.b === k)]).filter(x => x[1].length).map(([t, l]) => `${t === 'Hauptdeck' ? 'Deck' : t === 'Vielleicht' ? 'Maybeboard' : t}\n${l.map(x => `${x.q} ${x.n}`).join('\n')}`).join('\n\n');
A.dshare = async ({ id, k }) => { const d = deckById(id), text = k === 'miss' ? missText(d) : deckText(d); closeSheet(); if (navigator.share) try { return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; } await navigator.clipboard.writeText(text).then(() => toast('Liste kopiert'), () => toast('Kopieren hat nicht geklappt')); };

// ---- Menü, anlegen, Text einlesen
A.dmenu = ({ id }) => sheet(() => deckById(id)?.name || 'Deck', () => { const d = deckById(id); if (!d) return ''; return `${list(`<label class="row"><span class="t">Name</span><input type="text" class="rt" id="dname" data-i="dname" data-id="${id}" value="${esc(d.name)}" maxlength="40"></label>`, row({ a: 'dfmt', d: { id }, text: 'Format', end: fmtName(d.fmt), nav: 1 }))}
  ${list(row({ a: 'dedit', icon: 'pen', text: 'Mengen bearbeiten', off: !d.list.length }), row({ a: 'dhand', d: { id }, icon: 'packs', text: 'Probehand ziehen', off: deckQ(d) < 7 }), row({ a: 'dpaste', d: { id }, icon: 'plus', text: 'Liste einfügen' }), row({ a: 'dtext', d: { id }, icon: 'text', text: 'Als Text bearbeiten', off: !d.list.length }), row({ a: 'dcm', d: { id }, icon: 'tag', text: 'Fehlende für Cardmarket', off: !missing(d).length }), row({ a: 'dshare', d: { id }, icon: 'open', text: 'Liste teilen', off: !d.list.length }), row({ a: 'dcopy', d: { id }, icon: 'again', text: 'Als neuen Plan kopieren' }))}
  ${list(d.built && row({ a: 'dbreak', d: { id }, icon: 'exit', text: 'Auflösen', sub: 'Karten wieder freigeben' }), row({ a: 'ddel', d: { id }, icon: 'trash', text: 'Deck löschen', danger: 1 }))}`; });
I.dname = (v, d) => { const x = deckById(d.id); if (x && v.trim()) { x.name = v.trim(); saveK(); drawHead(); } };
A.dfmt = ({ id }) => sheet('Format', () => list(FMT.map(([k, l]) => row({ a: 'dfmtset', d: { id, k }, text: l, end: deckById(id).fmt === k ? ic('check', 22) : '' }))), { sub: true });
A.dfmtset = ({ id, k }) => { const d = deckById(id); d.fmt = k; if (k !== 'commander') cmdOf(d).forEach(l => { l.b = 'main'; }); saveK(); A.shback(); refresh(); };
A.dcopy = ({ id }) => { const d = deckById(id), n = { ...structuredClone(d), id: uid(), name: d.name + ' (Kopie)', built: false, at: Date.now() }; K.decks.push(n); saveK(); closeSheet(); stacks[tab].pop(); go('deck', { id: n.id }); toast('Kopie angelegt'); };
A.ddel = ({ id }) => { const d = deckById(id); ask(`${d.name} löschen?`, d.built ? 'Die Karten bleiben in der Sammlung und sind wieder frei.' : 'Die geplante Liste ist danach weg. Deine Karten bleiben.', 'Löschen', () => { d.built = false; syncDeck(d); K.decks = K.decks.filter(x => x !== d); saveK(); closeSheet(); goBack(); }); };
let nd = null; // neues Deck: { name, fmt, text }
A.dnew = () => { nd = { name: '', fmt: 'commander', text: '' }; sheet('Neues Deck', () => `${list(`<label class="row"><span class="t">Name</span><input type="text" class="rt" id="ndname" data-i="ndname" value="${esc(nd.name)}" placeholder="z. B. Elfen" maxlength="40"></label>`)}
  ${gh('Format', '', 1)}<div class="chips">${FMT.map(([k, l]) => `<button class="chip ${nd.fmt === k ? 'on' : ''}" aria-pressed="${nd.fmt === k}" data-a="ndfmt" data-k="${k}">${l}</button>`).join('')}</div>
  ${gh('Liste einfügen (freiwillig)')}<textarea id="ndtext" data-i="ndtext" rows="6" placeholder="1 Sol Ring&#10;1 Command Tower" autocapitalize="off" spellcheck="false">${esc(nd.text)}</textarea><p class="gf">Zum Beispiel aus Moxfield oder ManaBox kopiert.</p>`, { cancel: true, ok: { text: 'Anlegen', a: 'dmake', off: () => !nd.name.trim() } }); };
I.ndname = v => { nd.name = v; drawHead(); }; I.ndtext = v => { nd.text = v; }; A.ndfmt = d => { nd.fmt = d.k; drawSheet(); };
A.dmake = async () => { const d = { id: uid(), name: nd.name.trim(), fmt: nd.fmt, list: [], built: false, at: Date.now() }, text = nd.text; K.decks.push(d); saveK(); KF.seg = 'decks'; go('deck', { id: d.id }); if (text.trim()) await addText(d, text); };
let dp = null; A.dpaste = ({ id }) => { dp = { id, text: '' }; sheet('Liste einfügen', () => `<textarea id="dptext" data-i="dptext" rows="12" placeholder="1 Sol Ring&#10;1 Command Tower" autocapitalize="off" spellcheck="false">${esc(dp.text)}</textarea><p class="gf">Eine Karte je Zeile, zum Beispiel aus Moxfield oder ManaBox. Die Karten kommen zum Deck dazu.</p>`, { sub: true, ok: { text: 'Einfügen', a: 'dpgo', off: () => !dp.text.trim() } }); };
A.dcm = ({ id }) => cmSheet(missing(deckById(id)));
A.dtext = ({ id }) => { dp = { id, text: deckText(deckById(id)), all: 1 }; sheet('Als Text', () => `<textarea id="dptext" data-i="dptext" rows="16" autocapitalize="off" spellcheck="false">${esc(dp.text)}</textarea><p class="gf">Die Liste wird genau so übernommen. „Sideboard“ und „Maybeboard“ beginnen einen neuen Bereich.</p>`, { sub: true, ok: { text: 'Sichern', a: 'dpgo', off: () => !dp.text.trim() } }); };
I.dptext = v => { dp.text = v; drawHead(); }; A.dpgo = () => { closeSheet(); addText(deckById(dp.id), dp.text, dp.all); };
function parseList(text) { // „1x Sol Ring (CMM) 396 *F*“, Überschriften wechseln den Bereich
  let b = 'main'; const out = [];
  for (const raw of text.split('\n')) {
    let s = raw.trim().replace(/^\/\/\s*/, ''); if (!s) continue; const h = { commander: 'cmd', commanders: 'cmd', deck: 'main', mainboard: 'main', main: 'main', hauptdeck: 'main', sideboard: 'side', side: 'side', maybeboard: 'maybe', maybe: 'maybe', considering: 'maybe', vielleicht: 'maybe' }[s.toLowerCase().replace(/[:(\d)\s]+$/, '')]; if (h) { b = h; continue; }
    const sb = /^SB:\s*/i.test(s); s = s.replace(/^SB:\s*/i, ''); const m = s.match(/^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+\(([A-Za-z0-9]{2,6})\)(?:\s+([\w★†-]+))?)?(?:\s+\*[A-Z]+\*)*(?:\s+#.*)?$/); if (m && /[a-z]/i.test(m[2])) out.push({ q: Math.min(99, +m[1] || 1), n: m[2].trim(), set: m[3]?.toLowerCase(), no: m[4], b: sb ? 'side' : b });
  }
  return out;
}
async function addText(d, text, all) { // all: Liste ersetzen statt ergänzen. Geändert wird erst, wenn alle Namen geklärt sind
  const l = parseList(text), low = new Map(), put = (n, sid) => { for (const k of [n, frontName(n)]) if (!low.has(k.toLowerCase())) low.set(k.toLowerCase(), { n, sid }); };
  const key_ = x => frontName(x.n.replace(/\s*\/+\s*/, ' // ')), find = x => low.get(x.n.toLowerCase()) || low.get(key_(x).toLowerCase()), again = () => { if (all) { A.dtext({ id: d.id }); dp.text = text; drawSheet(); } else { A.dpaste({ id: d.id }); dp.text = text; drawSheet(); } };
  const fill = () => { for (const x of d.list) put(x.n, x.sid); for (const i of K.items) put(i.n, i.sid); for (const n in N) put(n, N[n].id); }; fill();
  const ask_ = [...new Map(l.filter(x => !find(x)).map(x => [x.n, { name: key_(x) }])).values()];
  if (ask_.length) { toast('Karten werden gesucht …', 6000); try { await fetchCards(ask_); } catch { again(); return toast(offText()[0] + '. Es wurde nichts geändert.', 4000); } fill(); }
  const good = l.filter(find), bad = l.filter(x => !find(x)).map(x => x.n);
  const go_ = () => {
    const old = d.list; if (all) d.list = [];
    for (const x of good) { const { n, sid } = find(x), o = d.list.find(y => y.n === n && y.b === x.b), was = old.find(y => y.n === n); if (o) o.q += x.q; else d.list.push({ n, sid: was?.sid || sid, q: x.q, b: x.b, ...(was?.role && { role: was.role }) }); }
    if (d.list.some(x => x.b === 'cmd')) d.fmt = 'commander'; syncDeck(d); saveC(); saveDecks(); const k = sum(good, x => x.q); toast(`${k} ${k === 1 ? 'Karte' : 'Karten'} übernommen`);
  };
  if (!bad.length) return go_(); toast('', 1);
  ask(bad.length === 1 ? 'Eine Zeile nicht erkannt' : `${bad.length} Zeilen nicht erkannt`, bad.slice(0, 6).join(', ') + (bad.length > 6 ? ' …' : ''), 'Ohne sie weiter', go_, false, again);
}
A.dhand = ({ id }) => { const d = deckById(id), all = d.list.filter(l => l.b === 'main').flatMap(l => Array(l.q).fill(l)); let lib; hand = { k: 0, new: () => { lib = shuffle(all); hand.k = 7; drawSheet(); }, one: () => { hand.k = Math.min(hand.k + 1, lib.length); drawSheet(); } }; lib = shuffle(all); hand.k = 7;
  sheet('Probehand', () => `<div class="grid g3">${lib.slice(0, hand.k).map(l => `<span class="tile kt"><img src="${cardImg(l.sid)}" alt="${esc(l.n)}"></span>`).join('')}</div>${btns(btn('Karte ziehen', 'dhand1', { art: 'sec' }), btn('Neue Hand', 'dhand7', { art: 'sec' }))}`); };
let hand = null; A.dhand1 = () => hand.one(); A.dhand7 = () => hand.new();

// ---- Einem Deck zuordnen, von der Karte aus
A.kassign = ({ n }) => sheet('In welches Deck?', () => K.decks.length ? `<p class="sub mid">${where(n)}</p>${list(K.decks.map(d => { const l = d.list.find(x => x.n === n && x.b !== 'maybe'); return `<div class="row"><span class="t">${esc(d.name)}<small>${l ? (([i, t]) => t)(lineState(d, l)) : d.built ? 'Zusammengestellt' : 'Geplant'}</small></span>${stepper(l?.q || 0, 'kas', { id: d.id, n, b: l?.b || 'main' })}</div>`; }))}` : empty('album', 'Noch keine Decks', 'Lege zuerst ein Deck an, dann kannst du Karten zuordnen.', btn('Deck planen', 'dnew', { art: 'sec' })));
A.kas = ({ id, n, b, d }) => { const k = deckById(id), l = k.list.find(x => x.n === n && x.b === b); setLine(k, n, l?.sid || itemsOf(n)[0]?.sid || N[n]?.id, (l?.q || 0) + +d, b); saveC(); saveDecks(); };

// ---- Karten suchen: für ein Deck (id) oder für die Sammlung
const offText = () => Date.now() < sfPause ? ['Scryfall macht kurz Pause', 'Es waren zu viele Anfragen. In einer Minute geht es weiter.'] : ['Gerade nicht erreichbar', 'Für die Suche in allen Karten brauchst du Internet.'];
const FS = { q: '', src: 'mine', fit: true, all: null, n: 0, busy: false };
A.dadd = d => { FS.q = ''; FS.all = null; FS.src = K.items.length ? 'mine' : 'all'; go('find', { id: d.id }); };
A.kfind = d => { FS.q = d.q || ''; FS.all = null; FS.src = 'all'; go('find'); if (FS.q) findAll(); };
const fits = (d, c) => !FS.fit || !cmdOf(d).length || [...(c?.ci || '')].every(x => cmdCol(d).has(x));
function findRows(d) {
  if (FS.src === 'all') {
    if (FS.q.trim().length < 2) return empty('search', 'Alle Magic-Karten', 'Such nach Name, auf Deutsch oder Englisch, oder mit Scryfall-Kürzeln wie „t:elf“.');
    if (FS.busy || !FS.all) return '<p class="sub mid" role="status">Suche läuft …</p>'; if (FS.all === 'off') return empty('search', ...offText(), btn('Noch einmal', 'fagain', { art: 'sec' }));
    if (!FS.all.length) return empty('search', 'Nichts gefunden', 'Prüfe die Schreibweise oder such nur nach einem Teil des Namens.');
  }
  const q = plain(FS.q), l = FS.src === 'all' ? FS.all.map(id => C[id]).filter(c => c && (!d || fits(d, c))) : [...byName().keys()].map(n => C[itemsOf(n)[0].sid] || N[n] || { n, id: itemsOf(n)[0].sid, m: '', ci: '', t: '' }).filter(c => (!q || plain(c.n + ' ' + c.t + ' ' + (c.o || '')).includes(q)) && fits(d, c)).sort((a, b) => (freeQ(b.n) > 0) - (freeQ(a.n) > 0) || a.n.localeCompare(b.n));
  if (!l.length) return empty('search', 'Nichts gefunden', d && cmdOf(d).length && FS.fit ? 'Keine Karte in den Farben deines Commanders.' : 'Nicht in deiner Sammlung.', FS.src === 'mine' && FS.q ? btn('In allen Karten suchen', 'fsrc', { d: { k: 'all' }, art: 'sec' }) : '');
  return `<div class="list">${l.slice(0, top_().lim || PAGE).map(c => { const x = d?.list.find(y => y.n === c.n && y.b !== 'maybe'), f = freeQ(c.n), o = ownQ(c.n); const st = `<small class="st">${o ? f ? ic('album', 14) + `${f} frei` : ic('mix', 14) + 'in ' + esc(K.decks.find(k => inDeckQ(c.n, k.id))?.name || 'Deck') : ic('minus', 14) + 'fehlt'}${!o && eurOf(c) ? ' · ' + euro(eurOf(c)) : ''}</small>`;
    return d ? `<div class="row kc"><button class="pk" data-a="fcard" data-n="${esc(c.n)}" data-id="${c.id}">${thumb(c.id)}<span class="t">${nameIn(d, c.n)}${st}</span>${x ? '' : mana(c.m)}</button>${x ? stepper(x.q, 'fq', { n: c.n, id: c.id }) : `<button class="icb add" data-a="fq" data-n="${esc(c.n)}" data-id="${c.id}" data-d="1" aria-label="${esc(frontName(c.n))} hinzufügen">${ic('plus', 22)}</button>`}</div>`
      : `<button class="row kc" data-a="kcard" data-n="${esc(c.n)}" data-id="${c.id}">${thumb(c.id)}<span class="t"><em>${esc(frontName(c.n))}</em>${st}</span><span class="r">${mana(c.m)}</span></button>`; }).join('')}</div>`;
}
V.find = ({ id }) => { const d = id && deckById(id); return { title: d ? 'Karten hinzufügen' : 'Karte suchen', html: `${d ? `<p class="sub">${esc(d.name)} · ${deckQ(d)} Karten</p>${seg('fsrc', FS.src, [['mine', 'Meine Karten'], ['all', 'Alle Karten']], '', 'Suchen in')}` : ''}<div class="findrow">${searchField('fq', 'fq', FS.q, 'Name, Typ oder Text')}</div>${d && cmdOf(d).length ? list(sw('ffit', FS.fit, 'Nur Farben des Commanders')) : ''}<div id="fbody">${findRows(d)}</div>` }; };
V.find.more = () => { const t = top_(), l = $('#fbody'); if (!l || l.querySelectorAll('.kc').length < (t.lim || PAGE)) return; t.lim = (t.lim || PAGE) + PAGE; l.innerHTML = findRows(t.id && deckById(t.id)); };
const drawFind = () => { const b = $('#fbody'), t = top_(); if (b && t.v === 'find') b.innerHTML = findRows(t.id && deckById(t.id)); };
async function findAll() {
  const q = FS.q.trim(), n = ++FS.n; if (q.length < 2) { FS.all = null; return drawFind(); } FS.busy = true; drawFind();
  const get = async x => { const r = await sf('cards/search?order=edhrec&unique=cards&q=' + encodeURIComponent(x + ' game:paper')); return r.ok ? (await r.json()).data : r.status === 404 ? [] : Promise.reject(r.status); };
  try { let l = await get(`(${q})`); if (!l.length && n === FS.n && !/[:<>=]/.test(q)) l = await get(`(${q}) lang:de`); if (n !== FS.n) return; keepCards(l); FS.all = l.map(c => c.id); } catch { if (n !== FS.n) return; FS.all = 'off'; }
  FS.busy = false; drawFind();
}
let fqT; I.fq = v => { FS.q = v; top_().lim = 0; clearTimeout(fqT); if (FS.src === 'all') { FS.busy = true; fqT = setTimeout(findAll, 450); } else fqT = setTimeout(drawFind, 120); };
A.fagain = () => findAll();
A.fsrc = d => { FS.src = d.k; top_().lim = 0; refresh(); if (d.k === 'all' && FS.q) findAll(); };
A.ffit = () => { FS.fit = !FS.fit; refresh(); };
A.fq = d => { const k = deckById(top_().id), l = k.list.find(x => x.n === d.n && x.b !== 'maybe'); setLine(k, d.n, l?.sid || itemsOf(d.n)[0]?.sid || d.id, (l?.q || 0) + +d.d, l?.b || 'main'); saveK(); saveC(); refresh(); };
A.fcard = d => sheet(frontName(d.n), () => `${cardPic(d.id, d.n)}${flagPill(d.n)}<p class="sub mid">${where(d.n)}</p>${N[d.n]?.o ? `<p class="gf oracle">${rules(N[d.n].o)}</p>` : ''}`);
