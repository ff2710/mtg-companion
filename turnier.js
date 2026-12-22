// Turnier: Duell (2 Spieler, offene Rundenzahl), Jeder gegen jeden, K.-o.
// t.decks[r][spieler] = Packs in Runde r. Fehlt der Eintrag, muss die Runde erst vorbereitet werden.
const TS = { n: 2, format: 'duel', bo: 3, len: 3, rd: 'ask', deal: true, draft: null };
const FN = { duel: 'Duell', rr: 'Jeder gegen jeden', ko: 'K.-o.' };
const M = (a, b) => ({ a, b, s: [0, 0], f: false });
const tour = id => S.play.tours.find(x => x.id === id);
const hasDecks = t => !!t.decks?.[0]?.some(a => a?.length);
const decksOf = (t, r) => t.decks?.[r] || t.decks?.at(-1) || t.pl.map(p => p.packs || []);
const roundDone = (t, r) => r < 0 || t.rounds[r].every(m => m.f || m.bye);
const nextPrep = t => { const r = t.rounds.findIndex((_, i) => !t.decks[i]); return r > 0 && roundDone(t, r - 1) ? r : -1; };
const winner = m => m.bye ? m.a : m.f && m.s[0] !== m.s[1] ? (m.s[0] > m.s[1] ? m.a : m.b) : null;

