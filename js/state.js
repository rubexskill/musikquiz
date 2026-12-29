// Gemeinsamer Zustand: Bibliothek, Auswahl, Sets, Songs, Jahre, laufende Runde. Alles überlebt Schließen und App-Wechsel.
import { db, health, local } from './store.js';
import { dedupe, isPack } from './pool.js';
import { HITS } from './hitdata.js';
import { hitKey, packId, packName } from './hits.js';
import { dedupeKey } from './text.js';
import { asks } from './game.js';
import { guessTime } from './stats.js';
import { MusicBrainz, RULES, isrcYear, resolveYears } from './years.js';

export const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => { bus.addEventListener(name, fn); return () => bus.removeEventListener(name, fn); };

const ALWAYS = 9999; // „bis heute“ bleibt auch im nächsten Jahr „heute“
export const S = { lists: [], sets: [], tracks: new Map(), years: new Map(), fixes: new Map(), excluded: new Set(), played: { year: [], title: [] }, hearts: null, round: null, parked: [], tune: null, sel: null, hits: new Map() };
const PREFS = { mode: 'year', ask: 'both', how: 'knew', size: 10, start: 'random', timer: 0, best: 0, streak: 0, bestT: 0, streakT: 0, hintSeen: false, lag: 0, yearLyrics: true, party: 'remote', score: true };
export const pref = (k) => local.get('pref', {})[k] ?? PREFS[k];
export const setPref = (k, v) => { local.set('pref', { ...local.get('pref', {}), [k]: v }); emit('pref', k); };
// Jeder Modus hat seine eigene Serie und seinen eigenen Bestwert.
export const streakOf = (mode) => pref(mode === 'title' ? 'streakT' : 'streak');
export const bestOf = (mode) => pref(mode === 'title' ? 'bestT' : 'best');
const keepStreak = (mode, n) => setPref(mode === 'title' ? 'streakT' : 'streak', n);
// Jede offene Runde führt ihre eigene Serie weiter. Beim Start nimmt sie die freie Serie mit, am Ende gibt sie ihre zurück.
export const setStreak = (r, n) => { const b = r.mode === 'title' ? 'bestT' : 'best'; r.streak = n; if (n > pref(b)) setPref(b, n); };
export const freeStreak = (r) => { if (r.streak == null) return; keepStreak(r.mode, Math.max(streakOf(r.mode), r.streak)); r.streak = null; };

export const boot = async () => {
  const [lists, sets, tracks, years, fixes, meta] = await Promise.all(['lists', 'sets', 'tracks', 'years', 'fixes', 'meta'].map((s) => db.all(s)));
  const listOf = (id) => meta.find((m) => m.id === id)?.list ?? [];
  S.tracks = new Map(tracks.map((t) => [t.id, t]));
  S.years = new Map(years.filter((y) => y.rules === RULES).map((y) => [y.k, y]));
  S.fixes = new Map(fixes.map((f) => [f.k, f.year]));
  S.lists = lists; S.sets = sets;
  S.excluded = new Set(listOf('excluded')); S.played = { year: listOf('played-year'), title: listOf('played-title') };
  S.hearts = meta.find((m) => m.id === 'hearts') ?? null;
  S.hits = new Map(meta.filter((m) => isPack(m.id)).map((m) => [+m.id.slice(5), freshPack(m)]));
  S.round = local.get('round'); S.sel = local.get('sel');
  if (sets.some((s) => s.lists.some((l) => l.ids))) await upgrade(sets);
  S.lists.sort((a, b) => a.at - b.at); S.sets.sort((a, b) => a.at - b.at);
  const have = new Set(S.lists.map((l) => l.id));
  S.sel = { ...freshSel(), ...S.sel }; S.sel.lists = S.sel.lists.filter((id) => have.has(id));
  await adopt().catch((e) => console.warn('Runde ohne Spielzeit', e)); // die Runde läuft auch ohne
  settle();
};

