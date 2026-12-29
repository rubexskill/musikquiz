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
test('Playlist einer pausierten Runde entfernt: „Weiterspielen“ läuft nicht ins Leere', async ({ page, world }) => {
  await ready(page, world); const leave = async () => { await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await tap(page, 'Playlists'); await tap(page, 'Party für alle bearbeiten'); await tap(page, 'Aus der App entfernen'); await tap(page, 'Entfernen'); await gone(page); await addPlaylist(page, 'https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01'); await tap(page, 'Zurück'); await tap(page, 'Weiterspielen'); };
  await begin(page); await running(page); await leave(); await expect(page.locator('#toast')).toContainText('gibt es nicht mehr'); await expect(page.getByRole('button', { name: 'Runde starten' })).toBeVisible(); await expect(page.getByRole('button', { name: 'Weiterspielen' })).toHaveCount(0);
  // War schon etwas gespielt, gibt es den Rückblick.
  await tap(page, 'Playlists'); await addPlaylist(page); await page.getByRole('checkbox', { name: 'Deutsch' }).tap(); await home(page); await tap(page, 'Runde starten'); await running(page); await tap(page, 'Aufdecken'); await tap(page, 'Weiter'); await leave(); await expect(page.locator('.recap h1')).toHaveText('Rückblick');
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
