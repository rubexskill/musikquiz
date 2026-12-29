// Original-Erscheinungsjahr ermitteln.
//
// Weg: 1. ISRC bei MusicBrainz nachschlagen (bis zu 25 Songs in einer Anfrage).
//      2. Per Titel + Künstler nach früheren Aufnahmen suchen, denn ein Remaster hat oft
//         eine eigene ISRC, die nur auf die Neuauflage zeigt.
//      3. Beides mit dem Jahr von Spotify abgleichen und Unsicheres markieren.
// Höchstens eine Anfrage pro Sekunde, siehe MusicBrainz-Regeln.
import { cleanTitle, kindOf, norm, sameArtist, sameTitle, splitTitle, isReRecording } from './text.js';

export const RULES = 1; // hochzählen, wenn sich die Auswertung ändert: alte Ergebnisse werden neu ermittelt
const API = 'https://musicbrainz.org/ws/2/';
const AGENT = 'song-year-lookup/1.0';
const sleep = (ms, signal) => new Promise((ok, no) => {
  const t = setTimeout(ok, Math.max(0, ms));
  signal?.addEventListener('abort', () => { clearTimeout(t); no(signal.reason ?? new Error('abgebrochen')); }, { once: true });
});

export class MusicBrainz {
  constructor({ fetch: f = (...a) => fetch(...a), gap = 1100, tries = 25, timeout = 15000 } = {}) {
    Object.assign(this, { f, gap, tries, timeout, last: 0, tail: Promise.resolve(), sendAgent: true });
  }

  // Alles läuft durch eine Schlange: nie zwei Anfragen gleichzeitig, immer ≥ 1,1 s Abstand.
  get(path, params, signal) {
    const run = this.tail.then(() => this.#get(path, params, signal));
    this.tail = run.catch(() => {});
    return run;
  }

  async #get(path, params, signal) {
    const url = `${API}${path}?${new URLSearchParams({ ...params, fmt: 'json' })}`;
    let err, broken = 0;
    for (let i = 0; i < this.tries && broken < 4; i++) {
      signal?.throwIfAborted();
      await sleep(Math.max(0, this.last + this.gap - Date.now()), signal);
      try {
        // Safari schickt den User-Agent mit, Chrome ignoriert ihn. Er kostet aber eine Vorabfrage;
        // wird die bei Überlast abgewiesen, geht es ohne weiter (dann gilt die Kennung des Browsers).
        const r = await this.f(url, { headers: { Accept: 'application/json', ...(this.sendAgent && { 'User-Agent': AGENT }) }, signal: AbortSignal.timeout(this.timeout) });
        if (r.ok) { const j = await r.json(); this.last = Date.now(); return j; }
        this.last = Date.now();
        if (r.status === 404) return null;
        if (r.status === 400) throw Object.assign(new Error('MusicBrainz versteht die Anfrage nicht'), { fatal: true });
        err = Object.assign(new Error(`MusicBrainz ${r.status}`), { status: r.status });
        // 503 heißt „gerade voll“: im Sekundentakt weiter anklopfen, langsam seltener werdend.
        await sleep(Math.min(10, Number(r.headers.get('Retry-After')) || 0) * 1000 + Math.min(1500, i * 150) - this.gap, signal);
      } catch (e) {
        this.last = Date.now();
        if (e.fatal || signal?.aborted) throw e;
        err = e; broken++; this.sendAgent = false;
        if (globalThis.navigator?.onLine === false) break;
        await sleep(500 * broken, signal);
      }
    }
    throw Object.assign(new Error('MusicBrainz antwortet nicht'), { cause: err, offline: true });
  }

  search(query, signal) { return this.get('recording', { query, limit: 100 }, signal); }
  artist(id, signal) { return this.get(`artist/${id}`, { inc: 'genres' }, signal); }
}

const yearOf = (d) => { const y = parseInt(String(d ?? '').slice(0, 4), 10); return y >= 1890 && y <= new Date().getFullYear() + 1 ? y : null; };