// Version 1 kannte nur Sets mit eigenen Playlists. Daraus wird die gemeinsame Bibliothek; nichts geht verloren.
const upgrade = async (sets) => {
  const byId = new Map(S.lists.map((l) => [l.id, l])), wanted = local.get('pref', {}).set;
  for (const set of sets) {
    for (const l of set.lists) if (l.ids && !((byId.get(l.id)?.at ?? 0) >= l.at)) byId.set(l.id, { ...l, img: '' });
    const year = new Date(set.at).getFullYear();
    Object.assign(set, { lists: set.lists.map((l) => l.id ?? l), to: set.to >= year ? ALWAYS : set.to });
    (set.excluded ?? []).forEach((k) => S.excluded.add(k));
    S.played.year = [...new Set([...S.played.year, ...(set.played ?? [])])];
    if (S.round?.setId === set.id && !S.round.sel) Object.assign(S.round, { mode: 'year', sel: { ...pickOf(set), name: set.name } });
    if (set.id === wanted || !S.sel) S.sel = pickOf(set);
    delete set.excluded; delete set.played;
  }
  S.lists = [...byId.values()]; S.sets = sets.filter((s) => s.lists.length);
  await db.putAll('lists', S.lists); await note('excluded', [...S.excluded]); await note('played-year', S.played.year);
  local.set('sel', S.sel); if (S.round) local.set('round', S.round);
  for (const s of sets) await (s.lists.length ? db.put('sets', s) : db.del('sets', s.id));
};
const note = (id, list) => db.put('meta', { id, list });
// „even“: Ausgleich zwischen den Playlists, 0 = nach Songanzahl, 100 = alle gleich oft. Fehlt er (bis Version 4), gilt der Standard.
const EVEN = 85;
export const evenOf = (sel) => sel.even ?? EVEN;
const pickOf = (set) => ({ lists: [...set.lists], balance: set.balance, even: evenOf(set), from: set.from, to: set.to, hits: [...(set.hits ?? [])], top: topOf(set), share: shareOf(set), set: set.id });
const freshSel = () => ({ lists: [], balance: 100, even: EVEN, from: 1900, to: ALWAYS, hits: [], top: TOP, share: SHARE, set: null });
// Bekannte Hits. hits: Jahrzehnte, top: wie viele je Jahrzehnt (0 = alle), share: Anteil der Hits in Prozent.
const TOP = 25, SHARE = 30;
export const topOf = (sel) => sel.top ?? TOP;
export const shareOf = (sel) => sel.share ?? SHARE;
export const filled = (sel) => sel.lists.length > 0 || (sel.hits ?? []).length > 0;
export const lastYear = (sel) => Math.min(new Date().getFullYear(), sel.to);

