// Alle Bildschirme außer dem Spiel selbst.
import { h, btn, iconBtn, icon, cover, segment, sheet, closeSheet, toast, plural, copy } from './ui.js';
import { S, years, onYears, saveSettings, activeSet, activate, newSet, saveSet, removeSet, putPlaylist, refreshKeys, tracksOf, poolOf, mixOf, checkYears, doneCount, setById, savePlayed } from './state.js';
import { theme, colors, confetti } from './fx.js';
import * as sp from './spotify.js';
import { devices } from './player.js';
import { parsePlaylistLinks, decadeOf, decadeLabel, norm, niceTitle } from './text.js';
import { targetShares } from './pool.js';
import { explain } from './errors.js';
import { local, db } from './store.js';
import { begin, resume, fixYear } from './play.js';

let nav = null;
export const setNav = (n) => { nav = n; };
const version = () => h('span.version', `Version ${self.ZR_VERSION}`);
const head = (title, back = 'home', extra) => h('header.head', iconBtn('back', 'Zurück', () => nav.go(back)), h('h1', title), extra || '');
const scroll = (...kids) => h('div.scroll', kids);

// Fortschritt der Jahresprüfung, aktualisiert sich selbst
function yearsBar(set) {
  const fill = h('i'), text = h('span'), box = h('div.progress', { role: 'status', hidden: true }, h('div.track', fill), text);
  const paint = () => {
    const list = tracksOf(set); const { done, total } = years.progress(list);
    box.hidden = !total || done >= total;
    if (box.hidden) return;
    fill.style.transform = `scaleX(${done / total})`;
    if (years.error) {
      text.replaceChildren(years.error === 'busy' ? 'MusicBrainz ist überlastet. ' : 'MusicBrainz ist nicht erreichbar. ', btn('link', 'Weiter prüfen', () => { years.retry(); paint(); }));
      return;
    }
    const min = Math.ceil(((total - done) * 1.2) / 60);
    text.textContent = `Jahre prüfen: ${done} von ${total}, noch etwa ${min} Min. Ihr könnt schon spielen.`;
  };
  paint(); box.live = onYears(() => { if (box.isConnected) paint(); else if (box.seen) box.live(); });
  requestAnimationFrame(() => { box.seen = true; });
  return box;
}

// ---- Start ----
export function home() {
  const set = activeSet(); const r = S.round;
  theme(set ? decadeOf(set.from || 1980) : 1980);
  const hero = h('div.hero', h('div.herodisc', h('span.vinyl', h('span.tint'), h('span.label'))), h('h1.logo', 'Zeitrille'), h('p.claim', 'Hören. Raten. Zurückdrehen.'));
  const ready = sp.clientId() && sp.loggedIn() && set?.keys.length;
  const main = h('div.homemain');
  if (!ready) main.append(setupSteps(set));
  else {
    const n = poolOf(set).length;
    main.append(h('button.setcard', { type: 'button', onclick: () => nav.go('set', set.id) },
      cover(set.playlists[0]?.image, 'cover small'), h('span', h('b', set.name), h('small', plural(n, 'Song', 'Songs'), set.from || set.to ? `, ${set.from || '…'} bis ${set.to || 'heute'}` : '')), icon('next')));
    main.append(yearsBar(set));
    if (r) {
      const rs = setById(r.setId);
      main.append(btn('cta', r.len ? `Weiterspielen: Song ${Math.min(r.len, doneCount(r) + 1)} von ${r.len}` : `Weiterspielen: Song ${doneCount(r) + 1}`, () => resume()),
        h('p.muted.center', `Runde mit „${rs?.name}“. `, btn('link', 'Neue Runde', () => { S.round = null; local.del('round'); nav.go('home'); })));
    } else {
      main.append(segment([[10, '10 Songs'], [20, '20 Songs'], [0, 'Endlos']], S.settings.len, (v) => { saveSettings({ len: v }); paintBest(); }, 'Länge der Runde'));
      const best = h('p.muted.center'); const paintBest = () => { const b = set.best[String(S.settings.len)]; best.textContent = b ? `Bestwert mit diesem Set: ${b} Punkte` : 'Noch kein Bestwert mit diesem Set'; };
      paintBest();
      main.append(btn('cta', 'Runde starten', () => begin(set, S.settings.len)), best);
    }
    const left = sp.loginDaysLeft();
    if (left != null && left < 14) main.append(h('p.muted.center', left > 0 ? `Die Spotify-Anmeldung läuft in ${plural(left, 'Tag', 'Tagen')} ab. ` : 'Die Spotify-Anmeldung läuft bald ab. ', btn('link', 'Jetzt erneuern', () => nav.login())));
  }
  const tabs = h('nav.tabs',
    btn('tab', [icon('sets'), 'Sets'], () => nav.go('sets')), btn('tab', [icon('clock'), 'Verlauf'], () => nav.go('history')), btn('tab', [icon('gear'), 'Einstellungen'], () => nav.go('settings')));
  return h('section.home', hero, main, h('div.homefoot', tabs, version()));
}

