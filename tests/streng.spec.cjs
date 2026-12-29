// Der strenge Tester: falsch bedienen, doppelt tippen, abbrechen, schlechtes Netz, seltsame Daten. Jeder Test hält einen echten Fund fest.
const { test, expect, ALL, LINK, APP, CLIENT, home, begin, ready, guess, tap, round, current, signIn, addPlaylist, running, store } = require('./base.cjs');
const gone = (page) => page.locator('.scrim').waitFor({ state: 'detached' });
// Doppeltipp wie mit dem Finger: zweimal kurz hintereinander auf dieselbe Stelle, egal was dort inzwischen liegt.
const twice = async (page, name, gap = 90) => { const el = page.getByRole('button', { name, exact: true }).first(); await el.tap({ trial: true }); const b = await el.boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; await page.touchscreen.tap(...at); await page.waitForTimeout(gap); await page.touchscreen.tap(...at); };
const PARTY = '3cEYpjA9oz9GiPac4AsH4n', plays = (world) => world.count(/PUT \/me\/player\/play/);

test('Doppeltipp auf „Aufdecken“, „Weiter“ und „Überspringen“ zählt nur einmal', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); for (const gap of [60, 180, 300]) {
    const s = await current(page), n = (await round(page)).items.length; await twice(page, 'Aufdecken', gap); await page.waitForTimeout(300); expect(await round(page)).toMatchObject({ phase: 'reveal', cur: { id: s.api.id } }); await page.waitForTimeout(500);
    await twice(page, 'Weiter', gap); await page.waitForTimeout(300); const r = await round(page); expect(r.phase).toBe('play'); expect(r.items.length).toBe(n + 1); await page.waitForTimeout(500);
    await twice(page, 'Überspringen', gap); await page.waitForTimeout(700); expect((await round(page)).items.length, 'nur einer übersprungen').toBe(n + 2);
  }
});
test('Doppeltipp auf der Startseite und bei Blättern: nichts öffnet, schließt oder speichert sich doppelt', async ({ page, world }) => {
  await ready(page, world); await tap(page, 'Playlists'); await tap(page, 'Auswahl als Set speichern'); await twice(page, 'Speichern'); await gone(page); await expect(page.locator('.chip.set')).toHaveCount(1);
  await twice(page, 'Party für alle bearbeiten'); await page.waitForTimeout(400); await expect(page.locator('.scrim.on')).toHaveCount(1);
  // „Aus der App entfernen“ öffnet eine Rückfrage. Der zweite Tipp darf sie nicht gleich beantworten.
  await twice(page, 'Aus der App entfernen'); await page.waitForTimeout(500); await expect(page.getByText('Playlist entfernen?')).toBeVisible(); expect((await store(page, 'lists')).length).toBe(1); await tap(page, 'Abbrechen'); await gone(page);
  await twice(page, 'Zurück'); await page.locator('.home').waitFor(); await tap(page, 'Runde starten'); await twice(page, 'Verstanden, los'); await page.locator('.play.playing').waitFor(); await running(page); expect(plays(world)).toBe(1);
  await twice(page, 'Runde verlassen'); await page.waitForTimeout(500); await expect(page.locator('.scrim.on')).toHaveCount(1); await twice(page, 'Pause machen, Stand bleibt'); await page.locator('.home').waitFor(); await page.waitForTimeout(500); await expect(page.locator('.home')).toBeVisible();
});
test('Playlist mit nur einem Song: Die Runde läuft weiter, statt abzustürzen', async ({ page, world }) => {
  world.lists[PARTY].items = [ALL[13].api]; await ready(page, world); await begin(page); for (let i = 1; i < 4; i++) { await running(page); await tap(page, 'Aufdecken'); await tap(page, 'Weiter'); await expect(page.locator('.count')).toHaveText(`${i + 1} von 10`); }
});
test('Playlist einer pausierten Runde entfernt: Die Runde bleibt, und ihr wählt eine andere aus', async ({ page, world }) => {
  await ready(page, world); const leave = async () => { await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await tap(page, 'Playlists'); await tap(page, 'Party für alle bearbeiten'); await tap(page, 'Aus der App entfernen'); await tap(page, 'Entfernen'); await gone(page); await addPlaylist(page, 'https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01'); await tap(page, 'Zurück'); await tap(page, 'Weiterspielen'); await expect(page.locator('#toast')).toContainText('gibt es nicht mehr'); await page.getByRole('checkbox', { name: 'Deutsch' }).tap(); await tap(page, 'Fertig'); await tap(page, 'Weiterspielen'); };
  await begin(page); await running(page); await tap(page, 'Aufdecken'); await tap(page, 'Weiter'); await expect(page.locator('.count')).toHaveText('2 von 10'); await leave(); await page.locator('.play').waitFor(); await expect(page.locator('.count')).toHaveText('2 von 10'); await expect(page.locator('.peg')).toHaveCount(1);
  // Ist gar keine Playlist der Runde mehr da, führt „Weiterspielen“ zur Auswahl. Erst nach dem Häkchen geht es weiter.
  await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await gone(page); await page.evaluate(() => { const r = JSON.parse(localStorage['jahrgang.round']); r.sel.lists = ['weg']; const keep = JSON.stringify(r); addEventListener('pagehide', () => { localStorage['jahrgang.round'] = keep; }); }); await page.reload();
  await expect(page.locator('#toast')).toContainText('gibt es nicht mehr'); await page.getByRole('checkbox', { name: 'Deutsch' }).tap(); await tap(page, 'Fertig'); await tap(page, 'Weiterspielen'); await page.locator('.play').waitFor(); await expect(page.locator('.count')).toHaveText('2 von 10');
});
test('Zurückwischen mitten im Song: Musik geht aus, Spotify steht wieder wie vorher, der Stand bleibt', async ({ page, world }) => {
  world.player.repeat_state = 'context'; world.player.item = ALL[3].api; await ready(page, world); await begin(page); await running(page); await guess(page, 1977); await expect.poll(() => world.player.repeat_state).toBe('track'); await page.goBack(); await page.locator('.home').waitFor();
  await expect.poll(() => world.player.is_playing).toBe(false); await expect.poll(() => world.player.repeat_state).toBe('context'); await tap(page, 'Weiterspielen'); await expect(page.locator('.number')).toHaveText('1977');
});
test('iOS beendet die App mitten in der Runde: „Song wiederholen“ bleibt danach nicht in Spotify stehen', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); await expect.poll(() => world.player.repeat_state).toBe('track'); await page.reload(); await page.locator('.play.playing').waitFor(); await running(page); await page.waitForTimeout(1500);
  await tap(page, 'Runde verlassen'); await tap(page, 'Runde abbrechen'); await expect.poll(() => world.player.repeat_state).toBe('off');
});
test('Langsames Netz und schnell weitergetippt: Es läuft der Song, der auch dran ist', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); let k = 0; const real = world.spotify.bind(world); world.spotify = async (r) => { if (/player\/play/.test(r.request().url())) await new Promise((ok) => setTimeout(ok, k++ ? 60 : 1800)); return real(r); };
  for (let i = 0; i < 3; i++) { await tap(page, 'Überspringen'); await page.waitForTimeout(650); } await page.waitForTimeout(2200); const s = await current(page); expect(world.player.item.id).toBe(s.api.id); expect(plays(world), 'die übersprungenen werden gar nicht erst gestartet').toBeLessThanOrEqual(3);
  // Pause, während der Start noch unterwegs ist: Danach ist es wirklich still.
  k = 0; await tap(page, 'Überspringen'); await page.waitForTimeout(200); await tap(page, 'Pause'); await page.waitForTimeout(3000); expect(world.player.is_playing).toBe(false); await expect(page.locator('.play.playing')).toHaveCount(0);
});
test('Lyrics-Server antwortet nicht: nach spätestens 15 Sekunden gibt es einen Ausweg', async ({ page, world }) => {
  test.setTimeout(60000); world.lrclib = async (r) => { await new Promise((ok) => setTimeout(ok, 8000)); return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }).catch(() => {}); }; await ready(page, world);
  await page.getByRole('radio', { name: /Titel & Künstler/ }).tap(); await begin(page); await running(page); await tap(page, 'Aufdecken'); await expect(page.getByText('Lyrics werden geladen')).toBeVisible(); await expect(page.getByText('Lyrics sind gerade nicht erreichbar')).toBeVisible({ timeout: 15500 }); await expect(page.getByRole('button', { name: 'Nochmal versuchen' })).toBeVisible(); await tap(page, 'Weiter'); await running(page);
});
test('Internet weg und wieder da: Die Musik geht von selbst weiter', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); world.fail['/me/player'] = { abort: true }; await tap(page, 'Überspringen'); await expect(page.getByText('Keine Verbindung')).toBeVisible(); world.fail = {}; await page.evaluate(() => dispatchEvent(new Event('online'))); await page.locator('.play.playing').waitFor(); await expect(page.locator('.notice')).toBeHidden(); expect(world.player.item.id).toBe((await current(page)).api.id);
});
test('Ohne Internet anmelden: kein Absturz auf eine leere Seite', async ({ page, world }) => {
  await page.goto(APP); await page.getByLabel('Client ID').fill(CLIENT); await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true })); await tap(page, 'Mit Spotify verbinden'); await expect(page.locator('#toast')).toContainText('Keine Verbindung'); await expect(page.getByLabel('Client ID')).toBeVisible(); expect(world.auth).toBeUndefined();
});
test('Speicher des Geräts antwortet nicht: klare Meldung statt leerer Bibliothek', async ({ page, world }) => {
  await ready(page, world); await page.addInitScript(() => { if (!sessionStorage.once) { sessionStorage.once = '1'; IDBFactory.prototype.open = () => ({}); } }); await page.reload(); await expect(page.getByText('Einen Moment …')).toBeVisible({ timeout: 4000 }); await expect(page.getByText('Eure Playlists sind nicht weg')).toBeVisible({ timeout: 14000 });
  await tap(page, 'Neu laden'); await expect(page.locator('.home .pickset')).toContainText('Party für alle');
});
test('Playlists abhaken: Cover flackern nicht, weil sie nicht neu geladen werden', async ({ page, world }) => {
  await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, 'https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01'); await page.evaluate(() => { window.pics = [...document.querySelectorAll('.pls img')]; }); await page.getByRole('checkbox', { name: 'Deutsch' }).tap(); await page.getByRole('checkbox', { name: 'Party für alle' }).tap(); await page.getByRole('checkbox', { name: 'Party für alle' }).tap();
  expect(await page.evaluate(() => { const now = [...document.querySelectorAll('.pls img')]; return now.length === 2 && now.every((x, i) => x === window.pics[i] && x.complete); })).toBe(true);
});
const LONG = 'Supercalifragilisticexpialidocious Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft', WORD = 'Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz';
const odd = (n, change) => { const b = ALL[n].api; return { ...b, id: `odd${n}aaaabbbbccccdddd`.slice(0, 22), uri: `spotify:track:odd${n}aaaabbbbccccdddd`.slice(0, 36), ...change }; };
const nowhere = odd(30, { name: 'Ganz ohne Jahr', artists: [{ name: 'Niemand kennt sie' }], external_ids: {}, album: { name: '', release_date: null, images: [] } });
const put = (page, song) => page.evaluate((id) => { const r = JSON.parse(localStorage['jahrgang.round']); Object.assign(r.cur, { id, k: id, guess: null, hints: {} }); r.phase = 'play'; localStorage['jahrgang.round'] = JSON.stringify(r); }, song.id);

