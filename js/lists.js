// Sets bearbeiten, Songs ausschließen, Jahre prüfen, Verlauf.
import { countDecades, decadeOf, shares } from './pool.js';
import { S, addList, checkYears, createSet, currentSet, deleteSet, fixYear, job, on, saveSet, setPref, songsOf, yearOf } from './state.js';
import { button, confirmSheet, errorCard, h, icon, iconButton, sheet, tick, toast } from './ui.js';
import { back, go, here, screen } from './nav.js';
import { db } from './store.js';
import { login, parseLinks, readPlaylist, signedIn } from './spotify.js';
import { norm, splitTitle } from './text.js';

const page = (title, body, right) => h('div', { class: 'page' }, h('header', { class: 'bar' }, iconButton('back', 'Zurück', back), typeof title === 'string' ? h('h1', {}, title) : title, right ?? h('span')), h('div', { class: 'scroll' }, body));
const plural = (n, one, many) => `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`;

// ---- Jahr korrigieren ----
export const yearSheet = (song, onDone) => {
  const y = yearOf(song), now = new Date().getFullYear();
  let value = y.year;
  sheet('Jahr korrigieren', (close) => {
    const num = h('output', { class: 'bignum' }, String(value));
    const step = (d) => { value = Math.max(1900, Math.min(now, value + d)); num.textContent = value; tick(); };
    const save = (v) => { fixYear(song, v); close(); onDone?.(); toast(`Gespeichert: ${v}`); };
    const alts = [...new Set([y.year, ...(y.alts ?? []), song.shownYear])].filter((v) => v && v !== y.year);
    return [
      h('p', { class: 'who' }, h('b', {}, splitTitle(song.title).base), h('span', {}, song.artists[0])),
      y.why && h('p', { class: 'dimtext' }, y.why),
      h('div', { class: 'stepper' }, iconButton('minus', 'Ein Jahr früher', () => step(-1)), num, iconButton('plus', 'Ein Jahr später', () => step(1))),
      alts.length > 0 && h('div', { class: 'alts' }, h('span', {}, 'Andere Angaben'), alts.map((v) => button(String(v), () => save(v), 'small quiet'))),
      h('div', { class: 'stack' }, button('Speichern', () => save(value), 'main'), y.fixed && button('Eigene Korrektur entfernen', () => { fixYear(song, null); close(); onDone?.(); }, 'quiet')),
    ];
  });
};

// ---- Set auswählen ----
export const setsSheet = () => sheet('Sets', (close) => [
  h('ul', { class: 'list' }, S.sets.map((s) => h('li', {}, h('button', { type: 'button', class: `row ${s === currentSet() ? 'now' : ''}`, onclick: () => { setPref('set', s.id); close(); checkYears(s); go('home', null, { replace: true }); } },
    h('div', {}, h('b', {}, s.name), h('span', {}, plural(songsOf(s).length, 'Song', 'Songs'))), s === currentSet() && icon('check')),
    iconButton('gear', `${s.name} bearbeiten`, () => { setPref('set', s.id); close(); go('set', s.id); })))),
  h('div', { class: 'stack' }, button('Neues Set', () => { close(); go('set', createSet(freeName()).id); }, 'quiet')),
]);
export const freeName = () => { const used = new Set(S.sets.map((s) => s.name)); return ['Party', 'Deutsch', 'Klassiker'].find((n) => S.sets.length && !used.has(n)) ?? (S.sets.length ? `Set ${S.sets.length + 1}` : 'Unsere Songs'); };

