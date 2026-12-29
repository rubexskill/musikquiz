// Regeln, Mischen, Jahre: alles ohne Browser.   node --test tests/logic.test.mjs
import { guessTime, overTime, roundsOf, span, stopwatch, summary } from '../js/stats.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTitle, clueText, dedupeKey, kindOf, norm, sameArtist, sameSong, sameTitle, splitTitle } from '../js/text.js';
import { chances, countDecades, decadeName, decadeOf, dedupe, draw, shares } from '../js/pool.js';
import { HITS } from '../js/hitdata.js';
import { hitKey, hitQueries, isPack, packId, packName, pickHit } from '../js/hits.js';
import { andList, asks, choices, cleanName, closest, diffOf, freeName, isOver, keeps, newRound, pointsOf, position, ranking, recap, stamp, verdict } from '../js/game.js';
import { MusicBrainz, decide, isrcYear, pickByIsrc, pickEarlier, resolveYears } from '../js/years.js';
import { parseLinks, toTrack, validClientId } from '../js/spotify.js';
import { pickDevice } from '../js/player.js';
import { explain, AppError } from '../js/errors.js';
import { parseLrc } from '../js/lyrics.js';
import { COLORS } from '../js/card.js';
import { cleanCode, mqtt, newCode } from '../js/link.js';
import { qr } from '../js/qr.js';
import { readFileSync, readdirSync } from 'node:fs';

const T = (title, artist, shownYear = 2000, isrc = '', id = title) => ({ id, title, artists: [].concat(artist), shownYear, isrc });
// Fester Zufall, damit statistische Tests immer dasselbe Ergebnis haben.
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test('Titel: Remaster-Zusätze weg, echte Fassungen bleiben erkennbar', () => {
  assert.equal(cleanTitle('Bohemian Rhapsody - Remastered 2011'), 'Bohemian Rhapsody');
  assert.equal(cleanTitle('Heroes (2017 Remaster)'), 'Heroes');
  assert.equal(cleanTitle('Major Tom (Völlig losgelöst)'), 'Major Tom (Völlig losgelöst)');
  assert.equal(splitTitle('Creep - Live at Reading').kind, 'live');
  assert.equal(splitTitle('Another Brick in the Wall, Pt. 2').kind, 'original');
  assert.equal(splitTitle('Blue Monday (Joel Corry Mix)').kind, 'remix');
  assert.equal(splitTitle('Yellow Submarine - 2022 Mix').kind, 'original');
  assert.equal(kindOf('(Karaoke Version)'), 'karaoke');
  assert.match(cleanTitle("Love Story (Taylor's Version)"), /Taylor/);
  assert.equal(norm('Über–Straße & Co.'), 'uber strasse and co');
  assert.ok(sameTitle('Paint It Black', 'Paint It, Black')); assert.ok(sameTitle('99 Luftballons', '99 Luftballons - Remastered'));
  assert.ok(!sameTitle('Angel', 'Angels'));
  assert.ok(sameArtist('The Beatles', 'Beatles')); assert.ok(sameArtist('a-ha', 'A‐ha')); assert.ok(!sameArtist('Queen', 'Queens of the Stone Age'));
});

test('Hinweis: Anfangsbuchstabe und Buchstabenzahl für jedes Wort', () => {
  assert.equal(clueText('Justin Bieber'), 'J _ _ _ _ _   B _ _ _ _ _');
  assert.equal(clueText('Die Ärzte'), 'D _ _   Ä _ _ _ _'); assert.equal(clueText('99 Luftballons').split('   ')[0], '9 _');
  for (const x of ['a-ha', 'AC/DC', 'D’Angelo', 'P!nk', 'Beyoncé', '宇多田ヒカル', 'Mr. Brightside']) { const c = clueText(x); assert.ok(c.length > 0 && !c.includes(x.slice(1, 4)), `${x}: ${c}`); }
});

test('Doppelte: gleiche ISRC oder gleicher Titel vom selben Künstler', () => {
  const out = dedupe([
    T('Dancing Queen', 'ABBA', 1992, 'SEAYD7601020', '1'), T('Dancing Queen - Remastered', 'ABBA', 1976, 'SEAYD7601999', '2'),
    T('Tanzkönigin', 'ABBA', 2010, 'SEAYD7601020', '3'), T('Dancing Queen - Live', 'ABBA', 1986, 'X', '4'), T('Dancing Queen', 'Karaoke Star', 2005, '', '5'),
  ]);
  assert.deepEqual(out.map((t) => t.title), ['Dancing Queen - Remastered', 'Dancing Queen - Live', 'Dancing Queen']);
  assert.equal(out[0].shownYear, 1976, 'die früheste Fassung gewinnt');
  assert.equal(dedupeKey(T('Hello', 'Adele')), dedupeKey(T('Hello (Single Version)', ['Adele'])));
});

// ---- Mischen ----
// Drei Playlists: groß (400 Songs, fast nur 2020er), mittel (100, bunt), klein (20, nur 1980er). 10 Songs stehen in „mittel“ und „klein“.
const three = () => [
  ...Array.from({ length: 400 }, (_, i) => ({ k: `g${i}`, year: i < 360 ? 2020 + (i % 6) : 1990 + (i % 10), in: ['groß'] })),
  ...Array.from({ length: 90 }, (_, i) => ({ k: `m${i}`, year: 1960 + (i % 6) * 10, in: ['mittel'] })),
  ...Array.from({ length: 10 }, (_, i) => ({ k: `b${i}`, year: 1980 + i, in: ['mittel', 'klein'] })),
  ...Array.from({ length: 10 }, (_, i) => ({ k: `k${i}`, year: 1980 + i, in: ['klein'] })),
];
// Wie oft kommt jede Playlist dran? Songs aus zwei Playlists zählen je zur Hälfte.
const tally = (even, balance, n, random) => { const c = {}, dec = {}, pool = three(); for (let i = 0; i < n; i++) { const e = draw(pool, { even, balance, random }); e.in.forEach((l) => { c[l] = (c[l] ?? 0) + 1 / e.in.length / n; }); const d = decadeOf(e.year); dec[d] = (dec[d] ?? 0) + 1 / n; } return { c, dec }; };
const near = (a, b, tol, text) => assert.ok(Math.abs(a - b) < tol, `${text}: ${(a * 100).toFixed(1)} % statt etwa ${(b * 100).toFixed(1)} %`);

