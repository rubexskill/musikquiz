// Statistik über alles bisher: alle Runden, beide Modi. Rechnet stats.js, hier steht nur die Ansicht.
import { S, bestOf, comesFrom, nameOf, on, readStats } from './state.js';
import { button, h, icon, put, segmented, tick, withLimit } from './ui.js';
import { go, screen } from './nav.js';
import { page, plural } from './lists.js';
import { decadeBars, fact, facts } from './play.js';
import { decadeName } from './pool.js';
import { heartCount, loadHearts } from './heart.js';
import { FEW, one, percent, span, summary } from './stats.js';

// Welche Playlists passen zu einem alten Eintrag? Heißt die Auswahl von damals wie eine davon, war es diese.
const listsOf = (e) => {
  const l = S.lists.filter((x) => x.ids.includes(e.id) || x.off?.includes(e.id)), one1 = l.find((x) => x.name === e.set || nameOf(x) === e.set);
  return (one1 ? [one1] : l).map((x) => [x.id, nameOf(x)]);
};
const DAY = { day: 'numeric', month: 'numeric' };
const short = (t, unit) => new Date(t).toLocaleDateString('de-DE', unit === 'month' ? { month: 'short', year: '2-digit' } : DAY);
const long = (t, unit) => (unit === 'week' ? 'Woche ab ' : '') + new Date(t).toLocaleDateString('de-DE', unit === 'month' ? { month: 'long', year: 'numeric' } : { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
let kind = 'rate'; // was das Diagramm zeigt, bleibt beim Wechsel der Spielart stehen

// Entwicklung: ein Balken je Tag, Woche oder Monat, an dem gespielt wurde. Antippen zeigt den genauen Wert.
const development = (time) => {
  const head = h('h2', {}, 'Entwicklung'), { unit, buckets } = time ?? { buckets: [] };
  if (buckets.length < 2) return h('section', {}, head, h('p', { class: 'dimtext' }, 'Sobald ihr an zwei verschiedenen Tagen gespielt habt, seht ihr hier, ob ihr besser werdet.'));
  const say = h('p', { class: 'chart-say', role: 'status' }), plot = h('div', { class: 'plot' }), feet = h('div', { class: 'plot-feet', 'aria-hidden': 'true' }); let pick = buckets.length - 1;
  const text = (b) => (kind === 'rate' ? (b.rate == null ? 'ohne Wertung' : `${percent(b.rate)} Treffer`) : plural(b.n, 'Song', 'Songs'));
  const paint = () => {
    const most = Math.max(...buckets.map((b) => b.n)), step = [5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((x) => most / x <= 4) ?? 5000, top = kind === 'rate' ? 1 : Math.ceil(most / step) * step;
    const lines = kind === 'rate' ? [0.5, 1] : [top / 2, top];
    put(plot, lines.map((v) => h('i', { class: 'rule', vars: { '--y': v / top } }, h('span', {}, kind === 'rate' ? percent(v) : one(v)))),
      buckets.map((b, i) => { const v = kind === 'rate' ? b.rate ?? 0 : b.n / top; return h('button', { type: 'button', class: `col1 ${i === pick ? 'on' : ''} ${kind === 'rate' && b.rate == null ? 'off' : ''}`, 'aria-pressed': i === pick, 'aria-label': `${long(b.t, unit)}: ${text(b)}`, onclick: () => choose(i) }, h('i', { vars: { '--h': Math.max(0.018, v) } })); }));
    mark();
  };
  const choose = (i) => { if (i === pick) return; pick = i; tick(); mark(); };
  // Die Balken sind auf dem iPhone schmal: Man kann auch einfach mit dem Finger darüberfahren.
  const slide = (e) => { if (e.type === 'pointermove' && !e.buttons && e.pointerType !== 'touch') return; const i = [...plot.querySelectorAll('.col1')].findIndex((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; }); if (i >= 0) choose(i); };
  plot.addEventListener('pointerdown', slide); plot.addEventListener('pointermove', slide);
  const mark = () => { [...plot.querySelectorAll('.col1')].forEach((b, i) => { b.classList.toggle('on', i === pick); b.setAttribute('aria-pressed', i === pick); }); const b = buckets[pick]; put(say, h('b', {}, text(b)), h('span', {}, long(b.t, unit), kind === 'rate' ? `, ${plural(b.n, 'Song', 'Songs')}` : '')); };
  put(feet, h('span', {}, short(buckets[0].t, unit)), h('span', {}, short(buckets.at(-1).t, unit)));
  paint();
  return h('section', { class: 'grow' }, h('div', { class: 'split' }, head, h('div', { class: 'mini' }, segmented([['rate', 'Treffer'], ['songs', 'Songs']], kind, (v) => { kind = v; paint(); }, 'Was zeigt das Diagramm?'))), say, plot, feet);
};

const modePart = (m, title) => {
  const share = (x) => (x.n ? percent(x.ok / x.n) : '–'), best = bestOf(title ? 'title' : 'year');
  const list = title ? [fact(share(m.titles), 'Titel gewusst'), fact(share(m.artists), 'Künstler gewusst')]
    : [fact(m.rated ? percent(m.near / m.rated) : '–', 'Jahr auf ±2 getroffen'), fact(m.rated ? percent(m.exact / m.rated) : '–', 'Genau getroffen'), fact(m.avg == null ? '–' : one(m.avg), 'Jahre daneben im Schnitt')];
  const word = title ? 'gewusst' : 'Treffer', edge = (name, d) => h('div', { class: 'edge-d' }, h('span', {}, name), h('b', {}, decadeName(d.d)), h('small', {}, `${percent(d.rate)} ${word}`), !title && h('small', {}, `Ø ${one(d.off / d.rated)} ${one(d.off / d.rated) === '1' ? 'Jahr' : 'Jahre'} daneben`));
  const known = new Map(m.decades.map((d) => [d.d, d])), bars = Array.from({ length: 8 }, (_, i) => 1950 + i * 10).map((d) => { const x = known.get(d); return { d, value: x?.rate ?? 0, text: x?.rate == null ? '' : `${Math.round(x.rate * 100)}`, say: x?.rate == null ? 'noch nichts' : `${percent(x.rate)} ${word} bei ${plural(x.rated, 'Song', 'Songs')}` }; });
  return [facts(fact([icon('flame', 36), String(best)], 'Beste Serie', 'hot'), list),
    m.unknown > 0 && h('p', { class: 'dimtext hint' }, title ? `Bei ${plural(m.unknown, 'älteren Song', 'älteren Songs')} wurde noch nicht gemerkt, ob ihr ihn wusstet. ${m.unknown === 1 ? 'Er zählt' : 'Sie zählen'} hier nicht mit.` : `${plural(m.unknown, 'Song', 'Songs')} ohne Tipp ${m.unknown === 1 ? 'zählt' : 'zählen'} hier nicht mit.`),
    h('div', { class: 'duo2' },
      h('section', {}, h('h2', {}, 'Jahrzehnte'), m.ends ? h('div', { class: 'edges' }, edge('Am stärksten', m.ends.top), edge('Am schwächsten', m.ends.low)) : h('p', { class: 'dimtext' }, `Für stark und schwach braucht es zwei Jahrzehnte mit je ${FEW} Songs.`),
        decadeBars(bars, `Wie viel Prozent ${word} je Jahrzehnt`), h('p', { class: 'axis' }, `Prozent ${word} je Jahrzehnt`)),
      development(m.time))];
};

screen('stats', () => {
  const host = h('div', { class: 'stats-in' }), el = page('Statistik', host, null, 'stats');
  const hearts = h('b', {}), paintHearts = () => { hearts.textContent = S.hearts ? heartCount().toLocaleString('de-DE') : '0'; };
  const show = ({ history, rounds }) => {
    const s = summary(history, rounds, { yearOf: (e) => S.fixes.get(e.k) ?? e.year, listsOf, isStray: (e) => comesFrom(e).stray });
    const odd = s.strays > 0 && h('div', { class: 'foot-note oddnote' }, h('p', { class: 'dimtext' }, s.strays === 1 ? '1 gespielter Song steht in keiner eurer Playlists und zählt nicht mit.' : `${s.strays.toLocaleString('de-DE')} gespielte Songs stehen in keiner eurer Playlists und zählen nicht mit.`), button('Im Verlauf ansehen', () => go('history'), 'small quiet'));
    if (!s.songs) return put(host, odd, h('p', { class: 'empty' }, 'Noch keine Songs gespielt. Nach der ersten Runde stehen hier eure Zahlen.'));
    const both = s.year.songs > 0 && s.title.songs > 0, part = h('div', { class: 'stats-mode' }), draw = (t) => put(part, modePart(t ? s.title : s.year, t)); draw(!s.year.songs || (both && S.round?.mode === 'title'));
    paintHearts();
    const top = s.lists.slice(0, 5), most = top[0]?.n ?? 1;
    put(host, facts(fact(span(s.ms), 'Spielzeit'), fact(s.rounds.toLocaleString('de-DE'), s.rounds === 1 ? 'Runde' : 'Runden'), fact(s.songs.toLocaleString('de-DE'), s.songs === 1 ? 'Song' : 'Songs'), h('div', { class: 'fact' }, hearts, h('span', {}, 'Herz-Songs'))),
      both ? segmented([[false, 'Jahr raten'], [true, 'Titel & Künstler']], !s.year.songs || S.round?.mode === 'title', draw, 'Spielart') : h('h2', { class: 'which' }, s.year.songs ? 'Jahr raten' : 'Titel & Künstler'), part,
      top.length > 0 && h('section', {}, h('h2', {}, 'Meistgespielte Playlists'), h('div', { class: 'tops' }, top.map((l) => h('div', { class: 'part', vars: { '--h': l.n / most } }, h('span', {}, l.name || 'Entfernte Playlist'), h('b', {}, plural(Math.max(1, Math.round(l.n)), 'Song', 'Songs')), h('i'))))),
      odd, s.about && h('p', { class: 'dimtext foot-note' }, 'Spielzeit und Zahl der Runden wurden vor Version 6 nicht gespeichert. Für diese Zeit sind sie, wie auch die Playlists, aus dem Verlauf geschätzt.'));
  };
  const read = () => {
    put(host, h('p', { class: 'empty late' }, 'Einen Moment …'));
    withLimit(readStats(), 8000).then(show).catch((e) => { console.warn(e); put(host, h('p', { class: 'empty' }, 'Die Statistik ist gerade nicht lesbar.'), button('Nochmal versuchen', read, 'quiet')); });
  };
  const off = on('hearts', paintHearts); el.leave = off;
  read(); loadHearts();
  return el;
});
