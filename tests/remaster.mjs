// Misst die Trefferquote der Jahres-Ermittlung an 20 bekannten Remaster- und Sampler-Fällen.
//   node tests/remaster.mjs --live   fragt MusicBrainz wirklich (1 Anfrage pro Sekunde) und speichert die Antworten
//   node tests/remaster.mjs          rechnet mit den gespeicherten Antworten nach
import { readFileSync, writeFileSync } from 'node:fs';
import { YearService } from '../js/years.js';
import { songKey } from '../js/text.js';

// [Titel wie bei Spotify, Künstler, falsches Jahr bei Spotify, ISRC (falls bekannt), Original-Jahr]
export const CASES = [
  ['Bohemian Rhapsody - Remastered 2011', 'Queen', 2011, 'GBUM71029604', 1975],
  ['Smells Like Teen Spirit - Remastered 2021', 'Nirvana', 2021, null, 1991],
  ['Running Up That Hill (A Deal With God) - 2018 Remaster', 'Kate Bush', 2018, null, 1985],
  ['Dreams - 2004 Remaster', 'Fleetwood Mac', 2004, 'USWB10400049', 1977],
  ['Hotel California - 2013 Remaster', 'Eagles', 2013, 'USEE11300353', 1976],
  ['Stairway to Heaven - Remaster', 'Led Zeppelin', 2014, 'USAT21300959', 1971],
  ['Here Comes The Sun - Remastered 2009', 'The Beatles', 2009, 'GBAYE0601690', 1969],
  ['Hey Jude - Remastered 2015', 'The Beatles', 2015, 'GBUM71505902', 1968],
  ['"Heroes" - 2017 Remaster', 'David Bowie', 2017, null, 1977],
  ['Blue Monday - 2016 Remaster', 'New Order', 2016, null, 1983],
  ['Wonderwall - Remastered', 'Oasis', 2014, null, 1995],
  ['Good Vibrations - Remastered 2001', 'The Beach Boys', 2001, null, 1966],
  ['Sweet Dreams (Are Made of This) - Remastered', 'Eurythmics', 2005, null, 1983],
  // Sampler ohne Hinweis im Titel
  ['Billie Jean', 'Michael Jackson', 2003, 'USSM19902991', 1982],
  ['Every Breath You Take', 'The Police', 2007, 'GBAAM0201110', 1983],
  ['Dancing Queen', 'ABBA', 2014, 'SEAYD7601020', 1976],
  ['Africa', 'Toto', 2011, 'USSM19801941', 1982],
  ['Paint It, Black', 'The Rolling Stones', 2002, null, 1966],
  ['99 Luftballons', 'Nena', 2003, null, 1983],
  ['Major Tom (völlig losgelöst)', 'Peter Schilling', 2001, null, 1982],
];

const FILE = new URL('./fixtures/musicbrainz.json', import.meta.url);
const live = process.argv.includes('--live');
let saved = {};
try { saved = JSON.parse(readFileSync(FILE, 'utf8')); } catch { /* noch keine */ }

const slim = (j) => ({ count: j.count, recordings: (j.recordings || []).map((r) => ({
  title: r.title, disambiguation: r.disambiguation, isrcs: r.isrcs, 'first-release-date': r['first-release-date'],
  'artist-credit': (r['artist-credit'] || []).map((a) => ({ name: a.name, artist: { name: a.artist?.name } })),
  releases: (r.releases || []).map((x) => ({ status: x.status, date: x.date, 'release-group': { 'secondary-types': x['release-group']?.['secondary-types'] } })),
})) });

export async function run({ useLive = false, withIsrc = true, log = () => {} } = {}) {
  let asked = 0;
  const svc = new YearService({
    store: { getYear: async () => null, putYear: async () => {} }, gap: useLive ? 1150 : 0, wait: useLive ? undefined : async () => {},
    fetchJson: async (url) => {
      const key = decodeURIComponent(url.split('query=')[1].split('&')[0]);
      if (saved[key]) return saved[key];
      if (!useLive) throw new Error(`Keine gespeicherte Antwort für ${key}`);
      asked++;
      const r = await fetch(url, { headers: { 'User-Agent': 'original-year-test/1.0', Accept: 'application/json' } });
      if (!r.ok) throw Object.assign(new Error('MusicBrainz'), { status: r.status });
      return (saved[key] = slim(await r.json()));
    },
  });
  const tracks = CASES.map(([title, artist, albumYear, isrc]) => ({ key: songKey(title, artist), title, artists: [artist], albumYear, isrc: withIsrc ? isrc : null }));
  svc.enqueue(tracks);
  while (svc.running) await new Promise((r) => setTimeout(r, 20));
  const rows = CASES.map(([title, artist, wrong, , truth], i) => { const r = svc.info(tracks[i].key); return { title, artist, wrong, truth, year: r?.year, sure: r?.sure, why: r?.why, ok: r?.year === truth, near: Math.abs((r?.year ?? 0) - truth) <= 1 }; });
  for (const r of rows) log(`${r.ok ? 'richtig ' : r.near ? '±1 Jahr ' : 'FALSCH  '} ${String(r.year).padEnd(5)} (Original ${r.truth}, Spotify ${r.wrong}) ${r.sure ? 'sicher  ' : 'unsicher'} ${r.artist}: ${r.title}${r.why ? ` [${r.why}]` : ''}`);
  return { rows, asked, error: svc.error };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  for (const withIsrc of [true, false]) {
    console.log(withIsrc ? '\nMit ISRC:' : '\nOhne ISRC (nur Titel und Künstler):');
    const { rows, asked, error } = await run({ useLive: live, withIsrc, log: console.log });
    console.log(`Exakt ${rows.filter((r) => r.ok).length}/20, höchstens 1 Jahr daneben ${rows.filter((r) => r.near).length}/20, als sicher markiert ${rows.filter((r) => r.sure).length}, davon falsch ${rows.filter((r) => r.sure && !r.ok).length}. Anfragen: ${asked}${error ? `, Fehler: ${error}` : ''}`);
  }
  if (live) writeFileSync(FILE, JSON.stringify(saved));
}
