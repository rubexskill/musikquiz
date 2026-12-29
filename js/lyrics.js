// Lyrics von LRCLIB, wenn es geht mitlaufend. Sie werden nur zum Anzeigen geladen und nirgends gespeichert.
import { h, iconButton, put, button, withLimit } from './ui.js';
import { norm, sameArtist, sameTitle, splitTitle } from './text.js';
import { pref, setPref } from './state.js';

const API = 'https://lrclib.net/api', HEAD = { 'Lrclib-Client': 'song-lyrics-view/1.0' };
const seen = new Map(); // nur im Arbeitsspeicher

export const parseLrc = (text) => {
  const out = [];
  for (const row of String(text ?? '').split(/\r?\n/)) {
    const marks = [...row.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)]; if (!marks.length) continue;
    const words = row.replace(/\[[^\]]*\]/g, '').replace(/<[^>]*>/g, '').trim();
    for (const m of marks) out.push({ t: Math.round((+m[1] * 60 + parseFloat(m[2].replace(':', '.'))) * 1000), text: words });
  }
  out.sort((a, b) => a.t - b.t);
  // Leere Zeilen sind Pausen: lange zeigen wir als Note, kurze gar nicht.
  return out.filter((l, i) => l.text || (out[i + 1] && out[i + 1].t - l.t > 4000));
};

const ask = async (path, query) => {
  for (let i = 0; ; i++) {
    const r = await fetch(`${API}/${path}?${new URLSearchParams(query)}`, { headers: HEAD, signal: AbortSignal.timeout(9000) });
    if (r.status === 404) return null;
    if (r.ok) return r.json();
    const wait = +r.headers.get('Retry-After') || 1;
    if (i || wait > 6) throw new Error(`LRCLIB ${r.status}`);
    await new Promise((ok) => setTimeout(ok, wait * 1300));
  }
};
const shape = (r, secs) => {
  if (!r) return null;
  // Zeiten passen nur, wenn die Aufnahme gleich lang ist. Sonst lieber den ruhigen Text ohne Mitlaufen.
  const lines = r.syncedLyrics && Math.abs(r.duration - secs) <= 3 ? parseLrc(r.syncedLyrics) : [];
  if (lines.length > 3) return { kind: 'synced', lines };
  const plain = r.plainLyrics || (r.syncedLyrics && parseLrc(r.syncedLyrics).map((l) => l.text).join('\n'));
  return plain ? { kind: 'plain', text: plain } : r.instrumental ? { kind: 'instrumental' } : null;
};
export const findLyrics = async (song) => {
  if (seen.has(song.id)) return seen.get(song.id);
  const { base } = splitTitle(song.title), artist = song.artists[0], secs = Math.round(song.durationMs / 1000);
  let hit = shape(await ask('get', { track_name: base, artist_name: artist, album_name: song.album || '', duration: secs }), secs);
  if (hit?.kind !== 'synced') {
    const list = ((await ask('search', { track_name: base, artist_name: artist })) ?? []).filter((r) => sameTitle(r.trackName, base) && (sameArtist(r.artistName, artist) || norm(r.artistName).includes(norm(artist))));
    const best = list.map((r) => ({ r, d: Math.abs(r.duration - secs) })).sort((a, b) => a.d - b.d);
    hit = shape(best.find((x) => x.r.syncedLyrics && x.d <= 3)?.r, secs) ?? hit ?? shape(best.find((x) => x.r.plainLyrics)?.r, secs) ?? shape(best[0]?.r, secs);
  }
  const out = hit ?? { kind: 'none' };
  seen.set(song.id, out); return out;
};