function setupSteps(set) {
  const id = !!sp.clientId(), ok = sp.loggedIn();
  const now = !id ? 0 : !ok ? 1 : 2;
  const steps = [
    ['Client ID eintragen', 'Kommt aus deinem Spotify-Dashboard.', () => nav.go('settings')],
    ['Mit Spotify verbinden', 'Einmal anmelden und zustimmen.', () => nav.login()],
    ['Playlist einfügen', 'Link aus Spotify kopieren und einsetzen.', () => { const s = set || newSet('Party'); nav.go('set', s.id); }],
  ];
  return h('div.setup', steps.map(([t, d, f], i) => {
    const b = btn(`step${i < now ? '.done' : i === now ? '.now' : ''}`, [h('i', i < now ? icon('check', 20) : String(i + 1)), h('span', h('b', t), h('small', d)), i === now ? icon('next') : ''], f);
    b.disabled = i > now;
    return b;
  }));
}

// ---- Sets ----
export function sets() {
  const list = h('div.list', S.sets.map((s) => h('div.row',
    h('button.rowmain', { type: 'button', 'aria-pressed': String(s === activeSet()), onclick: () => { activate(s.id); checkYears(s); nav.go('home'); } },
      cover(s.playlists[0]?.image, 'cover small'), h('span', h('b', s.name), h('small', `${plural(poolOf(s).length, 'Song', 'Songs')} aus ${plural(s.playlists.length, 'Playlist', 'Playlists')}`)), s === activeSet() ? icon('check') : ''),
    iconBtn('gear', `${s.name} bearbeiten`, () => nav.go('set', s.id)))));
  return h('section.page', head('Sets'), scroll(S.sets.length ? list : h('p.empty', 'Noch kein Set. Leg zum Beispiel „Party“ oder „Deutsch“ an.'), btn('cta', 'Neues Set', askName)));
}
function askName() {
  const input = h('input', { type: 'text', maxlength: '30', placeholder: 'z. B. Party', 'aria-label': 'Name des Sets', enterkeyhint: 'done' });
  const go = () => { const s = newSet(input.value.trim() || `Set ${S.sets.length + 1}`); closeSheet(); nav.go('set', s.id); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  sheet({ title: 'Wie heißt das Set?', body: h('label.field', h('span', 'Name'), input), actions: [btn('cta', 'Anlegen', go)] });
  input.focus();
}

export function editSet(id) {
  const set = setById(id); if (!set) return sets();
  activate(set.id);
  const root = h('section.page');
  const name = h('input', { type: 'text', value: set.name, maxlength: '30', 'aria-label': 'Name des Sets', enterkeyhint: 'done' });
  name.addEventListener('change', () => { set.name = name.value.trim() || set.name; name.value = set.name; saveSet(set); });
  const links = h('textarea', { rows: '2', placeholder: 'https://open.spotify.com/playlist/…', 'aria-label': 'Playlist-Links', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
  const add = async () => { if (await addPlaylists(set, links.value)) links.value = ''; paint(); };
  links.addEventListener('paste', () => setTimeout(() => { if (parsePlaylistLinks(links.value).ids.length) add(); }, 0));

  const pls = h('div.list'), mix = h('div.mix'), info = h('p.muted'), songs = h('div.list');
  const now = new Date().getFullYear();
  const span = twoRange(1950, now, set.from || 1950, set.to || now, (a, b) => { set.from = a > 1950 ? a : null; set.to = b < now ? b : null; paintMix(); }, () => saveSet(set));
  const bal = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(set.balance), 'aria-label': 'Jahrzehnte ausgleichen' });
  const balText = h('output');
  bal.addEventListener('input', () => { set.balance = Number(bal.value); paintMix(); });
  bal.addEventListener('change', () => saveSet(set));

  const paintMix = () => {
    bal.style.setProperty('--p', `${set.balance}%`);
    balText.textContent = set.balance === 0 ? 'aus' : set.balance === 100 ? 'alle gleich oft' : `${set.balance} %`;
    const counts = mixOf(set); const share = targetShares(counts, set.balance / 100); const top = Math.max(0.01, ...share.values());
    mix.replaceChildren(...[...counts].map(([d, n]) => h('div', { style: { '--d': colors(d)[0], '--e': colors(d)[1] } }, h('i', { style: { transform: `scaleY(${Math.max(0.03, share.get(d) / top)})` } }), h('b', `${Math.round(share.get(d) * 100)} %`), h('small', decadeLabel(d)), h('small', plural(n, 'Song', 'Songs')))));
    const n = poolOf(set).length; const left = n - poolOf(set).filter((t) => set.played.includes(t.key)).length;
    info.replaceChildren(set.keys.length ? `${plural(n, 'Song', 'Songs')} im Pool, ${left} davon noch nicht gespielt. ` : 'Noch keine Songs.', set.played.length ? btn('link', 'Alle wieder mischen', () => { set.played = []; savePlayed(set); saveSet(set); paintMix(); }) : '');
  };
  const paint = () => {
    pls.replaceChildren(...set.playlists.map((p) => h('div.row',
      h('div.rowmain', cover(p.image, 'cover small'), h('span', h('b', p.name), h('small', plural(p.keys.length, 'Song', 'Songs'), p.dupes ? `, ${p.dupes} doppelt` : '', p.skipped ? `, ${p.skipped} nicht spielbar` : ''))),
      iconBtn('reload', `${p.name} neu laden`, async () => { await addPlaylists(set, p.id); paint(); }),
      iconBtn('trash', `${p.name} entfernen`, () => { set.playlists = set.playlists.filter((x) => x !== p); refreshKeys(set); saveSet(set); paint(); toast(`„${p.name}“ entfernt`); }))));
    const list = tracksOf(set); const doubt = list.filter(isDoubt).length;
    songs.replaceChildren(
      btn('nav', [h('span', h('b', 'Jahre prüfen'), h('small', doubt ? `${plural(doubt, 'Jahr ist', 'Jahre sind')} unsicher` : 'Keine unsicheren Jahre')), icon('next')], () => nav.go('songs', { id: set.id, tab: 'doubt' })),
      btn('nav', [h('span', h('b', 'Songs ansehen und ausschließen'), h('small', `${plural(list.length, 'Song', 'Songs')}, ${set.excluded.length} ausgeschlossen`)), icon('next')], () => nav.go('songs', { id: set.id, tab: 'all' })));
    songs.hidden = !list.length; tune.hidden = !list.length;
    paintMix();
  };
  const tune = h('div',
    h('h3', 'Zeitraum'), span,
    h('h3', 'Jahrzehnte ausgleichen', balText), bal, mix, info);
  const off = onYears(() => { if (root.isConnected) { if (!root.contains(document.activeElement) || document.activeElement.type !== 'range') paint(); } else if (root.seen) off(); });
  requestAnimationFrame(() => { root.seen = true; });
  root.append(head('Set bearbeiten', 'home'), scroll(
    h('label.field', h('span', 'Name'), name),
    h('h3', 'Playlists'), pls,
    h('label.field', h('span', 'Playlist-Link einfügen, auch mehrere auf einmal'), links),
    btn('ghostbtn', 'Playlist laden', add), yearsBar(set), tune, songs,
    btn('danger', 'Set löschen', () => sheet({
      title: `„${set.name}“ löschen?`, body: h('p', 'Playlists und Bestwerte dieses Sets gehen verloren. Geprüfte Jahre und der Verlauf bleiben.'),
      actions: [btn('cta', 'Set löschen', async () => { closeSheet(); await removeSet(set); nav.go('home'); }), btn('ghostbtn', 'Behalten', () => closeSheet())],
    }))));
  paint();
  return root;
}

// Lädt Playlists mit Fortschritt, Abbruch und Zeitlimit
async function addPlaylists(set, text) {
  const { ids, problems } = parsePlaylistLinks(text);
  if (!ids.length) {
    const msg = { short: 'Kurze spotify.link-Adressen kann die App nicht auflösen. Öffne den Link einmal in Safari und kopiere dort die lange Adresse.', notplaylist: 'Das ist ein Album, Song oder Künstler. Gebraucht wird der Link zu einer Playlist.', empty: 'Füge zuerst einen Playlist-Link ein.', unknown: 'Darin ist kein Playlist-Link. In Spotify: Playlist öffnen, „Teilen“, „Link kopieren“.' };
    sheet({ title: 'Kein Playlist-Link', body: h('p', msg[problems[0]] || msg.unknown), actions: [btn('cta', 'Verstanden', () => closeSheet())] });
    return false;
  }
  if (!sp.loggedIn()) { problem({ kind: 'auth' }); return false; }
  let alive = true, all = 0;
  const fill = h('i'), line = h('p', { role: 'status' }, 'Playlist wird geladen …');
  sheet({ title: 'Einen Moment', body: [line, h('div.progress', h('div.track', fill))], actions: [btn('ghostbtn', 'Abbrechen', () => { alive = false; closeSheet(); })], onclose: () => { alive = false; } });
  const kill = setTimeout(() => { alive = false; problem({ kind: 'timeout' }); }, 120000);
  const failed = [];
  for (const [i, id] of ids.entries()) {
    try {
      const pl = await sp.loadPlaylist(id, ({ name, done, total }) => { line.textContent = `„${name}“: ${done} von ${total} Songs`; fill.style.transform = `scaleX(${(i + done / Math.max(1, total)) / ids.length})`; }, () => alive);
      if (!alive) break;
      if (!pl.tracks.length) { failed.push({ e: { kind: 'empty' }, name: pl.name }); continue; }
      await putPlaylist(set, pl); all += pl.tracks.length;
    } catch (e) {
      if (e.kind === 'cancelled' || !alive) break;
      failed.push({ e, name: ids.length > 1 ? `Playlist ${i + 1}` : '' });
      if (['auth', 'quota', 'rate', 'offline', 'client'].includes(e.kind)) break;
    }
  }
  clearTimeout(kill);
  if (!alive) { checkYears(set); return all > 0; }
  closeSheet(); checkYears(set);
  if (failed.length) problem(failed[0].e, failed[0].name);
  else toast(`${plural(all, 'Song', 'Songs')} geladen`);
  return all > 0;
}

export function problem(e, name) {
  const x = e.kind === 'empty' ? { title: 'Playlist ist leer', text: 'Darin sind keine Songs, die sich abspielen lassen. Lokale Dateien und Podcasts zählen nicht.' } : explain(e);
  sheet({
    title: x.title, body: [name ? h('p.songline', h('b', name)) : '', h('p', x.text)],
    actions: [
      x.action === 'login' ? btn('cta', 'Mit Spotify verbinden', () => nav.login()) : x.action === 'settings' ? btn('cta', 'Zu den Einstellungen', () => { closeSheet(); nav.go('settings'); }) : btn('cta', 'Verstanden', () => closeSheet()),
    ],
  });
}

function twoRange(min, max, a, b, oninput, onchange) {
  const lo = h('input', { type: 'range', min: String(min), max: String(max), value: String(a), 'aria-label': 'Von Jahr' });
  const hi = h('input', { type: 'range', min: String(min), max: String(max), value: String(b), 'aria-label': 'Bis Jahr' });
  const la = h('b'), lb = h('b'), box = h('div.two', h('div.twotext', la, h('span', 'bis'), lb), h('div.twotrack', lo, hi));
  const paint = () => {
    const x = Number(lo.value), y = Number(hi.value);
    la.textContent = x <= min ? 'Anfang' : x; lb.textContent = y >= max ? 'heute' : y;
    box.style.setProperty('--a', (x - min) / (max - min)); box.style.setProperty('--b', (y - min) / (max - min));
  };
  lo.addEventListener('input', () => { if (Number(lo.value) > Number(hi.value)) lo.value = hi.value; paint(); oninput(Number(lo.value), Number(hi.value)); });
  hi.addEventListener('input', () => { if (Number(hi.value) < Number(lo.value)) hi.value = lo.value; paint(); oninput(Number(lo.value), Number(hi.value)); });
  for (const i of [lo, hi]) i.addEventListener('change', onchange);
  paint();
  return box;
}

// ---- Songliste und „Jahre prüfen“ ----
const isDoubt = (t) => { const i = years.info(t.key); return !!i && !i.manual && i.done && !i.sure; };
const isFar = (t) => { const i = years.info(t.key); return !!i && !i.manual && i.done && i.sure && i.far; };

export function songList({ id, tab }) {
  const set = setById(id); if (!set) return sets();
  let q = ''; const box = h('div.list.songs'); let shown = 0, items = [];
  const search = h('input', { type: 'search', placeholder: 'Titel oder Künstler', 'aria-label': 'Suchen', enterkeyhint: 'search', autocorrect: 'off' });
  search.addEventListener('input', () => { q = norm(search.value); fill(); });
  const note = h('p.muted');
  const TEXT = {
    doubt: ['Tippe auf das richtige Jahr.', 'Alles sicher. Hier landen Songs, bei denen sich die Quellen widersprechen.'],
    far: ['Bei diesen Songs nennt Spotify ein deutlich späteres Jahr, meist wegen Remaster oder Sampler. Die App nimmt das frühere.', 'Keine starken Abweichungen gefunden.'],
    all: ['Tippe auf ein Jahr, um es zu ändern, oder schließe Songs aus.', 'Keine Songs gefunden.'],
    out: ['Diese Songs kommen nicht dran.', 'Du hast keine Songs ausgeschlossen.'],
  };
  const more = h('div.more');
  const row = (t) => {
    const el = h('div.row.song');
    const paint = () => {
      const info = years.info(t.key), y = years.yearFor(t), out = set.excluded.includes(t.key);
      const pick = () => fixYear(t, () => { if (el.isConnected) (tab === 'doubt' || tab === 'far') ? drop() : paint(); });
      const chips = (tab === 'doubt' || tab === 'far') && info?.candidates?.length > 1;
      el.classList.toggle('out', out);
      el.replaceChildren(
        cover(t.thumb, 'cover small'),
        h('span.meta', h('b', t.title), h('small', t.artists.join(', ')), tab === 'doubt' && info?.why ? h('small.warn', info.why) : ''),
        btn('yearbtn', [y ? String(y) : '?', !info?.done && !info?.manual ? h('i.dot') : ''], pick, { 'aria-label': `Jahr ${y} ändern` }),
        tab === 'doubt' || tab === 'far' ? '' : iconBtn(out ? 'reload' : 'ban', out ? 'Wieder aufnehmen' : 'Ausschließen', () => { set.excluded = out ? set.excluded.filter((k) => k !== t.key) : [...set.excluded, t.key]; saveSet(set); tab === 'out' ? drop() : paint(); }),
        chips ? h('div.chips', info.candidates.map((c) => btn(`chip${c.year === y ? '.sel' : ''}`, [h('b', String(c.year)), h('small', c.src.includes('Spotify') && c.src.length === 1 ? 'Spotify' : c.src.includes('ISRC-Code') ? 'ISRC-Code' : 'MusicBrainz')], async () => { await years.setManual(t, c.year).catch(() => {}); toast(`${t.title}: ${c.year}`); drop(); }))) : '');
    };
    const drop = () => { el.classList.add('gone'); setTimeout(() => { el.remove(); items = items.filter((x) => x !== t); shown--; empty(); counts(); }, 220); };
    paint(); return el;
  };
  const empty = () => { note.textContent = TEXT[tab][items.length ? 0 : 1]; };
  const grow = () => { box.append(...items.slice(shown, shown + 40).map(row)); shown = Math.min(items.length, shown + 40); };
  const fill = () => {
    const list = tracksOf(set);
    items = list.filter((t) => (tab === 'doubt' ? isDoubt(t) : tab === 'far' ? isFar(t) : tab === 'out' ? set.excluded.includes(t.key) : true) && (!q || norm(`${t.title} ${t.artists.join(' ')}`).includes(q)));
    shown = 0; box.replaceChildren(); empty(); grow();
  };
  const tabs = h('div.seg.four', { role: 'tablist' });
  const counts = () => {
    const list = tracksOf(set); const n = { doubt: list.filter(isDoubt).length, far: list.filter(isFar).length, all: list.length, out: set.excluded.length };
    tabs.replaceChildren(...[['doubt', 'Unsicher'], ['far', 'Weicht ab'], ['all', 'Alle'], ['out', 'Raus']].map(([k, l]) => btn('segbtn', [l, h('small', String(n[k]))], () => { tab = k; fill(); counts(); }, { role: 'tab', 'aria-selected': String(k === tab), 'aria-checked': String(k === tab) })));
  };
  counts(); fill();
  new IntersectionObserver((e) => { if (e[0].isIntersecting && shown < items.length) grow(); }, { rootMargin: '600px' }).observe(more);
  return h('section.page', head(tab === 'doubt' ? 'Jahre prüfen' : 'Songs', 'set:' + id), scroll(yearsBar(set), tabs, h('label.field.search', search), note, box, more));
}

// ---- Verlauf ----
export function history() {
  const box = h('div.list'), search = h('input', { type: 'search', placeholder: 'Titel oder Künstler', 'aria-label': 'Verlauf durchsuchen', enterkeyhint: 'search', autocorrect: 'off' });
  let all = [];
  const day = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const paint = () => {
    const q = norm(search.value); let lastDay = ''; const out = [];
    for (const x of all.filter((e) => !q || norm(`${e.title} ${e.artist}`).includes(q)).slice(0, 300)) {
      const d = day.format(x.ts); if (d !== lastDay) { out.push(h('h3', d)); lastDay = d; }
      out.push(h('a.row.song', { href: `https://open.spotify.com/track/${x.id}`, target: '_blank', rel: 'noopener' }, cover(x.img, 'cover small'),
        h('span.meta', h('b', niceTitle(x.title)), h('small', x.artist), h('small', x.skipped ? 'übersprungen' : `Tipp ${x.guess}, ${plural(x.pts, 'Punkt', 'Punkte')}`)), h('b.histyear', String(x.year ?? '')), icon('out', 20)));
    }
    box.replaceChildren(...(out.length ? out : [h('p.empty', q ? 'Nichts gefunden.' : 'Noch nichts gespielt. Nach dem ersten Aufdecken steht der Song hier.')]));
  };
  db.all('history').then((l) => { all = (l || []).sort((a, b) => b.ts - a.ts); paint(); }).catch(() => box.replaceChildren(h('p.empty', 'Der Verlauf lässt sich gerade nicht lesen. Schließe die App und öffne sie neu.')));
  search.addEventListener('input', paint);
  const wipe = btn('danger', 'Verlauf leeren', () => sheet({ title: 'Verlauf leeren?', body: h('p', 'Die Liste der gespielten Songs wird gelöscht. Bestwerte bleiben.'), actions: [btn('cta', 'Verlauf leeren', async () => { closeSheet(); await db.clear('history').catch(() => {}); all = []; paint(); }), btn('ghostbtn', 'Behalten', () => closeSheet())] }));
  return h('section.page', head('Verlauf'), scroll(h('label.field.search', search), box, wipe));
}

// ---- Einstellungen ----
export function settings() {
  const id = h('input', { type: 'text', value: sp.clientId(), placeholder: '32 Zeichen aus dem Dashboard', 'aria-label': 'Client ID', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done' });
  const msg = h('p.muted', { role: 'status' });
  const link = h('div');
  const save = () => {
    const v = id.value.trim(); id.value = v;
    if (v === sp.clientId()) return !!v;
    if (v && !sp.validClientId(v)) { msg.textContent = 'Eine Client ID hat genau 32 Zeichen (0–9 und a–f). Kopiere sie noch einmal.'; msg.classList.add('warn'); return false; }
    sp.setClientId(v); sp.logout(); msg.classList.remove('warn'); msg.textContent = v ? 'Gespeichert.' : ''; paint(); return !!v;
  };
  id.addEventListener('change', save); id.addEventListener('paste', () => setTimeout(save, 0));
  let shown = null;
  const paint = () => {
    // Nicht neu zeichnen, wenn sich nichts ändert: sonst verschwindet der Knopf unter dem Finger
    const now = `${sp.loggedIn()}|${!!local.get('pkce')}`; if (now === shown) return; shown = now;
    const on = sp.loggedIn(); const left = sp.loginDaysLeft();
    const paste = h('textarea', { rows: '2', 'aria-label': 'Adresse aus Safari', placeholder: 'https://…?code=…', autocapitalize: 'off', spellcheck: 'false' });
    const useLink = () => nav.callback(paste.value.trim());
    paste.addEventListener('paste', () => setTimeout(useLink, 0));
    link.replaceChildren(...(on
      ? [h('p.okline', icon('check', 20), `Verbunden${left != null ? `, gültig noch ${plural(left, 'Tag', 'Tage')}` : ''}`), btn('ghostbtn', 'Neu verbinden', () => nav.login()), btn('ghostbtn', 'Abmelden', () => { sp.logout(); paint(); })]
      : [btn('cta', 'Mit Spotify verbinden', () => { if (save() || sp.clientId()) nav.login(); else msg.textContent ||= 'Trage zuerst die Client ID ein.'; }),
        local.get('pkce') ? h('details', h('summary', 'Anmeldung ist in Safari gelandet?'), h('label.field', h('span', 'Dort „Adresse kopieren“ antippen und hier einfügen'), paste), btn('ghostbtn', 'Anmeldung abschließen', useLink)) : '']));
  };
  paint();
  const dev = h('div'); const wish = () => local.get('device');
  const paintDev = (list) => {
    const known = list || (wish() ? [wish()] : []);
    dev.replaceChildren(segmentList([[null, 'Automatisch', 'Nimmt das aktive Gerät, sonst dein iPhone'], ...known.map((d) => [d.id, d.name, d.type || ''])], wish()?.id ?? null, (v) => { const d = known.find((x) => x.id === v); if (d) local.set('device', { id: d.id, name: d.name, type: d.type }); else local.del('device'); }),
      btn('ghostbtn', 'Geräte suchen', async (e) => {
        const b = e.currentTarget; b.disabled = true;
        try { const l = await devices(); if (!l.length) toast('Kein Gerät gefunden. Öffne Spotify kurz.'); paintDev(l); } catch (err) { problem(err); } finally { b.disabled = false; }
      }));
  };
  paintDev();
  const uri = sp.redirectUri();
  const set = (k) => (v) => saveSettings({ [k]: v });
  const toggle = (k, label, sub) => { const i = h('input.switch', { type: 'checkbox', switch: true, checked: S.settings[k] !== false }); i.addEventListener('change', () => saveSettings({ [k]: i.checked })); return h('label.row.toggle', h('span.meta', h('b', label), h('small', sub)), i); };
  return h('section.page', head('Einstellungen'), scroll(
    h('h3', 'Spotify'),
    h('label.field', h('span', 'Client ID'), id), msg, link,
    h('div.uri', h('span', 'Redirect-URI für das Spotify-Dashboard'), h('code', uri), btn('ghostbtn', [icon('copy', 20), 'Kopieren'], () => copy(uri))),
    h('h3', 'Song beginnt'), segment([['begin', 'Am Anfang'], ['random', 'Zufällige Stelle']], S.settings.start, set('start'), 'Song beginnt'),
    h('h3', 'Timer'), segment([[0, 'Aus'], [30, '30 Sek.'], [60, '60 Sek.']], S.settings.timer, set('timer'), 'Timer'),
    h('div.list', toggle('keep', 'Nach dem Aufdecken weiterspielen', 'Hält Spotify auf dem iPhone wach. Empfohlen.'), toggle('haptics', 'Rad spüren', 'Kurzes Ticken beim Drehen, soweit iOS es erlaubt.')),
    h('h3', 'Abspielen auf'), dev,
    h('p.muted', 'Nicht schummeln: In der Spotify-App, auf dem Sperrbildschirm und beim Antippen der Dynamic Island steht der Titel.'),
    version()));
}
function segmentList(options, value, onpick) {
  const box = h('div.list.radio', { role: 'radiogroup' });
  const paint = (v) => [...box.children].forEach((c, i) => c.setAttribute('aria-checked', String(options[i][0] === v)));
  for (const [v, label, sub] of options) box.append(btn('nav', [h('span', h('b', label), sub ? h('small', sub) : ''), icon('check')], () => { paint(v); onpick(v); }, { role: 'radio' }));
  paint(value); return box;
}

// ---- Auswertung ----
export function result({ sum, set, len, songs }) {
  const good = sum.score / Math.max(1, sum.max);
  if (sum.record || good > 0.6) setTimeout(() => confetti(sum.best ? decadeOf(sum.best.year) : 1980, 170), 350);
  theme(sum.best ? decadeOf(sum.best.year) : 1980);
  const b = sum.best && S.tracks.get(sum.best.key);
  const top = Math.max(1, ...sum.decades.map((d) => d.avg));
  return h('section.page.result', scroll(
    h('div.total', h('small', `„${set.name}“, ${plural(sum.played, 'Song', 'Songs')}`), h('b', String(sum.score)), h('span', `von ${sum.max} Punkten`)),
    h('p.record', sum.record ? (sum.before ? `Neuer Bestwert! Vorher ${sum.before}.` : 'Erster Bestwert für dieses Set!') : sum.before ? `Bestwert bleibt bei ${plural(sum.before, 'Punkt', 'Punkten')}.` : 'Da geht noch was!'),
    b ? h('div.bestsong', cover(b.img, 'cover'), h('span', h('small', 'Bester Song'), h('b', niceTitle(b.title)), h('small', `${b.artists[0]}, ${sum.best.year}, Tipp ${sum.best.guess}`))) : '',
    h('div.facts',
      h('div', h('b', String(sum.exact)), h('small', 'Jahre exakt')),
      h('div', h('b', sum.avgOff.toLocaleString('de-DE', { maximumFractionDigits: 1 })), h('small', 'Jahre daneben im Schnitt')),
      h('div', h('b', String(sum.bestStreak)), h('small', 'längste Serie'))),
    h('div.worst', h('small', 'Schlechtestes Jahrzehnt'), h('b', sum.worst ? `Die ${decadeLabel(sum.worst.decade)}` : 'Keins. Alles getroffen!'), sum.worst ? h('small', `im Schnitt ${sum.worst.avgOff.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Jahre daneben`) : ''),
    sum.decades.length > 1 ? h('div.mix.res', sum.decades.map((d) => h('div', { style: { '--d': colors(d.decade)[0], '--e': colors(d.decade)[1] } }, h('i', { style: { transform: `scaleY(${Math.max(0.04, d.avg / top)})` } }), h('b', d.avg.toLocaleString('de-DE', { maximumFractionDigits: 1 })), h('small', decadeLabel(d.decade))))) : '',
    sum.decades.length > 1 ? h('p.muted.center', 'Jahr-Punkte im Schnitt pro Jahrzehnt (höchstens 3)') : ''),
  h('div.foot', btn('cta', 'Noch eine Runde', () => begin(set, len)), h('div.two2', btn('ghostbtn', 'Verlauf', () => nav.go('history')), btn('ghostbtn', 'Zum Start', () => nav.go('home')))));
}

// ---- Anmeldung ist in Safari statt in der App gelandet ----
export function handover(href) {
  return h('section.page', h('header.head', h('h1', 'Fast geschafft')), scroll(
    h('p.big', 'Die Anmeldung ist in Safari gelandet, nicht in der App auf deinem Home-Bildschirm.'),
    h('ol.steps', h('li', 'Hier auf „Adresse kopieren“ tippen.'), h('li', 'Zeitrille vom Home-Bildschirm öffnen.'), h('li', 'Einstellungen öffnen und „Anmeldung ist in Safari gelandet?“ antippen.'), h('li', 'Adresse einfügen. Fertig.')),
    btn('cta', 'Adresse kopieren', () => copy(href)), btn('ghostbtn', 'Hier in Safari weitermachen', () => nav.go('home'))));
}
