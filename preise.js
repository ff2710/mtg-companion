/* Preise. Standard ist überall der Durchschnitt der letzten 7 Tage auf Cardmarket (alle Länder, nach Ländern trennt
   Cardmarket nicht). tools/preise.py bereitet die Datei täglich auf, GitHub legt sie in den Zweig "daten".
   Fehlt sie oder eine Karte darin, gilt der Trendpreis, den Scryfall mitliefert.
   Kaufpreis: Exemplar.buy, aus der ManaBox-Datei oder der Preis am Tag des Hinzufügens. */
const PURL = 'https://raw.githubusercontent.com/ff2710/mtg-companion/daten/preise.json';
let PG = null, pgBusy = false; // { at Stand, got geholt, id, a7, f7, a30, f30 } siehe tools/preise.py
function readPrices(j) { // -> PG oder null, wenn die Datei nicht passt
  const n = j?.id?.length; if (!n || !['a7', 'f7', 'a30', 'f30'].every(k => j[k]?.length === n) || isNaN(Date.parse(j.at))) return null;
  const id = new Uint32Array(n); let x = 0; for (let i = 0; i < n; i++) id[i] = x += j.id[i];
  return { at: Date.parse(j.at), got: Date.now(), id, a7: Int32Array.from(j.a7), f7: Int32Array.from(j.f7), a30: Int32Array.from(j.a30), f30: Int32Array.from(j.f30) };
}
async function loadPrices() { // erst der gespeicherte Stand, dann höchstens einmal täglich ein neuer
  if (pgBusy || kState !== 'ok') return; pgBusy = true;
  try {
    if (!PG) { const s = await dbGet('preise'); if (s?.id?.length) { PG = s; indexC(); refresh(); } }
    const old = !PG || (Date.now() - PG.at > 27 * 36e5 && Date.now() - PG.got > 3 * 36e5);
    if (old && (K.items.length || K.decks.length)) {
      const r = await fetch(PURL, { signal: AbortSignal.timeout?.(30000) }), p = r.ok && readPrices(await r.json());
      if (p) { PG = p; indexC(); refresh(); await dbSet('preise', p); }
    }
  } catch { } // ohne Netz bleibt der letzte Stand
  pgBusy = false;
}
function pgAt(cm) { // Platz der Produktnummer, -1 = nicht dabei
  if (!PG || !cm) return -1; let a = 0, b = PG.id.length - 1;
  while (a <= b) { const m = (a + b) >> 1, x = PG.id[m]; if (x === cm) return m; if (x < cm) a = m + 1; else b = m - 1; } return -1;
}
// Preis einer Ausgabe -> { p Preis, m 30-Tage-Schnitt, k '7' | 'alt' (kein 7-Tage-Wert) | 'sf' (Scryfall) } oder null
function priceIn(c, foil) {
  const i = pgAt(c?.cm), f = foil ? 'f' : 'a'; if (i >= 0 && PG[f + 7][i]) { const v = PG[f + 7][i]; return { p: Math.abs(v) / 100, m: PG[f + 30][i] / 100, k: v > 0 ? '7' : 'alt' }; }
  const e = c && (foil ? c.eurf : c.eur); return e ? { p: e, m: 0, k: 'sf' } : null;
}
const eurOf = (c, foil) => (priceIn(c, foil) || priceIn(c, !foil))?.p || 0; // gibt es die Ausführung nicht, zählt die andere
const priceOf = i => eurOf(C[i.sid], i.foil);
const cheap = n => eurOf(N[n]); // günstigste bekannte Ausgabe
const euro = x => x.toLocaleString('de', { style: 'currency', currency: 'EUR' });
const euro0 = x => x >= 100 ? Math.round(x).toLocaleString('de') + ' €' : euro(x);
const srcTx = () => PG ? `Preise: Durchschnitt der letzten 7 Tage auf Cardmarket, alle Länder. Stand ${new Date(PG.at).toLocaleDateString('de')}${Date.now() - PG.at > 4 * 864e5 ? ', gerade gibt es keinen neueren' : ''}.` : 'Preise: Trendpreis von Cardmarket über Scryfall. Der 7-Tage-Durchschnitt erscheint, sobald er geladen ist.';