test('Playlists ausgleichen, ganz links: nach Songanzahl, jeder Song gleich oft (20000 Ziehungen)', () => {
  const { c } = tally(0, 0, 20000, seeded(11)); near(c.groß, 400 / 510, 0.012, 'groß'); near(c.mittel, 95 / 510, 0.012, 'mittel'); near(c.klein, 15 / 510, 0.008, 'klein');
  const hits = {}, random = seeded(12), pool = three(); for (let i = 0; i < 51000; i++) { const e = draw(pool, { even: 0, balance: 0, random }); hits[e.k] = (hits[e.k] ?? 0) + 1; }
  const both = Array.from({ length: 10 }, (_, i) => hits[`b${i}`]).reduce((a, b) => a + b) / 10; assert.ok(Math.abs(both - 100) < 12, `Song in zwei Playlists: ${both} statt etwa 100, also nicht doppelt so oft`);
});
test('Playlists ausgleichen, ganz rechts: Alle drei Playlists kommen gleich oft (20000 Ziehungen)', () => {
  // Gezogen wird jede zu einem Drittel. Ein Song aus zwei Playlists wird beiden halb angerechnet, deshalb wird hier mit getrennten Songs gemessen.
  const pool = three().map((e) => ({ ...e, in: e.in.slice(-1) })), c = {}, random = seeded(13); for (let i = 0; i < 20000; i++) { const e = draw(pool, { even: 1, balance: 1, random }); c[e.in[0]] = (c[e.in[0]] ?? 0) + 1 / 20000; }
  for (const l of ['groß', 'mittel', 'klein']) near(c[l], 1 / 3, 0.012, l);
});
test('Standard, weit Richtung gleich oft: Die kleine Playlist geht nicht unter, die Reihenfolge bleibt', () => {
  const pool = three().map((e) => ({ ...e, in: e.in.slice(-1) })), { lists } = chances(pool, { even: 0.85, balance: 1 }); assert.ok(lists.get('groß') > lists.get('mittel') && lists.get('mittel') > lists.get('klein')); assert.ok(lists.get('klein') > 0.24 && lists.get('groß') < 0.45, JSON.stringify([...lists]));
  const p = [0, 0.25, 0.5, 0.75, 1].map((even) => chances(pool, { even }).lists.get('klein')); assert.ok(p.every((x, i) => !i || x > p[i - 1]), 'Der Regler wirkt gleichmäßig'); near(p[4], 1 / 3, 1e-9, 'ganz rechts');
});
test('Die Balken-Vorschau stimmt mit dem überein, was wirklich gezogen wird', () => {
  for (const [even, balance, s] of [[0, 1, 21], [0.85, 1, 22], [0.85, 0, 23], [1, 0.5, 24]]) {
    const odds = chances(three(), { even, balance }), { dec } = tally(even, balance, 20000, seeded(s)); near([...odds.lists.values()].reduce((a, b) => a + b), 1, 1e-9, 'Summe Playlists'); near([...odds.decades.values()].reduce((a, b) => a + b), 1, 1e-9, 'Summe Jahrzehnte');
    for (const [d, p] of odds.decades) near(dec[d] ?? 0, p, 0.015, `Regler ${even}/${balance}, ${d}er`);
  }
});
test('Keine Wiederholung, bis alles durch ist. Ist eine Playlist aufgebraucht, übernehmen die anderen', () => {
  const pool = three(), played = new Set(), order = [], random = seeded(31);
  while (played.size < pool.length) { const e = draw(pool.filter((x) => !played.has(x.k)), { even: 0.85, balance: 1, random }); assert.ok(e && !played.has(e.k)); played.add(e.k); order.push(e); }
  const small = order.map((e, i) => [e, i]).filter(([e]) => e.in.includes('klein')).map((x) => x[1]); assert.ok(small.at(-1) < 150, `Die 20 Songs der kleinen Playlist sind früh durch (Platz ${small.at(-1)})`);
  assert.ok(small.filter((i) => i < 30).length >= 6, 'in den ersten 30 Songs ist die kleine gut vertreten'); assert.deepEqual(new Set(order.slice(-50).flatMap((e) => e.in)), new Set(['groß']), 'am Ende bleibt nur die große');
});
test('Derselbe Song in zwei Playlists: einmal im Pool, mit beiden Playlists', () => {
  const out = dedupe([{ ...T('Hit', 'Band', 1999, 'DEXX19900001', 'x'), in: ['A'] }, { ...T('Hit - 2010 Remaster', 'Band', 1985, 'DEXX11000009', 'y'), in: ['B'] }, { ...T('Hit', 'Band', 2001, '', 'z'), in: ['A'] }, { ...T('Solo', 'Band'), in: ['B'] }]);
  assert.equal(out.length, 2); assert.deepEqual(out[0].in, ['A', 'B']); assert.equal(out[0].shownYear, 1985); assert.deepEqual(out[1].in, ['B']);
});
// 80 % der Songs aus den 2020ern, wie im Wunsch beschrieben.
const skewed = () => Object.entries({ 1960: 5, 1970: 10, 1980: 20, 1990: 25, 2000: 20, 2010: 20, 2020: 400 }).flatMap(([d, n]) => Array.from({ length: n }, (_, i) => ({ k: `${d}-${i}`, year: +d + (i % 7) })));
const sample = (balance, n, rnd) => { const c = {}, recent = [], pool = skewed(); for (let i = 0; i < n; i++) { const d = decadeOf(draw(pool, { balance, recent, random: rnd }).year); c[d] = (c[d] ?? 0) + 1; recent.push(d); if (recent.length > 3) recent.shift(); } return c; };

