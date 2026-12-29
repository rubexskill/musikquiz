// Bibliothek: alle Playlists, Auswahl per Häkchen, Sets, Mischen. Dazu Songs, Jahre prüfen und Verlauf.
import { chances, countDecades, decadeName, decadeOf } from './pool.js';
import { S, setOff, aim, filled, openHits, packOf, progressOf, rounds, shareOf, sources, toggleHits, topOf, checkYears, deleteSet, dropList, evenOf, editList, exclude, fixYear, emit, comesFrom, forgetSongs, isJobOf, job, keepList, lastYear, nameOf, on, renameSet, roundName, saveAsSet, saveSel, selName, songsOf, suggest, takeRound, toggleList, choose, useSet, yearOf } from './state.js';
import { button, confirmSheet, errorCard, h, icon, iconButton, put, segmented, sheet, tick, toast, withLimit } from './ui.js';
import { back, go, here, screen } from './nav.js';
import { db } from './store.js';
import { login, myPlaylists, parseLinks, playlistHead, readPlaylist, signedIn, unplayable } from './spotify.js';
import { norm, splitTitle } from './text.js';
import { AppError, explain } from './errors.js';
import { HITS } from './hitdata.js';
import { packId, packName } from './hits.js';
import { findHits, hunt } from './hunt.js';
import { card } from './card.js';
import { fromText, songSheet, yearSheet } from './detail.js';

export const page = (title, body, right, cls = '') => h('div', { class: `page ${cls}` }, h('header', { class: 'bar' }, iconButton('back', 'Zurück', back), h('h1', {}, title), right ?? h('span')), h('div', { class: 'scroll' }, body));
export const plural = (n, one, many) => `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`;
const tile = () => h('span', { class: 'nocover' }, icon('notes', 22));
// Dasselbe Cover-Element wird wiederverwendet: Beim Abhaken baut sich die Liste neu auf, und die Bilder sollen nicht flackern.
const arts = new Map();
const artOf = (l) => { const k = `${l.id} ${l.img}`; if (!arts.has(k)) { if (arts.size > 200) arts.clear(); const el = art(l.img, false); arts.set(k, el); el.addEventListener('error', () => arts.set(k, tile())); } return arts.get(k); };
export const art = (img, lazy = true) => { if (!img) return tile(); const el = h('img', { src: img, alt: '', loading: lazy ? 'lazy' : null, onerror: () => el.replaceWith(tile()) }); return el; };

