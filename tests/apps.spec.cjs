const { test, expect, ALL, LINK, home, begin, ready, guess, tap, round, current, signIn, addPlaylist, running, sure, store } = require('./base.cjs');
const away = (page) => page.evaluate(() => window.__app('hidden')), back = (page) => page.evaluate(() => window.__app('visible'));

test('App-Wechsel mitten im Song: Tipp, Hinweise und Musik laufen weiter', async ({ page, world }) => {
  await ready(page, world); await begin(page); const s = await current(page); await running(page); await guess(page, 1984); await tap(page, 'Hinweis: Jahrzehnt'); const plays = world.count(/player\/play/);
  await away(page); await page.waitForTimeout(1200); await back(page); await page.waitForTimeout(500);
  await expect(page.locator('.play.playing')).toBeVisible(); await expect(page.locator('.number')).toHaveText('1984'); expect((await current(page)).n).toBe(s.n); expect(world.count(/player\/play/), 'Song wird nicht neu gestartet').toBe(plays);
});
test('iOS beendet die App im Hintergrund: gleicher Song, gleicher Tipp, Musik läuft', async ({ page, world }) => {
  sure(world); await ready(page, world); await begin(page); const s = await current(page); await guess(page, 1991); await page.waitForTimeout(200); await page.reload();
  await expect(page.locator('.play.playing')).toBeVisible(); await expect(page.locator('.number')).toHaveText('1991'); expect((await current(page)).n).toBe(s.n); await expect(page.locator('.count')).toHaveText('1 von 10');
  await tap(page, 'Aufdecken'); await page.reload(); await expect(page.locator('.play.open.hung .peg.new .c-year')).toHaveText(String(s.orig)); await expect(page.locator('.names h1')).toBeVisible();
});
test('In Spotify pausiert oder etwas anderes angetippt: Anzeige stimmt danach', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); await away(page); world.player.is_playing = false; await back(page); await expect(page.locator('.status')).toHaveText('Pause'); await tap(page, 'Abspielen'); await expect.poll(() => world.player.is_playing).toBe(true);
  const s = await current(page); await page.waitForTimeout(4100); await away(page); world.player.item = ALL.find((t) => t.n !== s.n).api; await back(page); await expect(page.locator('.status')).toContainText('etwas anderes'); await tap(page, 'Abspielen'); await expect.poll(() => world.player.item.id).toBe(s.api.id);
});
test('Kein Gerät: Anleitung, Spotify öffnen, zurück, läuft von selbst', async ({ page, world }) => {
  await ready(page, world); const d = world.devices; world.devices = []; await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los');
  await expect(page.getByText('Spotify kurz öffnen, dann zurück')).toBeVisible(); await expect(page.locator('.errcard').getByRole('link', { name: 'Spotify öffnen' })).toHaveAttribute('href', 'spotify:'); await tap(page, 'Nochmal versuchen'); await expect(page.getByText('Spotify kurz öffnen, dann zurück')).toBeVisible();
  await away(page); await back(page); await page.waitForTimeout(1500); world.devices = d; await expect(page.locator('.play.playing')).toBeVisible({ timeout: 8000 }); await expect(page.locator('.notice')).toBeHidden(); expect(world.player.is_playing).toBe(true);
});
test('Spotify nimmt den Befehl an, schläft aber: wird erkannt', async ({ page, world }) => {
  await ready(page, world); world.sleepy = true; await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los'); await expect(page.getByText('Spotify kurz öffnen, dann zurück')).toBeVisible({ timeout: 12000 });
  world.sleepy = false; await tap(page, 'Nochmal versuchen'); await expect.poll(() => world.player.is_playing).toBe(true); await expect(page.locator('.notice')).toBeHidden();
});
test('Erststart: Kommt der Ton erst nach Sekunden (AirPlay), wird der Song nicht ein zweites Mal gestartet', async ({ page, world }) => {
  world.slowSound = 2600; await ready(page, world); await begin(page); const from = (await round(page)).cur.from, seen = [];
  for (let i = 0; i < 28; i++) { seen.push(await page.evaluate(() => { const [m, s] = document.querySelector('.p-time').textContent.split(':'); return +m * 60 + +s; })); await page.waitForTimeout(200); }
  await running(page); expect(world.count(/PUT \/me\/player\/play/), 'nur ein Startbefehl').toBe(1);
  // Die Zeit darf stehen bleiben, bis der Ton kommt, und höchstens um die Wartezeit zurückgehen, aber nicht springen wie bei einem Neustart.
  expect(seen.filter((t, i) => i && t < seen[i - 1]).length, `Zeit ${seen}`).toBeLessThanOrEqual(1); await expect.poll(async () => Math.abs(world.progress() - await page.evaluate(() => { const [m, s] = document.querySelector('.p-time').textContent.split(':'); return (+m * 60 + +s) * 1000; }))).toBeLessThan(1500); expect(world.progress()).toBeGreaterThan(from);
});
test('Während des Startens: Pause gilt sofort, und Spulen geht nicht verloren', async ({ page, world }) => {
  world.slowSound = 2600; await ready(page, world); await begin(page); await tap(page, 'Pause'); await expect(page.locator('.status')).toHaveText('Pause'); await page.waitForTimeout(5000); await expect(page.locator('.play.playing')).toHaveCount(0); expect(world.player.is_playing, 'Spotify ist auch still').toBe(false); expect(world.count(/PUT \/me\/player\/play/)).toBe(1);
  await tap(page, 'Abspielen'); await tap(page, '15 Sekunden vor'); await tap(page, '15 Sekunden vor'); const goal = await page.evaluate(() => { const [m, s] = document.querySelector('.p-time').textContent.split(':'); return (+m * 60 + +s) * 1000; }); await running(page); await page.waitForTimeout(700); expect(Math.abs(world.progress() - goal)).toBeLessThan(6000);
});
test('Jahre laden im Hintergrund: Die Hinweis-Knöpfe bleiben dieselben, kein Tipp geht verloren', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); await expect(page.getByRole('button', { name: 'Hinweis: Herkunft' })).toBeVisible(); const n = (await store(page, 'years')).length;
  await page.evaluate(() => { window.chip = document.querySelector('.chip'); }); await expect.poll(async () => (await store(page, 'years')).length, { timeout: 15000 }).toBeGreaterThan(n + 5); expect(await page.evaluate(() => window.chip.isConnected), 'Knöpfe werden nicht ständig neu gebaut').toBe(true);
});
test('Aufwärmen auf der Startseite: unsichtbar, und danach ist alles wieder weg', async ({ page, world }) => {
  await page.addInitScript(() => { new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList?.contains('warm')) window.warm = { opacity: +getComputedStyle(n).opacity, inert: n.inert, touch: getComputedStyle(n).pointerEvents, text: n.textContent }; }))).observe(document, { childList: true, subtree: true }); });
  await ready(page, world); await expect.poll(() => page.evaluate(() => window.warm)).toMatchObject({ inert: true, touch: 'none' }); expect(await page.evaluate(() => window.warm.opacity)).toBeLessThan(0.01); await expect(page.locator('.warm')).toHaveCount(0);
  expect(await page.evaluate(() => [...document.fonts].filter((f) => f.style === 'italic').map((f) => f.status)), 'kursive Schrift ist vor dem ersten Aufdecken da').toEqual(['loaded']);
});
for (const [name, fail, text, action] of [
  ['Quote überschritten', { status: 429, reason: 'QUOTA_EXCEEDED', message: 'x', retry: 3600 }, 'Spotify-Limit erreicht', 'Nochmal versuchen'], ['Kein Premium', { status: 403, reason: 'PREMIUM_REQUIRED', message: 'Player command failed: Premium required' }, 'Spotify Premium nötig', 'Einstellungen'],
  ['Konto nicht freigeschaltet', { status: 403, message: 'User not registered in the Developer Dashboard' }, 'Konto nicht freigeschaltet', 'Anderes Konto'], ['Spotify gestört', { status: 502, message: 'Bad gateway' }, 'Spotify hat gerade ein Problem', 'Nochmal versuchen'],
  ['Kein Internet', { abort: true }, 'Keine Verbindung', 'Nochmal versuchen'], ['Spotify hängt', { hang: true }, 'Spotify antwortet nicht', 'Nochmal versuchen'],
]) test(`Fehler beim Abspielen: ${name}`, async ({ page, world }) => {
  await ready(page, world); world.fail['PUT /me/player/play'] = fail; await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los');
  await expect(page.locator('.errcard')).toContainText(text, { timeout: 20000 }); await expect(page.getByRole('button', { name: action })).toBeVisible(); await expect(page.locator('.playing'), 'Platte dreht nicht weiter').toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Runde verlassen' }), 'Ausweg').toBeVisible();
  if (action === 'Nochmal versuchen' && !fail.reason) { world.fail = {}; await tap(page, action); await expect(page.locator('.play.playing')).toBeVisible(); await expect(page.locator('.errcard')).toHaveCount(0); }
});
test('MusicBrainz nicht erreichbar: Ausweg mit Spotify-Jahren', async ({ page, world }) => {
  world.mbDown = true; await ready(page, world); await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los'); await expect(page.getByText('Einen Moment')).toBeVisible(); await expect(page.locator('.errcard progress')).toBeVisible();
  await tap(page, 'Mit Spotify-Jahren spielen'); await expect(page.locator('.play.playing')).toBeVisible(); await tap(page, 'Aufdecken'); await expect(page.locator('.verdict b')).toHaveText('Ohne Tipp'); await expect(page.getByText('Jahr unsicher, stimmt es?')).toBeVisible();
});
test('Zeitraum ohne Songs: klare Meldung statt Hänger', async ({ page, world }) => {
  world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = ALL.slice(10, 16).map((t) => t.api); await ready(page, world); await tap(page, 'Playlists');
  for (const [l, v] of [['Bis Jahr', 1960], ['Von Jahr', 1950]]) await page.getByLabel(l).evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
  await home(page); await page.waitForTimeout(3500); await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los'); await expect(page.getByText('Kein Song passt')).toBeVisible(); await tap(page, 'Auswahl anpassen'); await expect(page.locator('.mix')).toBeVisible();
});
