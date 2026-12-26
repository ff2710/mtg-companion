// Jumpstart: Startseite. Eine Kachel je Eintrag in SECTIONS (core.js), oben steht, was gerade läuft.
// TILE[id]() liefert die zweite Zeile (sub) und etwas zum Ansehen (extra).
const pips = cols => `<span class="ex">${cols.map(c => `<span class="pip ${c}">${gl(c)}</span>`).join('')}</span>`;
const TILE = {
  draft() {
    const d = S.play.drafts[0];
    return d ? { sub: 'Zuletzt: ' + d.names.map(esc).join(', '), extra: pips(d.taken.map(t => P[t[0]]?.col[0] || 'K').slice(0, 3)) } : { sub: 'Packs verteilen' };
  },
  tour() {
    const n = S.play.tours.length, t = S.play.tours[0];
    return n ? { sub: `${n} gespielt`, extra: pips(t.pl.map(p => prof(p.name)?.col || 'K').slice(0, 3)) } : { sub: 'Duell bis acht Spieler' };
  },
  packs() {
    const pool = inPool(), cards = ['W', 'U', 'B', 'R', 'G'].map(c => pool.find(i => P[i].col === c)).filter(Boolean);
    return { sub: `${pool.length} im Cube`, extra: `<span class="fan">${cards.map(i => face(P[i])).join('')}</span>` };
  },
  stat() {
    const top = stats().filter(p => p.g).slice(0, 3);
    return top.length
      ? { sub: 'Siegquote', extra: `<span class="tops">${top.map((p, i) => `<span><i>${i + 1}</i><em>${esc(p.n)}</em><b>${pct(p.w, p.g)} %</b></span>`).join('')}</span>` }
      : { sub: 'Siege und Duelle' };
  }
};
V.js = () => {
  const t = S.play.tours[0], run = t && !allDone(t) && L?.match?.t !== t.id;
  const tiles = SECTIONS.map(s => {
    const { sub = '', extra = '' } = TILE[s.id]?.() || {};
    return `<button class="jt${s.wide ? ' wide' : ''}" data-a="sec" data-k="${s.id}">${ic(s.icon)}${extra}<span class="st"><b>${s.title}</b><small>${sub}</small></span></button>`;
  });
  return {
    title: 'Jumpstart', right: `<button data-a="settings" aria-label="Einstellungen">${ic('gear')}</button>`,
    html: `${X ? notice('Draft läuft', X.names.map(esc).join(', '), '<em>Weiter</em>', 'dresume') : ''}
    ${run ? notice('Turnier läuft', t.pl.map(p => esc(p.name)).join(', '), '<em>Weiter</em>', 'ltour', { id: t.id }) : ''}
    <div class="secs">${tiles.join('')}</div>`
  };
};
