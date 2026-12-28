// Original-Erscheinungsjahr über MusicBrainz bestimmen.
//
// 1. Durchgang: ISRCs gebündelt abfragen (20 pro Anfrage) -> schnelles vorläufiges Jahr.
// 2. Durchgang: je Song nach Titel + Künstler suchen, ob es eine ältere Aufnahme gibt.
//    Das fängt Remaster ab, die eine eigene ISRC und eine eigene Aufnahme haben.
// Nie mehr als eine Anfrage pro Sekunde. Ergebnisse landen dauerhaft im Cache.
import { norm, splitTitle, versionKind, hasRemasterHint, isrcYear, isrcRecorded, yearOf } from './text.js';

export const MB = 'https://musicbrainz.org/ws/2/';
export const RULES = 1; // hochzählen, wenn sich die Entscheidungslogik ändert

const BAD_STATUS = new Set(['bootleg', 'pseudo-release', 'withdrawn', 'cancelled', 'expunged']);
const BAD_SECONDARY = new Set(['live', 'dj-mix', 'demo', 'interview', 'audiobook', 'spokenword', 'audio drama', 'field recording']);

const lucene = (s) => String(s).replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();

export const isrcQuery = (isrcs) => `isrc:(${isrcs.join(' OR ')})`;

export function titleQuery(track, until) {
  const { core } = splitTitle(track.title);
  return `recording:"${lucene(core)}" AND artist:"${lucene(track.artists[0] || '')}" AND firstreleasedate:[1900 TO ${until}]`;
}

const creditNames = (rec) => (rec['artist-credit'] || []).flatMap((c) => [c.name, c.artist?.name]).filter(Boolean).map(norm);

function artistMatches(rec, track) {
  const names = creditNames(rec);
  const joined = names.join(' ');
  return track.artists.some((a) => {
    const n = norm(a);
    const bare = n.replace(/^the /, '');
    return n && (names.includes(n) || names.some((x) => x.replace(/^the /, '') === bare) || ` ${joined} `.includes(` ${bare} `));
  });
}

function titleMatches(rec, track) {
  const a = norm(splitTitle(track.title).core);
  const full = norm(track.title);
  const b = norm(splitTitle(rec.title).core);
  return !!a && (a === b || full === norm(rec.title) || a.replace(/ /g, '') === b.replace(/ /g, ''));
}

// Frühestes brauchbares Jahr einer Aufnahme, plus Zahl der Belege.
export function recordingYear(rec) {
  const rel = (rec.releases || []).filter((r) => {
    if (BAD_STATUS.has(String(r.status || '').toLowerCase())) return false;
    const sec = (r['release-group']?.['secondary-types'] || []).map((s) => String(s).toLowerCase());
    return !sec.some((s) => BAD_SECONDARY.has(s));
  });
  const years = rel.map((r) => yearOf(r.date)).filter(Boolean);
  if (years.length) return { year: Math.min(...years), proofs: years.filter((y) => y <= Math.min(...years) + 1).length };
  if (!(rec.releases || []).length && yearOf(rec['first-release-date'])) return { year: yearOf(rec['first-release-date']), proofs: 1 };
  return null;
}

export function yearFromIsrc(recordings, track) {
  let best = null;
  for (const rec of recordings) {
    if (track.isrc && Array.isArray(rec.isrcs) && !rec.isrcs.includes(track.isrc)) continue;
    const y = recordingYear(rec) || (yearOf(rec['first-release-date']) && { year: yearOf(rec['first-release-date']), proofs: 1 });
    if (y && (!best || y.year < best.year)) best = { ...y, titleOk: titleMatches(rec, track) };
  }
  return best;
}

export function yearFromSearch(recordings, track) {
  let best = null;
  let sameYear = 0;
  for (const rec of recordings) {
    if (!titleMatches(rec, track) || !artistMatches(rec, track)) continue;
    if (versionKind(rec.title, rec.disambiguation)) continue;
    const y = recordingYear(rec);
    if (!y) continue;
    if (!best || y.year < best.year) { sameYear = best && best.year - y.year <= 1 ? sameYear : 0; best = y; }
    if (y.year <= best.year + 1) sameYear += y.proofs;
  }
  return best && { year: best.year, proofs: sameYear };
}