// ---- Auswahl: welche Playlists dran sind und wie gemischt wird ----
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const sameHits = (a, b) => same(a.hits ?? [], b.hits ?? []);
const sameMix = (a, b) => topOf(a) === topOf(b) && shareOf(a) === shareOf(b) && (a.balance ?? 100) === (b.balance ?? 100) && evenOf(a) === evenOf(b) && a.from === b.from && a.to === b.to;
export const saveSel = () => {
  const set = S.sets.find((s) => s.id === S.sel.set);
  // Wer nur die laufende Runde anpasst, will sein gespeichertes Set nicht verändern: Dann löst sich die Auswahl vom Set.
  if (set && live() && !sameMix(set, S.sel)) S.sel.set = null;
  if (!S.tune) local.set('sel', S.sel);
  if (set && S.sel.set) { Object.assign(set, { balance: S.sel.balance, even: S.sel.even, from: S.sel.from, to: S.sel.to, top: S.sel.top, share: S.sel.share }); db.put('sets', set); }
  tuneRound(); emit('sel');
};
export const choose = (ids, hits = S.sel.hits ?? []) => {
  const set = S.sets.find((s) => same(s.lists, ids) && sameHits(s, { hits }));
  S.sel = set ? pickOf(set) : { ...S.sel, lists: ids, hits: [...hits].sort((a, b) => a - b), set: null }; saveSel();
};
export const toggleHits = (d) => choose(S.sel.lists, S.sel.hits.includes(d) ? S.sel.hits.filter((x) => x !== d) : [...S.sel.hits, d]);
export const useSet = (set) => { S.sel = pickOf(set); saveSel(); };
export const toggleList = (id) => choose(S.sel.lists.includes(id) ? S.sel.lists.filter((x) => x !== id) : [...S.sel.lists, id]);
export const nameOf = (l) => l.own || l.name;
const chosen = (sel) => S.lists.filter((l) => sel.lists.includes(l.id));
// Vorschlag für den Namen einer Auswahl, aus den Namen der Playlists.
export const suggest = (sel = S.sel) => {
  const { lists, packs } = sources(sel), n = lists.map(nameOf), hits = !packs.length ? '' : packs.length === 1 ? packName(packs[0]) : 'Bekannte Hits';
  if (!n.length) return hits || 'Keine Playlist';
  if (n.length === S.lists.length && n.length > 2) return `Alle Playlists${hits ? ' + Hits' : ''}`; if (hits) n.push(hits);
  const all = n.join(' + ');
  return all.length <= 30 || n.length === 1 ? all : `${n[0]} + ${n.length - 1} weitere`;
};
export const selName = (sel = S.sel) => sel.name ?? S.sets.find((s) => s.id === sel.set)?.name ?? suggest(sel);
export const saveAsSet = (name) => {
  const set = { id: `s${Date.now().toString(36)}`, at: Date.now(), name, ...S.sel, lists: [...S.sel.lists], hits: [...S.sel.hits] }; delete set.set;
  S.sets.push(set); S.sel.set = set.id; saveSel(); return set;
};
export const renameSet = (set, name) => { set.name = name; emit('sel'); return db.put('sets', set); };
export const deleteSet = (set) => { S.sets = S.sets.filter((s) => s !== set); if (S.sel.set === set.id) S.sel.set = null; saveSel(); return db.del('sets', set.id); };

// ---- Bibliothek ----
export const keepList = async (p, { select = true } = {}) => {
  const all = [...p.tracks, ...(p.off ?? [])];
  for (const t of all) { const alt = S.tracks.get(t.id)?.alt; if (alt && !t.alt) t.alt = alt; const chart = S.tracks.get(t.id)?.chart; if (chart) t.chart = chart; S.tracks.set(t.id, t); }
  await db.putAll('tracks', all);
  const old = S.lists.find((l) => l.id === p.id);
  const entry = { id: p.id, name: p.name, own: old?.own ?? '', img: p.img, seen: Date.now(), url: p.url, total: p.total, skipped: p.skipped, snap: p.snap, synced: Date.now(), ids: p.tracks.map((t) => t.id), off: (p.off ?? []).map((t) => t.id), at: old?.at ?? Date.now(), read: Date.now(), checked: Date.now() };
  if (old) S.lists[S.lists.indexOf(old)] = entry; else S.lists.push(entry);
  await db.put('lists', entry); listsChanged();
  if (select && !S.sel.lists.includes(p.id)) choose([...S.sel.lists, p.id]); else emit('sel');
  return entry;
};
// „off“ sind Songs einer Playlist, die Spotify im Land des Kontos nicht abspielt. Sie bleiben gemerkt, kommen aber nicht dran.
export const setOff = async (l, bad, change = {}) => {
  const all = [...l.ids, ...(l.off ?? [])], off = all.filter((id) => bad.has(id));
  const news = off.filter((id) => !(l.off ?? []).includes(id)).length, back = off.length !== (l.off ?? []).length + news;
  Object.assign(l, change); if (news || back) { l.off = off; l.ids = all.filter((id) => !bad.has(id)); listsChanged(); emit('lists'); }
  await db.put('lists', l); return news;
};
// Beim Abspielen gemerkt: Der Song läuft hier nicht.
export const markOff = (id) => { for (const [d, p] of S.hits) for (const [key, x] of Object.entries(p.songs)) if (x === id) keepHit(d, key, null); return Promise.all(S.lists.filter((l) => l.ids.includes(id)).map((l) => setOff(l, new Set([...(l.off ?? []), id])))); };
// Spotify spielt den Song unter einer anderen Nummer: merken, dann passt der Vergleich ab jetzt sofort.
export const learn = (song, id) => {
  if (!id || id === song.id || song.alt?.includes(id)) return;
  song.alt = [...(song.alt ?? []), id]; const t = S.tracks.get(song.id);
  if (t) { t.alt = song.alt; db.put('tracks', t); }
};
export const editList = (l, change, what = 'sel') => { Object.assign(l, change); emit(what); return db.put('lists', l); };
export const dropList = async (l) => {
  S.lists = S.lists.filter((x) => x !== l); listsChanged();
  for (const s of S.sets.filter((x) => x.lists.includes(l.id))) { s.lists = s.lists.filter((x) => x !== l.id); await (filled(s) ? db.put('sets', s) : deleteSet(s)); }
  choose(S.sel.lists.filter((x) => x !== l.id));
  await db.del('lists', l.id);
};