// ---- Playlists hinzufügen: per Link oder aus der eigenen Spotify-Bibliothek ----
const addSheet = () => {
  const box = h('textarea', { rows: 1, placeholder: 'Playlist-Link einfügen', 'aria-label': 'Playlist-Links', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', inputmode: 'url' });
  const out = h('div', { class: 'results' }), mine = h('div', { class: 'mine' });
  let loading = false, closed = false;
  const grow = () => { box.style.height = 'auto'; box.style.height = `${Math.min(140, box.scrollHeight + 3)}px`; addBtn.hidden = !box.value.trim(); };
  const read = async (pid, info, bar) => { const p = await readPlaylist(pid, (n, total) => { info.textContent = `${n} von ${total} Songs gelesen`; if (bar) { bar.max = total || 1; bar.value = n; } }); await keepList(p); checkYears(S.sel); if (closed) toast(`„${p.name}“ ist jetzt dabei`); return p; };
  // Blatt zu, bevor alles gelesen ist: Es wird fertig gelesen, und das Ergebnis kommt als kurze Meldung.
  const failed = (e) => { console.warn(e); if (closed) toast(`${explain(e).title}. Playlist nicht hinzugefügt.`); };
  const add = async (text) => {
    if (loading) return;
    put(out);
    if (!signedIn()) return put(out, errorCard({ code: 'login' }, { login: () => login() }));
    let ids; try { ids = parseLinks(text); } catch (e) { return put(out, errorCard(e)); }
    loading = true; addBtn.disabled = pasteBtn.disabled = true; box.blur();
    let good = 0;
    const one = async (pid, place) => {
      const bar = h('progress', { max: 1 }), info = h('p', {}, 'Playlist wird gelesen …'), wait = h('div', { class: 'loading' }, info, bar);
      if (place) place.replaceWith(wait); else out.append(wait);
      try { const p = await read(pid, info, bar); good++; wait.replaceWith(h('p', { class: 'ok' }, icon('check', 20), `${p.name}: ${plural(p.tracks.length, 'Song', 'Songs')}`)); }
      catch (e) { failed(e); const err = errorCard(e, { login: () => login(), settings: () => go('settings'), retry: () => one(pid, err) }); wait.replaceWith(err); }
    };
    for (const pid of ids) await one(pid);
    loading = false; addBtn.disabled = pasteBtn.disabled = false;
    if (good) box.value = '';
    grow();
  };
  const addBtn = button('Hinzufügen', () => add(box.value), '', { hidden: true });
  const pasteBtn = button('Einfügen', async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { box.value = t.trim(); grow(); add(box.value); } } catch { box.focus(); toast('Ins Feld tippen und „Einsetzen“ wählen'); }
  }, 'small quiet');
  box.addEventListener('input', grow);

  const showMine = async () => {
    put(mine, h('p', { class: 'dimtext' }, 'Playlists werden geladen …'));
    try {
      const all = (await withLimit(myPlaylists(), 25000, new AppError('timeout'))).filter((p) => p.owner !== 'spotify');
      const row = (p) => {
        const sub = h('span', {}, p.total == null ? '' : plural(p.total, 'Song', 'Songs')), mark = h('span', { class: 'mark' }), li = h('li');
        const draw = () => put(mark, icon(S.lists.some((l) => l.id === p.id) ? 'check' : 'plus', 24));
        li.append(h('button', { type: 'button', class: 'row', onclick: async (e) => {
          const b = e.currentTarget; if (b.disabled || S.lists.some((l) => l.id === p.id)) return;
          b.disabled = true; sub.textContent = 'Wird gelesen …';
          try { const r = await read(p.id, sub); sub.textContent = plural(r.tracks.length, 'Song', 'Songs'); tick(); } catch (x) { failed(x); put(li, errorCard(x, { login: () => login(), retry: () => li.replaceWith(row(p)) })); }
          b.disabled = false; draw();
        } }, art(p.img), h('div', {}, h('b', {}, p.name), sub), mark));
        draw(); return li;
      };
      put(mine, h('h2', {}, 'Aus eurem Spotify'), all.length ? h('ul', { class: 'list' }, all.map(row)) : h('p', { class: 'dimtext' }, 'Dort sind noch keine Playlists.'));
    } catch (e) { put(mine, errorCard(e, { login: () => login(), retry: showMine })); }
  };
  if (signedIn()) put(mine, button('Aus meinem Spotify auswählen', showMine, 'quiet'));
  sheet('Playlist hinzufügen', () => [h('p', { class: 'dimtext' }, 'In Spotify: Playlist öffnen, „Teilen“, „Link kopieren“.'), h('div', { class: 'addrow' }, box, pasteBtn), addBtn, out, mine], { cls: 'tall', onClose: () => { closed = true; } });
};

const nameField = (value, label) => h('input', { type: 'text', value, maxlength: '40', 'aria-label': label, autocomplete: 'off', enterkeyhint: 'done' });
const editSheet = (l) => sheet('Playlist', (close) => {
  const f = nameField(nameOf(l), 'Name der Playlist'), lost = (l.skipped ?? 0) + (l.off?.length ?? 0), info = h('p', { class: 'dimtext' }, plural(l.ids.length, 'Song', 'Songs'), lost ? `, ${lost} hier nicht abspielbar` : ''), out = h('div', { class: 'results' });
  const save = () => { const v = f.value.trim(); editList(l, { own: v && v !== l.name ? v : '' }); close(); };
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  const again = button('Neu laden', async () => {
    again.disabled = true; put(out);
    try { const p = await readPlaylist(l.id, (n, t) => { info.textContent = `${n} von ${t} Songs gelesen`; }); await keepList(p, { select: false }); checkYears(S.sel); close(); toast(`Neu geladen: ${plural(p.tracks.length, 'Song', 'Songs')}`); }
    catch (e) { if (!again.isConnected) toast(`${explain(e).title}. Nicht neu geladen.`); put(out, errorCard(e, { login: () => login(), retry: () => again.click() })); info.textContent = plural(l.ids.length, 'Song', 'Songs'); }
    again.disabled = false;
  }, 'quiet');
  return [h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Name in der App'), f), info, out,
    h('div', { class: 'stack' }, button('Speichern', save, 'main'), again, h('a', { class: 'btn quiet', href: l.url, target: '_blank', rel: 'noopener' }, 'In Spotify öffnen'),
      button('Aus der App entfernen', () => confirmSheet('Playlist entfernen?', `„${nameOf(l)}“ verschwindet nur aus dieser App, nicht aus Spotify.`, 'Entfernen', () => dropList(l), 'danger'), 'quiet'))];
});
const setSheet = (set) => sheet(set ? 'Set' : 'Als Set speichern', (close) => {
  const f = nameField(set?.name ?? suggest(), 'Name des Sets'), save = () => { const v = f.value.trim() || suggest(); if (set) renameSet(set, v); else { saveAsSet(v); toast(`Gespeichert: ${v.length > 40 ? `${v.slice(0, 38)}…` : v}`); } close(); };
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  return [h('p', { class: 'dimtext' }, set ? 'Playlists und Mischen-Einstellungen dieses Sets merkt sich die App.' : 'So wählt ihr diese Playlists samt Mischen-Einstellungen später mit einem Tipp.'), f,
    h('div', { class: 'stack' }, button('Speichern', save, 'main'), set && button('Set löschen', () => confirmSheet('Set löschen?', `„${set.name}“ wird gelöscht. Die Playlists bleiben in der Bibliothek.`, 'Löschen', () => deleteSet(set), 'danger'), 'quiet'))];
});