// Entscheidet aus allen Quellen. Ergebnis: Jahr, sicher ja/nein, Grund, Auswahl zum Antippen.
export function decideYear({ track, isrcHit, searchHit, searched = true, now = new Date().getFullYear() }) {
  const spotify = track.albumYear || null;
  const code = isrcYear(track.isrc, now);
  const recorded = isrcRecorded(track.isrc);
  const kind = versionKind(track.title);
  const remaster = hasRemasterHint(track.title);
  const A = isrcHit?.year || null;
  const B = searchHit?.year || null;

  const candidates = [];
  const add = (year, src) => {
    if (!year) return;
    const c = candidates.find((x) => x.year === year);
    if (c) { if (!c.src.includes(src)) c.src.push(src); } else candidates.push({ year, src: [src] });
  };
  add(A, 'ISRC'); add(B, 'Suche'); add(spotify, 'Spotify');
  if (!A && !B && code && !candidates.some((c) => Math.abs(c.year - code) <= 1)) add(code, 'ISRC-Code');
  if (!A && !B && recorded) add(recorded, 'ISRC-Code');
  candidates.sort((a, b) => a.year - b.year);

  const upper = Math.min(...[spotify, code].filter(Boolean), Infinity); // später kann der Song nicht erschienen sein
  let year, sure = false, why = '';

  if (kind) {
    // Live, Remix, Neuaufnahme: das Jahr dieser Version, aber immer zum Prüfen vorlegen
    year = Math.min(...[A, spotify].filter(Boolean), Infinity);
    if (!Number.isFinite(year)) year = B || code || null;
    why = { live: 'Live-Version', remix: 'Remix', rerecord: 'Neuaufnahme', cover: 'Cover-Version', alt: 'Andere Fassung' }[kind];
  } else if (A && B) {
    year = Math.min(A, B);
    const gap = A - B;
    if (Math.abs(gap) <= 1) sure = true;
    else if (gap < 0) { sure = true; }                       // Suche fand nur Späteres: ISRC-Jahr gilt
    else sure = searchHit.proofs >= 2;                       // ältere Aufnahme gut belegt
    if (!sure) why = 'Quellen uneinig';
  } else if (A) {
    year = A;
    sure = isrcHit.titleOk !== false && searched && !remaster;
    if (!sure) why = searched ? 'Nur eine Quelle' : 'Noch nicht fertig geprüft';
  } else if (B) {
    year = B;
    sure = searchHit.proofs >= 2 || B === spotify;
    if (!sure) why = 'Nur eine Quelle';
  } else {
    year = Number.isFinite(upper) ? upper : null;
    if (recorded && (!year || recorded < year)) year = recorded;
    sure = !!(searched && spotify && code && Math.abs(spotify - code) <= 1 && spotify >= 2005 && !remaster);
    why = sure ? '' : 'Bei MusicBrainz nicht gefunden';
  }
  if (year && Number.isFinite(upper) && !kind && year > upper) {
    // Spotify oder ISRC kennen schon ein früheres Jahr
    if (year - upper > 1) { sure = false; why = 'Quellen uneinig'; }
    year = upper;
  }
  if (year && year > now) { year = now; sure = false; }
  // Aufnahmejahr im ISRC bestätigt das Ergebnis
  if (!sure && !kind && year && recorded && (A || B) && year - recorded >= 0 && year - recorded <= 1) { sure = true; why = ''; }
  const far = !!(year && spotify && Math.abs(spotify - year) >= 3);
  return { year, sure, why, far, spotify, candidates, done: searched, rules: RULES };
}

export class YearService {
  // store: { getYear(key), putYear(key, value) }; fetchJson(url) wirft {status} bei Fehlern
  constructor({ store, fetchJson, onChange = () => {}, gap = 1100, wait = (ms) => new Promise((r) => setTimeout(r, ms)), clock = () => Date.now() }) {
    Object.assign(this, { store, fetchJson, onChange, gap, wait, clock });
    this.map = new Map();      // key -> Ergebnis
    this.isrcHits = new Map(); // key -> Treffer aus Durchgang 1
    this.queue = [];
    this.tracks = new Map();
    this.last = 0;
    this.fails = 0;
    this.running = false;
    this.error = null;
    this.waiters = new Map();
    this.urgent = new Set();   // diese Songs kommen als Nächstes dran
  }

  yearFor = (t) => this.map.get(t.key)?.year || t.albumYear || null;
  info = (key) => this.map.get(key) || null;
  isDone = (key) => { const e = this.map.get(key); return !!e && (e.manual || (e.done && e.rules === RULES)); };

  async load(tracks) {
    await Promise.all(tracks.map(async (t) => {
      if (this.map.has(t.key)) return;
      const v = await this.store.getYear(t.key);
      if (v) this.map.set(t.key, v);
    }));
  }

  progress(tracks) {
    let done = 0;
    for (const t of tracks) if (this.isDone(t.key)) done++;
    return { done, total: tracks.length };
  }

  // Songs zum Prüfen anmelden. front = diese zuerst.
  enqueue(tracks, front = false) {
    const fresh = tracks.filter((t) => !this.isDone(t.key));
    for (const t of fresh) this.tracks.set(t.key, t);
    const keys = fresh.map((t) => t.key);
    const set = new Set(keys);
    if (front) for (const k of keys) this.urgent.add(k);
    this.queue = front ? [...keys, ...this.queue.filter((k) => !set.has(k))] : [...this.queue, ...keys.filter((k) => !this.queue.includes(k))];
    this.start();
  }