test('Song ganz ohne Jahr: Er wird nicht mit einem erfundenen Jahr zum Raten gezogen, bis ihr eins eintragt', async ({ page, world }) => {
  world.lists[PARTY].items = [ALL[13].api, ALL[11].api, nowhere]; await ready(page, world); await expect.poll(async () => (await store(page, 'years')).length, { timeout: 15000 }).toBe(3);
  await begin(page); for (let i = 0; i < 5; i++) { expect((await round(page)).cur.id).not.toBe(nowhere.id); await tap(page, 'Aufdecken'); await tap(page, 'Weiter'); await page.waitForTimeout(500); }
  await page.goBack(); await page.locator('.home').waitFor(); await tap(page, 'Playlists'); await page.getByText('Jahre prüfen').tap(); const row = page.locator('.check', { hasText: 'Ganz ohne Jahr' }); await expect(row.locator('.yr')).toHaveText('?'); await expect(row).toContainText('kennen das Jahr');
  await row.getByRole('button', { name: 'Jahr eintragen' }).tap(); await expect(page.getByRole('heading', { name: 'Jahr eintragen' })).toBeVisible(); await tap(page, 'Ein Jahr früher'); await tap(page, 'Speichern'); await expect(row.locator('.yr')).toHaveText(String(new Date().getFullYear() - 1));
});
test('Ohne Cover und mit kaputtem Bild: ein ruhiger Platzhalter statt einer Lücke', async ({ page, world }) => {
  world.lists[PARTY].items = [nowhere, ALL[13].api]; await ready(page, world); await page.route(/i\.scdn\.co/, (r) => r.abort()); await begin(page); for (const s of [nowhere, ALL[13].api]) { await put(page, s); await page.reload(); await page.locator('.ask .chip').first().waitFor(); await page.waitForTimeout(500); await tap(page, 'Aufdecken'); await expect(page.locator('.names h1')).toHaveText(s.name); await expect(page.locator('.song .nocover .icon')).toBeVisible(); await expect(page.locator('.song img')).toHaveCount(0); }
});
for (const size of ['pad', 'klein']) test(`650 Songs und sehr lange Namen (${size}): schnell da, nichts ragt heraus, nichts ist hart abgeschnitten`, async ({ page, world }) => {
  const { SIZES } = require('./mock.cjs'); await page.setViewportSize(SIZES[size].viewport); const hard = odd(1, { name: LONG, artists: [{ name: WORD }] }), name = 'Die allerbeste Playlist für unseren gemeinsamen Spieleabend mit Freunden und Familie im Ferienhaus';
  Object.assign(world.lists[PARTY], { name, items: [hard, ...Array.from({ length: 649 }, (_, i) => { const b = ALL[i % 100].api, id = `vie${String(i).padStart(5, '0')}aaaabbbbcccc`.slice(0, 22); return { ...b, id, uri: `spotify:track:${id}`, name: `${b.name} ${i}`, external_ids: {} }; })] });
  await world.attach(page); await signIn(page); const t0 = Date.now(); await addPlaylist(page); expect(Date.now() - t0).toBeLessThan(6000); expect((await store(page, 'lists'))[0].ids.length).toBe(650);
  await tap(page, 'Auswahl als Set speichern'); await tap(page, 'Speichern'); await gone(page); expect((await page.locator('.chip.set').boundingBox()).height).toBeLessThan(70);
  await page.getByText('Songs ansehen').tap(); await page.locator('.list li').nth(20).waitFor(); await page.waitForTimeout(400); await expect(page.locator('#toast')).not.toHaveClass(/on/); await tap(page, 'Zurück'); await page.locator('.library').waitFor(); await home(page); await begin(page); await put(page, hard); await page.reload(); await page.locator('.ask .chip').first().waitFor(); await page.waitForTimeout(500);
  await tap(page, 'Hinweis: Künstler'); await tap(page, 'Hinweis: Titel'); const over = () => page.evaluate(() => [...document.querySelectorAll('.clue-word, .names h1, .names p, .c-in > *, .btn, .fix')].filter((e) => e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1)).map((e) => `${e.className || e.tagName} ${e.scrollWidth}>${e.clientWidth}`)); expect(await over()).toEqual([]);
  // Ein Wort mit 34 Buchstaben steht in einer Zeile, es bleibt kein einzelnes Kästchen übrig.
  expect(await page.locator('.clue').last().locator('.clue-word').first().evaluate((e) => new Set([...e.children].map((x) => x.offsetTop)).size)).toBe(1); await tap(page, 'Aufdecken'); await page.waitForTimeout(600); expect(await over()).toEqual([]);
});
test('Blatt zu, während die Playlist noch liest: Sie ist danach trotzdem da, mit kurzer Meldung', async ({ page, world }) => {
  await ready(page, world); await tap(page, 'Playlists'); let hold; const real = world.spotify.bind(world); world.spotify = async (r) => { if (/5dEUTSCH.*items/.test(r.request().url())) await new Promise((ok) => { hold = ok; }); return real(r); };
  await page.getByRole('button', { name: 'Playlist hinzufügen' }).first().tap(); await page.getByLabel('Playlist-Links').fill('https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01'); await tap(page, 'Hinzufügen'); await expect.poll(() => !!hold).toBe(true); await tap(page, 'Schließen'); await gone(page); hold(); await expect(page.locator('#toast')).toContainText('ist jetzt dabei'); await expect(page.getByRole('checkbox', { name: 'Deutsch' })).toBeVisible();
});
test('Mehrere Links, einer klemmt: „Nochmal versuchen“ lässt die anderen Ergebnisse stehen', async ({ page, world }) => {
  await ready(page, world); await tap(page, 'Playlists'); world.fail['5dEUTSCH'] = { status: 500 }; await page.getByRole('button', { name: 'Playlist hinzufügen' }).first().tap(); await page.getByLabel('Playlist-Links').fill(`https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01 ${LINK}`); await tap(page, 'Hinzufügen'); await expect(page.locator('.results .ok')).toHaveCount(1, { timeout: 20000 }); await expect(page.locator('.results .err, .results .card-err, .results button')).not.toHaveCount(0);
  world.fail = {}; await tap(page, 'Nochmal versuchen'); await expect(page.locator('.results .ok')).toHaveCount(2);
});
test('Alle Server hängen: Jede Ladeanzeige endet von selbst und bietet einen Ausweg', async ({ page, world }) => {
  test.setTimeout(70000); await ready(page, world); await begin(page); await running(page); const at = () => page.locator('.p-time').first().innerText(); world.spotify = () => new Promise(() => {});
  await tap(page, 'Überspringen'); await expect(page.getByText('Startet …')).toBeVisible(); const t0 = await at(); await expect(page.getByText('Spotify braucht einen Moment')).toBeVisible({ timeout: 6000 }); expect(await at(), 'ohne Ton läuft die Zeit nicht weiter').toBe(t0);
  await expect(page.getByText('Spotify antwortet nicht')).toBeVisible({ timeout: 14000 }); await expect(page.getByRole('button', { name: 'Nochmal versuchen' })).toBeVisible(); await tap(page, 'Aufdecken'); await page.waitForTimeout(700); await page.locator('.heart').first().tap(); await expect(page.locator('#toast')).toContainText('Nicht gespeichert', { timeout: 22000 });
  await page.goBack(); await page.locator('.home').waitFor(); await tap(page, 'Playlists'); await tap(page, 'Party für alle bearbeiten'); await tap(page, 'Neu laden'); await expect(page.getByRole('button', { name: 'Nochmal versuchen' })).toBeVisible({ timeout: 14000 });
});
test('MusicBrainz hängt: Man kann sofort mit den Jahren von Spotify spielen', async ({ page, world }) => {
  world.musicbrainz = () => new Promise(() => {}); await world.attach(page); await signIn(page); await addPlaylist(page); await home(page); await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los'); await expect(page.getByText('Die ersten Erscheinungsjahre werden geprüft')).toBeVisible(); await tap(page, 'Mit Spotify-Jahren spielen'); await page.locator('.play.playing').waitFor(); await running(page);
  await tap(page, 'Hinweis: Jahrzehnt'); await expect(page.locator('.chip.open')).toBeVisible({ timeout: 11000 });
});
test('Sehr schnell gestartet: Das unsichtbare Aufwärmen hört sofort auf und stört die Runde nicht', async ({ page, world }) => {
  await ready(page, world); await page.reload(); await page.evaluate(() => { window.most = 0; new MutationObserver(() => { if (document.querySelector('#app .play')) window.most = Math.max(window.most, document.querySelectorAll('.warm').length); }).observe(document.body, { childList: true, subtree: true }); });
  await page.locator('.warm').waitFor({ state: 'attached', timeout: 4000 }).catch(() => {}); await page.getByRole('button', { name: 'Runde starten' }).evaluate((b) => b.click()); await tap(page, 'Verstanden, los'); await page.locator('.play.playing').waitFor(); await page.waitForTimeout(1200); expect(await page.evaluate(() => window.most)).toBe(0);
});
const PNG = require('./png.cjs');
test('Startseite: Schon im ersten Bild hängen die Karten verteilt, nicht übereinander am Rand', async ({ page, world }) => {
  await ready(page, world); await page.evaluate(() => { window.first = []; new MutationObserver(() => { const l = document.querySelectorAll('#app .home .peg'); if (l.length) requestAnimationFrame(() => setTimeout(() => window.first.push(new Set([...l].map((e) => Math.round(e.getBoundingClientRect().left))).size))); }).observe(document.getElementById('app'), { childList: true }); });
  await tap(page, 'Einstellungen'); await tap(page, 'Zurück'); await page.locator('.home').waitFor(); await page.waitForTimeout(500); expect((await page.evaluate(() => window.first))[0]).toBe(8);
});
test('Unsichtbar Vorgezeichnetes ist wirklich unsichtbar: Kein Bildpunkt ändert sich', async ({ page, world }) => {
  await ready(page, world); await page.waitForTimeout(2500); const spots = [...Array(60)].map((_, i) => [12 + (i % 6) * 20, 330 + Math.floor(i / 6) * 60]), look = async () => { const p = PNG(await page.screenshot({ scale: 'css' })); return spots.filter(([, y]) => y < p.h).map(([x, y]) => p.at(x, y).join()); };
  const a = await look(); await page.evaluate(() => { const w = document.createElement('div'); w.className = 'warm'; w.innerHTML = '<div style="position:absolute;inset:0;background:#fff"></div>'; document.body.append(w); }); await page.waitForTimeout(200); expect(await look()).toEqual(a);
  expect(await page.evaluate(async () => (await (await fetch('js/line.js')).text()).match(/FAINT = '([.\d]+)'/)[1])).toBe('.001');
});
for (const size of ['gross', 'klein', 'halb', 'pad']) test(`Schild „Tipp“ ist nie abgeschnitten, der Name nie an den Karten (${size})`, async ({ page, world }) => {
  const { SIZES } = require('./mock.cjs'); await page.setViewportSize(SIZES[size].viewport); await ready(page, world); await page.getByRole('radio', { name: /Titel & Künstler/ }).tap(); await page.waitForTimeout(900);
  const room = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.brand h1')); return r.getBoundingClientRect().top + 8 - Math.max(0, ...[...document.querySelectorAll('.home .rope:not(.tiny) .peg')].map((e) => e.getBoundingClientRect().bottom)); }); expect(room, 'Luft zwischen Karten und Name').toBeGreaterThan(14);
  await page.getByRole('radio', { name: /Jahr raten/ }).tap(); await begin(page); await running(page); for (let i = 0; i < 4; i++) { const s = await current(page); await guess(page, s.orig < 1990 ? 2024 : 1955); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(1900); const b = await page.locator('.rope-tip').boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize().width); await tap(page, 'Weiter'); }
});
test('iPhone quer: „+“ ist ganz zu sehen, die Fußleiste geht bis an den Rand, der Spotify-Hinweis verdeckt „Aufdecken“ nicht', async ({ page, world }) => {
  const { SIZES, asApp } = require('./mock.cjs'); await page.setViewportSize(SIZES.quer.viewport); await asApp(page, { safe: SIZES.quer.safe }); await ready(page, world); await tap(page, 'Playlists'); await page.waitForTimeout(500);
  const m = await page.evaluate(() => { const edge = document.getElementById('edge').getBoundingClientRect(), plus = document.querySelector('.bar .ib:last-child').getBoundingClientRect(), foot = document.querySelector('.sumfoot').getBoundingClientRect(); return { frei: plus.top - edge.bottom, links: foot.left, rechts: innerWidth - foot.right }; }); expect(m.frei).toBeGreaterThanOrEqual(0); expect(m).toMatchObject({ links: 0, rechts: 0 });
  await home(page); world.devices = []; world.player.is_playing = false; await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los'); await page.locator('.notice .errcard').waitFor(); const a = await page.locator('.notice').boundingBox(), b = await page.getByRole('button', { name: 'Aufdecken' }).boundingBox(); expect(a.y + a.height).toBeLessThanOrEqual(b.y);
});
for (const size of ['klein', 'drittel', 'querklein']) test(`Schmal (${size}): Alle vier Hinweise stehen in einer Zeile`, async ({ page, world }) => {
  const { SIZES } = require('./mock.cjs'); await page.setViewportSize(SIZES[size].viewport); await ready(page, world); await expect.poll(async () => (await store(page, 'years')).length, { timeout: 15000 }).toBeGreaterThan(20); await begin(page); await expect(page.locator('.hints .chip')).toHaveCount(4, { timeout: 15000 }); expect(await page.locator('.hints .chip').evaluateAll((l) => new Set(l.map((e) => e.offsetTop)).size)).toBe(1);
});