// ---- Mischen: Zeitraum und Ausgleich für die Auswahl ----
const mixer = () => {
  const el = h('section', { class: 'mix' }), now = new Date().getFullYear(), range = h('b'), amount = h('span');
  let bars, parts;
  // Vorschau: wie oft jede Playlist und jedes Jahrzehnt ungefähr drankommt. Rechnet mit denselben Regeln wie das Ziehen.
  const paintBars = () => {
    const sel = S.sel, end = lastYear(sel), all = songsOf(sel).filter((s) => !S.excluded.has(s.k) && !yearOf(s).none).map((s) => ({ year: yearOf(s).year, in: s.in }));
    const inside = all.filter((e) => e.year >= sel.from && e.year <= sel.to), odds = chances(inside, { even: evenOf(sel) / 100, balance: sel.balance / 100, share: sources(sel).share }), share = odds.decades, counts = countDecades(all);
    const most = Math.max(...odds.lists.values(), 0.01);
    put(parts, [...S.lists.filter((l) => sel.lists.includes(l.id)), ...sel.hits.map((d) => ({ id: packId(d), name: packName(d) }))].map((l) => { const p = odds.lists.get(l.id) ?? 0; return h('div', { class: `part ${p ? '' : 'off'}`, vars: { '--h': p / most } }, h('span', {}, nameOf(l)), h('b', {}, `${p > 0 && p < 0.01 ? '<1' : Math.round(p * 100)} %`), h('i')); }));
    const top = Math.max(...share.values(), 0.01), first = Math.min(1950, ...Object.keys(counts).map(Number)), list = [];
    for (let d = first; d <= decadeOf(now); d += 10) list.push(h('div', { class: `bar-d d${Math.max(1950, d)} ${share.has(d) ? '' : 'off'}`, vars: { '--h': (share.get(d) ?? 0) / top }, title: plural(counts[d] ?? 0, 'Song', 'Songs') }, h('i'), h('span', {}, String(d % 100).padStart(2, '0'))));
    put(bars, list);
    range.textContent = sel.from <= 1950 && end >= now ? 'Alle Jahre' : `${sel.from <= 1950 ? 'bis' : `${sel.from} bis`} ${end >= now ? 'heute' : end}`;
    amount.textContent = plural(inside.length, 'Song', 'Songs');
  };
  const paint = () => {
    const sel = S.sel; if (!songsOf(sel).length) { el.hidden = true; return; }
    el.hidden = false; bars = h('div', { class: 'bars', role: 'img', 'aria-label': 'Wie oft jedes Jahrzehnt drankommt' }); parts = h('div', { class: 'parts', role: 'group', 'aria-label': 'Wie oft jede Playlist drankommt' });
    const slide = (label, min, max, value, onInput, cls = '') => h('input', { type: 'range', class: cls, min: String(min), max: String(max), value: String(value), 'aria-label': label, oninput: (e) => { onInput(+e.target.value, e.target); paintBars(); }, onchange: () => saveSel() });
    const two = h('div', { class: 'two' }), span = () => { const p = (v) => (Math.max(1950, v) - 1950) / (now - 1950); two.style.setProperty('--a', p(sel.from)); two.style.setProperty('--b', p(lastYear(sel))); };
    const lo = slide('Von Jahr', 1950, now, Math.max(1950, sel.from), (v, t) => { sel.from = Math.min(v, lastYear(sel) - 4); if (sel.from <= 1950) sel.from = 1900; t.value = Math.max(1950, sel.from); span(); }, 'lo');
    const hi = slide('Bis Jahr', 1950, now, lastYear(sel), (v, t) => { const y = Math.max(v, Math.max(1950, sel.from) + 4); sel.to = y >= now ? 9999 : y; t.value = y; span(); }, 'hi');
    two.append(h('i'), lo, hi); span();
    const level = (name, get, set) => { const el1 = slide(name, 0, 100, get(), (v) => { set(v); fill(); }, 'one'), fill = () => el1.style.setProperty('--b', get() / 100); fill(); return el1; };
    const leveled = (name, el1, low) => h('div', { class: 'field' }, h('div', { class: 'split' }, h('span', {}, name)), el1, h('div', { class: 'split tiny' }, h('span', {}, low), h('span', {}, 'Alle gleich oft')));
    put(el, h('h2', {}, 'Mischen'), bars,
      h('div', { class: 'field' }, h('div', { class: 'split' }, h('span', {}, 'Zeitraum'), h('span', {}, range, ' · ', amount)), two),
      sel.lists.length > 1 && leveled('Playlists ausgleichen', level('Playlists ausgleichen', () => evenOf(sel), (v) => { sel.even = v; }), 'Nach Songanzahl'), sel.lists.length + sel.hits.length > 1 && parts,
      leveled('Jahrzehnte ausgleichen', level('Jahrzehnte ausgleichen', () => sel.balance, (v) => { sel.balance = v; }), 'Wie in der Playlist'));
    paintBars();
  };
  return { el, paint, bars: () => bars && !el.hidden && paintBars() };
};

