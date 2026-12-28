// Gemeinsamer Zustand und alles, was dauerhaft gespeichert wird.
import { local, db, yearStore } from './store.js';
import { dedupe, eligible, drawNext, decadeCounts } from './pool.js';
import { YearService } from './years.js';
import { decadeOf } from './text.js';
import { countDone, tally } from './game.js';

const DEFAULTS = { start: 'begin', timer: 0, keep: true, haptics: true, len: 10 };
export const S = {
  settings: { ...DEFAULTS, ...local.get('settings', {}) },
  sets: [],
  tracks: new Map(),
  round: local.get('round'),
  activeId: local.get('active'),
};
const listeners = new Set();
export const onYears = (f) => { listeners.add(f); return () => listeners.delete(f); };

async function mbFetch(url) {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw Object.assign(new Error('MusicBrainz'), { status: r.status });
    return await r.json();
  } finally { clearTimeout(id); }
}
export const years = new YearService({ store: yearStore, fetchJson: mbFetch, onChange: () => listeners.forEach((f) => f()) });

export function saveSettings(patch) { Object.assign(S.settings, patch); local.set('settings', S.settings); }
export function saveRound() { if (S.round) local.set('round', S.round); else local.del('round'); }

export async function loadAll() {
  const [sets, tracks] = await Promise.all([db.all('sets'), db.all('tracks')]);
  S.sets = (sets || []).sort((a, b) => a.created - b.created);
  S.tracks = new Map((tracks || []).map((t) => [t.key, t]));
  const p = local.get('played', {}); // synchrones Sicherungsnetz, falls iOS die App mitten im Schreiben beendet
  for (const s of S.sets) if (p[s.id]) s.played = p[s.id];
  await years.load([...S.tracks.values()]);
  if (S.round && !setById(S.round.setId)) { S.round = null; saveRound(); }
}

export const setById = (id) => S.sets.find((s) => s.id === id) || null;
export const activeSet = () => setById(S.activeId) || S.sets[0] || null;
export function activate(id) { S.activeId = id; local.set('active', id); }

export function newSet(name) {
  const s = { id: `s${Date.now().toString(36)}`, name, created: Date.now(), playlists: [], keys: [], excluded: [], from: null, to: null, balance: 60, played: [], best: {} };
  S.sets.push(s); saveSet(s); activate(s.id);
  return s;
}
export const saveSet = (s) => db.put('sets', s).catch(() => {});
export async function removeSet(s) {
  S.sets = S.sets.filter((x) => x !== s);
  if (S.round?.setId === s.id) { S.round = null; saveRound(); }
  await db.del('sets', s.id).catch(() => {});
}

export async function putPlaylist(set, pl) {
  const known = [...S.tracks.values()];
  const merged = dedupe([...known, ...pl.tracks]);           // gleiche ISRC -> gleicher Song, auch über Playlists hinweg
  const byIsrc = new Map(merged.filter((t) => t.isrc).map((t) => [t.isrc, t.key]));
  const byKey = new Set(merged.map((t) => t.key));
  const alias = (t) => (byKey.has(t.key) ? t.key : byIsrc.get(t.isrc)) || t.key;
  const fresh = [];
  for (const t of merged) {
    const old = S.tracks.get(t.key);
    if (!old || old.albumYear !== t.albumYear) { S.tracks.set(t.key, t); fresh.push(t); }
  }
  if (fresh.length) await db.putMany('tracks', fresh);
  const keys = [...new Set(pl.tracks.map(alias))];
  const entry = { id: pl.id, name: pl.name, image: pl.image, total: pl.total, skipped: pl.skipped, dupes: pl.tracks.length - keys.length, keys, at: Date.now() };
  const i = set.playlists.findIndex((p) => p.id === pl.id);
  if (i >= 0) set.playlists[i] = entry; else set.playlists.push(entry);
  refreshKeys(set);
  await saveSet(set);
  await years.load(fresh);
}
export function refreshKeys(set) { set.keys = [...new Set(set.playlists.flatMap((p) => p.keys))]; }

export const tracksOf = (set) => (set?.keys || []).map((k) => S.tracks.get(k)).filter(Boolean);
export const poolOf = (set) => eligible(set, tracksOf(set), years.yearFor);
export const mixOf = (set) => decadeCounts(poolOf(set), years.yearFor);
export const yearOfKey = (k) => { const t = S.tracks.get(k); return t ? years.yearFor(t) : null; };

export function checkYears(set) { if (set) years.enqueue(tracksOf(set)); }

// Bereich des Jahresrads
export function dialRange(set) {
  const now = new Date().getFullYear();
  const ys = tracksOf(set).map(years.yearFor).filter(Boolean);
  const lo = set.from || Math.min(1960, ...(ys.length ? [decadeOf(Math.min(...ys))] : []));
  const hi = set.to || now;
  return hi - lo < 4 ? { min: lo - 4, max: Math.min(now, hi + 4) } : { min: lo, max: hi };
}

// ---- Runde ----
export function startRound(set, len) {
  S.round = { id: Date.now(), setId: set.id, len, songs: [], cur: null, queue: [] };
  saveRound();
}
const recentDecades = (r) => [...r.songs.map((s) => s.key), ...(r.cur ? [r.cur.key] : []), ...r.queue].map(yearOfKey).filter(Boolean).map(decadeOf);

// Zieht Songs im Voraus, damit deren Jahre schon geprüft sind, wenn sie drankommen.
export function fillQueue(n = 3) {
  const r = S.round, set = setById(r?.setId);
  if (!set) return false;
  const pool = poolOf(set);
  const ok = new Set(pool.map((t) => t.key));
  r.queue = r.queue.filter((k) => ok.has(k));
  while (r.queue.length < n) {
    const { track, reset } = drawNext({ pool, played: set.played, yearFor: years.yearFor, balance: set.balance / 100, recent: recentDecades(r), avoid: [...r.queue, ...(r.cur ? [r.cur.key] : [])] });
    if (!track) break;
    if (reset) { set.played = []; r.fresh = track.key; saveSet(set); savePlayed(set); }
    r.queue.push(track.key);
  }
  years.enqueue(r.queue.map((k) => S.tracks.get(k)), true);
  saveRound();
  return r.queue.length > 0;
}
export function savePlayed(set) { local.set('played', { ...local.get('played', {}), [set.id]: set.played }); }
export function markPlayed(set, key) {
  if (!set.played.includes(key)) set.played.push(key);
  savePlayed(set); saveSet(set);
}

export const allSongs = (r) => [...r.songs, ...(r.cur?.phase === 'reveal' ? [r.cur] : [])];
export const doneCount = (r) => countDone(allSongs(r));
export const scoreOf = (r) => tally(allSongs(r));

export function storeHistory(set, song) {
  const t = S.tracks.get(song.key); if (!t) return;
  db.put('history', {
    ts: song.at, key: t.key, id: t.id, title: t.title, artist: t.artists.join(', '), img: t.thumb, year: song.year,
    guess: song.skipped ? null : song.guess, skipped: !!song.skipped, artistOk: !!song.artist, titleOk: !!song.title, pts: song.pts ?? 0, set: set.name,
  }).catch(() => {});
}
