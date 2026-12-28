import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/text.js';
import * as P from '../js/pool.js';
import * as G from '../js/game.js';
import * as Y from '../js/years.js';

test('Titel: Zusätze abtrennen', () => {
  const c = (s) => T.splitTitle(s).core;
  assert.equal(c('Bohemian Rhapsody - Remastered 2011'), 'Bohemian Rhapsody');
  assert.equal(c('Running Up That Hill (A Deal With God) - 2018 Remaster'), 'Running Up That Hill');
  assert.equal(c("(I Can't Get No) Satisfaction - Mono"), "(I Can't Get No) Satisfaction");
  assert.equal(c('Alles nur geklaut - Remastert 2015'), 'Alles nur geklaut');
  assert.equal(c('Crazy in Love (feat. Jay-Z)'), 'Crazy in Love');
  assert.equal(c('Anti-Hero'), 'Anti-Hero');
  assert.equal(c('Ob-La-Di, Ob-La-Da - Remastered 2009'), 'Ob-La-Di, Ob-La-Da');
  assert.equal(c('Major Tom - völlig losgelöst'), 'Major Tom - völlig losgelöst');
  assert.equal(c('Blue Monday - 2011 Total Version - Remaster'), 'Blue Monday');
});

test('Titel: Anzeige ohne Remaster-Zusatz', () => {
  const n = T.niceTitle;
  assert.equal(n('Bohemian Rhapsody - Remastered 2011'), 'Bohemian Rhapsody');
  assert.equal(n('Heroes - 2017 Remaster'), 'Heroes');
  assert.equal(n('Paint It, Black - Mono'), 'Paint It, Black');
  assert.equal(n('Wake Me Up (Remastered)'), 'Wake Me Up');
  assert.equal(n('Uptown Funk (feat. Bruno Mars)'), 'Uptown Funk (feat. Bruno Mars)');
  assert.equal(n('Hurt - Live'), 'Hurt - Live');
  assert.equal(n('Major Tom - völlig losgelöst'), 'Major Tom - völlig losgelöst');
});

test('Titel: Versionen erkennen', () => {
  assert.equal(T.versionKind('Hurt - Live at Wembley'), 'live');
  assert.equal(T.versionKind('Live Forever - Remastered'), null);
  assert.equal(T.versionKind('Live and Let Die'), null);
  assert.equal(T.versionKind("Love Story (Taylor's Version)"), 'rerecord');
  assert.equal(T.versionKind('Song (XY Remix)'), 'remix');
  assert.equal(T.versionKind('Take On Me', 'live, 1986'), 'live');
});

test('Schlüssel: Remaster = Original, Live bleibt eigener Song', () => {
  assert.equal(T.songKey('Heroes - 2017 Remaster', 'David Bowie'), T.songKey('"Heroes"', 'David Bowie'));
  assert.notEqual(T.songKey('Heroes - Live', 'David Bowie'), T.songKey('Heroes', 'David Bowie'));
});

test('ISRC-Jahr und Links', () => {
  assert.equal(T.isrcYear('GBUM71029604', 2026), 2010);
  assert.equal(T.isrcYear('USSM18600123', 2026), 1986);
  assert.equal(T.isrcYear('kaputt', 2026), null);
  assert.equal(T.isrcRecorded('SEAYD7601020'), 1976); assert.equal(T.isrcRecorded('GBUM71029604'), null); assert.equal(T.isrcRecorded('USSM19902991'), null);
  const a = '37i9dQZF1DXcBWIGoYBM5M', b = '5ABHKGoOzxkaa28ttQV9sE';
  assert.deepEqual(T.parsePlaylistLinks(`Hör mal https://open.spotify.com/playlist/${a}?si=xyz\nspotify:playlist:${b} https://open.spotify.com/intl-de/playlist/${a}`).ids, [a, b]);
  assert.deepEqual(T.parsePlaylistLinks('https://spotify.link/AbC').problems, ['short']);
  assert.deepEqual(T.parsePlaylistLinks('https://open.spotify.com/album/5ABHKGoOzxkaa28ttQV9sE').problems, ['notplaylist']);
  assert.deepEqual(T.parsePlaylistLinks('hallo').problems, ['unknown']);
});

const mk = (i, year, isrc) => ({ key: `k${i}`, id: `${i}`, title: `T${i}`, artists: ['A'], albumYear: year, isrc });
const yf = (t) => t.albumYear;

test('Doppelte raus: per ISRC und per Titel + Künstler', () => {
  const l = P.dedupe([
    { key: 'a|x', isrc: 'I1', albumYear: 2011 }, { key: 'a|x', isrc: 'I2', albumYear: 1985 },
    { key: 'anders|x', isrc: 'I1', albumYear: 1999 }, { key: 'b|x', isrc: null, albumYear: 1990 }, { key: 'anders2|x', isrc: 'I2', albumYear: 2000 },
  ]);
  assert.equal(l.length, 2);
  assert.equal(l[0].albumYear, 1985);
});