// Alle Songs einer Auswahl ohne Doppelte. Wird gemerkt, bis sich eine Playlist ändert.
const pools = new Map();
export const songsOf = (sel) => {
  if (!sel) return [];
  const key = poolKey(sel);
  if (!pools.has(key)) {
    const { lists, packs } = sources(sel), take = (ids, home) => ids.map((id) => S.tracks.get(id)).filter(Boolean).map((t) => ({ ...t, in: [home] }));
    if (pools.size > 12) pools.clear(); pools.set(key, dedupe([...lists.flatMap((l) => take(l.ids, l.id)), ...packs.flatMap((d) => take(packOf(d, topOf(sel)).ids, packId(d)))]));
  }
  return pools.get(key);
};
// Was gerade mitspielt: Bei 0 % Hits bleiben die Pakete draußen, bei 100 % die eigenen Playlists.
export const sources = (sel) => { const lists = chosen(sel), packs = (sel.hits ?? []).filter((d) => HITS[d]), s = shareOf(sel); return { lists: packs.length && s >= 100 ? [] : lists, packs: lists.length && s <= 0 ? [] : packs, share: s / 100 }; };
const poolKey = (sel) => { const { lists, packs } = sources(sel); return [...lists.map((l) => l.id).sort(), ...packs.map((d) => `${packId(d)}:${topOf(sel)}`)].join(); };