  retry() { this.error = null; this.fails = 0; this.start(); }
  clearQueue() { this.queue = []; }

  async start() {
    if (this.running || this.error) return;
    this.running = true;
    try {
      while (this.queue.length && !this.error) await this.step();
    } finally {
      this.running = false;
      this.onChange();
    }
  }

  async step() {
    // Durchgang 1 zuerst: alle offenen ISRCs in Bündeln. Dringende Songs drängeln sich vor.
    const head = this.tracks.get(this.queue[0]);
    const rush = head && this.urgent.has(head.key) && (!head.isrc || this.isrcHits.has(head.key));
    const need = rush ? [] : this.queue.map((k) => this.tracks.get(k)).filter((t) => t && t.isrc && !this.isrcHits.has(t.key)).slice(0, 20);
    if (need.length) {
      const recs = await this.ask(`recording?query=${encodeURIComponent(isrcQuery(need.map((t) => t.isrc)))}&limit=100&fmt=json`);
      if (!recs) return;
      for (const t of need) {
        const hit = yearFromIsrc(recs.filter((r) => (r.isrcs || []).includes(t.isrc)), t);
        this.isrcHits.set(t.key, hit);
        if (!this.isDone(t.key)) this.map.set(t.key, decideYear({ track: t, isrcHit: hit, searchHit: null, searched: false }));
      }
      this.onChange();
      return;
    }
    const key = this.queue[0];
    const t = this.tracks.get(key);
    if (!t || this.isDone(key)) { this.queue = this.queue.filter((k) => k !== key); this.settle(key); return; }
    const isrcHit = this.isrcHits.get(key) || null;
    let until = Math.min(...[t.albumYear, isrcHit?.year].filter(Boolean), new Date().getFullYear()) + 1;
    let searchHit = null;
    // Bei sehr oft aufgenommenen Songs passt nicht alles in eine Antwort: dann früher weitersuchen
    for (let round = 0; round < 3; round++) {
      const recs = await this.ask(`recording?query=${encodeURIComponent(titleQuery(t, until))}&limit=100&fmt=json`);
      if (!recs) return;
      const hit = yearFromSearch(recs, t);
      if (hit && (!searchHit || hit.year <= searchHit.year)) searchHit = hit;
      if (recs.total <= 100 || !hit) break;
      until = hit.year - 1;
    }
    const res = decideYear({ track: t, isrcHit, searchHit });
    this.queue = this.queue.filter((k) => k !== key);
    if (!this.map.get(key)?.manual) {
      this.map.set(key, res);
      await this.store.putYear(key, res).catch(() => {});
    }
    this.settle(key);
    this.onChange();
  }

  // Eine Anfrage mit Mindestabstand. Gibt bei Fehlern null zurück und bremst.
  async ask(path) {
    const pause = this.last + this.gap - this.clock();
    if (pause > 0) await this.wait(pause);
    this.last = this.clock();
    try {
      const j = await this.fetchJson(MB + path);
      this.fails = 0;
      const list = j.recordings || [];
      list.total = j.count ?? list.length;
      return list;
    } catch (e) {
      this.fails++;
      if (this.fails >= 5) {
        this.error = e?.status === 503 || e?.status === 429 ? 'busy' : 'offline';
        for (const k of [...this.waiters.keys()]) this.settle(k);
      } else await this.wait(1500 * 2 ** (this.fails - 1));
      return null;
    }
  }

  settle(key) {
    this.urgent.delete(key);
    for (const r of this.waiters.get(key) || []) r();
    this.waiters.delete(key);
  }

  // Wartet höchstens ms darauf, dass ein Song fertig geprüft ist.
  ready(track, ms = 7000) {
    if (this.isDone(track.key)) return Promise.resolve(true);
    this.enqueue([track], true);
    if (this.error) return Promise.resolve(false);
    return new Promise((resolve) => {
      const id = setTimeout(() => resolve(this.isDone(track.key)), ms);
      const list = this.waiters.get(track.key) || [];
      list.push(() => { clearTimeout(id); resolve(this.isDone(track.key)); });
      this.waiters.set(track.key, list);
    });
  }

  async setManual(track, year) {
    const old = this.map.get(track.key) || decideYear({ track, isrcHit: null, searchHit: null });
    const v = { ...old, year, manual: true, sure: true, why: '', far: false, done: true };
    this.map.set(track.key, v);
    await this.store.putYear(track.key, v);
    this.queue = this.queue.filter((k) => k !== track.key);
    this.settle(track.key);
    this.onChange();
    return v;
  }
}