// ---- Bekannte Hits: Jahrzehnte antippen, Anzahl wählen, Anteil einstellen ----
const hitBox = (onSlide) => {
  const el = h('section', { class: 'hitbox' }), news = h('div', { class: 'hitnews' });
  const paintNews = () => {
    const sel = S.sel, open = openHits(sel).length, all = sources(sel).packs.reduce((n, d) => { const p = packOf(d, topOf(sel)); return n + p.ids.length + p.open.length; }, 0), end = lastYear(sel), out = sel.hits.filter((d) => d + 9 < sel.from || d > end);
    put(news, hunt.status === 'stopped' && open ? errorCard(hunt.error, { login: () => login(), settings: () => go('settings'), retry: () => { hunt.status = 'idle'; paintNews(); findHits(); } })
      : open > 0 && [h('p', { class: 'dimtext' }, hunt.status === 'waiting' ? 'Spotify antwortet gerade nicht. Die Suche geht von selbst weiter.' : `Hits werden bei Spotify gesucht: ${all - open} von ${all}. Ihr könnt schon losspielen.`), h('progress', { max: all || 1, value: all - open })],
    out.length > 0 && h('p', { class: 'dimtext' }, `${out.map(decadeName).join(', ')}: außerhalb eures Zeitraums, kommt nicht dran.`));
  };
  const paint = () => {
    const sel = S.sel, bubble = h('b', { class: 'pctval' }, `${shareOf(sel)} %`);
    const slider = h('input', { type: 'range', class: 'one', min: '0', max: '100', step: '5', value: String(shareOf(sel)), 'aria-label': 'Anteil Hits', oninput: (e) => { sel.share = +e.target.value; bubble.textContent = `${sel.share} %`; slider.style.setProperty('--b', sel.share / 100); onSlide(); }, onchange: () => saveSel() }); slider.style.setProperty('--b', shareOf(sel) / 100);
    put(el, h('div', {}, h('h2', {}, 'Bekannte Hits'), h('p', { class: 'dimtext' }, 'Aus deutschen und internationalen Jahrescharts.')),
      h('div', { class: 'chips decs', role: 'group', 'aria-label': 'Hits aus diesen Jahrzehnten' }, Object.keys(HITS).map(Number).map((d) => { const on1 = sel.hits.includes(d); return h('button', { type: 'button', class: `chip dec d${d} ${on1 ? 'on' : ''}`, 'aria-pressed': on1, 'aria-label': packName(d), onclick: () => { toggleHits(d); tick(); } }, h('span', {}, decadeName(d))); })),
      sel.hits.length > 0 && h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Wie viele je Jahrzehnt'), segmented([[10, '10'], [25, '25'], [50, '50'], [0, 'Alle']], topOf(sel), (v) => { sel.top = v; saveSel(); }, 'Hits je Jahrzehnt')),
      sel.hits.length > 0 && sel.lists.length > 0 && h('div', { class: 'field' }, h('span', { class: 'lab' }, 'Anteil Hits'), h('div', { class: 'slide' }, slider, bubble), h('div', { class: 'split tiny' }, h('span', {}, 'Nur Playlists'), h('span', {}, 'Nur Hits'))), news);
    paintNews();
  };
  return { el, paint, paintNews };
};

