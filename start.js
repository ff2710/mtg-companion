// Start: Daten laden, dann anzeigen
(async () => {
  try { const r = await fetch('data.json'); if (!r.ok) throw 0; D = await r.json(); }
  catch { $('#page').innerHTML = empty('packs', 'Packs konnten nicht geladen werden', 'Prüfe die Verbindung.', '<button class="btn sec" onclick="location.reload()">Erneut versuchen</button>'); return; }
  indexPacks(); migrateTours();
  if (!S.stat.log.length) { // vorhandene Drafts und Turniere einmalig übernehmen
    for (const d of S.play.drafts) S.stat.log.push({ id: 'd' + d.id, at: d.at, u: 1, k: 'd', ns: d.names, pk: d.taken });
    for (const t of S.play.tours) t.rounds.forEach((ms, r) => ms.forEach((g, m) => { if (g.f && !g.bye) S.stat.log.push({ id: mid(t, r, m), at: t.at, u: 1, k: 'm', ns: [t.pl[g.a].name, t.pl[g.b].name], s: [...g.s], dr: +(g.s[0] + g.s[1] === 0), pk: [t.decks[0][g.a] || [], t.decks[0][g.b] || []] }); }));
  }
  if (L) { L.log = L.log.filter(l => l.k === 'life' || l.k === 'cmd'); L.p.forEach(p => { p.bg ||= 'sym'; p.pk ||= []; p.ms ||= 0; p.tn ||= 0; }); L.id ||= uid(); L.turn ??= null; L.cur ||= 0; }
  ready = true; render();
  loadK().then(() => { refresh(); fillCards(); }); // die App wartet nicht auf die Sammlung
  if (L && !L.p.every(lost) && tab === 'life') openLife();
  startSync(); navigator.storage?.persist?.().catch(() => {});
})();
// Offline-Betrieb, siehe sw.js. Eine neue Fassung erscheint beim nächsten Öffnen.
if ('serviceWorker' in navigator && !window.claude) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