// ---- Set bearbeiten ----
screen('set', (id) => {
  const set = S.sets.find((s) => s.id === id);
  if (!set) { queueMicrotask(back); return null; }
  const now = new Date().getFullYear();
  const box = h('textarea', { rows: 1, placeholder: 'Playlist-Link einfügen', 'aria-label': 'Playlist-Links', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', inputmode: 'url' });
  const out = h('div', { class: 'results' }), lists = h('ul', { class: 'list' }), years = h('div', { class: 'yearbar' }), mix = h('section', { class: 'mix' }), more = h('ul', { class: 'list' });
  const grow = () => { box.style.height = 'auto'; box.style.height = `${Math.min(140, box.scrollHeight)}px`; addBtn.disabled = !box.value.trim(); };
  const addBtn = button('Hinzufügen', () => add(box.value), 'small', { disabled: true });
  const pasteBtn = button('Einfügen', async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { box.value = t.trim(); grow(); add(box.value); } } catch { box.focus(); toast('Ins Feld tippen und „Einsetzen“ wählen'); }
  }, 'small quiet');

  let loading = false;
  const add = async (text) => {
    if (loading) return;
    out.replaceChildren();
    if (!signedIn()) return out.replaceChildren(errorCard({ code: 'login' }, { login }));
    let ids; try { ids = parseLinks(text); } catch (e) { return out.replaceChildren(errorCard(e)); }
    loading = true; addBtn.disabled = pasteBtn.disabled = true; box.blur();
    let good = 0;
    for (const pid of ids) {
      const bar = h('progress', { max: 1 }), info = h('p', {}, 'Playlist wird gelesen …'), card = h('div', { class: 'loading' }, info, bar);
      out.append(card);
      try {
        const p = await readPlaylist(pid, (n, total) => { info.textContent = `${n} von ${total} Songs gelesen`; bar.max = total || 1; bar.value = n; });
        await addList(set, p); good++;
        card.replaceWith(h('p', { class: 'ok' }, icon('check', 20), `${p.name}: ${plural(p.tracks.length, 'Song', 'Songs')}`));
        paint(); checkYears(set);
      } catch (e) { console.warn(e); card.replaceWith(errorCard(e, { login, settings: () => go('settings'), retry: () => add(`spotify:playlist:${pid}`) })); }
    }
    loading = false; pasteBtn.disabled = false;
    if (good) box.value = '';
    grow();
  };

  const paintLists = () => lists.replaceChildren(...set.lists.map((l) => h('li', {}, h('div', { class: 'row' }, h('div', {}, h('b', {}, l.name), h('span', {}, plural(l.ids.length, 'Song', 'Songs')))),
    iconButton('again', `${l.name} neu einlesen`, () => add(`spotify:playlist:${l.id}`)),
    iconButton('close', `${l.name} entfernen`, () => confirmSheet('Playlist entfernen?', `„${l.name}“ verschwindet nur aus diesem Set, nicht aus Spotify.`, 'Entfernen', () => { set.lists = set.lists.filter((x) => x !== l); saveSet(set); paint(); }, 'danger')))));

  const paintYears = () => {
    const mine = job.set === set.id;
    if (!mine || job.status === 'done' || job.status === 'idle' || !job.total) { years.hidden = true; return; }
    years.hidden = false;
    const left = job.total - job.done, min = Math.ceil(left / 45);
    years.replaceChildren(h('div', {}, h('b', {}, `Jahre werden geprüft: ${job.done} von ${job.total}`), h('span', {}, job.status === 'waiting' ? 'MusicBrainz ist gerade nicht erreichbar, es wird weiter versucht.' : `Etwa ${plural(min, 'Minute', 'Minuten')}. Ihr könnt schon losspielen, solange die App offen ist, läuft es weiter.`)), h('progress', { max: job.total, value: job.done }));
  };

  // Verteilung der Jahrzehnte mit Ausgleich und Zeitraum
  let bars;
  const paintBars = () => {
    const no = new Set(set.excluded), all = songsOf(set).filter((s) => !no.has(s.k)).map((s) => ({ year: yearOf(s).year }));
    const inside = all.filter((e) => e.year >= set.from && e.year <= set.to), share = shares(countDecades(inside), set.balance / 100), counts = countDecades(all);
    const top = Math.max(...share.values(), 0.01), first = Math.min(1950, ...Object.keys(counts).map(Number)), list = [];
    for (let d = first; d <= decadeOf(now); d += 10) list.push(h('div', { class: `bar-d d${Math.max(1950, d)} ${share.has(d) ? '' : 'off'}`, vars: { '--h': (share.get(d) ?? 0) / top }, title: plural(counts[d] ?? 0, 'Song', 'Songs') }, h('i'), h('span', {}, String(d % 100).padStart(2, '0'))));
    bars.replaceChildren(...list);
    range.textContent = set.from <= 1950 && set.to >= now ? 'Alle Jahre' : `${set.from <= 1950 ? 'bis' : `${set.from} bis`} ${set.to >= now ? 'heute' : set.to}`;
    amount.textContent = plural(inside.length, 'Song', 'Songs');
  };
  const range = h('b'), amount = h('span');
  const paintMix = () => {
    if (!songsOf(set).length) { mix.hidden = true; return; }
    mix.hidden = false; bars = h('div', { class: 'bars', role: 'img', 'aria-label': 'Wie oft jedes Jahrzehnt drankommt' });
    const slide = (label, min, max, value, onInput, cls = '') => h('input', { type: 'range', class: cls, min: String(min), max: String(max), value: String(value), 'aria-label': label, oninput: (e) => { onInput(+e.target.value, e.target); paintBars(); }, onchange: () => saveSet(set) });
    const lo = slide('Von Jahr', 1950, now, Math.max(1950, set.from), (v, t) => { set.from = Math.min(v, set.to - 4); if (set.from <= 1950) set.from = 1900; t.value = Math.max(1950, set.from); span(); }, 'lo');
    const hi = slide('Bis Jahr', 1950, now, set.to, (v, t) => { set.to = Math.max(v, Math.max(1950, set.from) + 4); t.value = set.to; span(); }, 'hi');
    const two = h('div', { class: 'two' }, h('i'), lo, hi);
    const span = () => { const p = (v) => (Math.max(1950, v) - 1950) / (now - 1950); two.style.setProperty('--a', p(set.from)); two.style.setProperty('--b', p(set.to)); };
    span();
    mix.replaceChildren(h('h2', {}, 'Mischen'), bars,
      h('div', { class: 'field' }, h('div', { class: 'split' }, h('span', {}, 'Zeitraum'), h('span', {}, range, ' · ', amount)), two),
      h('div', { class: 'field' }, h('div', { class: 'split' }, h('span', {}, 'Jahrzehnte ausgleichen')), slide('Jahrzehnte ausgleichen', 0, 100, set.balance, (v) => { set.balance = v; fill(); }, 'one'), h('div', { class: 'split tiny' }, h('span', {}, 'Wie in der Playlist'), h('span', {}, 'Alle gleich oft'))));
    const one = mix.querySelector('.one'), fill = () => one.style.setProperty('--b', set.balance / 100); fill();
    paintBars();
  };
  const paintMore = () => {
    const songs = songsOf(set); if (!songs.length) return more.replaceChildren();
    const unsure = songs.filter((s) => yearOf(s).known && yearOf(s).flag === 'unsicher').length, out1 = set.excluded.length;
    const link = (text, sub, to) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => go(to, set.id) }, h('div', {}, h('b', {}, text), h('span', {}, sub)), icon('next', 20)));
    more.replaceChildren(link('Songs ansehen', `${plural(songs.length, 'Song', 'Songs')}${out1 ? `, ${out1} ausgeschlossen` : ''}. Achtung, verrät die Titel.`, 'songs'), link('Jahre prüfen', unsure ? `${unsure} unsicher` : 'Nichts Unsicheres', 'years'));
  };
  const paint = () => { paintLists(); paintYears(); paintMix(); paintMore(); };

  const name = h('input', { type: 'text', class: 'title', value: set.name, maxlength: '24', 'aria-label': 'Name des Sets', autocomplete: 'off', enterkeyhint: 'done', onchange: () => { set.name = name.value.trim() || 'Ohne Namen'; name.value = set.name; saveSet(set); }, onkeydown: (e) => { if (e.key === 'Enter') name.blur(); } });
  box.addEventListener('input', grow);
  const el = page(name, [
    h('section', { class: 'adder' }, h('div', { class: 'addrow' }, box, pasteBtn), addBtn, out), lists, years, mix, more,
    h('div', { class: 'stack end' }, button('Set löschen', () => confirmSheet('Set löschen?', `„${set.name}“ mit allen Einstellungen wird gelöscht. Eure Playlists in Spotify bleiben.`, 'Löschen', () => { deleteSet(set); go('home', null, { replace: true }); }, 'danger'), 'quiet')),
  ]);
  let wait = 0;
  const off = on('years', () => { paintYears(); if (!wait) wait = setTimeout(() => { wait = 0; if (bars && here() === 'set') { paintBars(); paintMore(); } }, 600); });
  el.leave = () => { off(); clearTimeout(wait); };
  paint(); checkYears(set);
  return el;
});