// ---- Bibliothek ----
screen('library', (arg) => {
  const tuning = aim(arg === 'round');
  const note = tuning && h('p', { class: 'livenote' }, icon('notes', 22), h('span', {}, h('b', {}, `${roundName(S.round)}.`), ' Änderungen gelten ab dem nächsten Song. Schnur, Serie und Stand bleiben.'));
  const lists = h('ul', { class: 'list pls' }), all = h('div', { class: 'split pick-all' }), sets = h('section', { class: 'sets' }), years = h('div', { class: 'yearbar' }), more = h('ul', { class: 'list' }), mix = mixer(), hits = hitBox(() => { mix.bars(); paintSum(); });
  const sum = h('span', { class: 'sum' }), done = button('Fertig', back, 'main');
  const paintSum = () => {
    const n = songsOf(S.sel).length, open = openHits(S.sel).length; done.disabled = !n && !open;
    put(sum, n || open ? `${selName()}: ${plural(n + open, 'Song', 'Songs')}` : 'Noch nichts ausgewählt', tuning && (n || open) ? h('small', {}, `${progressOf({ ...S.round, sel: S.sel }).text} gespielt`) : null);
  };
  const paintLists = () => {
    const picked = S.sel.lists, every = picked.length === S.lists.length;
    put(all, h('h2', {}, plural(S.lists.length, 'Playlist', 'Playlists')), S.lists.length > 1 && button(every ? 'Keine' : 'Alle auswählen', () => { choose(every ? [] : S.lists.map((l) => l.id)); tick(); }, 'small quiet'));
    put(lists, S.lists.map((l) => { const on1 = picked.includes(l.id); return h('li', { class: on1 ? 'on' : '' }, h('button', { type: 'button', class: 'row', role: 'checkbox', 'aria-checked': on1, 'aria-label': nameOf(l), onclick: () => { toggleList(l.id); tick(); } }, h('span', { class: 'tickbox' }, icon('check', 20)), artOf(l), h('div', {}, h('b', {}, nameOf(l)), h('span', {}, plural(l.ids.length, 'Song', 'Songs')))), iconButton('dots', `${nameOf(l)} bearbeiten`, () => editSheet(l))); }));
  };
  const paintSets = () => {
    const cur = S.sets.find((s) => s.id === S.sel.set);
    put(sets, h('div', { class: 'split' }, h('h2', {}, 'Sets'), cur && button('Bearbeiten', () => setSheet(cur), 'small quiet')),
      S.sets.length > 0 && h('div', { class: 'chips' }, S.sets.map((s) => h('button', { type: 'button', class: `chip set ${s === cur ? 'on' : ''}`, 'aria-pressed': s === cur, onclick: () => { useSet(s); tick(); } }, h('span', {}, s.name)))),
      !cur && filled(S.sel) && button('Auswahl als Set speichern', () => setSheet(), 'quiet'),
      !S.sets.length && !filled(S.sel) && h('p', { class: 'dimtext' }, 'Playlists anhaken und als Set merken, zum Beispiel „Party“.'));
  };
  const paintYears = () => {
    if (!isJobOf(S.sel) || ['done', 'idle'].includes(job.status) || !job.total) { years.hidden = true; return; }
    years.hidden = false; const min = Math.ceil((job.total - job.done) / 45);
    put(years, h('div', {}, h('b', {}, `Jahre werden geprüft: ${job.done} von ${job.total}`), h('span', {}, job.status === 'waiting' ? 'MusicBrainz ist gerade nicht erreichbar, es wird weiter versucht.' : `Etwa ${plural(min, 'Minute', 'Minuten')}. Ihr könnt schon losspielen.`)), h('progress', { max: job.total, value: job.done }));
  };
  const paintMore = () => {
    const songs = songsOf(S.sel); if (!songs.length) return put(more);
    const unsure = songs.filter((s) => yearOf(s).known && yearOf(s).flag === 'unsicher').length, out1 = songs.filter((s) => S.excluded.has(s.k)).length;
    const link = (text, sub, to) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => go(to, tuning ? 'round' : null) }, h('div', {}, h('b', {}, text), h('span', {}, sub)), icon('next', 20)));
    put(more, link('Songs ansehen', `${plural(songs.length, 'Song', 'Songs')}${out1 ? `, ${out1} ausgeschlossen` : ''}. Verrät die Titel.`, 'songs'), link('Jahre prüfen', unsure ? `${unsure} unsicher` : 'Nichts Unsicheres', 'years'));
  };
  const paint = () => {
    el.classList.toggle('none', !S.lists.length);
    if (!S.lists.length) { put(all); put(lists, h('li', { class: 'empty' }, h('p', {}, 'Hier sammelt ihr eure Playlists. Danach hakt ihr an, was gespielt wird.'), button('Playlist hinzufügen', addSheet, 'main'))); }
    else paintLists();
    hits.paint(); paintSets(); paintYears(); mix.paint(); paintMore(); paintSum();
  };
  const el = page('Playlists', [h('div', { class: 'col' }, note, all, lists), h('div', { class: 'col side' }, years, hits.el, sets, mix.el, more)], iconButton('plus', 'Playlist hinzufügen', () => addSheet(), 'strong'), 'library');
  el.append(h('footer', { class: 'foot sumfoot' }, sum, done));
  let wait = 0; const later = () => { wait ||= setTimeout(() => { wait = 0; if (here() === 'library') { if (mix.el.hidden) mix.paint(); else mix.bars(); paintMore(); } }, 600); };
  const offs = [on('lists', () => { if (here() === 'library' && S.lists.length) { paintLists(); paintSum(); } }), on('hits', () => { if (here() === 'library') { hits.paintNews(); paintSum(); later(); } }), on('sel', () => { if (here() === 'library') { paint(); checkYears(S.sel); } }), on('years', () => { paintYears(); later(); })];
  el.leave = () => { offs.forEach((f) => f()); clearTimeout(wait); if (tuning && !filled(S.sel)) takeRound(); }; // nichts angehakt: Die Runde behält ihre Playlists
  paint(); checkYears(S.sel); findHits(); freshCovers();
  if (arg === 'add') { history.replaceState({ ...history.state, arg: null }, ''); queueMicrotask(addSheet); }
  return el;
});
// Cover-Adressen von Playlists laufen nach weniger als einem Tag ab, deshalb ab und zu neu holen.
const freshCovers = async () => {
  if (!signedIn()) return;
  for (const l of S.lists.filter((x) => Date.now() - (x.seen ?? 0) > 20 * 36e5)) {
    // „leise“: Nur die Liste der Playlists wird neu gezeichnet. Die Regler darunter bleiben stehen, falls gerade jemand schiebt.
    try { const p = await playlistHead(l.id); await editList(l, { img: p.img, name: p.name, seen: Date.now() }, 'lists'); } catch (e) { if (e.code !== 'missing') return; await editList(l, { seen: Date.now() }, 'lists'); }
  }
};