V.tour = () => {
  const l = S.play.tours;
  return { title: 'Turnier', html: `${l.length ? `<div class="list">${l.map(t => { const w = champion(t), f = t.rounds.flat().filter(m => m.f && !m.bye).length; return `<button class="row" data-a="topen" data-id="${t.id}">${pair(w !== null ? decksOf(t, t.rounds.length - 1)[w] : [])}<span class="t">${t.pl.map(p => esc(p.name)).join(', ')}<small>${FN[t.format]} · ${new Date(t.at).toLocaleDateString('de')} · ${w !== null ? 'Sieg: ' + esc(t.pl[w].name) : f + (f === 1 ? ' Begegnung' : ' Begegnungen') + ' gespielt'}</small></span>${chev}</button>`; }).join('')}</div>` : `<div class="empty">${ic('cup', 64)}<b style="padding-top:10px">Noch kein Turnier</b>Zu zweit als Duell oder mit bis zu acht Spielern.</div>`}
  <div class="btns"><button class="btn" data-a="tnew">Neues Turnier</button></div>` };
};
A.topen = ({ id }) => go('tournament', { id });
A.tnew = ({ id }) => { closeSheet(); const d = id && S.play.drafts.find(x => x.id === id); TS.draft = d || null; if (d) TS.n = d.names.length; fixFormat(); if (d) toTab('tour', [{ v: 'tour' }, { v: 'tsetup' }]); else go('tsetup'); };
const fixFormat = () => { if (TS.n === 2) TS.format = 'duel'; else if (TS.format === 'duel') TS.format = 'rr'; };
V.tsetup = () => {
  const d = TS.draft, n = TS.n, packs = d || TS.deal, pool = srcPool(), short = !d && TS.deal && uniq(pool, DS.noDup) < n * 2;
  const info = TS.format === 'duel' ? `Ihr spielt ${TS.len === 1 ? 'eine Runde' : TS.len + ' Runden'}. Weitere könnt ihr jederzeit spontan anhängen.` : TS.format === 'rr' ? `${n * (n - 1) / 2} Begegnungen. Sieg 3 Punkte, Unentschieden 1. Zusatzrunden sind jederzeit möglich.` : `${n - 1} Begegnungen. Wer verliert, ist raus.`;
  return { title: 'Neues Turnier', html: `<div class="gh">Spieler</div><div class="list">${d ? d.names.map((x, i) => `<div class="row">${pair(d.taken[i])}<span class="t">${esc(x)}<small>${esc(deckName(d.taken[i]))}</small></span></div>`).join('') : `<div class="segrow">${seg('tset', n, [2, 3, 4, 5, 6, 7, 8].map(x => [x, x]), 'data-f="n"')}</div>${nameRows(n)}`}</div>
  <div class="gh">Format</div><div class="list">${n > 2 ? `<div class="segrow">${seg('tset', TS.format, [['rr', 'Jeder gegen jeden'], ['ko', 'K.-o.']], 'data-f="format"')}</div>` : `<div class="segrow"><span>Runden im Duell</span>${seg('tset', TS.len, [[1, '1'], [3, '3'], [5, '5'], [7, '7']], 'data-f="len"')}</div>`}<div class="segrow" style="padding-top:0"><span>${n > 2 ? 'Pro Begegnung' : 'Pro Runde'}</span>${seg('tset', TS.bo, [[1, 'Ein Spiel'], [3, 'Best of 3']], 'data-f="bo"')}</div></div><p class="gf">${info}</p>
  <div class="gh">Decks</div><div class="list">${d ? '' : sw('tdeal', TS.deal, 'Packs zufällig verteilen', TS.deal ? `Mit den Regeln aus dem Draft-Tab, ${pool.length} Packs` : 'Aus: Jeder bringt ein eigenes Deck mit')}${packs ? `<div class="segrow"><span>Nach jeder Runde</span>${seg('tset', TS.rd, [['keep', 'Behalten'], ['ask', 'Jeder wählt'], ['all', 'Alle neu']], 'data-f="rd"')}</div>` : ''}</div>
  ${packs ? `<p class="gf">${{ keep: 'Alle spielen das ganze Turnier mit demselben Deck.', ask: 'Vor jeder Runde entscheidet jeder Spieler einzeln, ob er sein Deck behält oder neu draftet.', all: 'Vor jeder Runde bekommen alle neue Packs.' }[TS.rd]}</p>` : ''}${short ? `<p class="gf danger">Dafür sind nicht genug Packs in der Auswahl.</p>` : ''}
  <div class="btns cta"><button class="btn" data-a="tstart" ${short ? 'disabled' : ''}>Turnier starten</button></div>` };
};
A.tdeal = () => { TS.deal = !TS.deal; refresh(); };
A.tset = d => { TS[d.f] = ['format', 'rd'].includes(d.f) ? d.k : +d.k; fixFormat(); refresh(); };
A.tstart = () => {
  const d = TS.draft, n = TS.n, id = uid(), ns = Array.from({ length: n }, (_, i) => d ? d.names[i] : nameOf(i)), o = shuffle([...Array(n).keys()]);
  const cfg = d ? { src: d.src, noDup: d.noDup, diff: d.diff, rep: d.rep || 0, repM: d.repM || 'pack' } : { src: DS.src, noDup: DS.noDup, diff: DS.diff, rep: DS.rep, repM: DS.repM };
  let dk = ns.map(() => []);
  if (d) dk = d.taken.map(a => [...a]); else if (TS.deal) { const x = { ...cfg, pool: srcPool(), bans: [], taken: dk, old: olds(ns, cfg.rep) }; dealRandom(x, [...o, ...[...o].reverse()]); dk = x.taken; logDeal(id + '.0', ns, dk); }
  const t = { id, at: Date.now(), format: TS.format, bo: TS.bo, rd: d || TS.deal ? TS.rd : 'keep', cfg, pl: ns.map((name, i) => ({ name, packs: dk[i] })), rounds: [], decks: [dk] };
  if (t.format === 'duel') t.rounds = Array.from({ length: TS.len }, (_, i) => [i % 2 ? M(1, 0) : M(0, 1)]);
  else if (t.format === 'rr') t.rounds = circle(o);
  else {
    let size = 2, seeds = [0, 1]; while (size < n) { size *= 2; seeds = seeds.flatMap(s => [s, size - 1 - s]); }
    const ms = []; for (let i = 0; i < size; i += 2) { const a = o[seeds[i]] ?? null, b = o[seeds[i + 1]] ?? null, x = M(a, b); if (a === null || b === null) { x.bye = x.f = true; x.a = a ?? b; x.b = null; } ms.push(x); }
    t.rounds.push(ms); for (let k = size / 4; k >= 1; k /= 2) t.rounds.push(Array.from({ length: k }, () => M(null, null)));
  }
  advance(t); S.play.tours = [t, ...S.play.tours].slice(0, 30); save('play'); keep(); stacks.tour = [{ v: 'tour' }, { v: 'tournament', id }]; TS.draft = null; render('push');
};
function circle(o) { const r = o.length % 2 ? [...o, null] : [...o], m = r.length, out = []; for (let k = 0; k < m - 1; k++) { const ms = []; for (let i = 0; i < m / 2; i++) { const a = r[i], b = r[m - 1 - i]; if (a !== null && b !== null) ms.push(M(a, b)); } out.push(ms); r.splice(1, 0, r.pop()); } return out; }
function advance(t) {
  if (t.format === 'ko') for (let r = 1; r < t.rounds.length; r++) t.rounds[r].forEach((m, i) => { const a = winner(t.rounds[r - 1][2 * i]), b = winner(t.rounds[r - 1][2 * i + 1]); if (a !== m.a || b !== m.b) Object.assign(m, M(a, b)); });
  if (t.rd === 'keep' || !hasDecks(t)) for (let r = 1; r < t.rounds.length; r++) t.decks[r] ||= t.decks[r - 1];
}
function table(t) {
  const s = t.pl.map((_, i) => ({ i, w: 0, l: 0, d: 0, gw: 0, gl: 0, pts: 0 }));
  t.rounds.flat().filter(m => m.f && !m.bye).forEach(m => { const a = s[m.a], b = s[m.b], w = winner(m); a.gw += m.s[0]; a.gl += m.s[1]; b.gw += m.s[1]; b.gl += m.s[0]; if (w === null) { a.d++; b.d++; a.pts++; b.pts++; } else { const [x, y] = w === m.a ? [a, b] : [b, a]; x.w++; x.pts += 3; y.l++; } });
  const h2h = (a, b) => t.rounds.flat().reduce((v, m) => { const w = winner(m); return !m.bye && m.f && ((m.a === a.i && m.b === b.i) || (m.a === b.i && m.b === a.i)) ? v + (w === a.i ? -1 : w === b.i ? 1 : 0) : v; }, 0);
  return s.sort((a, b) => b.pts - a.pts || (b.gw - b.gl) - (a.gw - a.gl) || b.gw - a.gw || h2h(a, b));
}
const allDone = t => t.rounds.flat().every(m => m.f);
function champion(t) { if (t.format === 'ko') return winner(t.rounds.at(-1)[0]); if (!allDone(t)) return null; const s = table(t); return t.format === 'duel' && s[0].pts === s[1].pts && s[0].gw === s[1].gw ? null : s[0].i; }