// Lange Listen in Portionen aufbauen, damit nichts ruckelt.
const longList = (items, row, empty) => {
  const ul = h('ul', { class: 'list' }), end = h('div', { class: 'sentinel' }); let n = 0;
  const add = () => { ul.append(...items.slice(n, n + 60).map(row)); n += 60; if (n >= items.length) { io.disconnect(); end.remove(); } };
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) add(); }, { rootMargin: '600px' });
  add(); if (n < items.length) io.observe(end);
  return items.length ? [ul, end] : [h('p', { class: 'empty' }, empty)];
};
const finder = (onFind) => h('label', { class: 'find' }, icon('search', 20), h('input', { type: 'search', placeholder: 'Suchen', 'aria-label': 'Suchen', autocomplete: 'off', enterkeyhint: 'search', oninput: (e) => onFind(norm(e.target.value)) }));
const matches = (s, q) => !q || norm(`${s.title} ${(s.artists ?? []).join(' ')}`).includes(q);

screen('songs', (id) => {
  const set = S.sets.find((s) => s.id === id); if (!set) { queueMicrotask(back); return null; }
  const all = songsOf(set).slice().sort((a, b) => a.artists[0].localeCompare(b.artists[0], 'de') || a.title.localeCompare(b.title, 'de')), host = h('div');
  const row = (s) => {
    const y = yearOf(s), li = h('li'), draw = () => {
      const off = set.excluded.includes(s.k);
      li.className = off ? 'dim' : '';
      li.replaceChildren(h('div', { class: 'row' }, h('b', { class: 'yr' }, String(y.year)), h('div', {}, h('b', {}, splitTitle(s.title).base), h('span', {}, s.artists.join(', ')))),
        h('button', { type: 'button', class: 'btn small quiet', 'aria-pressed': off, onclick: () => { set.excluded = off ? set.excluded.filter((k) => k !== s.k) : [...set.excluded, s.k]; saveSet(set); draw(); } }, off ? 'Wieder dabei' : 'Ausschließen'));
    };
    draw(); return li;
  };
  const show = (q) => host.replaceChildren(...longList(all.filter((s) => matches(s, q)), row, 'Kein Song gefunden.'));
  show(''); return page('Songs', [finder(show), host]);
});