// Habt ihr eine Playlist in Spotify geändert? Sonst zieht die App weiter Songs, die dort längst nicht mehr stehen. Eine kurze Frage je
// Playlist genügt (snapshot_id), neu gelesen wird nur, wenn sich etwas getan hat. Nur die Playlists, die gerade dran sind.
let syncing = false; const SYNC = 5 * 60000;
export const syncLists = async () => {
  if (syncing || !signedIn()) return; syncing = true; let out = 0, fresh = 0, named = '';
  try {
    const wanted = new Set([...rounds().flatMap((r) => r.sel.lists), ...S.sel.lists]);
    for (const l of S.lists.filter((x) => wanted.has(x.id) && Date.now() - (x.synced ?? 0) > SYNC)) {
      const head = await playlistHead(l.id).catch((e) => { if (e.code === 'missing' || e.code === 'restricted') return null; throw e; });
      if (!S.lists.includes(l)) continue;
      if (!head?.snap || head.snap === l.snap) { l.synced = Date.now(); await db.put('lists', l); continue; }
      const p = await readPlaylist(l.id).catch((e) => { if (e.code !== 'empty') throw e; return { id: l.id, ...head, total: 0, skipped: 0, tracks: [], off: [] }; }); if (!S.lists.includes(l)) continue;
      const old = new Set([...l.ids, ...(l.off ?? [])]), now = new Set([...p.tracks, ...p.off].map((t) => t.id)), gone = [...old].filter((id) => !now.has(id)).length, added = [...now].filter((id) => !old.has(id)).length;
      await keepList(p, { select: false }); emit('lists'); if (gone || added) { out += gone; fresh += added; named = named ? 'Playlists' : `„${nameOf(l)}“`; }
    }
    if (out || fresh) { checkYears((here() === 'play' && S.round?.sel) || S.sel); if (['home', 'library'].includes(here())) toast(`${named} abgeglichen: ${[fresh && `${fresh} neu`, out && `${out} entfernt`].filter(Boolean).join(', ')}`); }
  } catch { /* beim nächsten Mal */ }
  syncing = false;
};