V.tournament = ({ id }) => {
  const t = tour(id); if (!t) return { title: 'Turnier', html: '<div class="empty">Nicht gefunden.</div>' };
  const w = champion(t), N = i => i === null ? 'offen' : esc(t.pl[i].name), dk = hasDecks(t), np = nextPrep(t), last = decksOf(t, t.rounds.length - 1), s = table(t), open = t.format !== 'ko';
  const rn = r => open ? `Runde ${r + 1}` : ['Finale', 'Halbfinale', 'Viertelfinale'][t.rounds.length - 1 - r];
  let h = '';
  if (t.format === 'duel') { const [a, b] = [0, 1].map(i => s.find(x => x.i === i)); h += `<div class="duel"><div class="${w === 0 ? 'won1' : ''}">${dk ? `<span class="pairbig">${decksOf(t, t.decks.length - 1)[0].map(i => P[i] ? face(P[i]) : '').join('')}</span>` : emb(t.pl[0].name)}<b>${N(0)}</b></div><strong>${a.w}<i>:</i>${b.w}</strong><div class="${w === 1 ? 'won1' : ''}">${dk ? `<span class="pairbig">${decksOf(t, t.decks.length - 1)[1].map(i => P[i] ? face(P[i]) : '').join('')}</span>` : emb(t.pl[1].name)}<b>${N(1)}</b></div></div><p class="sub" style="text-align:center;margin:0">${w !== null ? N(w) + ' gewinnt das Duell' : allDone(t) ? 'Gleichstand. Hängt eine Runde an!' : `Runde ${t.rounds.findIndex(r => !r[0].f) + 1} von ${t.rounds.length}`}${a.d ? `, ${a.d} unentschieden` : ''}</p>`; }
  else if (w !== null) h += `<div class="hero" style="--c:var(--fill);--k:var(--onfill);text-align:center">${last[w]?.length ? `<div class="grid" style="width:220px;margin:0 auto 14px">${last[w].map(i => P[i] ? face(P[i]) : '').join('')}</div>` : ic('cup', 52)}<h2>${N(w)} gewinnt</h2><p>${esc(deckName(last[w] || []))}</p></div>`;
  if (np > 0) h += `<div class="btns"><button class="btn" data-a="tprep" data-id="${id}">${ic('draft', 24)}${rn(np)} vorbereiten</button></div>`;
  if (open && allDone(t)) h += `<div class="btns"><button class="btn ${w !== null && t.format !== 'duel' ? 'sec' : ''}" data-a="tadd" data-id="${id}">${ic('plus', 24)}Runde anhängen</button></div>`;
  if (t.format === 'ko' && w !== null) h += `<div class="btns"><button class="btn sec" data-a="trematch" data-id="${id}">Noch ein Turnier mit denselben Spielern</button></div>`;
  if (t.format === 'rr') h += `<div class="gh">Tabelle</div><div class="list"><table><tr><th></th><th>Name</th><th>S-U-N</th><th>Spiele</th><th>Pkt.</th></tr>${s.map((x, k) => `<tr><td>${k + 1}</td><td>${N(x.i)}<small>${esc(deckName(decksOf(t, t.decks.length - 1)[x.i]))}</small></td><td>${x.w}-${x.d}-${x.l}</td><td>${x.gw}:${x.gl}</td><td>${x.pts}</td></tr>`).join('')}</table></div>`;
  h += t.rounds.map((ms, r) => {
    const out = t.format === 'rr' && t.pl.length % 2 ? t.pl.findIndex((_, i) => !ms.some(m => m.a === i || m.b === i)) : -1, rdy = !!t.decks[r], neu = r > 0 && rdy && dk && t.rd !== 'keep' || r > 0 && rdy && t.decks[r] !== t.decks[r - 1] && dk;
    const D_ = i => dk && rdy && i !== null && (r === 0 || neu) ? `<small>${esc(deckName(t.decks[r][i]))}</small>` : '';
    return `<div class="gh"><span>${rn(r)}</span>${out >= 0 ? `<span style="font-weight:400">${N(out)} setzt aus</span>` : !rdy ? '<span style="font-weight:400">wartet</span>' : ''}</div><div class="list ${rdy ? '' : 'wait'}">${ms.map((m, i) => m.bye ? `<div class="vs" style="grid-template-columns:1fr auto"><span>${N(m.a)}</span><span class="l">Freilos</span></div>` : `<button class="vs" data-a="tmatch" data-id="${id}" data-r="${r}" data-m="${i}" ${m.a === null || m.b === null || !rdy ? 'disabled' : ''}><span class="${m.f && winner(m) === m.a ? 'w' : m.f || m.a === null ? 'l' : ''}">${N(m.a)}${D_(m.a)}</span><b>${m.f || m.s[0] + m.s[1] ? m.s.join(' : ') : 'vs'}</b><span class="${m.f && winner(m) === m.b ? 'w' : m.f || m.b === null ? 'l' : ''}">${N(m.b)}${D_(m.b)}</span></button>`).join('')}</div>`;
  }).join('');
  if (open && !allDone(t)) h += `<div class="btns"><button class="btn sec" data-a="tadd1" data-id="${id}">${ic('plus', 22)}Weitere Runde einplanen</button></div>`;
  return { title: FN[t.format], html: h + `<div class="btns"><button class="btn sec danger" data-a="tdel" data-id="${id}">Turnier löschen</button></div>` };
};
// neue Runde: Duell mit getauschten Seiten, Jeder-gegen-jeden wiederholt den Spielplan
const extra = t => { const n = t.pl.length, cyc = t.format === 'duel' ? 1 : n % 2 ? n : n - 1; return t.rounds[t.rounds.length - cyc].map(m => M(m.b, m.a)); };
A.tadd1 = ({ id }) => { const t = tour(id); t.rounds.push(extra(t)); advance(t); syncCup(t); save('play'); refresh(); toast('Runde ' + t.rounds.length + ' eingeplant'); };
A.tadd = ({ id }) => { const t = tour(id); if (hasDecks(t)) return prep(t, true); A.tadd1({ id }); };
A.tprep = ({ id }) => prep(tour(id), false);
A.trematch = ({ id }) => { const t = tour(id); t.pl.forEach((p, i) => { names[i] = p.name; }); saveNames(); Object.assign(TS, { n: t.pl.length, format: t.format, bo: t.bo, rd: t.rd, deal: hasDecks(t), draft: null }); toTab('tour', [{ v: 'tour' }, { v: 'tsetup' }]); };