// Die ISRC enthält ihr Vergabejahr. Das ist nur eine Obergrenze für das Original.
export const isrcYear = (isrc) => {
  const m = /^[A-Z]{2}[A-Z0-9]{3}(\d{2})\d{5}$/i.exec(isrc ?? '');
  if (!m) return null;
  const y = +m[1], now = new Date().getFullYear() % 100;
  return y <= now ? 2000 + y : 1900 + y;
};

const q = (s) => `"${String(s).replace(/["\\]/g, ' ').trim()}"`;
const names = (r) => (r['artist-credit'] ?? []).flatMap((c) => [c.name, c.artist?.name, ...(c.artist?.aliases ?? []).map((a) => a.name)]).filter(Boolean);
const whole = (r) => (r['artist-credit'] ?? []).map((c) => c.name + (c.joinphrase ?? '')).join('');

// Eine MusicBrainz-Aufnahme auf das Wesentliche bringen.
const digest = (r) => {
  const rel = (r.releases ?? []).filter((x) => !x.status || /official|promotion/i.test(x.status));
  const years = rel.map((x) => yearOf(x.date)).filter(Boolean);
  const first = yearOf(r['first-release-date']);
  const year = years.length ? Math.max(Math.min(...years), first ?? 0) : (r.releases?.length ? null : first);
  const own = rel.some((x) => /single|album|ep/i.test(x['release-group']?.['primary-type'] ?? '') && !(x['release-group']?.['secondary-types'] ?? []).length);
  const kinds = [splitTitle(r.title).kind, kindOf(`(${r.disambiguation ?? ''})`)];
  return { year, n: rel.length, own, kind: kinds.find((k) => k !== 'original') ?? 'original', mbid: r['artist-credit']?.[0]?.artist?.id ?? null, rec: r };
};

const artistFits = (t, r) => t.artists.some((a) => names(r).some((b) => sameArtist(a, b))) || sameArtist(t.artists.join(' '), whole(r));
const strong = (c) => c.own || c.n >= 3;