// Welche Songs spielt Spotify im Land des Kontos nicht ab? Beim Hinzufügen steht das gleich dabei. Rechte ändern sich aber, und ältere
// Playlists wurden noch ohne diese Auskunft gelesen. Deshalb höchstens einmal in der Woche leise nachsehen, eine Playlist nach der anderen.
let sifting = false;
export const siftLists = async () => {
  if (sifting || !signedIn()) return; sifting = true; let n = 0;
  try {
    for (const l of S.lists.filter((x) => Date.now() - (x.checked ?? 0) > 7 * 864e5)) {
      const bad = await unplayable(l.id).catch((e) => { if (e.code === 'missing' || e.code === 'restricted') return null; throw e; });
      if (S.lists.includes(l)) n += await setOff(l, bad ?? new Set(l.off), { checked: Date.now() });
    }
  } catch { /* beim nächsten Mal */ }
  sifting = false;
  if (n && ['home', 'library'].includes(here())) toast(n === 1 ? 'Einen Song spielt Spotify hier nicht ab. Er wird ausgelassen.' : `${n} Songs spielt Spotify hier nicht ab. Sie werden ausgelassen.`);
};

// Lange Listen in Portionen aufbauen, damit nichts ruckelt.
const longList = (items, row, empty, { tag = 'ul', cls = 'list', step = 60 } = {}) => {
  const ul = h(tag, { class: cls }), end = h('div', { class: 'sentinel' }); let n = 0;
  const add = () => { ul.append(...items.slice(n, n + step).flatMap(row)); n += step; if (n >= items.length) { io.disconnect(); end.remove(); } };
  const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) add(); }, { rootMargin: '600px' });
  add(); if (n < items.length) io.observe(end);
  return items.length ? [ul, end] : [h('p', { class: 'empty' }, empty)];
};
const finder = (onFind) => h('label', { class: 'find' }, icon('search', 20), h('input', { type: 'search', placeholder: 'Suchen', 'aria-label': 'Suchen', autocomplete: 'off', enterkeyhint: 'search', oninput: (e) => onFind(norm(e.target.value)) }));
const matches = (s, q) => !q || norm(`${s.title} ${(s.artists ?? []).join(' ')}`).includes(q);

screen('songs', (arg) => {
  aim(arg === 'round');
  const all = songsOf(S.sel).slice().sort((a, b) => a.artists[0].localeCompare(b.artists[0], 'de') || a.title.localeCompare(b.title, 'de')), host = h('div');
  const row = (s) => {
    const y = yearOf(s), li = h('li'), draw = () => {
      const off = S.excluded.has(s.k);
      li.className = off ? 'dim' : '';
      put(li, h('div', { class: 'row' }, h('b', { class: 'yr' }, y.none ? '?' : String(y.year)), h('div', {}, h('b', {}, splitTitle(s.title).base), h('span', {}, s.artists.join(', ')))),
        h('button', { type: 'button', class: 'btn small quiet', 'aria-pressed': off, onclick: () => { exclude(s.k, !off); draw(); } }, off ? 'Wieder dabei' : 'Ausschließen'));
    };
    draw(); return li;
  };
  const show = (q) => host.replaceChildren(...longList(all.filter((s) => matches(s, q)), row, 'Kein Song gefunden.'));
  show(''); return page('Songs', [finder(show), host]);
});

screen('years', (arg) => {
  aim(arg === 'round');
  const body = h('div'), info = (s) => ({ s, y: yearOf(s) });
  const all = songsOf(S.sel).map(info).filter((x) => x.y.known), unsure = all.filter((x) => x.y.flag === 'unsicher'), off = all.filter((x) => x.y.flag === 'abweichend').sort((a, b) => Math.abs(b.y.year - b.s.shownYear) - Math.abs(a.y.year - a.s.shownYear)), fixed = all.filter((x) => x.y.fixed);
  const row = ({ s }) => {
    const li = h('li', { class: 'check' }), draw = () => {
      const y = yearOf(s), alts = [...new Set([...(y.alts ?? []), s.shownYear])].filter((v) => v && v !== y.year).slice(0, 2);
      li.replaceChildren(h('button', { type: 'button', class: 'row', onclick: () => yearSheet(s, draw) }, h('b', { class: 'yr' }, y.none ? '?' : String(y.year)), h('div', {}, h('b', {}, splitTitle(s.title).base), h('span', {}, s.artists[0]), h('small', {}, y.fixed ? 'Von euch festgelegt' : y.why))),
        y.fixed ? icon('check', 22) : h('div', { class: 'quick' }, y.none ? button('Jahr eintragen', () => yearSheet(s, draw), 'small') : button('Stimmt', () => { fixYear(s, y.year); tick(); draw(); }, 'small'), alts.map((v) => button(String(v), () => { fixYear(s, v); tick(); draw(); }, 'small quiet', { 'aria-label': `Auf ${v} ändern` }))));
    };
    draw(); return li;
  };
  body.append(h('section', {}, h('h2', {}, `Unsicher (${unsure.length})`), ...longList(unsure, row, 'Alles klar. Bei keinem Song ist das Jahr unsicher.')),
    off.length ? h('details', {}, h('summary', {}, `Weicht von Spotify ab (${off.length})`), h('p', { class: 'dimtext' }, 'Meist Remaster oder Sampler: Spotify zeigt das Jahr der Neuauflage, hier steht das Original.'), ...longList(off, row, '')) : '',
    fixed.length ? h('details', {}, h('summary', {}, `Von euch festgelegt (${fixed.length})`), ...longList(fixed, row, '')) : '');
  return page('Jahre prüfen', body);
});