// ---- Hit-Pakete ----
// Gemerkt wird je Hit die Nummer bei Spotify, oder leer, wenn es ihn dort nicht gibt. Für jeden fehlenden rückt der nächste nach.
const ALLHITS = 100, AGAIN = 60 * 864e5;
const freshPack = (m) => (Date.now() - (m.at ?? 0) > AGAIN ? { ...m, at: Date.now(), songs: Object.fromEntries(Object.entries(m.songs).filter(([, id]) => id)) } : m); // Fehlende ab und zu neu suchen
export const packOf = (d, top) => {
  const songs = S.hits.get(d)?.songs ?? {}, ids = [], open = [];
  for (const hit of HITS[d] ?? []) { if (ids.length + open.length >= (top || ALLHITS)) break; const id = songs[hitKey(hit)]; if (id === undefined) open.push(hit); else if (id) ids.push(id); }
  return { ids, open };
};
export const keepHit = (d, key, track) => {
  const p = S.hits.get(d) ?? { id: packId(d), at: Date.now(), songs: {} }; S.hits.set(d, p); p.songs[key] = track?.id ?? '';
  if (track) { const old = S.tracks.get(track.id); S.tracks.set(track.id, { ...track, ...old, chart: track.chart }); db.put('tracks', S.tracks.get(track.id)); }
  pools.clear(); return db.put('meta', p);
};
// Hits, die für diese Auswahl noch bei Spotify gesucht werden: [[Jahrzehnt, Hit], …], die bekanntesten zuerst.
export const openHits = (sel) => { const all = sources(sel).packs.map((d) => packOf(d, topOf(sel)).open.map((hit) => [d, hit])), out = []; for (let i = 0; all.some((l) => l[i]); i++) for (const l of all) if (l[i]) out.push(l[i]); return out; };
const homeName = (id) => { if (isPack(id)) return packName(id.slice(5)); const l = S.lists.find((x) => x.id === id); return l ? nameOf(l) : null; };
export const homesNow = (song) => (song.in ?? []).map((id) => [id, homeName(id) ?? '']);
// ---- Woher kommt ein Song? ----
// Welche Playlists der App enthalten ihn? Verglichen wird wie beim Mischen: Nummer, andere Nummer desselben Songs, ISRC, Titel mit Künstler.
let homes = null;
const listsChanged = () => { pools.clear(); homes = null; };
const homesOf = (e) => {
  if (!homes) {
    homes = new Map(); const add = (key, l) => { if (!key) return; if (!homes.has(key)) homes.set(key, new Set()); homes.get(key).add(l); };
    for (const l of S.lists) for (const id of [...l.ids, ...(l.off ?? [])]) { const t = S.tracks.get(id); add(id, l); if (!t) continue; t.alt?.forEach((x) => add(x, l)); add(t.isrc, l); add(`k:${dedupeKey(t)}`, l); }
  }
  const all = new Set([e.id, S.tracks.get(e.id)?.isrc, `k:${e.k}`].flatMap((key) => [...(homes.get(key) ?? [])])); return S.lists.filter((l) => all.has(l));
};
// e: ein Eintrag aus Runde oder Verlauf { k, id, in: [[Playlist, Name]] }. only: die Playlists der Runde, falls „in“ noch fehlt (bis Version 5).
// names: alle Playlists, aus denen er kam. stray: Er steht in keiner eurer Playlists. gone: Seine Playlist ist nicht mehr in der App.
export const comesFrom = (e, only = []) => {
  const now = homesOf(e), mine = now.filter((l) => only.includes(l.id)), then = e.in ?? [], name = homeName, hit = then.some(([id]) => isPack(id));
  const names = then.length ? then.map(([id, old]) => name(id) ?? old).filter(Boolean) : (mine.length ? mine : now).map(nameOf), gone = !now.length && !hit && then.some(([id]) => !name(id));
  return { names: [...new Set(names)], stray: !now.length && !hit && !gone, gone };
};
export const forgetSongs = (ats) => Promise.all(ats.map((at) => db.del('history', at)));

export const exclude = (k, out) => { if (out) S.excluded.add(k); else S.excluded.delete(k); emit('sel'); return note('excluded', [...S.excluded]); };
export const markPlayed = (mode, k) => { S.played[mode] = S.played[mode].filter((x) => x !== k).concat(k); return note(`played-${mode}`, S.played[mode]); };
// Der Pool ist durch: Nur die zuletzt gespielten Songs bleiben gesperrt, damit nichts direkt noch einmal kommt.
export const startOver = (mode, fits) => {
  const mine = new Set(fits.map((e) => e.k)), hold = Math.min(5, fits.length - 1);
  const last = new Set(hold ? S.played[mode].filter((k) => mine.has(k)).slice(-hold) : []); // bei nur einem Song kommt er eben noch einmal
  S.played[mode] = S.played[mode].filter((k) => !mine.has(k) || last.has(k));
  return fits.filter((e) => !last.has(e.k));
};

