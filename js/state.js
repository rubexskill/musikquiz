// Gemeinsamer Zustand: Sets, Songs, Jahre, laufende Runde. Alles überlebt Schließen und App-Wechsel.
import { db, local } from './store.js';
import { dedupe } from './pool.js';
import { MusicBrainz, RULES, isrcYear, resolveYears } from './years.js';

export const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => { bus.addEventListener(name, fn); return () => bus.removeEventListener(name, fn); };

export const S = { sets: [], tracks: new Map(), years: new Map(), fixes: new Map(), round: null };
const PREFS = { size: 10, start: 'random', timer: 0, set: null, best: 0, streak: 0, hintSeen: false };
export const pref = (k) => local.get('pref', {})[k] ?? PREFS[k];
export const setPref = (k, v) => { local.set('pref', { ...local.get('pref', {}), [k]: v }); emit('pref', k); };

export const boot = async () => {
  const [sets, tracks, years, fixes] = await Promise.all(['sets', 'tracks', 'years', 'fixes'].map((s) => db.all(s)));
  S.sets = sets.sort((a, b) => a.at - b.at);
  S.tracks = new Map(tracks.map((t) => [t.id, t]));
  S.years = new Map(years.filter((y) => y.rules === RULES).map((y) => [y.k, y]));
  S.fixes = new Map(fixes.map((f) => [f.k, f.year]));
  S.round = local.get('round');
};

// ---- Sets ----
export const currentSet = () => S.sets.find((s) => s.id === pref('set')) ?? S.sets[0] ?? null;
export const saveSet = (set) => { pools.delete(set.id); emit('sets'); return db.put('sets', set); };
export const createSet = (name) => {
  const now = new Date().getFullYear();
  const set = { id: `s${Date.now().toString(36)}`, at: Date.now(), name, lists: [], excluded: [], played: [], balance: 100, from: 1950, to: now };
  S.sets.push(set); setPref('set', set.id); saveSet(set);
  return set;
};
export const markPlayed = (set, k) => { set.played = set.played.filter((x) => x !== k).concat(k); return db.put('sets', set); };
export const deleteSet = (set) => { S.sets = S.sets.filter((s) => s !== set); if (S.round?.setId === set.id) saveRound(null); emit('sets'); return db.del('sets', set.id); };

// Alle Songs eines Sets ohne Doppelte. Wird gemerkt, bis sich das Set ändert.
const pools = new Map();
export const songsOf = (set) => {
  if (!set) return [];
  if (!pools.has(set.id)) pools.set(set.id, dedupe(set.lists.flatMap((l) => l.ids.map((id) => S.tracks.get(id)).filter(Boolean))));
  return pools.get(set.id);
};

export const addList = async (set, p) => {
  for (const t of p.tracks) S.tracks.set(t.id, t);
  await db.putAll('tracks', p.tracks);
  const entry = { id: p.id, name: p.name, url: p.url, total: p.total, skipped: p.skipped, ids: p.tracks.map((t) => t.id), at: Date.now() };
  const i = set.lists.findIndex((l) => l.id === p.id);
  if (i >= 0) set.lists[i] = entry; else set.lists.push(entry);
  await saveSet(set);
};

// ---- Jahre ----
export const yearOf = (song) => {
  const fixed = S.fixes.get(song.k), y = S.years.get(song.k);
  if (fixed) return { year: fixed, flag: null, why: '', fixed: true, known: true, alts: y ? [y.year, ...(y.alts ?? [])] : [song.shownYear] };
  if (y) return { ...y, known: true };
  const code = isrcYear(song.isrc);
  return { year: Math.min(song.shownYear || 9999, code || 9999) % 9999 || new Date().getFullYear(), flag: 'unsicher', why: 'Noch nicht geprüft, Jahr von Spotify', known: false, alts: [] };
};
export const fixYear = (song, year) => {
  if (year == null) { S.fixes.delete(song.k); emit('years'); return db.del('fixes', song.k); }
  S.fixes.set(song.k, year); emit('years');
  return db.put('fixes', { k: song.k, year });
};

export const mb = new MusicBrainz();

// Hintergrund-Prüfung der Jahre. Läuft immer für das gewählte Set und meldet sich über „years“.
export const job = { set: null, total: 0, done: 0, status: 'idle', stop: null };
const step = (status) => { job.status = status; emit('years'); };
export const checkYears = async (set) => {
  if (!set) return;
  const all = songsOf(set), open = all.filter((s) => !S.years.has(s.k) && !S.fixes.has(s.k));
  if (job.set === set.id && job.stop && job.total === all.length) return;
  job.stop?.abort();
  Object.assign(job, { set: set.id, total: all.length, done: all.length - open.length, stop: null });
  if (!open.length) return step('done');
  const stop = job.stop = new AbortController();
  // Gemischte Reihenfolge, damit die ersten geprüften Songs schon eine bunte Runde ergeben.
  let left = open.map((s) => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  step('running');
  while (left.length && !stop.signal.aborted) {
    try {
      let batch = [];
      await resolveYears(left, mb, {
        signal: stop.signal,
        onResult: (s, r) => {
          const y = { k: s.k, rules: RULES, ...r };
          S.years.set(s.k, y); batch.push(y); job.done++;
          if (batch.length === 1) queueMicrotask(() => { db.putAll('years', batch); batch = []; job.status = 'running'; emit('years'); });
        },
      });
      break;
    } catch {
      if (stop.signal.aborted) return;
      left = left.filter((s) => !S.years.has(s.k));
      step('waiting');
      await new Promise((r) => { const t = setTimeout(r, 20000); stop.signal.addEventListener('abort', () => { clearTimeout(t); r(); }); addEventListener('online', r, { once: true }); });
    }
  }
  if (!stop.signal.aborted) { job.stop = null; step('done'); }
};

// Herkunft und Genre für den Hinweis, erst bei Bedarf geladen.
export const originOf = async (song) => {
  const id = S.years.get(song.k)?.mbid;
  if (!id) return null;
  let a = await db.get('artists', id);
  if (!a) {
    const r = await mb.artist(id);
    a = { id, country: r?.country ?? null, genres: (r?.genres ?? []).sort((x, y) => y.count - x.count).slice(0, 2).map((g) => g.name) };
    await db.put('artists', a);
  }
  return a;
};

// ---- Runde ----
export const saveRound = (r = S.round) => { S.round = r; if (r) local.set('round', r); else local.del('round'); };

// Songs, die jetzt gezogen werden dürfen.
export const candidates = (set, { unchecked = false } = {}) => {
  const no = new Set(set.excluded), old = new Set(set.played);
  const all = songsOf(set).filter((s) => !no.has(s.k)).map((s) => ({ k: s.k, song: s, ...yearOf(s) }));
  const fits = all.filter((e) => (e.known || unchecked) && e.year >= set.from && e.year <= set.to);
  return { fits, fresh: fits.filter((e) => !old.has(e.k)), open: all.filter((e) => !e.known).length };
};
export const findSong = (k, id) => { const t = S.tracks.get(id); return t ? { ...t, k } : null; };

export const wipeAll = async () => { job.stop?.abort(); await db.wipe(); local.wipe(); };