// ---- Wert und Veränderung seit dem Kauf
const mixBuy = (i, q, buy) => { if (i.buy && buy) i.buy = (i.buy * i.q + buy * q) / (i.q + q); }; // vor dem Erhöhen von i.q rufen
function val(q = i => i.q, items = K.items) { // -> { n Karten, v Wert, b bezahlt, g Veränderung }
  const r = { n: 0, v: 0, b: 0, g: 0 };
  for (const i of items) { const k = q(i); if (!k) continue; const p = priceOf(i); r.n += k; r.v += k * p; if (i.buy && p) { r.b += k * i.buy; r.g += k * (p - i.buy); } }
  return r;
}
const prozent = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toLocaleString('de', { maximumFractionDigits: 1 }) + ' %';
function gainTx({ g, b }) { if (!b) return ''; const z = Math.abs(g) < .005; return `<span class="gain ${z ? '' : g > 0 ? 'up' : 'down'}">${z ? '' : g > 0 ? '+' : '−'}${euro(Math.abs(g))} (${prozent(z ? 0 : g / b * 100)})</span>`; }
// Wert eines Decks: was drinsteckt nach echtem Exemplar, der Rest nach der gewählten Ausgabe
const lineP = l => eurOf(lineCard(l)) || cheap(l.n);
const deckWorth = d => sum(deckNames(d), n => { const its = itemsOf(n).filter(i => i.in?.[d.id]), k = sum(its, i => i.in[d.id]); return sum(its, i => i.in[d.id] * priceOf(i)) + Math.max(0, need(d, n) - k) * lineP(d.list.find(l => l.n === n && l.b !== 'maybe')); });

// ---- Ring: Anteil am Wert, in Decks und frei
function wring(deck, free_, inner = '') {
  const t = deck + free_ || 1, a = deck / t * 100, g = deck && free_ ? 1.2 : 0, arc = (c, from, len) => len > g ? `<circle class="${c}" cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="${(len - g).toFixed(2)} 200" stroke-dashoffset="${(-from - g / 2).toFixed(2)}"/>` : '';
  return `<span class="wring"><svg viewBox="0 0 100 100" role="img" aria-label="${Math.round(a)} Prozent des Werts stecken in Decks, ${Math.round(100 - a)} Prozent sind frei">${arc('d', 0, a)}${arc('f', a, 100 - a)}</svg>${inner}</span>`;
}
const worthHead = () => { const a = val(), d = val(used), n = byName().size; return `<button class="worth" data-a="worth">${wring(d.v, a.v - d.v)}<span class="t"><b>${euro0(a.v)}</b>${gainTx(a) || `<span class="gain">${srcTx().includes('7 Tage') ? 'Ø 7 Tage' : 'Trendpreis'}</span>`}</span><span class="r"><b>${a.n.toLocaleString('de')} ${a.n === 1 ? 'Karte' : 'Karten'}</b><small>${n.toLocaleString('de')} verschiedene</small></span>${chev}</button>`; };

A.worth = () => go('worth');
const WT = [['top', 'Wertvollste'], ['up', 'Gestiegen'], ['down', 'Gefallen']];
V.worth = () => {
  if (!K.items.length) return { title: 'Wert', html: empty('album', 'Noch keine Karten', 'Sobald du Karten in der Sammlung hast, siehst du hier ihren Wert.') };
  const a = val(), d = val(used), f = val(free), t = top_().k || 'top', bins = [...new Set(K.items.filter(free).map(i => i.bin || ''))].sort((x, y) => x.localeCompare(y));
  const r = (x, o) => row({ ...o, sub: `${x.n.toLocaleString('de')} ${x.n === 1 ? 'Karte' : 'Karten'}`, end: `<span class="vv"><b>${euro(x.v)}</b>${gainTx(x)}</span>`, nav: 1 });
  const g = i => i.buy ? priceOf(i) - i.buy : 0, by = { top: i => priceOf(i), up: g, down: i => -g(i) }[t], top = K.items.filter(i => by(i) >= .01).sort((x, y) => by(y) - by(x)).slice(0, 10);
  return { title: 'Wert', html: `<div class="wbig">${wring(d.v, f.v, `<span class="mitte">${gainTx(a)}<b>${euro0(a.v)}</b><small>${a.n.toLocaleString('de')} Karten</small></span>`)}</div>
  ${list(r(d, { a: 'wgo', d: { k: 'deck' }, text: '<i class="dot d"></i>In Decks' }), r(f, { a: 'wgo', d: { k: 'free' }, text: '<i class="dot f"></i>Frei' }))}
  ${a.b ? '' : `<p class="gf">Die Veränderung seit dem Kauf fehlt noch. Importiere deine ManaBox-Datei noch einmal, dort stehen die Kaufpreise.</p>`}
  ${K.decks.some(x => x.built) ? gh('Decks') + list(K.decks.filter(x => x.built).map(x => [x, val(i => i.in?.[x.id] || 0)]).sort((x, y) => y[1].v - x[1].v).map(([x, v]) => r(v, { a: 'deck', d: { id: x.id }, text: esc(x.name) }))) : ''}
  ${bins.length > 1 ? gh('Freie Karten nach Ordner') + list(bins.map(b => { const v = val(i => (i.bin || '') === b ? free(i) : 0); return `<div class="row"><span class="t">${esc(b) || 'Ohne Ordner'}<small>${v.n.toLocaleString('de')} ${v.n === 1 ? 'Karte' : 'Karten'}</small></span><span class="r"><span class="vv"><b>${euro(v.v)}</b>${gainTx(v)}</span></span></div>`; })) : ''}
  ${gh('Karten', '', 1)}${a.b ? seg('wtop', t, WT, '', 'Karten ordnen') : ''}
  ${top.length ? list(top.map(i => `<button class="row kc" data-a="kcard" data-n="${esc(i.n)}" data-id="${i.sid}">${thumb(i.sid)}<span class="t"><em>${esc(frontName(i.n))}</em><small>${setIc(i.set, C[i.sid]?.r)} ${esc(i.set.toUpperCase())} ${esc(i.no)}${foilTx(i.foil)}</small></span><span class="r"><span class="vv"><b>${euro(priceOf(i))}</b>${i.buy ? gainTx({ g: g(i), b: i.buy }).replace(/ \(.*\)/, '') : ''}</span></span></button>`)) : `<p class="gf">Keine Karte ist ${t === 'up' ? 'gestiegen' : 'gefallen'}.</p>`}
  <p class="gf">${srcTx()} Die Datei mischt Sprachen und Zustände, dein Exemplar kann mehr oder weniger bringen.</p>` };
};
A.wtop = d => { top_().k = d.k; refresh(); };
A.wgo = d => { KF.seg = 'cards'; KF.st = d.k; KF.sort = 'price'; saveKF(); goBack(); };

