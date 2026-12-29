// Gemeinsamer Zustand: Bibliothek, Auswahl, Sets, Songs, Jahre, laufende Runde. Alles überlebt Schließen und App-Wechsel.
import { db, health, local } from './store.js';
import { dedupe } from './pool.js';
import { dedupeKey } from './text.js';
import { asks } from './game.js';
import { guessTime } from './stats.js';
import { MusicBrainz, RULES, isrcYear, resolveYears } from './years.js';

export const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => { bus.addEventListener(name, fn); return () => bus.removeEventListener(name, fn); };

const ALWAYS = 9999; // „bis heute“ bleibt auch im nächsten Jahr „heute“
export const S = { lists: [], sets: [], tracks: new Map(), years: new Map(), fixes: new Map(), excluded: new Set(), played: { year: [], title: [] }, hearts: null, round: null, sel: null };
const PREFS = { mode: 'year', ask: 'both', how: 'knew', size: 10, start: 'random', timer: 0, best: 0, streak: 0, bestT: 0, streakT: 0, hintSeen: false, lag: 0, yearLyrics: true };
export const pref = (k) => local.get('pref', {})[k] ?? PREFS[k];
export const setPref = (k, v) => { local.set('pref', { ...local.get('pref', {}), [k]: v }); emit('pref', k); };
// Jeder Modus hat seine eigene Serie und seinen eigenen Bestwert.
export const streakOf = (mode) => pref(mode === 'title' ? 'streakT' : 'streak');
export const bestOf = (mode) => pref(mode === 'title' ? 'bestT' : 'best');
export const setStreak = (mode, n) => { const t = mode === 'title' ? 'T' : ''; setPref(`streak${t}`, n); if (n > pref(`best${t}`)) setPref(`best${t}`, n); };