// ---- Jahre ----
// „none“: Weder Spotify noch die ISRC noch MusicBrainz kennen ein Jahr. So ein Song wird nicht zum Jahrraten gezogen, bis ihr eins eintragt.
const NONE = 'Weder Spotify noch MusicBrainz kennen das Jahr';
export const yearOf = (song) => {
  const fixed = S.fixes.get(song.k), y = S.years.get(song.k), blank = !song.shownYear && !isrcYear(song.isrc) && (!y || /nicht gefunden/.test(y.why));
  if (fixed) return { year: fixed, flag: null, why: '', fixed: true, known: true, alts: y ? blank ? [] : [y.year, ...(y.alts ?? [])] : [song.shownYear] };
  if (blank) return { year: new Date().getFullYear(), flag: 'unsicher', why: y ? NONE : 'Noch nicht geprüft', known: !!y, none: true, alts: [] };
  if (y) return { ...y, known: true };
  const code = isrcYear(song.isrc);
  return { year: Math.min(song.shownYear || 9999, code || 9999, song.chart || 9999) % 9999 || new Date().getFullYear(), flag: 'unsicher', why: 'Noch nicht geprüft, Jahr von Spotify', known: false, alts: [] };
};
export const fixYear = (song, year) => {
  if (year == null) { S.fixes.delete(song.k); emit('years'); return db.del('fixes', song.k); }
  S.fixes.set(song.k, year); emit('years');
  return db.put('fixes', { k: song.k, year });
};

export const mb = new MusicBrainz();

