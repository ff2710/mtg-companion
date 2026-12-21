// Jumpstart: Startseite mit Kacheln für Draft, Turnier, Packs und Statistik
V.js = () => {
  const pool = inPool(), run = S.play.tours.find(t => champion(t) === null), top = stats().filter(p => p.g).slice(0, 3), d = S.play.drafts[0];
  const cards = ['W', 'U', 'B', 'R', 'G'].map(c => pool.find(i => P[i].col === c)).filter(Boolean);
  const T = (k, c, icon, title, sub, extra = '', cl = '') => `<button class="sec ${c} ${cl}" data-a="sec" data-k="${k}"><span class="si">${ic(icon, 30)}</span>${extra}<span class="st"><b>${title}</b><small>${sub}</small></span></button>`;
  return { title: 'Jumpstart', right: `<button data-a="settings" aria-label="Einstellungen">${ic('gear')}</button>`, html: `<div class="secs">
  ${T('draft', 'U', 'draft', 'Draft', X ? 'Draft läuft, weitermachen' : d ? 'Zuletzt: ' + d.names.map(esc).join(', ') : 'Packs verteilen')}
  ${T('tour', 'R', 'cup', 'Turnier', run ? 'Läuft: ' + run.pl.map(p => esc(p.name)).join(', ') : S.play.tours.length ? `${S.play.tours.length} gespielt` : 'Duell bis acht Spieler')}
  ${T('packs', 'G', 'packs', 'Packs', `${pool.length} im Cube`, `<span class="fan">${cards.map(i => face(P[i])).join('')}</span>`, 'wide')}
  ${T('stat', 'B', 'chart', 'Statistik', top.length ? '' : 'Siege, Duelle und beste Packs', top.length ? `<span class="tops">${top.map((p, i) => `<span><i>${i + 1}</i><em>${esc(p.n)}</em><b>${pct(p.w, p.g)} %</b></span>`).join('')}</span>` : '', 'wide low')}</div>` };
};