// Ansicht: aktuelle Zeile hell, Rest leise. Sie läuft von selbst mit. Von Hand geht nur auf und ab, und ein paar
// Sekunden nach dem Loslassen gleitet sie von selbst zur aktuellen Zeile zurück.
const REST = 3500;
// „onKind“ meldet, was gerade zu sehen ist: load, synced, plain, none, instrumental, error oder nichts.
export const lyricsView = ({ where, isPlaying, seek, onKind = () => {} }) => {
  const list = h('div', { class: 'ly-list' }), box = h('div', { class: 'ly-scroll', tabindex: '0' }, list), foot = h('div', { class: 'ly-foot' });
  const el = h('section', { class: 'lyrics', 'aria-label': 'Lyrics' }, box, foot);
  let lines = null, rows = [], now = -2, timer = 0, home = 0, held = false, byHand = false, song = null, gone = false;
  const lag = () => pref('lag');
  const message = (...kids) => { lines = null; rows = []; el.classList.add('still'); put(list, h('div', { class: 'ly-note' }, kids)); put(foot); };
  const center = (smooth) => {
    const row = rows[Math.max(0, now)]; if (!row || byHand) return;
    box.scrollTo({ top: row.offsetTop - box.clientHeight * 0.38 + row.offsetHeight / 2, behavior: smooth ? 'smooth' : 'instant' });
  };
  const follow = (smooth = true) => {
    clearTimeout(timer); if (!lines || gone) return;
    const t = where() + lag(); let i = -1; while (i + 1 < lines.length && lines[i + 1].t <= t) i++;
    if (i !== now) { now = i; rows.forEach((r, n) => { r.classList.toggle('now', n === i); r.classList.toggle('past', n < i); }); center(smooth); }
    if (isPlaying()) timer = setTimeout(follow, Math.max(60, Math.min(1000, (lines[i + 1]?.t ?? Infinity) - t)));
  };
  // Solange der Finger liegt oder der Schwung noch läuft, passiert nichts. Danach zählt die kurze Pause.
  const letGo = () => { byHand = held = false; clearTimeout(home); };
  const rest = () => { clearTimeout(home); if (byHand && !held) home = setTimeout(() => { letGo(); center(true); }, REST); };
  for (const ev of ['touchstart', 'pointerdown', 'wheel']) box.addEventListener(ev, () => { if (!lines) return; byHand = true; held = ev !== 'wheel'; rest(); }, { passive: true });
  for (const ev of ['touchend', 'touchcancel', 'pointerup']) addEventListener(ev, onUp, { passive: true });
  function onUp(e) { if (held && !e.touches?.length) { held = false; rest(); } }
  box.addEventListener('scroll', () => { if (box.scrollLeft) box.scrollLeft = 0; rest(); }, { passive: true });
  const shift = h('b'), paintLag = () => { shift.textContent = `${lag() > 0 ? '+' : lag() < 0 ? '−' : ''}${Math.abs(lag() / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1 })} s`; };
  const move = (d) => { setPref('lag', Math.max(-5000, Math.min(5000, lag() + d))); paintLag(); follow(false); };
  // „hold“: So lange dreht sich noch die Karte um. Der Text wird erst danach aufgebaut, sonst ruckelt es.
  const load = async (s, hold = 0) => {
    const free = Date.now() + hold; song = s; now = -2; letGo(); clearTimeout(timer); message(h('p', {}, 'Lyrics werden geladen …')); onKind('load');
    const search = findLyrics(s); let r;
    try { r = await withLimit(search, 14000, new Error('Lyrics')); }
    catch { r = { kind: 'error' }; search.then(() => { if (song === s && !gone && el.classList.contains('still') && !lines) load(s); }, () => {}); } // kommt der Text doch noch, wird er gezeigt
    if (free > Date.now()) await new Promise((ok) => setTimeout(ok, free - Date.now()));
    if (song !== s || gone) return; onKind(r.kind);
    if (r.kind === 'none') return message(h('p', {}, 'Keine Lyrics gefunden'));
    if (r.kind === 'instrumental') return message(h('p', {}, 'Instrumental, hier singt niemand'));
    if (r.kind === 'error') return message(h('p', {}, 'Lyrics sind gerade nicht erreichbar'), button('Nochmal versuchen', () => load(s), 'small quiet'));
    el.classList.toggle('still', r.kind === 'plain'); box.scrollTop = 0;
    if (r.kind === 'plain') { lines = null; rows = []; put(list, r.text.split(/\r?\n/).map((l) => h('p', { class: l.trim() ? 'ly-line' : 'ly-gap' }, l))); return put(foot, h('span', {}, 'Lyrics: LRCLIB, ohne Mitlaufen')); }
    lines = r.lines; rows = lines.map((l) => h('button', { type: 'button', class: 'ly-line', onclick: () => { letGo(); seek(Math.max(0, l.t - lag())); setTimeout(() => follow(), 30); } }, l.text || '♪'));
    put(list, rows); paintLag();
    put(foot, h('span', {}, 'Lyrics: LRCLIB'), h('span', { class: 'ly-lag' }, iconButton('minus', 'Text später', () => move(-500)), shift, iconButton('plus', 'Text früher', () => move(500))));
    follow(false);
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(() => center(false))); ro.observe(box);
  return { el, load, follow, clear: () => { song = null; letGo(); clearTimeout(timer); lines = null; put(list); put(foot); onKind(''); }, stop: () => { gone = true; letGo(); clearTimeout(timer); ro.disconnect(); for (const ev of ['touchend', 'touchcancel', 'pointerup']) removeEventListener(ev, onUp); } };
};