// Hintergrund-Prüfung der Jahre. Läuft immer für die aktuelle Auswahl und meldet sich über „years“.
export const job = { key: null, total: 0, done: 0, status: 'idle', stop: null };
const step = (status) => { job.status = status; emit('years'); };
export const isJobOf = (sel) => job.key === poolKey(sel);
export const checkYears = async (sel) => {
  if (!sel || !songsOf(sel).length) return;
  const all = songsOf(sel), open = all.filter((s) => !S.years.has(s.k) && !S.fixes.has(s.k));
  if (isJobOf(sel) && job.stop && job.total === all.length) return;
  job.stop?.abort();
  Object.assign(job, { key: poolKey(sel), total: all.length, done: all.length - open.length, stop: null });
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

// Ein einzelner Song, sofort und vor allen anderen: Im Modus „Titel & Künstler“ läuft er, bevor sein Jahr geprüft ist.
export const yearNow = async (song) => {
  if (S.years.has(song.k) || S.fixes.has(song.k)) return;
  await resolveYears([song], mb, { onResult: (s, r) => { if (S.years.has(s.k)) return; const y = { k: s.k, rules: RULES, ...r }; S.years.set(s.k, y); db.put('years', y); emit('years'); } });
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

// ---- Runden ----
// S.round ist die Runde, die gerade dran ist. Alle anderen offenen Runden sind geparkt. Kennzeichen einer Runde ist ihr Beginn (at).
export const saveRound = (r = S.round) => { S.round = r; if (r) return local.set('round', r); local.del('round'); return true; };
const saveParked = () => (S.parked.length ? local.set('parked', S.parked) : (local.del('parked'), true));
const isOpen = (r) => !!r?.items && !r.done;
export const rounds = () => [...(isOpen(S.round) ? [S.round] : []), ...S.parked].sort((a, b) => b.seen - a.seen);
export const roundName = (r) => r.name || `Runde ${r.no ?? 1}`;
const nextNo = () => Math.max(0, ...rounds().map((r) => r.no ?? 0)) + 1;
// Die laufende Runde zur Seite legen. Erst wenn sie sicher gespeichert ist, darf eine andere an ihre Stelle.
const park = () => {
  const r = S.round; if (!isOpen(r)) return true; const before = S.parked;
  S.parked = [...before.filter((x) => x.at !== r.at), r]; if (saveParked()) return true;
  S.parked = before; saveParked(); return false;
};
export const openRound = (at) => {
  if (S.round?.at === at) return true;
  const r = S.parked.find((x) => x.at === at); if (!r || !park()) return false;
  const safe = saveRound(r); S.parked = S.parked.filter((x) => x.at !== at); if (safe) saveParked(); return true;
};
export const addRound = (r) => {
  while (rounds().some((x) => x.at === r.at)) r.at++;
  r.no = nextNo(); r.seen = Date.now(); if (!park()) return false;
  keepStreak(r.mode, 0); saveRound(r); return true;
};
export const renameRound = (r, name) => { r.name = name; if (r === S.round) saveRound(); else saveParked(); };
export const dropRound = (r) => { freeStreak(r); if (r === S.round) return saveRound(null); S.parked = S.parked.filter((x) => x !== r); return saveParked(); };
// Beim Start: Bis Version 8 gab es nur eine Runde. Sie bleibt, wie sie ist, und heißt jetzt „Runde 1“.
const settle = () => {
  const r = S.round; S.parked = (local.get('parked') ?? []).filter(isOpen);
  if (r?.items) { r.at ??= Date.now(); const twin = S.parked.find((x) => x.at === r.at); if (twin) { if (twin.items.length > r.items.length) S.round = twin; S.parked = S.parked.filter((x) => x !== twin); } }
  if (isOpen(r) && r.no == null) db.put('meta', { id: 'backup-v8', at: Date.now(), round: JSON.parse(JSON.stringify(r)), pref: local.get('pref') });
  for (const x of [...S.parked, ...(isOpen(S.round) ? [S.round] : [])]) {
    if (x.no != null) continue;
    x.no = nextNo(); x.seen ??= x.cur?.t ?? Date.now(); x.streak = streakOf(x.mode); keepStreak(x.mode, 0); if (x === S.round) saveRound(); else saveParked();
  }
};

// Wie weit ist eine Runde? Gespielte Songs von allen Songs der Auswahl, bei fester Länge von dieser Länge.
export const heardIn = (r) => { const s = new Set([...r.items, ...(r.cur && r.phase === 'reveal' ? [r.cur] : [])].flatMap((i) => [i.k, i.id, S.tracks.get(i.id)?.isrc].filter(Boolean))); return (e) => [e.k, e.song.id, e.song.isrc].some((x) => s.has(x)); };
export const songsIn = (r) => r.items.filter((i) => !i.skipped).length + (r.cur && r.phase === 'reveal' ? 1 : 0);
export const progressOf = (r) => {
  let n = songsIn(r), of = r.size;
  if (!of) { const all = candidates(r.sel, { unchecked: true, mode: r.mode }).fits; n = all.filter(heardIn(r)).length; of = all.length + openHits(r.sel).filter(([, h]) => h[2] >= r.sel.from && h[2] <= r.sel.to).length; }
  const p = of ? Math.min(1, n / of) : 0; return { n, of, text: p > 0 && p < 0.01 ? '<1 %' : `${Math.floor(p * 100 + 1e-9)} %` };
};

// „Playlists“ zeigt entweder die Auswahl für neue Runden oder, aus einer Runde geöffnet, die Auswahl dieser Runde. Dann gilt jede
// Änderung für sie ab dem nächsten Song, und die Auswahl für neue Runden wartet so lange.
let draft = null;
export const aim = (atRound) => {
  if (atRound && isOpen(S.round) && S.round.sel) { if (S.tune !== S.round.at) { draft ??= S.sel; S.tune = S.round.at; takeRound(); } return true; }
  if (S.tune) { S.tune = null; S.sel = { ...draft, lists: draft.lists.filter((id) => S.lists.some((l) => l.id === id)) }; draft = null; local.set('sel', S.sel); }
  return false;
};
export const live = () => (S.tune && S.round?.at === S.tune && isOpen(S.round) ? S.round : null);
// Zum Set gehört eine Auswahl nur, solange beide gleich sind. Sonst würde die Runde das Set verändern.
const setOf = (r, lists) => S.sets.find((s) => s.id === r.set && same(s.lists, lists) && sameHits(s, r) && sameMix(s, r))?.id ?? null;
// Die Auswahl einer Runde für die nächste übernehmen
export const selFrom = (r) => { const lists = r.lists.filter((id) => S.lists.some((l) => l.id === id)), sel = { ...r, lists, hits: r.hits ?? [], top: topOf(r), share: shareOf(r), set: setOf(r, lists) }; if (filled(sel)) { delete sel.name; S.sel = sel; local.set('sel', sel); } };
export const takeRound = () => {
  const r = live()?.sel; if (!r) return;
  const lists = r.lists.filter((id) => S.lists.some((l) => l.id === id)), balance = r.balance ?? 100, even = evenOf(r), hits = [...(r.hits ?? [])];
  S.sel = { lists, balance, even, from: r.from, to: r.to, hits, top: topOf(r), share: shareOf(r), set: setOf(r, lists) };
};
// Ohne Playlist geht es nicht weiter: Dann behält die Runde ihre letzte Auswahl.
const tuneRound = () => {
  const r = live(); if (!r || !filled(S.sel)) return;
  if (r.cur) r.cur.span ??= [r.sel.from, r.sel.to]; // der laufende Song kam noch aus dem alten Zeitraum, sein Jahresrad bleibt
  r.sel = { ...S.sel, lists: [...S.sel.lists], hits: [...S.sel.hits], name: selName() }; saveRound();
};

// Was von einer Runde bleibt, auch wenn sie längst vorbei ist: für die Statistik.
export const logRound = (r) => db.put('meta', { id: `round-${r.at}`, at: r.at, end: Date.now(), mode: r.mode, ask: r.ask, how: r.how, ms: Math.round(r.ms ?? 0), about: !!r.about, songs: r.items.filter((i) => !i.skipped).length, longest: r.longest, name: r.sel?.name ?? '' });
export const readStats = async () => { const [history, meta] = await Promise.all([db.all('history'), db.all('meta')]); return { history, rounds: meta.filter((m) => String(m.id).startsWith('round-')) }; };

// Eine Runde aus einer Version vor 6: Spielzeit aus dem Verlauf schätzen und dort nachtragen, was nur die Runde selbst noch weiß.
const adopt = async () => {
  const r = S.round; if (!r?.items || r.ms != null || !health.ok) return;
  r.at ??= Date.now();
  const mine = (await db.all('history')).filter((e) => e.at >= r.at && e.r == null).sort((a, b) => a.at - b.at), left = r.items.filter((i) => !i.skipped);
  for (const e of mine) {
    e.r = r.at; const i = e.skipped ? -1 : left.findIndex((x) => x.id === e.id); if (i < 0) continue;
    const [item] = left.splice(i, 1); e.knows = Object.fromEntries(asks(r).map((w) => [w, !!item[w]]));
  }
  const open = r.phase === 'reveal' && r.cur && mine.findLast((e) => e.id === r.cur.id && !e.knows && !e.skipped); if (open) r.cur.log ??= open.at;
  r.ms = guessTime(mine.map((e) => e.at), r.at); r.about = true;
  if (mine.length) { await db.putAll('history', mine); await logRound(r); } saveRound(r);
};

// Songs, die jetzt gezogen werden dürfen.
export const candidates = (sel, { unchecked = false, mode = 'year' } = {}) => {
  const old = new Set(S.played[mode]);
  const all = songsOf(sel).filter((s) => !S.excluded.has(s.k)).map((s) => ({ ...yearOf(s), k: s.k, in: s.in, song: s }));
  const fits = all.filter((e) => (e.known || unchecked) && !(e.none && mode === 'year') && e.year >= sel.from && e.year <= sel.to);
  return { fits, fresh: fits.filter((e) => !old.has(e.k)), open: all.filter((e) => !e.known).length };
};
export const findSong = (k, id) => { const t = S.tracks.get(id); return t ? { ...t, k } : null; };

export const wipeAll = async () => { job.stop?.abort(); await db.wipe(); local.wipe(); };
