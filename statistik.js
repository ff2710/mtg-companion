// Alltime-Statistik. Einträge: g = freie Partie, m = Turnierbegegnung, d = gezogene Decks, t = Turniersieg
function addLog(e) { e.u = Date.now(); const i = S.stat.log.findIndex(x => x.id === e.id); if (i < 0) S.stat.log.push(e); else S.stat.log[i] = { ...e, at: S.stat.log[i].at }; S.stat.log = S.stat.log.slice(-1500); save('stat'); }
const dropLog = id => { if (S.stat.log.some(x => x.id === id && !x.x)) addLog({ id, at: 0, x: 1 }); };
const logs = k => S.stat.log.filter(e => !e.x && k.includes(e.k) && (e.k !== 'g' || e.js || e.pk?.some(a => a?.length))); // freie Partien vom Leben-Tab zählen nicht
function allNames() { const m = new Map(); logs('gmdt').forEach(e => e.ns.forEach(n => isNamed(n) && m.set(key(n), n.trim()))); [...names, ...Object.values(LS.prof).map(p => p.n || '')].forEach(n => isNamed(n) && !m.has(key(n)) && m.set(key(n), n.trim())); return [...m.values()].sort((a, b) => a.localeCompare(b)); }
// frühere Decks eines Spielers, neueste zuerst
const hist = (n, not) => !isNamed(n) ? [] : logs('d').filter(e => e.id !== not && e.ns.some(x => key(x) === key(n))).sort((a, b) => b.at - a.at).map(e => e.pk[e.ns.findIndex(x => key(x) === key(n))]);
function stats() {
  const T = new Map(), G = n => { const k = key(n); if (!T.has(k)) T.set(k, { n: n.trim(), g: 0, w: 0, dr: 0, cup: 0, ms: 0, tn: 0, form: [], vs: new Map(), th: new Map(), col: {} }); return T.get(k); };
  [...logs('gm')].sort((a, b) => a.at - b.at).forEach(e => {
    const g = e.s.reduce((a, b) => a + b, 0) + (e.dr || 0); if (!g) return; const mx = Math.max(...e.s), one = e.s.filter(x => x === mx).length === 1;
    e.ns.forEach((n, i) => {
      if (!isNamed(n)) return; const p = G(n); p.g += g; p.w += e.s[i]; p.dr += e.dr || 0; p.form.push(!one ? 'U' : e.s[i] === mx ? 'S' : 'N');
      p.ms += e.ms?.[i] || 0; p.tn += e.tn?.[i] || 0;
      e.ns.forEach((o, j) => { if (j === i || !isNamed(o)) return; const v = p.vs.get(key(o)) || { n: o, w: 0, l: 0 }; v.w += e.s[i]; v.l += e.s[j]; p.vs.set(key(o), v); });
      (e.pk?.[i] || []).forEach(id => { const q = P[id]; if (!q) return; const t = p.th.get(q.set + q.theme) || { id, g: 0, w: 0 }; t.g += g; t.w += e.s[i]; p.th.set(q.set + q.theme, t); for (const c of q.col) { const x = p.col[c] ||= { g: 0, w: 0 }; x.g += g; x.w += e.s[i]; } });
    });
  });
  logs('t').forEach(e => { if (isNamed(e.ns[0])) G(e.ns[0]).cup++; });
  return [...T.values()].filter(p => p.g || p.cup).sort((a, b) => b.w / (b.g || 1) - a.w / (a.g || 1) || b.g - a.g);
}
const pct = (w, g) => g ? Math.round(w / g * 100) : 0;
const emb = n => { const c = prof(n)?.col || 'K'; return `<span class="pip big ${c}">${gl(c)}</span>`; };
V.stat = () => {
  const s = stats(), rec = logs('gm').sort((a, b) => b.at - a.at).slice(0, 15);
  if (!s.length) return { title: 'Statistik', html: `<div class="empty">${ic('chart', 64)}<b style="padding-top:10px">Noch keine Partien</b>Hier zählen Spiele und Turniere aus Jumpstart, sobald die Spieler eigene Namen haben.</div>` };
  return { title: 'Statistik', html: `<div class="list">${s.map((p, i) => `<button class="row rank" data-a="player" data-n="${esc(p.n)}"><b class="pos">${i + 1}</b>${emb(p.n)}<span class="t"><em>${esc(p.n)}</em><small>${p.w} von ${p.g} Spielen gewonnen${p.cup ? ` · ${p.cup} ${p.cup === 1 ? 'Turniersieg' : 'Turniersiege'}` : ''}</small><span class="bar"><i style="width:${pct(p.w, p.g)}%"></i></span></span><b class="pc">${pct(p.w, p.g)} %</b></button>`).join('')}</div>
  <div class="gh">Letzte Partien</div><div class="list">${rec.map(e => { const mx = Math.max(...e.s); return `<button class="row" data-a="linfo" data-id="${esc(e.id)}"><span class="t">${e.ns.map((n, i) => e.s[i] === mx && !e.dr ? `<b>${esc(n)}</b>` : esc(n)).join(' – ')}<small>${e.k === 'm' ? 'Turnier' : 'Einzelspiel'} · ${new Date(e.at).toLocaleDateString('de')}</small></span><span class="r">${e.ns.length === 2 && !e.dr ? e.s.join(' : ') : e.dr ? 'Unentschieden' : ''}${chev}</span></button>`; }).join('')}</div>` };
};
A.player = d => go('player', { n: d.n });
V.player = ({ n }) => {
  const p = stats().find(x => key(x.n) === key(n)); if (!p) return { title: n, html: '<div class="empty">Keine Partien.</div>' };
  let k = 0; const f = [...p.form].reverse(); while (f[k] && f[k] === f[0]) k++;
  const th = [...p.th.values()].sort((a, b) => b.g - a.g || b.w - a.w), best = th.filter(t => t.g >= 2).sort((a, b) => b.w / b.g - a.w / a.g || b.g - a.g)[0], c = prof(p.n)?.col || 'K';
  return { title: p.n, html: `<div class="banner">${scene(c)}<div>${emb(p.n)}<h2>${esc(p.n)}</h2></div></div>
  <div class="kpi"><div><b>${pct(p.w, p.g)} %</b>Siegquote</div><div><b>${p.w}</b>${p.w === 1 ? 'Sieg' : 'Siege'}</div><div><b>${p.g}</b>${p.g === 1 ? 'Spiel' : 'Spiele'}</div><div><b>${p.cup}</b>Turniersiege</div></div>
  <div class="gh">Form</div><div class="form">${p.form.slice(-10).map(x => `<i class="${x}">${x}</i>`).join('')}<span>${k > 1 && f[0] !== 'U' ? `${k} ${f[0] === 'S' ? 'Siege' : 'Niederlagen'} in Folge` : ''}</span></div>
  ${p.vs.size ? `<div class="gh">Gegen</div><div class="list">${[...p.vs.values()].sort((a, b) => b.w + b.l - a.w - a.l).map(v => `<button class="row" data-a="player" data-n="${esc(v.n)}">${emb(v.n)}<span class="t">${esc(v.n)}<span class="bar"><i style="width:${pct(v.w, v.w + v.l)}%"></i></span></span><b>${v.w} : ${v.l}</b></button>`).join('')}</div>` : ''}
  ${th.length ? `<div class="gh">Meistgespielte Packs</div><div class="grid g3">${th.slice(0, 6).map(t => `<div>${tile(P[t.id], 'pack')}<p class="gf" style="padding:6px 0 0;text-align:center">${t.w} von ${t.g} gewonnen</p></div>`).join('')}</div>${best ? `<p class="gf">Beste Quote: ${esc(P[best.id].theme)} mit ${pct(best.w, best.g)} %</p>` : ''}<div class="gh">Farben</div><div class="list">${[...'WUBRG'].filter(x => p.col[x]).map(x => `<div class="row"><span class="pip ${x}">${ms(x.toLowerCase())}</span><span class="t">${COL[x]}<span class="bar"><i style="width:${pct(p.col[x].w, p.col[x].g)}%"></i></span></span><span class="r">${p.col[x].w} von ${p.col[x].g}</span></div>`).join('')}</div>` : ''}
  ${p.tn ? `<p class="gf">Zugdauer im Schnitt: ${mmss(p.ms / p.tn * 1000)} Minuten</p>` : ''}` };
};
A.linfo = ({ id }) => { const e = S.stat.log.find(x => x.id === id), t = e.k === 'm' && S.play.tours.find(t => id.startsWith('m' + t.id + '.')), mx = Math.max(...e.s); sheet(e.k === 'm' ? 'Turnierpartie' : 'Einzelspiel', () => `<p class="sub" style="margin:0;text-align:center">${new Date(e.at).toLocaleDateString('de', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><div class="list">${e.ns.map((n, i) => `<div class="row">${emb(n)}<span class="t">${esc(n)}${e.pk?.[i]?.length ? `<small>${esc(deckName(e.pk[i]))}</small>` : ''}</span><span class="r">${e.dr ? 'Unentschieden' : e.ns.length === 2 ? e.s[i] : e.s[i] === mx ? 'Sieg' : ''}</span></div>`).join('')}</div>${t ? `<div class="btns"><button class="btn sec" data-a="ltour" data-id="${t.id}">Zum Turnier</button></div>` : e.k === 'g' ? `<div class="btns"><button class="btn sec danger" data-a="ldel" data-id="${esc(id)}">Partie löschen</button></div>` : ''}`); };
A.ltour = ({ id }) => toTab('tour', [{ v: 'tour' }, { v: 'tournament', id }]);
A.ldel = ({ id }) => ask('Partie löschen?', 'Sie zählt dann nicht mehr in der Statistik.', 'Löschen', () => { dropLog(id); refresh(); });