// ---- Runde vorbereiten: jeder behält sein Deck oder draftet allein neu
let RD = null;
const inRound = (t, r) => { const ms = r < t.rounds.length ? t.rounds[r] : extra(t); return t.pl.map((_, i) => i).filter(i => t.format !== 'ko' || ms.some(m => m.a === i || m.b === i)); };
function prep(t, add) { const r = add ? t.rounds.length : nextPrep(t); RD = { id: t.id, r, add, neu: t.pl.map(() => t.rd === 'all'), how: 'random', pick: t.pl.map(() => []) }; go('redraft'); }
const redPool = (t, p) => { // verfügbar: nicht bei anderen, nicht das eigene alte Deck
  const old = decksOf(t, RD.r - 1), ps = inRound(t, RD.r), held = ps.flatMap(i => i === p ? [] : RD.neu[i] ? RD.pick[i] : old[i]), th = new Set(t.cfg?.noDup ? held.map(i => P[i]?.theme) : []);
  return cfgPool(t).filter(i => !held.some(h => same(h, i)) && !old[p].some(h => same(h, i)) && !th.has(P[i].theme));
};
const cfgPool = t => { const s = t.cfg?.src || 'cube'; return s === 'cube' ? inPool() : Object.keys(P).filter(i => P[i].set === s && !P[i].open); };
V.redraft = () => {
  const t = RD && tour(RD.id); if (!t) return { title: 'Runde', html: '<div class="empty">Nicht gefunden.</div>' };
  const old = decksOf(t, RD.r - 1), ps = inRound(t, RD.r), any = ps.some(i => RD.neu[i]), ok = RD.how === 'random' || ps.every(i => !RD.neu[i] || RD.pick[i].length === 2);
  return { title: `Runde ${RD.r + 1}`, html: `<div class="btns two" style="margin:4px 0 6px"><button class="btn sec" data-a="rdall" data-k="0">Alle behalten</button><button class="btn sec" data-a="rdall" data-k="1">Alle neu</button></div>
  ${ps.map(i => `<div class="gh"><span style="font:700 22px/1.2 var(--disp);color:var(--ink)">${esc(t.pl[i].name)}</span></div><div class="rdp ${RD.neu[i] ? 'neu' : ''}"><div class="two">${(RD.neu[i] && RD.how === 'pick' && RD.pick[i].length ? RD.pick[i] : old[i]).map(k => P[k] ? face(P[k]) : '').join('')}</div><div class="rdc">${seg('rdset', RD.neu[i] ? 1 : 0, [[0, 'Behalten'], [1, 'Neu']], `data-n="${i}"`)}<p>${RD.neu[i] ? RD.how === 'random' ? 'Bekommt zwei neue Packs zugelost.' : RD.pick[i].length === 2 ? esc(deckName(RD.pick[i])) : 'Wählt zwei Packs aus.' : esc(deckName(old[i]))}</p>${RD.neu[i] && RD.how === 'pick' ? `<button class="btn sec" data-a="rdpick" data-n="${i}">Packs wählen</button>` : ''}</div></div>`).join('')}
  ${any ? `<div class="gh">Neue Packs</div>${seg('rdhow', RD.how, [['random', 'Zufällig'], ['pick', 'Selbst aussuchen']])}<p class="gf">Die alten eigenen Packs kommen dabei nicht noch einmal.</p>` : ''}
  <div class="btns cta"><button class="btn" data-a="rdgo" ${ok ? '' : 'disabled'}>Runde ${RD.r + 1} starten</button></div>` };
};
A.rdall = d => { RD.neu = RD.neu.map(() => !!+d.k); refresh(); };
A.rdset = d => { RD.neu[+d.n] = !!+d.k; if (!+d.k) RD.pick[+d.n] = []; refresh(); };
A.rdhow = d => { RD.how = d.k; refresh(); };
A.rdpick = d => { const i = +d.n, t = tour(RD.id); sheet('Packs für ' + t.pl[i].name, () => { const l = redPool(t, i).sort((a, b) => 'WUBRG'.indexOf(P[a].col) - 'WUBRG'.indexOf(P[b].col)); return `<p class="sub" style="margin:0;text-align:center">${RD.pick[i].length} von 2 gewählt</p><div class="grid g3">${l.map(k => { const on = RD.pick[i].includes(k); return `<button class="tile ${on ? 'sel' : ''}" data-a="rdt" data-n="${i}" data-id="${k}" aria-label="${esc(P[k].name)}" aria-pressed="${on}">${face(P[k])}${on ? `<span class="bd l">${ic('check', 18)}</span>` : ''}</button>`; }).join('')}</div>`; }); };
A.rdt = d => { const a = RD.pick[+d.n], t = tour(RD.id), k = a.indexOf(d.id); if (k >= 0) a.splice(k, 1); else { if (a.length === 2) a.shift(); if (t.cfg?.noDup && a.some(x => P[x].theme === P[d.id].theme)) return toast('Jedes Thema nur einmal.'); a.push(d.id); } refresh(); };
A.rdgo = () => {
  const t = tour(RD.id), old = decksOf(t, RD.r - 1), ps = inRound(t, RD.r), neu = ps.filter(i => RD.neu[i]), ns = t.pl.map(p => p.name); let dk = old.map(a => [...a]);
  if (neu.length && RD.how === 'pick') neu.forEach(i => { dk[i] = [...RD.pick[i]]; });
  if (neu.length && RD.how === 'random') {
    const c = t.cfg || {}, x = { noDup: c.noDup, diff: c.diff, repM: c.repM === 'combo' ? 'combo' : 'pack', pool: cfgPool(t), bans: [], taken: dk.map((a, i) => ps.includes(i) && !neu.includes(i) ? a : []), old: ns.map((n, i) => [old[i], ...hist(n).slice(0, c.rep || 0)]) }, o = shuffle(neu);
    if (uniq(x.pool, c.noDup) < ps.length * 2) return toast('Dafür sind nicht genug Packs im Cube.');
    dealRandom(x, [...o, ...[...o].reverse()]); neu.forEach(i => { dk[i] = x.taken[i]; });
  }
  if (RD.add) t.rounds.push(extra(t));
  t.decks[RD.r] = dk; t.pl.forEach((p, i) => { p.packs = dk[i]; }); logDeal(`${t.id}.${RD.r}`, ps.map(i => ns[i]), ps.map(i => dk[i])); advance(t); syncCup(t); save('play');
  stacks.tour = [{ v: 'tour' }, { v: 'tournament', id: t.id }]; render('push');
};

