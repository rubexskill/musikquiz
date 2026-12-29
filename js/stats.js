// Zahlen über Runden und Verlauf. Nur Rechnen, keine Oberfläche: So lässt sich alles in Node prüfen.
import { NEAR, diffOf } from './game.js';
import { decadeOf } from './pool.js';

// Spielzeit: Zeit, in der ihr wirklich spielt. Wer länger als 10 Minuten nichts antippt oder weg ist, macht Pause.
export const PAUSE = 10 * 60000;
export const stopwatch = (add, now = Date.now()) => {
  let mark = now, touch = now;
  const tick = (n = Date.now()) => { const end = Math.min(n, touch + PAUSE); if (end > mark) add(end - mark); mark = Math.max(mark, n); };
  return { tick, touch: (n = Date.now()) => { tick(n); touch = n; } };
};
// Bis Version 5 wurde die Spielzeit nicht gemerkt. Der Verlauf kennt aber den Moment jedes Aufdeckens: Die Abstände ergeben eine gute
// Schätzung. start: wann die Runde begann. Fehlt er, zählt der erste Song so lange wie die anderen im Schnitt.
export const guessTime = (ats, start = null) => {
  const all = start == null ? ats : [start, ...ats], gaps = all.slice(1).map((t, i) => t - all[i]).filter((g) => g >= 0 && g <= PAUSE), sum = gaps.reduce((a, b) => a + b, 0);
  return Math.round(start != null ? sum : sum + (gaps.length ? sum / gaps.length : 90000));
};
export const span = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? '< 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60).toLocaleString('de-DE')} h${m % 60 && m < 6000 ? ` ${m % 60} min` : ''}`; };
export const one = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 });
export const percent = (x) => `${Math.round(x * 100)} %`;

// Welche Einträge gehören zu einer Runde? Ab Version 6 steht es dabei (r). Davor: gleiche Spielart, gleiche Auswahl, keine lange Lücke.
const BREAK = 45 * 60000;
export const roundsOf = (history) => {
  const out = new Map(); let last = null, n = 0;
  for (const e of history) {
    let key = e.r;
    if (key == null) { if (!last || e.at - last.at > BREAK || (last.mode ?? 'year') !== (e.mode ?? 'year') || last.set !== e.set) n++; key = `alt${n}`; last = e; } else last = null;
    if (!out.has(key)) out.set(key, []); out.get(key).push(e);
  }
  return out;
};

// Treffer eines Songs zwischen 0 und 1. „null“: Es gab keinen Tipp, oder es wurde damals nicht gemerkt.
const hitOf = (e, year) => {
  if (e.mode !== 'title') { const d = diffOf(e.guess, year); return d == null ? null : +(d <= NEAR); }
  const k = Object.values(e.knows ?? {}); return k.length ? k.filter(Boolean).length / k.length : null;
};

// Ein Abend endet nicht um Mitternacht: Bis 4 Uhr früh zählt noch der Tag davor.
const dayOf = (at) => { const d = new Date(at - 4 * 36e5); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const UNITS = { day: (d) => d, week: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7), month: (d) => new Date(d.getFullYear(), d.getMonth(), 1) };
const MOST = 14;
// Nach Tagen, an denen gespielt wurde. Werden es zu viele, nach Wochen, dann nach Monaten.
export const overTime = (list) => {
  for (const unit of ['day', 'week', 'month']) {
    const b = new Map();
    for (const e of list) { const t = +UNITS[unit](dayOf(e.at)); if (!b.has(t)) b.set(t, { t, n: 0, rated: 0, hit: 0 }); const x = b.get(t); x.n++; if (e.hit != null) { x.rated++; x.hit += e.hit; } }
    if (b.size <= MOST || unit === 'month') return { unit, buckets: [...b.values()].sort((a, c) => a.t - c.t).slice(-MOST).map((x) => ({ ...x, rate: x.rated ? x.hit / x.rated : null })) };
  }
  return null;
};

const byDecade = (list) => {
  const m = new Map(); for (const e of list) { const d = Math.max(1950, decadeOf(e.year)); if (!m.has(d)) m.set(d, { d, n: 0, rated: 0, hit: 0, off: 0 }); const x = m.get(d); x.n++; if (e.hit != null) { x.rated++; x.hit += e.hit; x.off += e.diff ?? 0; } }
  return [...m.values()].sort((a, b) => a.d - b.d).map((x) => ({ ...x, rate: x.rated ? x.hit / x.rated : null }));
};
// Stärkstes und schwächstes Jahrzehnt. Unter 3 Songs ist es Zufall. Bei Gleichstand zählt, wie weit ihr daneben lagt.
export const FEW = 3;
export const extremes = (decades) => {
  const l = decades.filter((d) => d.rated >= FEW).sort((a, b) => b.rate - a.rate || a.off / a.rated - b.off / b.rated || b.rated - a.rated), top = l[0], low = l.at(-1);
  return l.length > 1 && (top.rate !== low.rate || top.off / top.rated !== low.off / low.rated) ? { top, low } : null;
};

// history: Verlauf. records: gespeicherte Runden ab Version 6. yearOf: das heute gültige Jahr. listsOf: Playlists eines alten Eintrags [[id, Name]].
export const summary = (history, records = [], { yearOf = (e) => e.year, listsOf = () => [], isStray = () => false } = {}) => {
  const all = [...history].sort((a, b) => a.at - b.at), known = new Map(records.map((r) => [r.at, r]));
  let ms = 0, rounds = 0, about = false;
  for (const [key, list] of roundsOf(all)) {
    const r = known.get(key), played = list.some((e) => !e.skipped); if (!played) continue;
    rounds++; ms += r?.ms ?? guessTime(list.map((e) => e.at)); if (!r || r.about) about = true;
  }
  // Songs, die in keiner Playlist stehen, zählen nicht mit.
  const heard = all.filter((e) => !e.skipped), strays = heard.filter(isStray).length;
  const songs = heard.filter((e) => !isStray(e)).map((e) => { const year = yearOf(e), title = e.mode === 'title'; return { at: e.at, title, year, diff: title ? null : diffOf(e.guess, year), hit: hitOf(e, year), knows: e.knows ?? {}, lists: e.in?.length ? e.in : listsOf(e) }; });
  const mode = (list) => {
    const rated = list.filter((e) => e.diff != null), said = (w) => { const l = list.filter((e) => w in e.knows); return { n: l.length, ok: l.filter((e) => e.knows[w]).length }; }, decades = byDecade(list);
    return { songs: list.length, rated: rated.length, near: rated.filter((e) => e.diff <= NEAR).length, exact: rated.filter((e) => e.diff === 0).length, avg: rated.length ? rated.reduce((s, e) => s + e.diff, 0) / rated.length : null,
      titles: said('title'), artists: said('artist'), unknown: list.filter((e) => e.hit == null).length, decades, ends: extremes(decades), time: overTime(list) };
  };
  // Steht ein Song in mehreren Playlists, zählt er zu jeder anteilig.
  const lists = new Map(); for (const e of songs) for (const [id, name] of e.lists) { const x = lists.get(id) ?? { id, name, n: 0 }; x.name = name; x.n += 1 / e.lists.length; lists.set(id, x); }
  return { ms, about, rounds, strays, songs: songs.length, year: mode(songs.filter((e) => !e.title)), title: mode(songs.filter((e) => e.title)), lists: [...lists.values()].sort((a, b) => b.n - a.n) };
};
