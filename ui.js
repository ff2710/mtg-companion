/* Bausteine der Oberfläche: Icons, Kartenbilder, Zeilen, Segmente, Schalter, Leerzustände.
   Neue Ansichten setzen sich nur hieraus zusammen, Aussehen steht in styles.css. */

// ---- Icons: 24er Raster, eine Strichstärke. Klasse "ln" bleibt auch im aktiven Tab eine Linie.
const gearPath = (() => { // Zahnrad mit acht Zähnen
  const p = [], at = (r, a) => (12 + r * Math.cos(a)).toFixed(1) + ' ' + (12 + r * Math.sin(a)).toFixed(1);
  for (let i = 0; i < 8; i++) { const m = i * Math.PI / 4; p.push(at(6.6, m - .27), at(8.9, m - .17), at(8.9, m + .17), at(6.6, m + .27)); }
  return 'M' + p.join('L') + 'Z';
})();
const I_ = {
  heart: '<path d="M12 20s-7.5-4.6-9-9.3C1.9 7 4.3 4.5 7.2 4.5c2 0 3.7 1.1 4.8 2.9 1.1-1.8 2.8-2.9 4.8-2.9 2.9 0 5.3 2.5 4.2 6.2C19.5 15.4 12 20 12 20z"/>',
  bolt: '<path d="M13.2 3 5.5 13.6h5.3L9.8 21l8.2-11h-5.6z"/>',
  album: '<path d="M7.5 3.5h9A2.5 2.5 0 0 1 19 6v12a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18V6a2.5 2.5 0 0 1 2.5-2.5z"/><path class="cut" d="M8.8 3.5v17M12 8.5h3.5M12 12h3.5"/>',
  scan: '<path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5"/><path d="M4 12h16"/>',
  filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
  tag: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H12l8 8-7.5 7.5-8.5-8zM8 8h.01"/>',
  packs: '<rect x="8" y="3.5" width="12" height="15" rx="2.2"/><path class="ln" d="M5 7v11.5A2.5 2.5 0 0 0 7.5 21H16"/>',
  draft: '<path class="ln" d="M4 7h3.5c5 0 5 10 10 10H21M4 17h3.5c1.7 0 2.8-1.2 3.7-2.7M13.8 9.7C14.7 8.2 15.8 7 17.5 7H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5"/>',
  mix: '<path class="ln" d="M4 7h3.5c5 0 5 10 10 10H21M4 17h3.5c5 0 5-10 10-10H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5"/>',
  cup: '<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5H4c0 3.5 1.5 5 3.9 5.3M16.5 5.5H20c0 3.5-1.5 5-3.9 5.3M12 14v4M8.5 20.5h7M9.5 20.5c0-1.6 1-2.5 2.5-2.5s2.5.9 2.5 2.5"/>',
  chart: '<path d="M5 20v-7h3.5v7zM10.25 20V5h3.5v15zM15.5 20V9.5H19V20z"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.7 8.7h.01M15.3 8.7h.01M12 12h.01M8.7 15.3h.01M15.3 15.3h.01" stroke-width="2.8"/>',
  menu: '<path d="M5 7.5h14M5 12h14M5 16.5h14"/>',
  more: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>',
  gear: `<path d="${gearPath}"/><circle cx="12" cy="12" r="2.8"/>`,
  clock: '<circle class="ln" cx="12" cy="13" r="7.5"/><path class="ln" d="M12 9v4.2l2.6 1.6M9.5 3h5"/>',
  seat: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  who: '<circle cx="12" cy="8.5" r="3.7"/><path class="ln" d="M4.8 19.5c.8-3.6 3.5-5.5 7.2-5.5s6.4 1.9 7.2 5.5"/>',
  shield: '<path d="M12 3.2 19.2 6v5.2c0 4.7-3 8-7.2 9.8-4.2-1.8-7.2-5.1-7.2-9.8V6z"/><path d="M12 3.2 19.2 6v5.2c0 4.7-3 8-7.2 9.8z" fill="currentColor"/>',
  back: '<path d="M14.5 5 8 12l6.5 7"/>',
  next: '<path d="m9.5 5 6.5 7-6.5 7"/>',
  minus: '<path d="M6 12h12"/>',
  flash: '<path d="M13.2 3 5.5 13.6h5.3L9.8 21l8.2-11h-5.6z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5.5 12.5 4.2 4.3L18.5 7.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  undo: '<path d="M8.5 5 4.5 9l4 4M5 9h9a5 5 0 0 1 0 10H9"/>',
  again: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4.5V9H15"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="8.7" cy="10" r="1.5"/><path d="m4.5 17.5 5-4.5 3 2.5 3.5-3.5 4 3.5"/>',
  list: '<path d="M9 7h10.5M9 12h10.5M9 17h10.5M5 7h.01M5 12h.01M5 17h.01"/>',
  exit: '<path d="M10 4.5H7A2.5 2.5 0 0 0 4.5 7v10A2.5 2.5 0 0 0 7 19.5h3M15.5 8l4 4-4 4M19 12H10"/>',
  flag: '<path d="M6 20.5V4.5M6 5c4-2 7 2 12 0v8.5c-5 2-8-2-12 0"/>',
  trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5"/>',
  save: '<path d="M12 4v11M8 11.5l4 4 4-4M5 16v1.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V16"/>',
  open: '<path d="M12 15V4M8 7.5l4-4 4 4M5 16v1.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V16"/>',
  text: '<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4"/>',
  help: '<circle cx="12" cy="12" r="8"/><path d="M9.8 9.8a2.3 2.3 0 1 1 3.3 2.1c-.8.4-1.1.8-1.1 1.6M12 16h.01"/>',
  pen: '<path d="M5 19l.8-3.7L15.5 5.6a1.8 1.8 0 0 1 2.6 0l.3.3a1.8 1.8 0 0 1 0 2.6L8.7 18.2z"/>',
  gc: '<path class="ln" stroke-width="2.3" d="M20 18A10 10 0 1 1 18 4"/><path d="M21.3 1.8 22.6 8 16.7 5.3z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="5.8" fill="currentColor" stroke="none"/>', // Game Changer: Punkt im offenen Kreis
  ban: '<circle cx="12" cy="12" r="8.6" stroke-width="2.6"/><path stroke-width="2.6" d="m6.1 6.1 11.8 11.8"/>', // gebannt: Verbotszeichen
  star: '<path d="m12 4 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill="currentColor"/>'
};
const ic = (n, s) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${I_[n]}</svg>`;
const chev = '<svg class="chev" viewBox="0 0 8 13" aria-hidden="true"><path d="m1.5 1.5 5 5-5 5"/></svg>';

// ---- Magic-Symbole (mana-font, keyrune) und Front-Karten der Packs
const ms = c => `<i class="ms ms-${c}" aria-hidden="true"></i>`;
const cls = col => !col ? 'K' : col.length === 1 ? col : 'M';
const symb = p => p.col.length === 1 ? p.col.toLowerCase() : p.col ? 'multicolor' : 'c';
const FRONT = { j25: 'fj25', j22: 'fj22', jmp: 'fjmp', tle: 'jtla', msh: 'fmsc' }; // Scryfall-Sets der Front-Karten
const ART = ls.get('art', {}), artTry = {}, norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
async function loadArt(set) { // eine Anfrage pro Set, danach aus dem Speicher
  if (!FRONT[set] || ART[set] || artTry[set] || window.claude) return;
  artTry[set] = 1;
  try {
    const m = {}; let u = 'https://api.scryfall.com/cards/search?unique=prints&q=set:' + FRONT[set];
    while (u) {
      const r = await sf(u); if (!r.ok) throw 0; const j = await r.json();
      for (const c of j.data) if (c.image_uris?.normal) m[norm(c.name)] ||= c.image_uris.normal;
      u = j.has_more ? j.next_page : null;
    }
    ART[set] = m; ls.set('art', ART, true); refresh();
  } catch { }
}
function face(p) { // Front-Karte, ohne Netz als flache Zeichnung
  loadArt(p.set);
  const u = ART[p.set]?.[norm(p.theme)], w = Math.max(...p.theme.split(' ').map(x => x.length), 6);
  return `<span class="face ${cls(p.col)}"><span class="art">${ms(symb(p))}</span><span class="cap" style="--cs:${Math.min(p.theme.includes(' ') ? 9 : 11.5, 104 / w).toFixed(1)}cqw">${esc(p.theme)}</span><span class="cap2">${p.set in FRONT ? `<i class="ss ss-${p.set}"></i>` : ms(symb(p))}</span>${u?.startsWith('https://cards.scryfall.io/') ? `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
}
// mark: 'own' Haken, 'wish' Herz, sonst kurzer Text. sub: Zeile unter der Karte
const MARK = { own: ['check', 'im Besitz'], wish: ['heart', 'auf der Wunschliste'] };
const tile = (p, a, mark = '', o = {}) => `<button class="tile" data-a="${a}" data-id="${esc(p.id)}" aria-label="${esc(p.name)}${mark ? ', ' + (MARK[mark]?.[1] || mark) : ''}${o.sub ? ', ' + o.sub : ''}">${face(p)}${p.v ? `<span class="mk nr">${p.v}</span>` : ''}${mark ? `<span class="mk ${mark}">${MARK[mark] ? ic(MARK[mark][0], 14) : mark}</span>` : ''}${o.sub ? `<small>${o.sub}</small>` : ''}</button>`;
const pip = p => `<span class="pip ${cls(p.col)}" role="img" aria-label="${p.col ? [...p.col].map(c => COL[c]).join(', ') : 'Farblos'}">${ms(symb(p))}</span>`;

// ---- Listen und Bedienelemente
const attrs = d => Object.entries(d || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
// flat: Überschrift über etwas ohne Kartenfläche (Raster, Farben, Chips), sitzt dann auf derselben linken Kante
const gh = (l, r = '', flat) => `<h2 class="gh${flat ? ' flat' : ''}"><span>${l}</span>${r === '' ? '' : `<span>${r}</span>`}</h2>`;
// Zeile einer Liste. text und sub dürfen HTML enthalten, Namen also vorher mit esc() schützen.
const row = ({ a, d, icon, text, sub, end = '', nav, danger, off }) => `<button class="row${danger ? ' danger' : ''}" data-a="${a}"${attrs(d)}${off ? ' disabled' : ''}>${icon ? ic(icon, 22) : ''}<span class="t">${text}${sub ? `<small>${sub}</small>` : ''}</span>${end ? `<span class="r">${end}</span>` : ''}${nav ? chev : ''}</button>`;
const list = (...rows) => `<div class="list">${rows.flat().filter(Boolean).join('')}</div>`;
const btn = (text, a, { d, art = '', icon, off } = {}) => `<button class="btn ${art}" data-a="${a}"${attrs(d)}${off ? ' disabled' : ''}>${icon ? ic(icon, 22) : ''}${text}</button>`;
const btns = (...b) => `<div class="btns">${b.flat().filter(Boolean).join('')}</div>`;
const cta = b => `<div class="cta">${b}</div>`; // klebender Hauptknopf einer Seite
const sw = (a, on, label, sub, data = '') => `<button class="row" role="switch" aria-checked="${!!on}" data-a="${a}" ${data}><span class="t">${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="sw"></span></button>`;
const seg = (a, cur, opts, data = '', label = '') => `<div class="seg" role="radiogroup"${label ? ` aria-label="${label}"` : ''} style="--n:${opts.length};--i:${opts.findIndex(([k]) => String(k) === String(cur))}">${opts.map(([k, l]) => `<button role="radio" data-a="${a}" data-k="${k}" ${data} class="${String(k) === String(cur) ? 'on' : ''}" aria-checked="${String(k) === String(cur)}"><span>${l}</span></button>`).join('')}</div>`;
const segrow = (label, s) => `<div class="segrow"><span>${label}</span>${s}</div>`;
const segline = (label, s) => `<div class="row segline"><span class="t">${label}</span>${s}</div>`; // Beschriftung links, kurze Auswahl rechts
// Farbwahl: on(c) sagt, ob c gewählt ist
const manaPick = (a, on, keys = Object.keys(COL), data = '') => `<div class="cols">${keys.map(c => `<button data-a="${a}" data-k="${c}" ${data} aria-label="${CN[c]}" aria-pressed="${on(c)}"><span class="pip ${c}">${gl(c)}</span></button>`).join('')}</div>`;
const empty = (icon, title, text, b = '') => `<div class="empty">${ic(icon, 40)}<b>${title}</b><p>${text}</p>${b}</div>`;
const notice = (title, text, end = '', a = '', d) => { const t = a ? 'button' : 'div'; return `<${t} class="notice"${a ? ` data-a="${a}"${attrs(d)}` : ''}><span><b>${title}</b>${text}</span>${end}</${t}>`; };
const searchField = (id, i, v, ph) => `<label class="search">${ic('search', 20)}<input type="search" id="${id}" data-i="${i}" value="${esc(v)}" placeholder="${ph}" aria-label="${ph}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
const bar = p => `<span class="bar"><i style="width:${p}%"></i></span>`;
const minus = n => String(n).replace('-', '−');

// Namensfelder für Draft und Turnier, mit Auswahl bekannter Spieler
const nameRows = n => Array.from({ length: n }, (_, i) => `<div class="row">${emb(names[i])}<input type="text" id="nm${i}" data-i="name" data-n="${i}" value="${esc(names[i])}" maxlength="18" autocomplete="off" aria-label="Name Spieler ${i + 1}">${allNames().length ? `<button class="icb" data-a="nmpick" data-n="${i}" aria-label="Bekannten Spieler für Platz ${i + 1} wählen">${ic('who', 24)}</button>` : ''}</div>`).join('');