// 80 % aus 2020ern, Rest dünn verteilt
const skewed = () => {
  const l = []; let i = 0;
  for (const [d, n] of [[1970, 20], [1980, 30], [1990, 25], [2000, 25], [2020, 400]]) for (let k = 0; k < n; k++) l.push(mk(i++, d + (k % 7)));
  return l;
};
const rngOf = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
function rounds(balance, n, len = 10) {
  const pool = skewed(); const rng = rngOf(42 + balance * 100); const total = new Map(); let without20 = 0;
  for (let r = 0; r < n; r++) {
    const played = [], recent = [];
    for (let i = 0; i < len; i++) {
      const { track } = P.drawNext({ pool, played, yearFor: yf, balance, recent, rng });
      played.push(track.key); recent.push(T.decadeOf(track.albumYear));
    }
    if (!recent.includes(2020)) without20++;
    for (const d of recent) total.set(d, (total.get(d) || 0) + 1);
  }
  return { share: (d) => (total.get(d) || 0) / (n * len), without20 };
}

test('Mischen ohne Ausgleich folgt dem Pool (Chi-Quadrat)', () => {
  const pool = skewed(); const rng = rngOf(7); const first = new Map(); const N = 20000;
  for (let i = 0; i < N; i++) { const { track } = P.drawNext({ pool, played: [], yearFor: yf, balance: 0, rng }); first.set(track.key, (first.get(track.key) || 0) + 1); }
  const exp = N / pool.length; let chi = 0;
  for (const t of pool) chi += ((first.get(t.key) || 0) - exp) ** 2 / exp;
  assert.ok(chi < 499 + 4 * Math.sqrt(2 * 499), `chi ${chi}`); // 499 Freiheitsgrade
  assert.ok(Math.abs(rounds(0, 1000).share(2020) - 0.8) < 0.03);
});

test('Jahrzehnt-Ausgleich: jedes Jahrzehnt etwa gleich oft', () => {
  const r = rounds(1, 1000);
  for (const d of [1970, 1980, 1990, 2000, 2020]) assert.ok(Math.abs(r.share(d) - 0.2) < 0.02, `${d}: ${r.share(d)}`);
  const h = rounds(0.5, 1000).share(2020);
  assert.ok(h > 0.35 && h < 0.7, `halb: ${h}`);
});

test('Ausgleich wirkt schon in einer 10er-Runde', () => {
  const pool = skewed(); const rng = rngOf(3); let worst = 0;
  for (let r = 0; r < 500; r++) {
    const played = [], c = new Map(), recent = [];
    for (let i = 0; i < 10; i++) { const { track } = P.drawNext({ pool, played, yearFor: yf, balance: 1, recent, rng }); played.push(track.key); const d = T.decadeOf(track.albumYear); recent.push(d); c.set(d, (c.get(d) || 0) + 1); }
    worst = Math.max(worst, ...c.values());
  }
  assert.ok(worst <= 6, `höchstens 6 von 10 aus einem Jahrzehnt, war ${worst}`);
});

test('Kein Song doppelt, bis der Pool durch ist', () => {
  const pool = skewed(); const rng = rngOf(9); let played = [];
  for (let i = 0; i < pool.length; i++) {
    const { track, reset } = P.drawNext({ pool, played, yearFor: yf, balance: 0.7, rng });
    assert.equal(reset, false); assert.ok(!played.includes(track.key)); played.push(track.key);
  }
  const n = P.drawNext({ pool, played, yearFor: yf, balance: 0.7, rng });
  assert.equal(n.reset, true);
  assert.ok(!played.slice(-30).includes(n.track.key));
  assert.equal(P.drawNext({ pool: [pool[0]], played: [pool[0].key], yearFor: yf }).track.key, pool[0].key);
  assert.equal(P.drawNext({ pool: [], played: [], yearFor: yf }).track, null);
});

test('Zeitraum und Ausschluss', () => {
  const l = P.eligible({ excluded: ['k0'], from: 1970, to: 1989 }, skewed(), yf);
  assert.equal(l.length, 49);
  assert.ok(l.every((t) => t.albumYear >= 1970 && t.albumYear <= 1989));
});

test('Punkte', () => {
  assert.deepEqual([0, 1, 2, 3, 5, 6].map((d) => G.yearPoints(1980 + d, 1980)), [3, 2, 2, 1, 1, 0]);
  assert.equal(G.songPoints({ guess: 1980, year: 1980, artist: true, title: true, hints: {} }).base, 5);
  assert.equal(G.songPoints({ guess: 1980, year: 1980, artist: true, title: true, hints: { decade: true, initial: true } }).base, 3);
  assert.equal(G.songPoints({ guess: 1900, year: 1980, hints: { decade: true } }).base, 0);
});

test('Serie: ab dem 3. guten Song +1, Überspringen unterbricht nicht', () => {
  const good = { guess: 1980, year: 1980, hints: {} }; const bad = { guess: 1950, year: 1980, hints: {} };
  const t = G.tally([good, good, { skipped: true }, good, good, bad, good]);
  assert.deepEqual(t.rows.map((r) => r.total), [3, 3, 0, 4, 4, 0, 3]);
  assert.equal(t.score, 17); assert.equal(t.bestStreak, 4); assert.equal(t.streak, 1);
});