screen('years', (id) => {
  const set = S.sets.find((s) => s.id === id); if (!set) { queueMicrotask(back); return null; }
  const body = h('div'), info = (s) => ({ s, y: yearOf(s) });
  const all = songsOf(set).map(info).filter((x) => x.y.known), unsure = all.filter((x) => x.y.flag === 'unsicher'), off = all.filter((x) => x.y.flag === 'abweichend').sort((a, b) => Math.abs(b.y.year - b.s.shownYear) - Math.abs(a.y.year - a.s.shownYear)), fixed = all.filter((x) => x.y.fixed);
  const row = ({ s }) => {
    const li = h('li', { class: 'check' }), draw = () => {
      const y = yearOf(s), alts = [...new Set([...(y.alts ?? []), s.shownYear])].filter((v) => v && v !== y.year).slice(0, 2);
      li.replaceChildren(h('button', { type: 'button', class: 'row', onclick: () => yearSheet(s, draw) }, h('b', { class: 'yr' }, String(y.year)), h('div', {}, h('b', {}, splitTitle(s.title).base), h('span', {}, s.artists[0]), h('small', {}, y.fixed ? 'Von euch festgelegt' : y.why))),
        y.fixed ? icon('check', 22) : h('div', { class: 'quick' }, button('Stimmt', () => { fixYear(s, y.year); tick(); draw(); }, 'small'), alts.map((v) => button(String(v), () => { fixYear(s, v); tick(); draw(); }, 'small quiet', { 'aria-label': `Auf ${v} ändern` }))));
    };
    draw(); return li;
  };
  body.append(h('section', {}, h('h2', {}, `Unsicher (${unsure.length})`), ...longList(unsure, row, 'Alles klar. Bei keinem Song ist das Jahr unsicher.')),
    off.length ? h('details', {}, h('summary', {}, `Weicht von Spotify ab (${off.length})`), h('p', { class: 'dimtext' }, 'Meist Remaster oder Sampler: Spotify zeigt das Jahr der Neuauflage, hier steht das Original.'), ...longList(off, row, '')) : '',
    fixed.length ? h('details', {}, h('summary', {}, `Von euch festgelegt (${fixed.length})`), ...longList(fixed, row, '')) : '');
  return page('Jahre prüfen', body);
});

// ---- Verlauf ----
screen('history', () => {
  const host = h('div'), el = page('Verlauf', [finder((q) => show(q)), host]);
  let items = [];
  const day = (t) => { const d = new Date(t), n = new Date(), days = Math.round((new Date(n.toDateString()) - new Date(d.toDateString())) / 864e5); return days === 0 ? 'Heute' : days === 1 ? 'Gestern' : d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() && { year: 'numeric' }) }); };
  const show = (q) => {
    let last = '';
    host.replaceChildren(...longList(items.filter((i) => matches(i, q)), (i) => {
      const d = day(i.at), head = d !== last && h('h2', {}, d); last = d;
      return h('li', { class: head ? 'newday' : '' }, head, h('a', { class: 'row', href: i.url, target: '_blank', rel: 'noopener' }, i.img ? h('img', { src: i.img, alt: '', loading: 'lazy' }) : h('span', { class: 'nocover' }), h('div', {}, h('b', {}, splitTitle(i.title).base), h('span', {}, i.artists.join(', '))), h('b', { class: 'yr' }, String(S.fixes.get(i.k) ?? i.year)), icon('out', 16)));
    }, q ? 'Nichts gefunden.' : 'Noch keine Songs gespielt.'));
  };
  db.all('history').then((l) => { items = l.sort((a, b) => b.at - a.at); show(''); });
  return el;
});