// ---- Preise einer Ausgabe auf der Kartenseite
function priceBox(c) {
  const one = (foil, name) => { const x = priceIn(c, foil); if (!x) return ''; const ch = x.m && x.k === '7' ? (x.p - x.m) / x.m * 100 : 0;
    return `<div class="row"><span class="t">${name}<small>${{ 7: 'Ø 7 Tage', alt: 'Ø 30 Tage oder Trend', sf: 'Trend über Scryfall' }[x.k]}${x.m && x.k === '7' ? ` · Ø 30 Tage ${euro(x.m)}` : ''}</small></span><span class="r"><span class="vv"><b>${euro(x.p)}</b>${Math.abs(ch) >= .5 ? `<span class="gain ${ch > 0 ? 'up' : 'down'}">${prozent(Math.round(ch))}</span>` : ''}</span></span></div>`; };
  const a = one(false, 'Normal'), f = one(true, 'Foil'); if (!a && !f) return '';
  return gh('Preis') + list(a, f, c.cm && `<a class="row" target="_blank" rel="noopener" href="https://www.cardmarket.com/de/Magic/Products?idProduct=${+c.cm}"><span class="t">Auf Cardmarket ansehen</span>${chev}</a>`) + `<p class="gf">${srcTx()}</p>`;
}

// ---- Deck: Kartentypen mit Anzahl und Bracket
const TYIC = { Creature: 'creature', Planeswalker: 'planeswalker', Battle: 'battle', Instant: 'instant', Sorcery: 'sorcery', Enchantment: 'enchantment', Artifact: 'artifact', Land: 'land' };
function deckStrip(d) {
  const l = d.list.filter(x => x.b === 'main' || x.b === 'cmd'), n = KTYPE.map(([k, t]) => [k, t, sum(l.filter(x => typeOf(lineCard(x)) === k), x => x.q)]).filter(x => x[2]), w = deckWorth(d);
  return `<button class="dstrip" data-a="dstat" data-id="${d.id}" aria-label="Zahlen zum Deck: ${w ? euro(w) + ', ' : ''}${n.map(x => `${x[2]} ${x[1]}`).join(', ')}"><b>${w ? euro0(w) : '–'}</b><span class="tc">${n.map(([k, , q]) => `<span><i class="ms ms-${TYIC[k]}"></i>${q}</span>`).join('')}</span>${chev}</button>`;
}
function bracket(d) { // Untergrenze nach der offiziellen Liste der Game Changers, Combos erkennt die App nicht
  const l = d.list.filter(x => (x.b === 'main' || x.b === 'cmd') && lineCard(x)?.gc), n = sum(l, x => x.q);
  return `<div class="row"><span class="t">Bracket<small>${n ? `${n} Game Changer: ${esc(l.map(x => frontName(x.n)).join(', '))}` : 'Keine Game Changer'}. Combos schätzt du selbst ein</small></span><span class="r">${n > 3 ? '4 oder 5' : n ? 'ab 3' : 'ab 1'}</span></div>`;
}