// ---- Ergebnisse
A.tmatch = ({ id, r, m }) => {
  const t = tour(id), g = t.rounds[r][m], a = esc(t.pl[g.a].name), b = esc(t.pl[g.b].name), q = `data-id="${id}" data-r="${r}" data-m="${m}"`, dk = decksOf(t, r);
  const res = t.bo === 1 ? [[1, 0], [0, 1]] : [[2, 0], [2, 1], [1, 2], [0, 2]]; if (t.format !== 'ko') res.push(t.bo === 1 ? [0, 0] : [1, 1]);
  sheet(`Runde ${+r + 1}`, () => `<div class="duel sm"><div>${dk[g.a]?.length ? `<span class="pairbig">${dk[g.a].map(i => P[i] ? face(P[i]) : '').join('')}</span>` : emb(t.pl[g.a].name)}<b>${a}</b></div><strong><i>vs</i></strong><div>${dk[g.b]?.length ? `<span class="pairbig">${dk[g.b].map(i => P[i] ? face(P[i]) : '').join('')}</span>` : emb(t.pl[g.b].name)}<b>${b}</b></div></div>${g.f ? '' : `<div class="btns" style="margin:0"><button class="btn" data-a="tplay" ${q}>${ic('heart', 24)}Mit Lebenszähler spielen</button></div>`}
  <div class="gh">Ergebnis eintragen</div><div class="list">${res.map(([x, y]) => `<button class="row" data-a="tres" ${q} data-x="${x}" data-y="${y}"><span class="t">${x > y ? a + ' gewinnt' : x < y ? b + ' gewinnt' : 'Unentschieden'}</span><span class="r">${x} : ${y}${g.f && g.s[0] === x && g.s[1] === y ? `<span class="act">${ic('check', 22)}</span>` : ''}</span></button>`).join('')}${g.f || g.s[0] + g.s[1] ? `<button class="row danger" data-a="tres" ${q} data-x="-1">Ergebnis löschen</button>` : ''}</div>
  ${dk[g.a]?.length === 2 ? `<div class="gh">Nach dem Spiel</div><div class="list"><button class="row act" data-a="split" data-x="${dk[g.a][0]}" data-y="${dk[g.a][1]}">Deck von ${a} auseinandersortieren</button><button class="row act" data-a="split" data-x="${dk[g.b][0]}" data-y="${dk[g.b][1]}">Deck von ${b} auseinandersortieren</button></div>` : ''}`);
};
const mid = (t, r, m) => `m${t.id}.${r}.${m}`;
function syncStats(t) { t.rounds.forEach((ms, r) => ms.forEach((g, m) => { const id = mid(t, r, m), e = S.stat.log.find(x => x.id === id && !x.x); if (g.f && !g.bye) { const s = [...g.s], ns = [t.pl[g.a].name, t.pl[g.b].name], dk = decksOf(t, r); if (!e || e.s.join() !== s.join() || e.ns.join() !== ns.join()) addLog({ id, at: Date.now(), k: 'm', ns, s, dr: +(s[0] + s[1] === 0), pk: [dk[g.a] || [], dk[g.b] || []], ms: g.ms, tn: g.tn }); } else if (e) dropLog(id); })); syncCup(t); }
function syncCup(t) { const w = champion(t), id = 't' + t.id, e = S.stat.log.find(x => x.id === id && !x.x); if (w !== null) { if (e?.ns[0] !== t.pl[w].name) addLog({ id, at: Date.now(), k: 't', ns: [t.pl[w].name], s: [] }); } else dropLog(id); }
A.tres = ({ id, r, m, x, y }) => { const t = tour(id), g = t.rounds[r][m]; g.f = +x >= 0; g.s = g.f ? [+x, +y] : [0, 0]; if (!g.f) { delete g.ms; delete g.tn; } advance(t); syncStats(t); save('play'); closeSheet(); refresh(); };
A.tplay = ({ id, r, m }) => { const t = tour(id), g = t.rounds[r][m], dk = decksOf(t, r), pk = [dk[g.a] || [], dk[g.b] || []], ns = [t.pl[g.a].name, t.pl[g.b].name]; startGame({ names: ns, start: 20, cmd: false, col: pk[0].length ? packCols({ taken: pk }) : [prof(ns[0])?.col || 'U', prof(ns[1])?.col || 'R'], pk, match: { t: id, r: +r, m: +m } }); };
// Vom Lebenszähler: ein gewonnenes Spiel. true = Begegnung entschieden
function addWin(k, side, tm) { const t = tour(k.t), g = t?.rounds[k.r]?.[k.m]; if (!g || g.f) return true; g.s[side]++; g.f = g.s[side] >= (t.bo === 1 ? 1 : 2); if (tm) { g.ms = tm.ms.map((v, i) => v + (g.ms?.[i] || 0)); g.tn = tm.tn.map((v, i) => v + (g.tn?.[i] || 0)); } advance(t); syncStats(t); save('play'); return g.f; }
A.tdel = ({ id }) => ask('Turnier löschen?', 'Die gespielten Partien bleiben in der Statistik.', 'Löschen', () => { S.play.tours = S.play.tours.filter(t => t.id !== id); save('play'); A.back(); });
function migrateTours() { // ältere Turniere ohne Runden-Decks und noch nicht gezählte Ergebnisse
  for (const t of S.play.tours) { t.decks ||= [t.pl.map(p => p.packs || [])]; t.rd ||= 'keep'; t.cfg ||= { src: 'cube', noDup: true, diff: false, rep: 0, repM: 'pack' }; advance(t); }
}
