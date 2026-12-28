// Regeln, Mischen, Jahre: alles ohne Browser.   node --test tests/logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTitle, dedupeKey, initial, kindOf, norm, sameArtist, sameTitle, splitTitle } from '../js/text.js';
import { countDecades, decadeName, decadeOf, dedupe, draw, shares } from '../js/pool.js';
import { diffOf, isOver, keeps, newRound, position, recap, verdict } from '../js/game.js';
import { MusicBrainz, decide, isrcYear, pickByIsrc, pickEarlier, resolveYears } from '../js/years.js';
import { parseLinks, toTrack, validClientId } from '../js/spotify.js';
import { pickDevice } from '../js/player.js';
import { explain, AppError } from '../js/errors.js';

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

test('Hinweis: Anfangsbuchstabe ohne Artikel', () => {
  assert.equal(initial('The Beatles', true), 'B'); assert.equal(initial('Die Ärzte', true), 'Ä'); assert.equal(initial('(I Can’t Get No) Satisfaction'), 'I'); assert.equal(initial('99 Luftballons'), '9');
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
test('Jahrzehnt-Namen', () => { assert.equal(decadeName(1980), '80er'); assert.equal(decadeName(2000), '2000er'); assert.equal(decadeName(2010), '2010er'); });

// ---- Spiel ----
test('Urteil und Serie', () => {
  assert.equal(verdict(0), 'Genau!'); assert.equal(verdict(1), 'Nur 1 Jahr daneben'); assert.equal(verdict(15), '15 Jahre daneben'); assert.equal(verdict(null), 'Ohne Tipp');
  assert.equal(diffOf(1987, 1985), 2);
  assert.ok(keeps({ guess: 1987, year: 1985 })); assert.ok(!keeps({ guess: 1988, year: 1985 }));
  assert.ok(keeps({ guess: 1950, year: 1985, artist: true })); assert.ok(keeps({ guess: null, year: 1985, title: true })); assert.ok(!keeps({ guess: null, year: 1985 }));
});
test('Rückblick', () => {
  const r = newRound('s', 3, 4); r.longest = 6;
  r.items = [{ guess: 1985, year: 1985 }, { guess: 1990, year: 1992 }, { skipped: true, year: 1960 }, { guess: 2000, year: 1970 }];
  const x = recap(r); assert.deepEqual([x.songs, x.longest, x.near, x.exact, x.rated, x.far.year], [3, 6, 2, 1, 3, 1970]);
  assert.ok(isOver(r)); assert.equal(position(r), 3); assert.ok(!isOver(newRound('s', 0, 0)), 'endlos endet nie von selbst');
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
  assert.equal(toTrack({ item: { ...item, type: 'episode' } }), null); assert.equal(toTrack({ is_local: true, item }), null); assert.equal(toTrack({ item: null }), null); assert.equal(toTrack({ item: { ...item, is_playable: false } }), null);
  assert.ok(validClientId('0123456789abcdef0123456789abcdef')); assert.ok(!validClientId('0123'));
});
test('Gerät: Handy zuerst, eigene Wahl gewinnt, gesperrte nie', () => {
  const D = [{ id: 'l', name: 'Laptop', type: 'Computer', is_active: true }, { id: 'p', name: 'iPhone', type: 'Smartphone' }, { id: 't', name: 'TV', type: 'TV', is_restricted: true }];
  assert.equal(pickDevice(D).id, 'p'); assert.equal(pickDevice(D, { id: 'neu', name: 'Laptop' }).id, 'l'); assert.equal(pickDevice([D[2]]), null); assert.equal(pickDevice([D[0]]).id, 'l'); assert.equal(pickDevice([]), null);
});
test('Jeder Fehler hat Überschrift und verständlichen Text', () => {
  for (const c of ['login', 'client', 'offline', 'timeout', 'server', 'quota', 'rate', 'user', 'premium', 'device', 'restricted', 'song', 'editorial', 'missing', 'link', 'shortlink', 'empty', 'irgendwas']) { const x = explain(new AppError(c, { retryAfter: 600 })); assert.ok(x.title.length > 5 && x.text.length > 5, c); assert.doesNotMatch(x.title + x.text, /undefined|null|NaN/); }
  assert.match(explain(new AppError('quota', { retryAfter: 7200 })).text, /ab \d\d:\d\d Uhr/);
});