export const boot = async () => {
  const [lists, sets, tracks, years, fixes, meta] = await Promise.all(['lists', 'sets', 'tracks', 'years', 'fixes', 'meta'].map((s) => db.all(s)));
  const listOf = (id) => meta.find((m) => m.id === id)?.list ?? [];
  S.tracks = new Map(tracks.map((t) => [t.id, t]));
  S.years = new Map(years.filter((y) => y.rules === RULES).map((y) => [y.k, y]));
  S.fixes = new Map(fixes.map((f) => [f.k, f.year]));
  S.lists = lists; S.sets = sets;
  S.excluded = new Set(listOf('excluded')); S.played = { year: listOf('played-year'), title: listOf('played-title') };
  S.hearts = meta.find((m) => m.id === 'hearts') ?? null;
  S.round = local.get('round'); S.sel = local.get('sel');
  if (sets.some((s) => s.lists.some((l) => l.ids))) await upgrade(sets);
  S.lists.sort((a, b) => a.at - b.at); S.sets.sort((a, b) => a.at - b.at);
  const have = new Set(S.lists.map((l) => l.id));
  S.sel = { ...freshSel(), ...S.sel }; S.sel.lists = S.sel.lists.filter((id) => have.has(id));
  await adopt().catch((e) => console.warn('Runde ohne Spielzeit', e)); // die Runde läuft auch ohne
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
const pickOf = (set) => ({ lists: [...set.lists], balance: set.balance, even: evenOf(set), from: set.from, to: set.to, set: set.id });
const freshSel = () => ({ lists: [], balance: 100, even: EVEN, from: 1900, to: ALWAYS, set: null });
export const lastYear = (sel) => Math.min(new Date().getFullYear(), sel.to);

// ---- Auswahl: welche Playlists dran sind und wie gemischt wird ----
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const sameMix = (a, b) => (a.balance ?? 100) === (b.balance ?? 100) && evenOf(a) === evenOf(b) && a.from === b.from && a.to === b.to;
export const saveSel = () => {
  const set = S.sets.find((s) => s.id === S.sel.set);
  // Wer nur die laufende Runde anpasst, will sein gespeichertes Set nicht verändern: Dann löst sich die Auswahl vom Set.
  if (set && live() && !sameMix(set, S.sel)) S.sel.set = null;
  local.set('sel', S.sel);
  if (set && S.sel.set) { Object.assign(set, { balance: S.sel.balance, even: S.sel.even, from: S.sel.from, to: S.sel.to }); db.put('sets', set); }
  tuneRound(); emit('sel');
};
export const choose = (ids) => {
  const set = S.sets.find((s) => same(s.lists, ids));
  S.sel = set ? pickOf(set) : { ...S.sel, lists: ids, set: null }; saveSel();
};
export const useSet = (set) => { S.sel = pickOf(set); saveSel(); };
export const toggleList = (id) => choose(S.sel.lists.includes(id) ? S.sel.lists.filter((x) => x !== id) : [...S.sel.lists, id]);
export const nameOf = (l) => l.own || l.name;
const chosen = (sel) => S.lists.filter((l) => sel.lists.includes(l.id));
// Vorschlag für den Namen einer Auswahl, aus den Namen der Playlists.
export const suggest = (sel = S.sel) => {
  const n = chosen(sel).map(nameOf);
  if (!n.length) return 'Keine Playlist';
  if (n.length === S.lists.length && n.length > 2) return 'Alle Playlists';
  const all = n.join(' + ');
  return all.length <= 30 || n.length === 1 ? all : `${n[0]} + ${n.length - 1} weitere`;
};
export const selName = (sel = S.sel) => sel.name ?? S.sets.find((s) => s.id === sel.set)?.name ?? suggest(sel);
export const saveAsSet = (name) => {
  const set = { id: `s${Date.now().toString(36)}`, at: Date.now(), name, ...S.sel, lists: [...S.sel.lists] }; delete set.set;
  S.sets.push(set); S.sel.set = set.id; saveSel(); return set;
};
export const renameSet = (set, name) => { set.name = name; emit('sel'); return db.put('sets', set); };
export const deleteSet = (set) => { S.sets = S.sets.filter((s) => s !== set); if (S.sel.set === set.id) S.sel.set = null; saveSel(); return db.del('sets', set.id); };

// ---- Bibliothek ----
export const keepList = async (p, { select = true } = {}) => {
  const all = [...p.tracks, ...(p.off ?? [])];
  for (const t of all) { const alt = S.tracks.get(t.id)?.alt; if (alt && !t.alt) t.alt = alt; S.tracks.set(t.id, t); }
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
export const markOff = (id) => Promise.all(S.lists.filter((l) => l.ids.includes(id)).map((l) => setOff(l, new Set([...(l.off ?? []), id]))));
// Spotify spielt den Song unter einer anderen Nummer: merken, dann passt der Vergleich ab jetzt sofort.
export const learn = (song, id) => {
  if (!id || id === song.id || song.alt?.includes(id)) return;
  song.alt = [...(song.alt ?? []), id]; const t = S.tracks.get(song.id);
  if (t) { t.alt = song.alt; db.put('tracks', t); }
};
export const editList = (l, change, what = 'sel') => { Object.assign(l, change); emit(what); return db.put('lists', l); };
export const dropList = async (l) => {
  S.lists = S.lists.filter((x) => x !== l); listsChanged();
  for (const s of S.sets.filter((x) => x.lists.includes(l.id))) { s.lists = s.lists.filter((x) => x !== l.id); await (s.lists.length ? db.put('sets', s) : deleteSet(s)); }
  choose(S.sel.lists.filter((x) => x !== l.id));
  await db.del('lists', l.id);
};

// Alle Songs einer Auswahl ohne Doppelte. Wird gemerkt, bis sich eine Playlist ändert.
const pools = new Map();
export const songsOf = (sel) => {
  if (!sel) return [];
  const key = [...sel.lists].sort().join();
  if (!pools.has(key)) { if (pools.size > 6) pools.clear(); pools.set(key, dedupe(chosen(sel).flatMap((l) => l.ids.map((id) => S.tracks.get(id)).filter(Boolean).map((t) => ({ ...t, in: [l.id] }))))); }
  return pools.get(key);
};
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
  const now = homesOf(e), mine = now.filter((l) => only.includes(l.id)), then = e.in ?? [], name = (id) => S.lists.find((l) => l.id === id);
  const names = then.length ? then.map(([id, old]) => (name(id) ? nameOf(name(id)) : old)).filter(Boolean) : (mine.length ? mine : now).map(nameOf), gone = !now.length && then.some(([id]) => !name(id));
  return { names: [...new Set(names)], stray: !now.length && !gone, gone };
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
  return { year: Math.min(song.shownYear || 9999, code || 9999) % 9999 || new Date().getFullYear(), flag: 'unsicher', why: 'Noch nicht geprüft, Jahr von Spotify', known: false, alts: [] };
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
const jobKey = (sel) => [...sel.lists].sort().join();
export const isJobOf = (sel) => job.key === jobKey(sel);
export const checkYears = async (sel) => {
  if (!sel?.lists.length) return;
  const all = songsOf(sel), open = all.filter((s) => !S.years.has(s.k) && !S.fixes.has(s.k));
  if (isJobOf(sel) && job.stop && job.total === all.length) return;
  job.stop?.abort();
  Object.assign(job, { key: jobKey(sel), total: all.length, done: all.length - open.length, stop: null });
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

// ---- Runde ----
export const saveRound = (r = S.round) => { S.round = r; if (r) local.set('round', r); else local.del('round'); };

// Solange eine Runde läuft, zeigt „Playlists“ die Auswahl dieser Runde, und jede Änderung gilt für sie ab dem nächsten Song.
export const live = () => (S.round?.sel && !S.round.done ? S.round : null);
export const takeRound = () => {
  const r = live()?.sel; if (!r) return;
  const lists = r.lists.filter((id) => S.lists.some((l) => l.id === id)), balance = r.balance ?? 100, even = evenOf(r);
  // Zum Set gehört sie nur, solange beide gleich sind. Sonst würde die Runde das Set verändern.
  const set = S.sets.find((s) => s.id === r.set && same(s.lists, lists) && sameMix(s, r));
  S.sel = { lists, balance, even, from: r.from, to: r.to, set: set?.id ?? null }; local.set('sel', S.sel);
};
// Ohne Playlist geht es nicht weiter: Dann behält die Runde ihre letzte Auswahl.
const tuneRound = () => {
  const r = live(); if (!r || !S.sel.lists.length) return;
  if (r.cur) r.cur.span ??= [r.sel.from, r.sel.to]; // der laufende Song kam noch aus dem alten Zeitraum, sein Jahresrad bleibt
  r.sel = { ...S.sel, lists: [...S.sel.lists], name: selName() }; saveRound();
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
