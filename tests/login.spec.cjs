const { test, expect, World, APP, CLIENT, SIZES, signIn, addPlaylist, home, begin, ready, tap, current, asApp, running } = require('./base.cjs');
const crypto = require('node:crypto');

test('Anmeldung mit PKCE: ohne Secret, mit Prüfwert, richtige Rückadresse', async ({ page, world }) => {
  await signIn(page);
  const a = world.auth, t = world.lastToken;
  expect(a).toMatchObject({ client_id: CLIENT, response_type: 'code', redirect_uri: APP, code_challenge_method: 'S256' });
  expect(a.scope.split(' ').sort()).toEqual(['playlist-read-collaborative', 'playlist-read-private', 'user-modify-playback-state', 'user-read-currently-playing', 'user-read-playback-state']);
  expect(t).toMatchObject({ grant_type: 'authorization_code', client_id: CLIENT, redirect_uri: APP }); expect(t.client_secret).toBeUndefined();
  expect(crypto.createHash('sha256').update(t.code_verifier).digest('base64url')).toBe(a.code_challenge); expect(t.code_verifier.length).toBeGreaterThanOrEqual(43);
  expect(page.url(), 'Code verschwindet aus der Adresse').toBe(APP);
});
test('Token liegt nie im Klartext im Speicher und überlebt Schließen', async ({ page, world }) => {
  await signIn(page);
  const dump = await page.evaluate(() => JSON.stringify(localStorage)); expect(dump).not.toMatch(/access1|refresh1/);
  await page.reload(); await addPlaylist(page); expect(world.calls.filter((c) => c.startsWith('TOKEN'))).toHaveLength(1);
});
test('Abgelaufener Token wird still erneuert, auch der neue Refresh-Token zählt', async ({ page, world }) => {
  world.expires = 30; await ready(page, world); await begin(page);
  await tap(page, 'Überspringen'); await page.waitForTimeout(1600); await expect(page.locator('.play.playing')).toBeVisible();
  expect(world.count(/TOKEN refresh_token/)).toBeGreaterThan(1); await expect(page.locator('.errcard')).toHaveCount(0);
});
test('401 mitten im Spiel: einmal erneuern und weiter', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); world.valid.clear();
  await tap(page, '15 Sekunden vor'); await expect.poll(() => world.count(/TOKEN refresh_token/)).toBe(1);
  await expect.poll(() => world.player.is_playing).toBe(true); await expect(page.locator('.errcard')).toHaveCount(0);
});
test('Anmeldung endgültig abgelaufen: klare Meldung, neu verbinden, Runde geht an derselben Stelle weiter', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); const song = await current(page); world.valid.clear(); world.refresh = 'widerrufen';
  await tap(page, '15 Sekunden vor'); await expect(page.getByText('Spotify-Anmeldung abgelaufen')).toBeVisible();
  await tap(page, 'Neu verbinden'); await expect(page.locator('.play')).toBeVisible(); expect((await current(page)).n).toBe(song.n);
});
test('Falsche Client ID und Abbruch werden verständlich gemeldet', async ({ page, world }) => {
  await page.goto(APP); const go = page.getByRole('button', { name: 'Mit Spotify verbinden' });
  await expect(go).toBeDisabled(); await page.getByLabel('Client ID').fill('123'); await expect(page.getByText('genau 32 Zeichen')).toBeVisible(); await expect(go).toBeDisabled();
  await page.getByLabel('Client ID').fill(` ${CLIENT} `); world.tokenError = 'invalid_client'; await go.tap(); await expect(page.getByText('Client ID stimmt nicht')).toBeVisible();
  await tap(page, 'Verstanden'); world.tokenError = null; world.deny = true; await go.tap(); await expect(page.locator('#toast.on')).toHaveText('Spotify wurde nicht verbunden');
});
test('Fremder Prüfwert (state) wird nicht angenommen', async ({ page, world }) => {
  await page.goto(`${APP}?code=GEKLAUT&state=falsch`); await expect(page.getByText('Fast geschafft')).toBeVisible(); expect(world.count(/TOKEN/)).toBe(0);
});
test('Rückkehr landet in Safari: Adresse in der App einfügen klappt', async ({ page, world }) => {
  await page.goto(APP); await page.getByLabel('Client ID').fill(CLIENT);
  await page.route('https://accounts.spotify.com/authorize**', (r) => { world.auth = Object.fromEntries(new URL(r.request().url()).searchParams); return r.fulfill({ contentType: 'text/html', body: 'Safari' }); });
  await tap(page, 'Mit Spotify verbinden'); await page.getByText('Safari').waitFor(); await page.goto(APP);
  await tap(page, 'Anmeldung hängt?'); const box = page.getByLabel('Adresse nach der Anmeldung');
  await box.fill('quatsch'); await tap(page, 'Anmeldung abschließen'); await expect(page.getByText('keine vollständige Adresse')).toBeVisible();
  await box.fill(`${APP}?code=CODE1&state=${world.auth.state}`); await tap(page, 'Anmeldung abschließen'); await expect(page.getByText('Jetzt eine Playlist dazu')).toBeVisible();
});
test('Verbindung trennen und alles löschen', async ({ page, world }) => {
  await ready(page, world); await tap(page, 'Einstellungen'); await tap(page, 'Verbindung trennen'); await expect(page.getByText('Nicht verbunden')).toBeVisible();
  await tap(page, 'Alle Daten löschen'); await tap(page, 'Alles löschen'); await expect(page.getByLabel('Client ID')).toHaveValue('');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'jahrgang.pref' && k.startsWith('jahrgang.')))).toEqual([]);
});
test.describe('In Safari', () => {
  test.use({ standalone: false });
  test('zuerst zum Home-Bildschirm, mit Ausweg', async ({ page, world }) => {
    await page.goto(APP); await expect(page.getByText('Zuerst auf den Home-Bildschirm')).toBeVisible(); await tap(page, 'Trotzdem hier weitermachen'); await expect(page.getByLabel('Client ID')).toBeVisible(); expect(world.calls).toEqual([]);
  });
});