// Apostrophe müssen bleiben, sonst findet die Suche „Don't …“ nicht.
const plain = (s) => { const c = cleanTitle(s).replace(/[’‘`´]/g, "'"), p = c.replace(/[([][^()[\]]*[)\]]/g, ' ').replace(/\s+/g, ' ').trim(); return norm(p) ? p : c; };
export const earlierQuery = (t, to) =>
  `(recording:${q(plain(t.title))} AND artist:${q(t.artists[0])} AND firstreleasedate:[1900 TO ${to}])`;

const isrcsOf = (r) => (r.isrcs ?? []).map((i) => (typeof i === 'string' ? i : i.id));

// Beste Aufnahme zur ISRC: die früheste, die wirklich zu Titel oder Künstler passt.
export const pickByIsrc = (t, recs) => {
  const kind = splitTitle(t.title).kind;
  const c = recs.filter((r) => isrcsOf(r).includes(t.isrc) && (sameTitle(r.title, t.title) || artistFits(t, r)))
    .map(digest).filter((x) => x.year && (x.kind === kind || x.kind === 'original' || kind === 'live'));
  return c.sort((a, b) => a.year - b.year || b.n - a.n)[0] ?? null;
};

export const pickEarlier = (t, recs) => {
  const kind = splitTitle(t.title).kind;
  const c = recs.filter((r) => !r.video && sameTitle(r.title, t.title) && artistFits(t, r)).map(digest)
    .filter((x) => x.year && x.kind === kind).sort((a, b) => a.year - b.year || b.n - a.n);
  return { best: c.find(strong) ?? c[0] ?? null, all: c };
};

// Alle Hinweise zu einem Jahr zusammenführen. Reine Funktion, damit sie sich gut testen lässt.
export const decide = (t, a, b) => {
  const shown = t.shownYear || null, code = isrcYear(t.isrc);
  const kind = splitTitle(t.title).kind;
  let year, sure = true, why = '';
  if (a && b) {
    if (b.year >= a.year) year = a.year;
    else if (a.year - b.year === 1) year = b.n > a.n ? b.year : a.year;
    else if (strong(b) && !(a.n >= 20 && b.n <= 2)) { year = b.year; sure = b.n >= 3 || a.n <= 2; why = sure ? '' : `Einzelne frühere Aufnahme von ${b.year} gefunden`; }
    else { year = a.year; sure = false; why = `Vielleicht schon ${b.year}`; }
  } else if (a) year = a.year;
  else if (b) { year = b.year; sure = strong(b) && b.n >= 2; why = sure ? '' : 'Nur eine schwache Quelle gefunden'; }
  else {
    year = shown && code ? Math.min(shown, code) : shown ?? code ?? new Date().getFullYear();
    sure = false; why = 'Bei MusicBrainz nicht gefunden, Jahr von Spotify';
  }
  if (shown && year - shown >= 2 && shown >= 1900) { why = `Spotify sagt ${shown}, MusicBrainz ${year}`; year = shown; sure = false; }
  else if (shown && year - shown === 1) year = shown;
  if (isReRecording(t.title) && sure) { sure = false; why = 'Neuaufnahme: Jahr des Originals'; }
  // Bekannte Hits: Wer schon in den Charts war, ist nicht später erschienen.
  if (t.chart && year > t.chart) { year = t.chart; sure = true; why = ''; } else if (t.chart && !a && !b && t.chart - year <= 1) { sure = true; why = ''; }
  if (kind !== 'original' && !a && !t.chart) { sure = false; why ||= 'Besondere Fassung (live, Remix …)'; }
  const off = shown ? Math.abs(year - shown) : 0;
  return { year, flag: !sure ? 'unsicher' : off >= 3 ? 'abweichend' : null, why: why || (off >= 3 ? `Spotify zeigt ${shown}` : ''), mbid: (a ?? b)?.mbid ?? null };
};

const chunk = (a, n) => a.length ? [a.slice(0, n), ...chunk(a.slice(n), n)] : [];

// Ermittelt alle Songs der Reihe nach und meldet jeden sofort über onResult(track, ergebnis).
export async function resolveYears(tracks, mb, { onResult, signal, bundle = 25, group = 7 } = {}) {
  for (const part of chunk(tracks, bundle)) {
    const byIsrc = new Map();
    const load = async (list) => {
      if (!list.length) return;
      const d = await mb.search(`isrc:(${list.map((t) => t.isrc).join(' OR ')})`, signal);
      if ((d?.count ?? 0) > 100 && list.length > 1) { const h = list.length >> 1; await load(list.slice(0, h)); return load(list.slice(h)); }
      for (const t of list) { const hit = pickByIsrc(t, d?.recordings ?? []); if (hit) byIsrc.set(t, hit); }
    };
    await load(part.filter((t) => /^[A-Z0-9]{12}$/i.test(t.isrc ?? '')));

    const upper = (t) => Math.min(byIsrc.get(t)?.year - 1 || Infinity, t.shownYear || Infinity, new Date().getFullYear());
    const look = async (list) => {
      const d = await mb.search(`(${list.map((t) => earlierQuery(t, upper(t))).join(' OR ')}) AND status:official AND NOT comment:live AND NOT video:true`, signal);
      if (d?.count > 100 && list.length > 1) { const h = list.length >> 1; await look(list.slice(0, h)); return look(list.slice(h)); }
      let recs = d?.recordings ?? [];
      if (d?.count > 100) {
        // Sehr oft veröffentlichte Songs: gezielt vor dem bisher frühesten Fund weitersuchen.
        const { best } = pickEarlier(list[0], recs);
        if (best) recs = recs.concat((await mb.search(`${earlierQuery(list[0], best.year - 1)} AND status:official AND NOT comment:live AND NOT video:true`, signal))?.recordings ?? []);
      }
      for (const t of list) onResult?.(t, decide(t, byIsrc.get(t) ?? null, pickEarlier(t, recs).best));
    };
    for (const g of chunk(part, group)) await look(g);
  }
}
