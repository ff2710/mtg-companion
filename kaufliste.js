/* Kaufliste: was fehlt über alle Decks zusammen, was liegt bereit und muss nur noch ins Deck.
   K.want { Kartenname: { sid, q } }  von Hand gewünschte Karten
   K.share  true = Decks teilen sich Karten, dann zählt je Karte nur das Deck mit dem größten Bedarf
   deck.nobuy  dieses Deck kommt nicht auf die Kaufliste */
const wants = () => K.want ||= {};
function buyList() { // -> [{ n, sid, q, for: [Decknamen] }]
  const m = new Map(), add = (n, sid, q, w) => { const x = m.get(n) || { n, sid, sum: 0, max: 0, for: [] }; x.sum += q; x.max = Math.max(x.max, q); x.for.push(w); m.set(n, x); };
  const away = n => sum(K.decks.filter(d => d.nobuy), d => inDeckQ(n, d.id)); // was in abgewählten Decks steckt, ist nicht verfügbar
  for (const d of K.decks) if (!d.nobuy) for (const n of deckNames(d)) add(n, d.list.find(l => l.n === n).sid, need(d, n), d);
  const out = [...m.values()].map(x => ({ n: x.n, sid: x.sid, for: (l => l.length ? l : x.for)(x.for.filter(d => need(d, x.n) > inDeckQ(x.n, d.id))).map(d => d.name), q: Math.max(0, (K.share ? x.max : x.sum) - ownQ(x.n) + away(x.n)) })).filter(x => x.q);
  for (const [n, w] of Object.entries(wants())) { const x = out.find(y => y.n === n); if (x) { x.q += w.q; x.for.push('Wunsch'); } else out.push({ n, sid: w.sid, q: w.q, for: ['Wunsch'] }); }
  return out;
}
const readyList = () => K.decks.filter(d => d.built).map(d => ({ d, l: deckNames(d).map(n => ({ n, q: Math.min(need(d, n) - inDeckQ(n, d.id), freeQ(n)) })).filter(x => x.q > 0) })).filter(x => x.l.length);
const BS = [['deck', 'Deck'], ['price', 'Preis'], ['name', 'Name']];
function buyPage() {
  const l = buyList(), total = sum(l, x => cheap(x.n) * x.q), noP = l.filter(x => !cheap(x.n)).length, by = KF.buy || 'deck';
  const r = x => `<div class="row kc"><button class="pk" data-a="kcard" data-n="${esc(x.n)}" data-id="${x.sid}">${thumb(x.sid)}<span class="t"><em>${x.q > 1 ? x.q + '× ' : ''}${esc(frontName(x.n))}</em><small class="st">${by === 'deck' && x.for.length < 2 ? ic('minus', 14) + 'fehlt' : esc([...new Set(x.for)].join(', '))}</small></span><span class="pr">${cheap(x.n) ? euro(cheap(x.n) * x.q) : ''}</span></button><button class="icb" data-a="bgot" data-n="${esc(x.n)}" data-id="${x.sid}" data-q="${x.q}" aria-label="${esc(frontName(x.n))}: gekauft"><span class="ck"></span></button></div>`;
  const groups = by === 'deck' ? [...new Set(l.map(x => x.for.length > 1 ? 'Für mehrere Decks' : x.for[0]))].map(g => [g, l.filter(x => (x.for.length > 1 ? 'Für mehrere Decks' : x.for[0]) === g)]) : [['Kaufen', l]];
  const ord = (a, b) => by === 'name' ? a.n.localeCompare(b.n) : cheap(b.n) * b.q - cheap(a.n) * a.q;
  const f = K.decks.some(d => d.nobuy) || K.share, opt = K.decks.length > 1 ? `<button class="fbtn${f ? ' on' : ''}" data-a="bopt" aria-label="Ordnen und Decks wählen">${ic('filter')}</button>` : '';
  if (!l.length) return empty('check', K.decks.length ? 'Nichts zu kaufen' : 'Noch keine Kaufliste', K.decks.length ? (f ? 'Für die gewählten Decks ist jede Karte da.' : 'Für alle Decks ist jede Karte da.') : 'Plane ein Deck. Was dir dafür fehlt, sammelt sich hier.', K.decks.length ? f ? btn('Auswahl ändern', 'bopt', { art: 'sec' }) : '' : btn('Deck planen', 'dnew', { art: 'sec' }));
  return `<div class="sumbox"><span><b>${sum(l, x => x.q)}</b><small>${sum(l, x => x.q) === 1 ? 'Karte' : 'Karten'}</small></span><span><b>${total ? '≈ ' + euro(total) : '–'}</b><small>${noP ? `${noP} ohne Preis` : 'günstigste bekannte Ausgabe'}</small></span>${opt}</div>
  ${btns(btn('Für Cardmarket kopieren', 'bcm', { icon: 'text' }))}${groups.map(([g, x]) => gh(esc(g), sum(x, y => y.q)) + list(x.sort(ord).map(r))).join('')}<p class="gf">Tippe auf den Kreis, wenn du eine Karte gekauft hast. Sie kommt dann in die Sammlung und in das Deck, das auf sie wartet. ${srcTx()}</p>`;
}
// Freie Karten, die in ein zusammengestelltes Deck gehören. Steht oben in „Decks“
const readyBox = () => { const l = readyList(); return l.length ? gh('Kann noch ins Deck', sum(l, x => sum(x.l, y => y.q))) + list(l.map(({ d, l }) => row({ a: 'dbuild', d: { id: d.id }, icon: 'album', text: esc(d.name), sub: l.slice(0, 3).map(x => esc(frontName(x.n))).join(', ') + (l.length > 3 ? ` und ${l.length - 3} weitere` : ''), end: `<span class="gold">${sum(l, x => x.q)} einstecken</span>` }))) : ''; };
A.bsort = d => { KF.buy = d.k; saveKF(); refresh(); };
A.bshare = () => { K.share = !K.share; saveDecks(); };
A.bopt = () => sheet('Kaufliste', () => `${gh('Ordnen nach', '', 1)}${seg('bsort', KF.buy || 'deck', BS, '', 'Ordnen nach')}${gh('Welche Decks zählen')}${list(K.decks.map(d => sw('bdeck', !d.nobuy, esc(d.name), d.built ? 'Zusammengestellt' : 'Geplant', `data-id="${d.id}"`)))}${list(sw('bshare', K.share, 'Decks teilen sich Karten', 'Dann reicht zum Beispiel ein Sol Ring für alle'))}`);
A.bdeck = d => { const x = deckById(d.id); x.nobuy = !x.nobuy; saveDecks(); };
const fillBuilt = n => { for (const d of K.decks) if (d.built) { const x = need(d, n) - inDeckQ(n, d.id); if (x > 0) place(d.id, n, x); } };
A.bgot = async ({ n, id, q }) => { // gekauft: in die Sammlung, dann in wartende Decks. Rückgängig statt Rückfrage
  if (!C[id]) try { await fetchCards([{ id }]); } catch { } if (!C[id]) return toast('Die Kartendaten fehlen noch. Versuch es gleich noch einmal.', 3500);
  q = +q; const w = wants()[n], wish = w && { ...w }, buys = new Map(K.items.map(x => [x.id, x.buy])), i = addItem(id, q), vor = { ...i.in }; if (w && (w.q -= q) < 1) delete K.want[n]; idx = null; fillBuilt(n); saveDecks();
  toast(`${frontName(n)} ist in der Sammlung`, 5000, { text: 'Rückgängig', fn: () => { // nur diesen Kauf zurücknehmen
    const x = K.items.find(y => y.id === i.id); if (x) { for (const d in x.in) { const z = Math.min(Math.max(0, x.in[d] - (vor[d] || 0)), Math.max(0, used(x) - (x.q - q))); x.in[d] -= z; if (!x.in[d]) delete x.in[d]; } x.q -= q; if (buys.get(x.id)) x.buy = buys.get(x.id); if (x.q < 1) K.items = K.items.filter(y => y !== x); }
    if (wish) K.want[n] = wish; idx = null; syncAll(); saveDecks(); } });
};
// Cardmarket: eine Karte je Zeile „4 Dark Ritual“, höchstens 150 Einträge je Wunschliste (help.cardmarket.com, geprüft 26.12.2026)
const CM_MAX = 150;
const cmText = l => l.map(x => `${x.q} ${x.n}`).join('\n');
const copy = t => navigator.clipboard.writeText(t).then(() => true, () => { toast('Kopieren hat nicht geklappt'); return false; });
function cmSheet(l) {
  const parts = Array.from({ length: Math.ceil(l.length / CM_MAX) }, (_, i) => cmText(l.slice(i * CM_MAX, i * CM_MAX + CM_MAX))), done = {};
  cmDo = async i => { if (await copy(parts[i])) { done[i] = 1; drawSheet(); } };
  sheet('Cardmarket', () => `${parts.length > 1 ? `<p class="sub mid">Cardmarket nimmt höchstens ${CM_MAX} Einträge je Wunschliste. Leg für jeden Teil eine eigene an.</p>` : ''}
  ${list(parts.map((p, i) => row({ a: 'bcp', d: { k: i }, icon: done[i] ? 'check' : 'text', text: done[i] ? 'Kopiert' : parts.length > 1 ? `Teil ${i + 1} kopieren` : 'Liste kopieren', end: `${sum(p.split('\n'), x => parseInt(x))} Karten` })), `<a class="row" target="_blank" rel="noopener" href="https://www.cardmarket.com/de/Magic/Wants">${ic('exit', 22)}<span class="t">Wunschlisten auf Cardmarket öffnen</span>${chev}</a>`)}
  <p class="gf">Dort eine Wunschliste anlegen und die kopierte Liste als Deckliste einfügen. Welche Ausgabe du nimmst, entscheidest du auf Cardmarket.</p><pre class="cmt">${esc(parts.join('\n'))}</pre>`);
  cmDo(0);
}
let cmDo = null; A.bcp = d => cmDo(+d.k); A.bcm = () => cmSheet(buyList().sort((a, b) => a.n.localeCompare(b.n)));
A.bwant = ({ n, id, d }) => { const w = wants()[n] ||= { sid: id, q: 0 }; w.q += +d; if (w.q < 1) delete K.want[n]; saveC(); saveDecks(); };