// ---- Verlauf: gespielte Songs als Karten, neueste zuerst ----
screen('history', () => {
  const host = h('div'), told = h('div'), el = page('Verlauf', [finder((q) => { asked = q; show(); }), told, host], null, 'history');
  let items = [], asked = '', only = false, odd = new Map(); // odd: Songs, die in keiner Playlist stehen
  const day = (t) => { const d = new Date(t), n = new Date(), days = Math.round((new Date(n.toDateString()) - new Date(d.toDateString())) / 864e5); return days === 0 ? 'Heute' : days === 1 ? 'Gestern' : d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() && { year: 'numeric' }) }); };
  const songOf = (i) => { const t = S.tracks.get(i.id); return { uri: `spotify:track:${i.id}`, ...t, ...(!t && { id: i.id, shownYear: i.year }), k: i.k, title: i.title, artists: i.artists, img: i.img, url: i.url }; };
  // Fremde Songs: markieren und auf Wunsch entfernen. Gelöscht wird nie von selbst.
  const paintOdd = () => {
    const n = odd.size; if (!n) { only = false; return put(told); }
    put(told, h('div', { class: 'errcard odd' }, h('strong', {}, n === 1 ? '1 Song steht in keiner eurer Playlists' : `${n.toLocaleString('de-DE')} Songs stehen in keiner eurer Playlists`),
      h('p', {}, `${n === 1 ? 'Er ist' : 'Sie sind'} hier markiert und ${n === 1 ? 'zählt' : 'zählen'} in der Statistik nicht mit.`),
      h('div', { class: 'pair' }, button(only ? 'Alle zeigen' : 'Nur diese zeigen', () => { only = !only; paintOdd(); show(); }, 'small quiet'),
        button('Entfernen', () => confirmSheet(n === 1 ? 'Song entfernen?' : `${n} Songs entfernen?`, `${n === 1 ? 'Er verschwindet' : 'Sie verschwinden'} endgültig aus Verlauf und Statistik. Eure Playlists und die laufende Runde ändern sich nicht.`, 'Endgültig entfernen', async () => {
          try { await forgetSongs([...odd.keys()]); items = items.filter((i) => !odd.has(i.at)); sort(); toast(n === 1 ? 'Song entfernt' : `${n} Songs entfernt`); } catch (e) { console.warn(e); toast('Der Speicher antwortet nicht. Nichts entfernt.'); read(); }
        }, 'danger'), 'small quiet'))));
  };
  const sort = () => { odd = new Map(items.map((i) => [i.at, comesFrom(i)]).filter(([, f]) => f.stray)); paintOdd(); show(); };
  const show = () => {
    let last = ''; const q = asked;
    host.replaceChildren(...longList(items.filter((i) => matches(i, q) && (!only || odd.has(i.at))), (i) => {
      const d = day(i.at), head = d !== last && h('h2', {}, d), year = S.fixes.get(i.k) ?? i.year, from = comesFrom(i); last = d;
      return [head, h('button', { type: 'button', class: 'cell', 'aria-label': `${i.title}, ${i.artists[0]}, ${year}`, onclick: () => songSheet(songOf(i), { home: from, onYear: () => show() }) }, card(i, year, { tag: 'span' }), h('small', { class: from.stray ? 'odd' : '' }, from.stray ? 'Nicht aus euren Playlists' : from.names.join(', ')))].filter(Boolean);
    }, q ? 'Nichts gefunden.' : 'Noch keine Songs gespielt.', { tag: 'div', cls: 'grid', step: 48 }));
  };
  const read = () => {
    put(host, h('p', { class: 'empty late' }, 'Einen Moment …'));
    withLimit(db.all('history'), 8000).then((l) => { items = l.sort((a, b) => b.at - a.at); sort(); }, () => put(host, h('p', { class: 'empty' }, 'Der Verlauf ist gerade nicht lesbar.'), button('Nochmal versuchen', read, 'quiet')));
  };
  read(); el.leave = on('lists', () => { if (items.length) sort(); });
  return el;
});