test('Ausgleich voll: jedes Jahrzehnt kommt etwa gleich oft (7000 Ziehungen)', () => {
  const c = sample(1, 7000, seeded(1)), soll = 1000;
  for (const d of [1960, 1970, 1980, 1990, 2000, 2010, 2020]) assert.ok(Math.abs(c[d] - soll) < soll * 0.1, `${d}: ${c[d]} statt etwa ${soll}`);
});
test('Ausgleich aus: wie in der Playlist, 80 % 2020er', () => {
  const c = sample(0, 7000, seeded(2)); assert.ok(Math.abs(c[2020] / 7000 - 0.8) < 0.02, `${c[2020] / 70} %`); assert.ok(c[1960] < 120);
});
test('Ausgleich halb: dazwischen, und stetig', () => {
  const p = [0, 0.25, 0.5, 0.75, 1].map((b) => shares(countDecades(skewed()), b).get(2020));
  for (let i = 1; i < p.length; i++) assert.ok(p[i] < p[i - 1]);
  assert.ok(Math.abs(p[0] - 0.8) < 1e-9); assert.ok(Math.abs(p[4] - 1 / 7) < 1e-9);
});
test('Ausgleich: selten zweimal dasselbe Jahrzehnt hintereinander', () => {
  const pool = skewed(), rnd = seeded(3), recent = []; let same = 0, last;
  for (let i = 0; i < 5000; i++) { const d = decadeOf(draw(pool, { balance: 1, recent, random: rnd }).year); if (d === last) same++; last = d; recent.push(d); if (recent.length > 3) recent.shift(); }
  assert.ok(same / 5000 < 1 / 7 * 0.7, `${same / 50} % statt 14 %`);
});
test('Innerhalb eines Jahrzehnts ist jeder Song gleich wahrscheinlich (Chi-Quadrat)', () => {
  const pool = Array.from({ length: 20 }, (_, i) => ({ k: i, year: 1980 + (i % 10) })), c = Array(20).fill(0), rnd = seeded(4);
  for (let i = 0; i < 10000; i++) c[draw(pool, { random: rnd }).k]++;
  const chi = c.reduce((s, x) => s + (x - 500) ** 2 / 500, 0);
  assert.ok(chi < 43.8, `Chi² ${chi.toFixed(1)} (Grenze 43,8 bei p = 0,001)`);
});
test('Kein Song doppelt, bis der Pool durch ist, auch über mehrere Runden', () => {
  const pool = skewed(), played = new Set(), rnd = seeded(5);
  for (let i = 0; i < pool.length; i++) { const p = draw(pool.filter((e) => !played.has(e.k)), { random: rnd, balance: 1 }); assert.ok(p && !played.has(p.k)); played.add(p.k); }
  assert.equal(played.size, pool.length); assert.equal(draw([], {}), null);
});
// 100 Songs aus zwei Playlists, dazu je 10 Hits aus zwei Jahrzehnten
const mixed = () => [...Array.from({ length: 100 }, (_, i) => ({ k: `e${i}`, year: 1950 + (i % 70), song: { in: [i < 80 ? 'a' : 'b'] } })), ...Array.from({ length: 20 }, (_, i) => ({ k: `h${i}`, year: (i % 2 ? 1980 : 2000) + (i % 10), song: { in: [i % 2 ? 'hits-1980' : 'hits-2000'] } }))].map((x) => ({ ...x, in: x.song.in }));
test('Anteil Hits: 30 % heißt 30 % Hits, gleich verteilt auf die Jahrzehnte, der Rest wie bisher auf die Playlists', () => {
  const pool = mixed(); for (const share of [0.1, 0.3, 0.6, 0.9]) {
    const { lists } = chances(pool, { even: 1, balance: 0.5, share }); assert.ok(Math.abs(lists.get('hits-1980') + lists.get('hits-2000') - share) < 1e-9); assert.ok(Math.abs(lists.get('hits-1980') - lists.get('hits-2000')) < 1e-9); assert.ok(Math.abs(lists.get('a') - lists.get('b')) < 1e-9);
    let n = 0; const N = 6000; for (let i = 0; i < N; i++) if (isPack(draw(pool, { even: 0.8, balance: 1, share }).in[0])) n++; assert.ok(Math.abs(n / N - share) < 0.035, `${share}: ${n / N}`);
  }
  // Ist eine Seite leer oder durchgespielt, übernimmt die andere.
  assert.ok(isPack(draw(pool.filter((x) => isPack(x.in[0])), { share: 0.1 }).in[0])); assert.ok(!isPack(draw(pool.filter((x) => !isPack(x.in[0])), { share: 0.9 }).in[0]));
});
test('Hitlisten: acht Jahrzehnte, je mindestens 100, keine doppelt, Jahr passt, nichts Weihnachtliches', () => {
  assert.deepEqual(Object.keys(HITS).map(Number), [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]); const seen = new Set();
  for (const [d, list] of Object.entries(HITS)) { assert.ok(list.length >= 100); assert.equal(packName(d), `Hits ${decadeName(+d)}`); assert.equal(packId(d), `hits-${d}`); for (const hit of list) { assert.equal(hit.length, 3); assert.ok(hit[0] && hit[1] && Math.floor(hit[2] / 10) * 10 === +d, hit.join()); const k = `${norm(hit[0])}|${norm(hit[1])}`; assert.ok(!seen.has(k), k); seen.add(k); assert.ok(!/christmas|weihnacht|santa claus/i.test(hit[0]), hit[0]); assert.ok(hitQueries(hit).every((q) => q.length < 200 && !/["()]/.test(q))); } }
});
test('Den richtigen Treffer aus der Suche nehmen: Original statt Karaoke, Live, Cover oder Sampler', () => {
  const t = (id, name, artist, year, more = {}) => ({ id, name, duration_ms: 2e5, artists: [{ name: artist }], external_ids: { isrc: 'DEXX18400001' }, album: { name: 'Album', album_type: 'album', release_date: `${year}-01-01` }, ...more }), hit = ['Major Tom (völlig losgelöst)', 'Peter Schilling', 1983];
  const best = t('gut', 'Major Tom (Völlig losgelöst)', 'Peter Schilling', 1983); assert.equal(pickHit(hit, [t('kar', 'Major Tom (Karaoke Version)', 'Peter Schilling', 1983), t('liv', 'Major Tom - Live', 'Peter Schilling', 1984), t('cov', 'Major Tom', 'Party Band', 1983), t('sam', 'Major Tom (Völlig losgelöst)', 'Peter Schilling', 2015, { album: { name: 'Best of 80s', album_type: 'compilation', release_date: '2015' } }), best]).id, 'gut');
  assert.equal(pickHit(hit, [t('cov', 'Major Tom', 'Party Band', 1983)]), null); assert.equal(pickHit(hit, []), null); assert.equal(pickHit(hit, [{ ...best, is_playable: false }]), null); assert.equal(hitKey(hit), 'Major Tom (völlig losgelöst)|Peter Schilling'); assert.match(hitQueries(hit)[0], /^track:Major Tom artist:Peter Schilling$/);
});
test('Jahr eines Hits: nie später als in den Charts, früher darf MusicBrainz sagen', () => {
  const t = { title: 'Nummer', artists: ['Wer'], isrc: '', shownYear: 2005, chart: 1984 }; assert.deepEqual([decide(t, null, null).year, decide(t, { year: 1990, n: 3 }, null).year, decide(t, { year: 1983, n: 9 }, { year: 1983, n: 9, sure: true }).year], [1984, 1984, 1983]); assert.equal(decide({ ...t, shownYear: 1984 }, null, null).flag, null);
});
test('Jahrzehnt-Namen', () => { assert.equal(decadeName(1980), '80er'); assert.equal(decadeName(2000), '2000er'); assert.equal(decadeName(2010), '2010er'); });

// ---- Spiel ----
test('Urteil und Serie', () => {
  assert.equal(verdict(0), 'Genau!'); assert.equal(verdict(1), 'Nur 1 Jahr daneben'); assert.equal(verdict(15), '15 Jahre daneben'); assert.equal(verdict(null), 'Ohne Tipp');
  assert.equal(diffOf(1987, 1985), 2);
  assert.ok(keeps({ guess: 1987, year: 1985 })); assert.ok(!keeps({ guess: 1988, year: 1985 }));
  assert.ok(keeps({ guess: 1950, year: 1985, artist: true })); assert.ok(keeps({ guess: null, year: 1985, title: true })); assert.ok(!keeps({ guess: null, year: 1985 }));
});
test('Rückblick', () => {
  const r = newRound({ sel: {}, size: 3, streak: 4 }); r.longest = 6;
  r.items = [{ guess: 1985, year: 1985 }, { guess: 1990, year: 1992 }, { skipped: true, year: 1960 }, { guess: 2000, year: 1970 }];
  const x = recap(r); assert.deepEqual([x.songs, x.longest, x.near, x.exact, x.rated, x.far.year], [3, 6, 2, 1, 3, 1970]);
  assert.ok(isOver(r)); assert.equal(position(r), 3); assert.ok(!isOver(newRound({ sel: {}, size: 0 })), 'endlos endet nie von selbst');
});

test('Rückblick: Schnitt, beste und schlechteste Schätzung', () => {
  const r = newRound({ sel: {}, size: 0, streak: 0 }); r.items = [{ id: 'a', guess: 1985, year: 1984 }, { id: 'b', guess: 1990, year: 1996 }, { id: 'c', skipped: true, year: 1960 }, { id: 'd', guess: null, year: 1970, title: true, artist: true }];
  const x = recap(r); assert.equal(x.avg, 3.5); assert.equal(x.best.id, 'a'); assert.equal(x.far.id, 'b'); assert.deepEqual([x.songs, x.rated, x.title, x.artist, x.both], [3, 2, 1, 1, 1]);
  r.items = [{ id: 'a', guess: 1985, year: 1985 }]; assert.equal(recap(r).far, null, 'eine einzige Schätzung ist nicht zugleich die schlechteste'); r.items = []; assert.equal(recap(r).avg, null);
});
const MIN = 60000, T0 = new Date(2026, 5, 1, 20).getTime();
test('Spielzeit: Stoppuhr und Schätzung aus dem Verlauf', () => {
  let ms = 0; const w = stopwatch((x) => { ms += x; }, 0); w.tick(2 * MIN); assert.equal(ms, 2 * MIN); w.tick(30 * MIN); assert.equal(ms, 10 * MIN, 'nach 10 Minuten ohne Tippen ist Pause'); w.touch(60 * MIN); w.tick(61 * MIN); assert.equal(ms, 11 * MIN);
  assert.equal(guessTime([MIN, 2 * MIN, 50 * MIN, 51 * MIN], 0), 3 * MIN); assert.equal(guessTime([0, MIN, 2 * MIN]), 3 * MIN); assert.ok(guessTime([5]) > 0); assert.equal(guessTime([], 7), 0);
  assert.deepEqual([20000, 5 * MIN, 60 * MIN, 96 * MIN, 101 * 60 * MIN + MIN].map(span), ['< 1 min', '5 min', '1 h', '1 h 36 min', '101 h']);
});
const E = (at, x = {}) => ({ at: T0 + at * MIN, k: `k${at}`, id: `k${at}`, year: 1985, guess: 1985, skipped: false, set: 'A', mode: 'year', ...x });
test('Statistik: Runden aus altem Verlauf, neue Runden genau', () => {
  assert.equal(roundsOf([E(0), E(1), E(90), E(91, { mode: 'title' }), E(92, { mode: 'title', set: 'B' })]).size, 4); assert.equal(roundsOf([E(0, { mode: undefined }), E(1)]).size, 1, 'ganz alte Einträge ohne Spielart sind „Jahr raten“');
  const h = [E(0), E(1, { guess: 1989 }), E(200, { r: 5, knows: {} }), E(201, { r: 5, knows: {}, skipped: true, guess: null }), E(400, { r: 6, mode: 'title', guess: null, knows: { title: true, artist: false } })], s = summary(h, [{ at: 5, ms: 7 * MIN }, { at: 6, ms: 2 * MIN }, { at: 99, ms: 99 * MIN }]);
  assert.deepEqual([s.rounds, s.songs, s.ms, s.about], [3, 4, 7 * MIN + 2 * MIN + 2 * MIN, true]); assert.deepEqual([s.year.songs, s.year.near, s.year.exact, s.year.rated], [3, 2, 2, 3]); assert.deepEqual([s.title.titles, s.title.artists], [{ n: 1, ok: 1 }, { n: 1, ok: 0 }]);
  assert.equal(summary([E(0, { r: 5 })], [{ at: 5, ms: MIN }]).about, false); assert.equal(summary([], []).songs, 0);
});
test('Statistik: Playlists anteilig, Jahrzehnte erst ab 3 Songs, korrigiertes Jahr zählt', () => {
  const s = summary([E(0, { in: [['a', 'A']] }), E(1, { in: [['a', 'A'], ['b', 'B']] }), E(2)], [], { listsOf: () => [['b', 'B']] }); assert.deepEqual(s.lists.map((l) => [l.id, l.n]), [['a', 1.5], ['b', 1.5]]);
  const l = [0, 1, 2].map((i) => E(i)), x = [3, 4, 5].map((i) => E(i, { year: 1995 })), y = [E(6, { year: 1965 })]; const d = summary([...l, ...x, ...y]).year; assert.deepEqual([d.ends.top.d, d.ends.low.d], [1980, 1990]); assert.equal(summary(l).year.ends, null); assert.equal(summary(l, [], { yearOf: () => 1985 + 9 }).year.near, 0);
});
test('Entwicklung: Tage, dann Wochen, dann Monate, nie mehr als 14 Balken', () => {
  const at = (d, h = 20) => ({ at: new Date(2026, 0, 1 + d, h).getTime(), hit: 1 }); assert.deepEqual(overTime([at(0, 23), at(1, 1), at(1, 20)]).buckets.map((b) => b.n), [2, 1], 'nach Mitternacht zählt noch der Abend davor');
  for (const [n, unit] of [[14, 'day'], [60, 'week'], [300, 'month'], [900, 'month']]) { const o = overTime(Array.from({ length: n }, (_, i) => at(i))); assert.equal(o.unit, unit); assert.ok(o.buckets.length <= 14); }
});

test('Titel & Künstler: Was gefragt wird und was die Serie hält', () => {
  assert.deepEqual(asks(newRound({ mode: 'title', ask: 'both', sel: {}, size: 5 })), ['title', 'artist']); assert.deepEqual(asks(newRound({ mode: 'title', ask: 'artist', sel: {}, size: 5 })), ['artist']);
  assert.ok(keeps({ year: 1985, artist: true })); assert.ok(!keeps({ year: 1985, artist: false, title: false }));
});
test('4 Antworten: genau eine richtig, keine doppelt, falsche aus der Playlist, richtige überall gleich oft', () => {
  const song = T('Heroes - 2017 Remaster', ['David Bowie', 'Gast']), rnd = seeded(9), where = [0, 0, 0, 0];
  const others = [T('Heroes', 'David Bowie'), T('Let’s Dance', 'David Bowie'), ...Array.from({ length: 12 }, (_, i) => T(`Lied ${i % 9}`, `Band ${i % 7}`)), T('Duett', 'Gast')].map((s, i) => ({ song: s, year: 1960 + i * 4 }));
  for (let i = 0; i < 4000; i++) for (const what of ['title', 'artist']) {
    const list = choices(song, 1977, others, what, rnd), right = what === 'title' ? 'Heroes' : 'David Bowie';
    assert.equal(list.length, 4); assert.equal(new Set(list).size, 4); assert.equal(list.filter((x) => x === right).length, 1); assert.ok(what === 'title' || !list.includes('Gast'), 'Gastkünstler wäre auch richtig');
    where[list.indexOf(right)]++;
  }
  for (const n of where) assert.ok(Math.abs(n - 2000) < 160, where.join(' '));
  assert.deepEqual(choices(song, 1977, [], 'title', rnd), ['Heroes'], 'zu kleine Playlist stürzt nicht ab');
});
test('Lyrics mit Zeiten lesen: Sortierung, mehrere Marken, Pausen, Unsinn', () => {
  assert.deepEqual(parseLrc('[ar:Wer]\n[00:12.50]Zwei\n[00:01.00][01:02.03] Eins\n[00:14.00]\n[00:20.00]<00:20.10>Drei\nohne Zeit\n[00:21.00]\n[00:22.00]Vier'),
    [{ t: 1000, text: 'Eins' }, { t: 12500, text: 'Zwei' }, { t: 14000, text: '' }, { t: 20000, text: 'Drei' }, { t: 22000, text: 'Vier' }, { t: 62030, text: 'Eins' }]);
  assert.deepEqual(parseLrc(''), []); assert.deepEqual(parseLrc(null), []);
});

// ---- Farben ----
test('Jedes Jahrzehnt hat seine feste Farbe: klar verschieden, Schrift gut lesbar', () => {
  const css = readFileSync(new URL('../css/cards.css', import.meta.url), 'utf8');
  const list = [...css.matchAll(/\.d(\d{4}) \{ --dec: (#\w{6}); --c1: (#\w{6}); --c2: (#\w{6}); \}/g)]; assert.deepEqual(list.map((x) => +x[1]), [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]);
  for (const [, d, , c1, c2] of list) assert.deepEqual(COLORS[d], [c1, c2], 'Bild und Karte haben dieselben Farben');
  const lin = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lab = (hex) => { const [r, g, b] = lin(hex), l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
  const lum = (hex) => { const [r, g, b] = lin(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const [, d, dec, c1, c2] of list) { for (const c of [c1, c2]) assert.ok((lum(c) + 0.05) / (lum('#0d0f0e') + 0.05) >= 4.5, `${d}: Schrift auf ${c}`); for (const [, d2, dec2] of list) if (d2 > d) assert.ok(Math.hypot(...lab(dec).map((x, i) => x - lab(dec2)[i])) > 0.1, `${d} und ${d2} sind zu ähnlich`); }
});
test('Offline-Liste ist vollständig: jede Datei der App ist dabei', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const [dir, end] of [['js', '.js'], ['css', '.css'], ['fonts', '.woff2']]) for (const f of readdirSync(new URL(`../${dir}`, import.meta.url))) if (f.endsWith(end)) assert.ok(sw.includes(dir === 'js' ? `'${f.slice(0, -3)}'` : `'${dir}/${f}'`), `${dir}/${f} fehlt in sw.js`);
});

// ---- Erscheinungsjahr ----
const rec = (title, artist, year, { isrc, type = 'Album', secondary = [], n = 4, dis = '' } = {}) => ({ title, disambiguation: dis, isrcs: isrc ? [isrc] : [], 'artist-credit': [{ name: artist, artist: { id: 'x', name: artist } }], 'first-release-date': `${year}-05-01`, releases: Array.from({ length: n }, () => ({ status: 'Official', date: `${year}`, 'release-group': { 'primary-type': type, 'secondary-types': secondary } })) });
test('Jahr: Remaster 2011 wird 1985', () => {
  const t = T('Money for Nothing - Remastered 2011', 'Dire Straits', 2011, 'GBF088500675');
  const recs = [rec('Money for Nothing', 'Dire Straits', 1996, { isrc: 'GBF088500675' }), rec('Money for Nothing', 'Dire Straits', 1985), rec('Money for Nothing', 'Weird Tribute Band', 1980), rec('Money for Nothing (live)', 'Dire Straits', 1984)];
  const d = decide(t, pickByIsrc(t, recs), pickEarlier(t, recs).best);
  assert.equal(d.year, 1985); assert.equal(d.flag, 'abweichend');
});
test('Jahr: Live-, Remix- und Cover-Fassungen zählen nicht als Original', () => {
  const t = T('Creep', 'Radiohead', 1993), all = [rec('Creep (live)', 'Radiohead', 1990), rec('Creep (Dance Remix)', 'Radiohead', 1991), rec('Creep', 'Radiohead', 1991, { dis: 'demo' }), rec('Creep', 'Stone Temple Pilots', 1989), rec('Creep', 'Radiohead', 1992)];
  assert.equal(pickEarlier(t, all).best.year, 1992);
});
test('Jahr: nichts gefunden → Spotify-Jahr, als unsicher markiert', () => {
  const d = decide(T('Unbekannt', 'Niemand', 2015, 'DEUM71400001'), null, null); assert.equal(d.year, 2014); assert.equal(d.flag, 'unsicher');
  assert.equal(isrcYear('GBAYE8500123'), 1985); assert.equal(isrcYear('kaputt'), null);
});
test('Jahr: einzelne dünne Quelle gegen viele → markieren statt blind glauben', () => {
  const t = T('Lied', 'Band', 2004, 'DEUM70400001'), a = { year: 2004, n: 25, own: true }, b = { year: 1990, n: 1, own: true };
  const d = decide(t, a, b); assert.equal(d.year, 2004); assert.equal(d.flag, 'unsicher'); assert.match(d.why, /1990/);
});
test('MusicBrainz: höchstens 1 Anfrage pro Sekunde, auch bei parallelen Aufrufen', async () => {
  const at = []; let open = 0, most = 0;
  const mb = new MusicBrainz({ fetch: async () => { open++; most = Math.max(most, open); at.push(Date.now()); await new Promise((r) => setTimeout(r, 30)); open--; return new Response('{"recordings":[]}'); } });
  await Promise.all([1, 2, 3, 4].map((i) => mb.search(`x${i}`)));
  assert.equal(most, 1); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 1000, `${at[i] - at[i - 1]} ms`);
});
test('MusicBrainz: 503 wird wiederholt, Dauerausfall endet mit klarem Fehler', async () => {
  let n = 0; const ok = new MusicBrainz({ gap: 5, fetch: async () => (++n < 3 ? new Response('', { status: 503 }) : new Response('{"recordings":[1]}')) });
  assert.deepEqual(await ok.search('x'), { recordings: [1] }); assert.equal(n, 3);
  await assert.rejects(new MusicBrainz({ gap: 5, tries: 3, fetch: async () => new Response('', { status: 503 }) }).search('x'), /antwortet nicht/);
});
test('Kennung bei MusicBrainz ist sauber und ohne persönliche Angaben', async () => {
  let ua; await new MusicBrainz({ gap: 1, fetch: async (u, o) => { ua = o.headers['User-Agent']; return new Response('{}'); } }).search('x');
  assert.match(ua, /^[\w-]+\/[\d.]+$/);
});
test('25 Songs brauchen nur wenige Anfragen', async () => {
  let n = 0; const mb = new MusicBrainz({ gap: 1, fetch: async () => { n++; return new Response('{"count":0,"recordings":[]}'); } }), got = [];
  await resolveYears(Array.from({ length: 25 }, (_, i) => T(`Song ${i}`, `Band ${i}`, 2000, `DEUM7000${String(i).padStart(4, '0')}`)), mb, { onResult: (t, y) => got.push(y) });
  assert.equal(got.length, 25); assert.ok(n <= 5, `${n} Anfragen`);
});

// ---- Party ----
test('QR-Code: feste Muster stimmen, jede Länge passt oder wird abgelehnt', () => {
  const link = 'https://rubexskill.github.io/musikquiz/mit.html#ABCD2345', g = qr(link); assert.equal(g.length, 33); assert.deepEqual(g, qr(link), 'immer gleich');
  // Der fertige Code wurde einmal mit einem fremden Programm (ZXing) gelesen. Diese Prüfsumme hält ihn fest.
  assert.equal(g.flat().reduce((h, x) => (h * 31 + x + 1) >>> 0, 7), 3843837689);
  for (const [y, x] of [[0, 0], [0, 26], [26, 0]]) assert.equal(g.slice(y, y + 7).map((r) => r.slice(x, x + 7).join('')).join(' '), '1111111 1000001 1011101 1011101 1011101 1000001 1111111');
  assert.equal(qr('x').length, 21); assert.equal(qr('x'.repeat(106)).length, 41); assert.throws(() => qr('x'.repeat(107)));
});
test('Code der Runde: ohne verwechselbare Zeichen, Eingabe verzeiht Kleinbuchstaben und Striche', () => {
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^[A-HJ-NP-Z2-9]{8}$/); assert.equal(cleanCode(' abcd-2345 '), 'ABCD2345'); assert.equal(cleanCode('ABCD'), ''); assert.equal(cleanCode('ABCD234O'), ''); assert.equal(cleanCode(null), '');
});
test('MQTT: Pakete zerlegen, auch in Stücken und mehrere auf einmal', () => {
  const a = mqtt.publish('music/x/g', new Uint8Array(300).fill(7)), b = mqtt.ping(), all = new Uint8Array([...a, ...b]);
  const r = mqtt.read(all); assert.equal(r.out.length, 2); assert.equal(r.out[0].topic, 'music/x/g'); assert.equal(r.out[0].body.length, 300); assert.equal(r.rest.length, 0);
  const s = mqtt.read(all.slice(0, 100)); assert.equal(s.out.length, 0); assert.equal(s.rest.length, 100); assert.equal(mqtt.read(new Uint8Array([0x30])).rest.length, 1);
});

// ---- Spotify ----
test('Playlist-Links in allen Formen', () => {
  const id = '3cEYpjA9oz9GiPac4AsH4n', b = '5ABHKGoOzxkaa28ttQV9sE';
  for (const s of [`https://open.spotify.com/playlist/${id}?si=1f`, `https://open.spotify.com/intl-de/playlist/${id}`, `spotify:playlist:${id}`, `https://open.spotify.com/embed/playlist/${id}`, `Hör mal: https://open.spotify.com/playlist/${id} schön`]) assert.deepEqual(parseLinks(s), [id], s);
  assert.deepEqual(parseLinks(`https://open.spotify.com/playlist/${id}\nhttps://open.spotify.com/playlist/${b}\nhttps://open.spotify.com/playlist/${id}`), [id, b]);
  assert.throws(() => parseLinks('https://spotify.link/abc'), { code: 'shortlink' }); assert.throws(() => parseLinks('https://open.spotify.com/album/xyz'), { code: 'link' });
});
test('Song aus der neuen Antwort (Feld „item“), Podcasts und lokale Dateien fallen raus', () => {
  const item = { type: 'track', id: 'a', uri: 'spotify:track:a', name: 'X', artists: [{ name: 'Y' }], external_ids: { isrc: 'us-rc1-76-07839' }, album: { name: 'Z', release_date: '1976-08', images: [{ url: 'g', width: 640 }, { url: 'm', width: 300 }] }, duration_ms: 1 };
  const t = toTrack({ item }); assert.equal(t.isrc, 'USRC17607839'); assert.equal(t.shownYear, 1976); assert.equal(t.img, 'm');
  assert.equal(toTrack({ item: { ...item, type: 'episode' } }), null); assert.equal(toTrack({ is_local: true, item }), null); assert.equal(toTrack({ item: null }), null); 
  // Relinking: Die Nummer aus der Playlist bleibt die richtige, die hier gespielte wird dazu gemerkt.
  assert.equal(toTrack({ item: { ...item, is_playable: false } }).off, true); assert.equal(t.off, undefined); assert.equal(t.alt, undefined); assert.equal(t.big, 'g');
  const r = toTrack({ item: { ...item, id: 'b', uri: 'spotify:track:b', is_playable: true, linked_from: { id: 'a', uri: 'spotify:track:a' } } }); assert.deepEqual([r.id, r.uri, r.alt], ['a', 'spotify:track:a', ['b']]);
  assert.ok(validClientId('0123456789abcdef0123456789abcdef')); assert.ok(!validClientId('0123'));
});
test('Derselbe Song: Nummer, Ursprungsnummer, ISRC oder Titel und Künstler. Andere Songs nie', () => {
  const song = { id: 'a', uri: 'spotify:track:a', title: 'Dreams - 2004 Remaster', artists: ['Fleetwood Mac'], isrc: 'USWB10400050', durationMs: 257000 };
  const item = (x) => ({ id: 'z', uri: 'spotify:track:z', name: 'Etwas', artists: [{ name: 'Jemand' }], duration_ms: 256000, ...x });
  assert.ok(!sameSong(item({ name: 'Dreams', artists: [{ name: 'Fleetwood Mac' }], duration_ms: 100000 }), song), 'viel kürzer'); assert.ok(sameSong(item({ id: 'a' }), song)); assert.ok(sameSong(item({ linked_from: { id: 'a' } }), song)); assert.ok(sameSong(item({ external_ids: { isrc: 'us-wb1-04-00050' } }), song)); assert.ok(sameSong(item({}), { ...song, alt: ['z'] }));
  assert.ok(sameSong(item({ name: 'Dreams', artists: [{ name: 'Fleetwood Mac' }] }), song)); assert.ok(sameSong(item({ name: 'Dreams (Super Deluxe Edition)', artists: [{ name: 'Jemand' }, { name: 'Fleetwood Mac' }] }), song));
  assert.ok(!sameSong(item({}), song)); assert.ok(!sameSong(item({ name: 'Dreams', artists: [{ name: 'The Cranberries' }] }), song), 'gleicher Titel, anderer Künstler'); assert.ok(!sameSong(item({ name: 'Dreams - Live', artists: [{ name: 'Fleetwood Mac' }] }), song), 'Live ist eine andere Aufnahme');
  assert.ok(!sameSong(item({ external_ids: {} }), { ...song, isrc: '' }), 'keine ISRC ist kein Treffer'); assert.ok(!sameSong(null, song)); assert.ok(!sameSong(item({ linked_from: {} }), song));
  // Autoplay: selber Künstler, fast gleich lang, aber ein anderer Song. Früher galt das direkt nach dem Start als derselbe.
  assert.ok(!sameSong(item({ name: 'Anderer Song', artists: [{ name: 'Fleetwood Mac' }], duration_ms: song.durationMs + 900 }), song));
});
test('Gerät: Was gerade spielt, bleibt. Sonst eigene Wahl, zuletzt benutzt, dieses Gerät', () => {
  const D = [{ id: 'l', name: 'Laptop', type: 'Computer', is_active: true }, { id: 'p', name: 'iPad', type: 'Tablet' }, { id: 'h', name: 'iPhone', type: 'Smartphone' }, { id: 't', name: 'Küche', type: 'Speaker', is_restricted: true }], still = D.map((d) => ({ ...d, is_active: false }));
  assert.equal(pickDevice(D, { self: 'tablet' }).id, 'l', 'das aktive Gerät'); assert.equal(pickDevice(still, { self: 'tablet' }).id, 'p'); assert.equal(pickDevice(still).id, 'h');
  assert.equal(pickDevice(D, { wanted: { id: 'neu', name: 'iPhone' } }).id, 'h', 'auch mit neuer Kennung'); assert.equal(pickDevice(still, { last: { id: 'x', name: 'Laptop' } }).id, 'l');
  assert.equal(pickDevice([D[3]]), null, 'gesperrte nie'); assert.equal(pickDevice(D, { wanted: { id: 'weg', name: 'Weg' } }), null); assert.equal(pickDevice([]), null);
});
test('Jeder Fehler hat Überschrift und verständlichen Text', () => {
  for (const c of ['login', 'client', 'offline', 'timeout', 'server', 'quota', 'rate', 'user', 'premium', 'device', 'restricted', 'gone', 'scope', 'song', 'editorial', 'missing', 'link', 'shortlink', 'empty', 'irgendwas']) { const x = explain(new AppError(c, { retryAfter: 600 })); assert.ok(x.title.length > 5 && x.text.length > 5, c); assert.doesNotMatch(x.title + x.text, /undefined|null|NaN/); }
  assert.match(explain(new AppError('quota', { retryAfter: 7200 })).text, /ab \d\d:\d\d Uhr/);
});
test('Jeder mit eigenem Handy: Punkte, wer am nächsten dran war, Rangliste, Namen', () => {
  assert.deepEqual([0, 1, 9, 10, 40, null].map(pointsOf), [10, 9, 1, 0, 0, 0]);
  assert.deepEqual(closest({ a: 1980, b: 1984, c: 1986 }, 1985), { ids: ['b', 'c'], diff: 1 }); assert.deepEqual(closest({}, 1985), { ids: [], diff: null }); assert.deepEqual(closest({ a: 1985 }, 1985), { ids: ['a'], diff: 0 });
  const p = [{ id: 'a', name: 'Anna' }, { id: 'b', name: 'Ben' }, { id: 'c', name: 'Clara' }, { id: 'd', name: 'Dora' }], r = ranking(p, [{ tips: { a: 1980, b: 1982 }, year: 1980 }, { tips: { a: 2000, b: 2002, c: 1999 }, year: 2000 }, { year: 1990 }]);
  assert.deepEqual(r.map((x) => [x.name, x.pts, x.place, x.exact, x.n]), [['Anna', 20, 1, 2, 2], ['Ben', 16, 2, 0, 2], ['Clara', 9, 3, 0, 1], ['Dora', 0, 4, 0, 0]]); assert.equal(r[3].avg, null);
  // Gleich viele Punkte sind derselbe Platz. Wird ein Jahr korrigiert, stimmt die Rangliste sofort.
  assert.deepEqual(ranking(p.slice(0, 3), [{ tips: { a: 1981, b: 1979, c: 1985 }, year: 1980 }]).map((x) => x.place), [1, 1, 3]); assert.equal(ranking(p, [{ tips: { b: 1982 }, year: 1982 }])[0].name, 'Ben');
  assert.equal(cleanName('  Anna \n Lena\u0000 '), 'Anna Lena'); assert.equal([...cleanName('🎉'.repeat(30))].length, 14); assert.equal(cleanName(null), ''); assert.equal(cleanName({}).length, 14);
  assert.equal(freeName('Anna', ['Ben']), 'Anna'); assert.equal(freeName('anna', ['Anna', 'Anna 2']), 'anna 3'); assert.equal(andList(['A']), 'A'); assert.equal(andList(['A', 'B', 'C']), 'A, B und C');
  assert.notEqual(stamp([['x', '', [], 1980]]), stamp([['x', '', [], 1981]])); assert.equal(stamp([]), stamp([]));
});