test('Auswertung: bester Song, schlechtestes Jahrzehnt', () => {
  const s = G.summary([
    { key: 'a', guess: 1985, year: 1985, artist: true, title: true, hints: {} },
    { key: 'b', guess: 1990, year: 1999, hints: {} }, { key: 'c', guess: 1971, year: 1972, hints: {} }, { key: 'd', skipped: true },
  ]);
  assert.equal(s.best.key, 'a'); assert.equal(s.worst.decade, 1990); assert.equal(s.played, 3); assert.equal(s.max, 15);
});

// ---- Jahre ----
const rel = (date, o = {}) => ({ date, status: o.status || 'Official', 'release-group': { 'secondary-types': o.sec || [] } });
const rec = (title, artist, releases, o = {}) => ({ title, disambiguation: o.dis, isrcs: o.isrcs, 'artist-credit': [{ name: artist }], releases, 'first-release-date': o.first });
const tr = { key: 'x', title: 'Running Up That Hill (A Deal With God) - 2018 Remaster', artists: ['Kate Bush'], albumYear: 2018, isrc: 'GBCNR1800123' };

test('Jahr: Remaster mit eigener Aufnahme wird über die Suche gefunden', () => {
  const a = Y.yearFromIsrc([rec('Running Up That Hill', 'Kate Bush', [rel('2018-11-16')], { isrcs: [tr.isrc] })], tr);
  const b = Y.yearFromSearch([
    rec('Running Up That Hill (A Deal With God)', 'Kate Bush', [rel('1985-08-05'), rel('1985-09-16'), rel('2005')]),
    rec('Running Up That Hill (live)', 'Kate Bush', [rel('1979')]),
    rec('Running Up That Hill', 'Kate Bush', [rel('1980', { status: 'Bootleg' })]),
    rec('Running Up That Hill', 'Kate Bush', [rel('1981')], { dis: 'demo' }),
    rec('Running Up That Hill', 'Placebo', [rel('1984')]),
    rec('Running Up That Hill', 'Kate Bush', [rel('1982', { sec: ['Live'] })]),
  ], tr);
  const y = Y.decideYear({ track: tr, isrcHit: a, searchHit: b, now: 2026 });
  assert.equal(y.year, 1985); assert.equal(y.sure, true); assert.equal(y.far, true);
  assert.deepEqual(y.candidates.map((c) => c.year), [1985, 2018]);
});

test('Jahr: unsicher markieren', () => {
  const none = Y.decideYear({ track: { ...tr, title: 'X', albumYear: 1999, isrc: 'DEA319900001' }, now: 2026 });
  assert.equal(none.year, 1999); assert.equal(none.sure, false);
  const live = Y.decideYear({ track: { ...tr, title: 'X - Live' }, isrcHit: { year: 2018, proofs: 1 }, searchHit: { year: 1985, proofs: 5 }, now: 2026 });
  assert.equal(live.year, 2018); assert.equal(live.sure, false); assert.ok(live.candidates.some((c) => c.year === 1985));
  const weak = Y.decideYear({ track: tr, isrcHit: { year: 2018, proofs: 1 }, searchHit: { year: 1971, proofs: 1 }, now: 2026 });
  assert.equal(weak.sure, false);
});

test('Jahr: höchstens 1 Anfrage pro Sekunde, Bündel, Cache, Vorrang, Aufgeben', async () => {
  let now = 0; const times = []; const urls = []; const saved = new Map();
  const svc = new Y.YearService({
    store: { getYear: async (k) => saved.get(k), putYear: async (k, v) => { saved.set(k, v); } },
    clock: () => now, wait: async (ms) => { now += ms; },
    fetchJson: async (u) => { times.push(now); urls.push(decodeURIComponent(u)); now += 50; return { count: 0, recordings: [] }; },
  });
  const list = Array.from({ length: 45 }, (_, i) => ({ key: `k${i}`, title: `T${i}`, artists: ['A'], albumYear: 2000, isrc: `DEA31990${String(i).padStart(4, '0')}` }));
  svc.enqueue(list);
  await svc.ready(list[40], 1e6);
  assert.ok(urls.findIndex((u) => u.includes('"T40"')) <= 3, 'dringender Song kommt vor');
  while (svc.running) await new Promise((r) => setTimeout(r, 1));
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 1000, `Abstand ${times[i] - times[i - 1]}`);
  assert.equal(urls.filter((u) => u.includes('isrc:(')).length, 3);
  assert.equal(saved.size, 45);
  const n = urls.length; svc.enqueue(list); await new Promise((r) => setTimeout(r, 5));
  assert.equal(urls.length, n, 'nichts wird doppelt gefragt');

  const bad = new Y.YearService({ store: { getYear: async () => null, putYear: async () => {} }, clock: () => now, wait: async (ms) => { now += ms; }, fetchJson: async () => { throw { status: 503 }; } });
  assert.equal(await bad.ready(list[0], 1e6), false);
  assert.equal(bad.error, 'busy');
});
