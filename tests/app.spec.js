const { test, expect } = require('playwright/test');
const { phone, signedIn, addPlaylist, back, hide, show, state, URL0, CLIENT, PL } = require('./helpers.js');
const { SONGS, serve } = require('./mock.js');

const playing = (page) => page.locator('html[data-audio=playing]').waitFor();
const idb = (page, store) => page.evaluate((s) => new Promise((ok) => { const r = indexedDB.open('zeitrille', 1); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => ok(q.result); }; }), store);
const btn = (page, name, exact = true) => page.getByRole('button', { name, exact });
const songOf = (key) => SONGS.find((s) => key.endsWith('|' + s[1].toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()) || key.includes(s[0].toLowerCase().split(/ [-(]/)[0]));
async function setYear(page, year) {
  const now = Number(await page.locator('.year').textContent()); const box = page.locator('.yearbox'); await box.focus();
  const d = year - now; const k = Math.trunc(Math.abs(d) / 10);
  for (let i = 0; i < k; i++) await box.press(d > 0 ? 'PageUp' : 'PageDown');
  await expect(page.locator('.year')).toHaveText(String(now + Math.sign(d) * k * 10));
  for (let i = 0; i < Math.abs(d) % 10; i++) { await box.press(d > 0 ? 'ArrowRight' : 'ArrowLeft'); await expect(page.locator('.year')).toHaveText(String(now + Math.sign(d) * (k * 10 + i + 1))); }
}
async function startRound(page) { await btn(page, 'Runde starten').click(); await playing(page); }
async function ready(browser, { settings, list, name = 'pro', opts } = {}) {
  const p = await phone(browser, name, opts); await signedIn(p.page, p.world, settings); await addPlaylist(p.page, list); await back(p.page); return p;
}

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('Login: Client ID, PKCE, Rückkehr, Token-Erneuerung', async ({ browser }) => {
  const { page, world, errors } = await phone(browser); await page.goto(URL0);
  await page.getByRole('button', { name: /Client ID eintragen/ }).click();
  await page.getByLabel('Client ID').fill('zu kurz'); await btn(page, 'Mit Spotify verbinden').click();
  await expect(page.getByText(/genau 32 Zeichen/)).toBeVisible();
  await page.getByLabel('Client ID').fill(CLIENT); await btn(page, 'Mit Spotify verbinden').click();
  await page.waitForURL(/accounts\.spotify\.com/);
  expect(world.authorize).toMatchObject({ client_id: CLIENT, response_type: 'code', code_challenge_method: 'S256', redirect_uri: URL0 });
  expect(world.authorize.scope).toContain('user-modify-playback-state');
  await page.locator('#ok').click(); await expect(page.getByText('Mit Spotify verbunden')).toBeVisible();
  expect(world.verifierOk).toBe(true); expect(page.url()).toBe(URL0);
  await addPlaylist(page);
  // Token läuft ab: die App erneuert ihn von selbst, genau einmal
  world.valid.clear(); await btn(page, 'Party ohne Ende neu laden').click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(world.count(/TOKEN refresh_token/)).toBe(1); expect(errors).toEqual([]);
});

test('Login: abgelehnt, Safari statt App, widerrufene Anmeldung', async ({ browser }) => {
  const a = await phone(browser); a.world.fail.login = true;
  await a.page.addInitScript((id) => localStorage.setItem('zr.clientId', JSON.stringify(id)), CLIENT); await a.page.goto(URL0);
  await a.page.getByRole('button', { name: /Mit Spotify verbinden/ }).click(); await a.page.locator('#ok').click();
  await expect(a.page.getByText('Anmeldung abgebrochen')).toBeVisible(); expect(a.page.url()).toBe(URL0);
  // In Safari gelandet: Adresse weitergeben und in der App einfügen
  const b = await phone(browser); await b.page.goto(`${URL0}?code=code-123&state=xyz`);
  await expect(b.page.getByText('Fast geschafft')).toBeVisible(); await expect(btn(b.page, 'Adresse kopieren')).toBeVisible();
  a.world.fail.login = false; await a.page.locator('.sheet').getByRole('button', { name: 'Mit Spotify verbinden' }).or(a.page.locator('.sheet').getByRole('button', { name: 'Neu verbinden' })).click(); await a.page.waitForURL(/accounts/);
  await a.page.goto(URL0); await btn(a.page, 'Einstellungen').click();
  await a.page.getByText('Anmeldung ist in Safari gelandet?').click();
  await a.page.getByLabel('Adresse aus Safari').fill(`${URL0}?code=code-123&state=${a.world.authorize.state}`); await btn(a.page, 'Anmeldung abschließen').click();
  await expect(a.page.getByText('Mit Spotify verbunden')).toBeVisible();
  // Anmeldung nach 6 Monaten abgelaufen: Runde bleibt, neuer Login wird angeboten
  await addPlaylist(a.page); await back(a.page); await startRound(a.page); const before = await state(a.page);
  a.world.valid.clear(); a.world.fail.token = 'invalid_grant'; await btn(a.page, 'Nochmal hören').click();
  await expect(a.page.getByText('Anmeldung abgelaufen')).toBeVisible(); await expect(btn(a.page, 'Neu verbinden')).toBeVisible();
  expect((await state(a.page)).cur.key).toBe(before.cur.key);
});

test('Playlists: mehrere Links, Seiten, Doppelte, lokale Dateien', async ({ browser }) => {
  const { page, world, errors } = await phone(browser); await signedIn(page, world);
  await page.getByRole('button', { name: /Playlist einfügen/ }).click();
  await page.getByLabel('Playlist-Links').fill(`https://open.spotify.com/intl-de/playlist/${PL.gute}?si=1\nspotify:playlist:${PL.gross}`);
  await btn(page, 'Playlist laden').click(); await expect(page.getByText(/152 Songs geladen/)).toBeVisible();
  // 20 + 130 neue, „Billie…“/„Bohemian…“ aus der zweiten Liste sind schon da
  await expect(page.getByText(/^150 Songs im Pool/)).toBeVisible();
  await expect(page.getByText(/2 nicht spielbar/)).toBeVisible();
  expect(world.count(/GET \/playlists\/b+\/items/)).toBe(3); expect(world.count(/\/tracks/)).toBe(0); expect(errors).toEqual([]);
});

test('Mischen: Ausgleich, Zeitraum und Ausschluss wirken in echten Runden', async ({ browser }) => {
  const { page, world } = await phone(browser); await signedIn(page, world);
  await page.getByRole('button', { name: /Playlist einfügen/ }).click();
  await page.getByLabel('Playlist-Links').fill(`${'https://open.spotify.com/playlist/'}${PL.gute} https://open.spotify.com/playlist/${PL.gross}`);
  await btn(page, 'Playlist laden').click(); await expect(page.getByText(/152 Songs geladen/)).toBeVisible();
  const draw = (balance, extra = {}) => page.evaluate(async ([balance, extra]) => {
    const st = await import('./js/state.js'), { drawNext, eligible } = await import('./js/pool.js'), { decadeOf } = await import('./js/text.js');
    const set = { ...st.activeSet(), ...extra }; const c = {}; const N = 300; let min = 9999, max = 0;
    for (let r = 0; r < N; r++) { const played = [], recent = []; for (let i = 0; i < (extra.from ? 6 : 10); i++) { const { track } = drawNext({ pool: eligible(set, st.tracksOf(set), (t) => t.albumYear), played, yearFor: (t) => t.albumYear, balance, recent }); const d = decadeOf(track.albumYear); if (played.includes(track.key)) throw new Error('doppelt'); played.push(track.key); recent.push(d); c[d] = (c[d] || 0) + 1; min = Math.min(min, track.albumYear); max = Math.max(max, track.albumYear); } }
    return { share: Object.fromEntries(Object.entries(c).map(([d, n]) => [d, n / N / 10])), min, max };
  }, [balance, extra]);
  const off = await draw(0); expect(off.share[2020]).toBeGreaterThan(0.82);
  const on = await draw(1); expect(on.share[2020]).toBeLessThan(0.45); expect(on.share[1980]).toBeGreaterThan(0.12);
  const span = await draw(0.6, { from: 1970, to: 2010 }); expect(span.min).toBeGreaterThanOrEqual(1970); expect(span.max).toBeLessThanOrEqual(2010);
});

test('Komplette Runde mit Punkten, Serie, Auswertung, Bestwert, Verlauf', async ({ browser }) => {
  test.setTimeout(100000);
  const { page, world, errors } = await ready(browser, { opts: { calm: true } }); await startRound(page);
  const seen = new Set(); let expectScore = 0, streak = 0;
  for (let i = 0; i < 10; i++) {
    await playing(page); await expect(page.locator('.count')).toContainText(`Song ${i + 1}`);
    const s = await state(page); expect(seen.has(s.cur.key)).toBe(false); seen.add(s.cur.key);
    // vor dem Aufdecken darf nichts verraten werden
    const song = songOf(s.cur.key); const text = await page.locator('#app').innerText(); expect(text).not.toContain(song[1]); expect(text).not.toContain(song[0].split(' - ')[0]);
    const off = [0, 1, 2, 0, 5, 0, 0, 0, 12, 0][i]; const year = song[3]; const now = new Date().getFullYear();
    await setYear(page, year + off > now ? year - off : year + off);
    await btn(page, 'Aufdecken').click(); await expect(page.locator('.bigyear')).toHaveText(String(year));
    await expect(page.locator('.res h2')).toContainText(song[0].slice(0, 6));
    await expect(page.locator('.diff')).toHaveText({ 0: 'Volltreffer!', 1: 'Nur 1 Jahr!', 2: 'Nur 2 Jahre!' }[off] || `${off} Jahre daneben`);
    const known = i !== 4 && i !== 8;
    await page.getByRole('group', { name: 'Künstler' }).getByRole('button', { name: known ? 'Gewusst' : 'Nicht gewusst', exact: true }).click();
    if (i === 0) await page.getByRole('group', { name: 'Titel' }).getByRole('button', { name: 'Gewusst', exact: true }).click();
    const base = (off === 0 ? 3 : off <= 2 ? 2 : off <= 5 ? 1 : 0) + (known ? 1 : 0) + (i === 0 ? 1 : 0);
    streak = base >= 3 ? streak + 1 : 0; expectScore += base + (streak >= 3 ? 1 : 0);
    await expect(page.locator('.score > b')).toHaveText(String(expectScore));
    if (i < 9) await btn(page, 'Nächster Song').click(); else await btn(page, 'Zur Auswertung').click();
  }
  await expect(page.locator('.total b')).toHaveText(String(expectScore)); await expect(page.getByText('Erster Bestwert für dieses Set!')).toBeVisible();
  await expect(page.getByText('Bester Song')).toBeVisible(); await expect(page.getByText('Schlechtestes Jahrzehnt')).toBeVisible();
  await btn(page, 'Zum Start').click(); await expect(page.getByText(`Bestwert mit diesem Set: ${expectScore} Punkte`)).toBeVisible();
  await btn(page, 'Verlauf').click(); await expect(page.locator('.row.song')).toHaveCount(10);
  await page.getByLabel('Verlauf durchsuchen').fill('gibtesnicht'); await expect(page.getByText('Nichts gefunden.')).toBeVisible(); await page.getByLabel('Verlauf durchsuchen').fill('');
  await expect(page.locator('a.row.song').first()).toHaveAttribute('href', /open\.spotify\.com\/track\//);
  // zweite Runde: die übrigen 10 Songs, keiner doppelt. Danach wird neu gemischt.
  await back(page); await startRound(page); const s2 = await state(page); expect(seen.has(s2.cur.key)).toBe(false);
  for (const k of s2.queue) expect(seen.has(k)).toBe(false);
  // der Player bekommt für jeden Song genau einen Startbefehl
  expect(world.count(/PUT \/me\/player\/play/)).toBe(11); expect(errors).toEqual([]);
});

test('Hilfen kosten Punkte und verraten das Richtige', async ({ browser }) => {
  const { page } = await ready(browser, { opts: { calm: true } }); await startRound(page);
  const song = songOf((await state(page)).cur.key);
  await page.getByRole('button', { name: /^Jahrzehnt −1/ }).click(); const d = Math.floor(song[3] / 10) * 10;
  await expect(page.locator('.hint.used').first()).toContainText(d >= 2000 ? `${d}er` : `${String(d).slice(2)}er`);
  await expect.poll(async () => Math.floor(Number(await page.locator('.year').textContent()) / 10) * 10).toBe(d);
  await page.getByRole('button', { name: /^Anfangsbuchstabe −1/ }).click();
  await expect(page.locator('.hint.used').nth(1)).toContainText(`${song[1].replace(/^(The|Die) /, '')[0].toUpperCase()} …`);
  await page.waitForTimeout(500); await setYear(page, song[3]); await btn(page, 'Aufdecken').click();
  await expect(page.locator('.pts')).toContainText('+3'); await expect(page.locator('.pts')).toContainText('−2'); await expect(page.locator('.score > b')).toHaveText('1');
});

test('Jahr korrigieren: beim Aufdecken, in der Liste, dauerhaft', async ({ browser }) => {
  const { page, world } = await phone(browser, 'pro', { calm: true }); world.odd = { missing: /Westerland/, early: /Hung Up/ }; await signedIn(page, world); await addPlaylist(page); await back(page);
  await startRound(page); const key = (await state(page)).cur.key; const song = songOf(key);
  await setYear(page, song[3]); await btn(page, 'Aufdecken').click(); const s0 = Number(await page.locator('.score > b').textContent());
  await page.locator('.fix').click(); await btn(page, 'Ein Jahr früher').click(); await btn(page, 'Dieses Jahr speichern').click();
  const y = Number(await page.locator('.bigyear').textContent()); await expect(page.locator('.fix')).toHaveText('Jahr korrigiert');
  expect(Number(await page.locator('.score > b').textContent())).toBeLessThan(s0 || 9);
  await page.reload(); await expect(page.locator('.bigyear')).toHaveText(String(y)); // übersteht den Neustart
  await btn(page, 'Runde beenden').click(); await btn(page, 'Später weiterspielen').click();
  await expect(page.getByText(/Jahre prüfen:/)).toBeHidden({ timeout: 40000 });
  await page.locator('.setcard').click(); await page.getByRole('button', { name: /Jahre prüfen/ }).click();
  const row = page.locator('.row.song', { hasText: 'Hung Up' }); await expect(row).toContainText('Quellen uneinig'); await row.getByRole('button', { name: /^2005/ }).last().click();
  await expect(row).toHaveCount(0); await expect(page.locator('.row.song', { hasText: 'Westerland' })).toHaveCount(1);
  const saved = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('zeitrille', 1); r.onsuccess = () => { const q = r.result.transaction('years').objectStore('years').get('hung up|madonna'); q.onsuccess = () => ok(q.result); }; }));
  expect(saved).toMatchObject({ year: 2005, manual: true });
  await page.getByRole('tab', { name: /Weicht ab/ }).click(); await expect(page.locator('.row.song', { hasText: 'Bohemian Rhapsody' })).toContainText('1975');
});

test('App-Wechsel mitten im Song: nichts geht verloren, Timer läuft nach Uhr', async ({ browser }) => {
  const { page, world, errors } = await ready(browser, { settings: { timer: 30 } }); await startRound(page);
  await setYear(page, 1987); await page.waitForTimeout(300); const a = await state(page);
  await hide(page); await page.waitForTimeout(700); await show(page); await playing(page);
  await expect(page.locator('.year')).toHaveText('1987'); expect((await state(page)).cur.key).toBe(a.cur.key); await expect(page.locator('.secs')).toHaveText(/^2\d$/);
  // iOS beendet die App ganz: Neustart landet an derselben Stelle, ohne den Song neu zu starten
  const starts = world.count(/PUT \/me\/player\/play/); await page.reload(); await playing(page);
  await expect(page.locator('.year')).toHaveText('1987'); expect((await state(page)).cur.key).toBe(a.cur.key); expect(world.count(/PUT \/me\/player\/play/)).toBe(starts);
  // 40 Sekunden in Spotify gewesen: Zeit ist um, Musik wird angehalten
  await hide(page); await page.evaluate(() => { const n = Date.now.bind(Date); Date.now = () => n() + 40000; }); await show(page);
  await expect(page.getByText('Zeit ist um')).toBeVisible(); await expect.poll(() => world.player.on).toBe(false);
  // In Spotify pausiert: App merkt es
  await page.locator('.disc').click(); await playing(page); await hide(page); world.player.pos = world.pos(); world.player.on = false; await show(page);
  await expect(page.locator('html[data-audio=paused]')).toHaveCount(1); expect(errors).toEqual([]);
});

test('Kein Gerät: Anleitung, dann automatisch weiter', async ({ browser }) => {
  const { page, world } = await ready(browser); world.asleep = true; await btn(page, 'Runde starten').click();
  await expect(page.getByRole('heading', { name: 'Spotify kurz öffnen, dann zurück' })).toBeVisible(); await expect(btn(page, 'Spotify öffnen')).toHaveAttribute('href', 'spotify://');
  await hide(page); await show(page); await expect(page.getByText(/Noch kein Gerät gefunden/)).toBeVisible({ timeout: 9000 });
  await hide(page); world.asleep = false; world.device.id = 'neue-id'; await show(page); await playing(page); await expect(page.getByRole('dialog')).toHaveCount(0);
  // Spotify sagt „ok“, spielt aber nicht: wird erkannt
  world.fail.silent = true; world.player.on = false; await btn(page, 'Später im Song').click(); await expect(page.getByRole('heading', { name: 'Spotify kurz öffnen, dann zurück' })).toBeVisible({ timeout: 9000 });
});

test('Fehler: Playlist nicht lesbar, Quote, offline, falscher Link', async ({ browser }) => {
  const { page, world } = await phone(browser); await signedIn(page, world); await page.getByRole('button', { name: /Playlist einfügen/ }).click();
  const load = async (text, title) => { await page.getByLabel('Playlist-Links').fill(text); await btn(page, 'Playlist laden').click(); await expect(page.getByRole('heading', { name: title })).toBeVisible(); await btn(page, 'Schließen').click(); await expect(page.getByRole('dialog')).toHaveCount(0); };
  const L = 'https://open.spotify.com/playlist/';
  await load(L + PL.redaktion, 'Playlist von Spotify selbst'); await load(L + PL.privat, 'Spotify erlaubt das nicht'); await load(L + PL.fehlt, 'Playlist nicht gefunden'); await load(L + PL.leer, 'Playlist ist leer');
  await load('https://open.spotify.com/album/5ABHKGoOzxkaa28ttQV9sE', 'Kein Playlist-Link'); await load('https://spotify.link/xyz', 'Kein Playlist-Link');
  world.fail.quota = true; await load(L + PL.gute, 'Spotify-Kontingent aufgebraucht'); expect(world.count(/GET \/playlists\/a/)).toBe(1); world.fail.quota = false;
  world.fail.rate = true; await load(L + PL.gute, 'Zu viele Anfragen'); world.fail.rate = false;
  world.fail.offline = true; await load(L + PL.gute, 'Keine Verbindung'); world.fail.offline = false;
  await page.getByLabel('Playlist-Links').fill(L + PL.gute); await btn(page, 'Playlist laden').click(); await expect(page.getByText(/20 Songs geladen/)).toBeVisible();
});

test('Fehler: Premium fehlt, Spotify antwortet nie, Laden abbrechen', async ({ browser }) => {
  const { page, world } = await phone(browser); await signedIn(page, world); await page.getByRole('button', { name: /Playlist einfügen/ }).click();
  await page.getByLabel('Playlist-Links').fill(`https://open.spotify.com/playlist/${PL.gute}`);
  world.fail.hang = /items/; await btn(page, 'Playlist laden').click(); await expect(btn(page, 'Abbrechen')).toBeVisible(); await btn(page, 'Abbrechen').click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await btn(page, 'Playlist laden').click(); await expect(page.getByRole('heading', { name: 'Spotify antwortet nicht' })).toBeVisible({ timeout: 15000 }); await btn(page, 'Verstanden').click();
  world.fail.hang = null; await btn(page, 'Playlist laden').click(); await page.getByText(/20 Songs geladen/).waitFor(); await back(page);
  world.fail.premium = true; await btn(page, 'Runde starten').click(); await expect(page.getByRole('heading', { name: 'Spotify Premium fehlt' })).toBeVisible();
  world.fail.premium = false; await btn(page, 'Nochmal versuchen').click(); await playing(page);
});

test('MusicBrainz fällt aus: Spiel geht trotzdem, Jahr ist als unsicher markiert', async ({ browser }) => {
  const { page, world } = await phone(browser, 'pro', { calm: true }); world.fail.mb = true; await signedIn(page, world); await addPlaylist(page); await back(page);
  await btn(page, 'Runde starten').click(); await playing(page); await btn(page, 'Aufdecken').click(); await expect(page.locator('.bigyear')).toHaveText(/^\d{4}$/); await expect(page.locator('.fix')).toHaveText(/unsicher/);
  await btn(page, 'Runde beenden').click(); await btn(page, 'Später weiterspielen').click(); await expect(page.getByText(/MusicBrainz ist überlastet/)).toBeVisible({ timeout: 25000 });
  world.fail.mb = false; await btn(page, 'Weiter prüfen').click(); await expect(page.getByText(/Jahre prüfen: [1-9]/)).toBeVisible({ timeout: 9000 });
});

test('Bedienung im Song: Nochmal, Später, Überspringen, Pause, zufällige Stelle', async ({ browser }) => {
  const { page, world } = await ready(browser, { settings: { start: 'random' } }); await startRound(page);
  const from = world.player.pos; expect(from).toBeGreaterThan(20000); await btn(page, 'Später im Song').click(); await expect.poll(() => world.player.pos).toBeGreaterThan(from + 25000); await playing(page);
  const later = world.player.pos; await page.waitForTimeout(400); await btn(page, 'Nochmal hören').click(); await expect.poll(() => Math.abs(world.player.pos - later) < 5 && world.player.on).toBe(true); await playing(page);
  await page.locator('.disc').click(); await expect.poll(() => world.player.on).toBe(false); await page.locator('.disc').click(); await expect.poll(() => world.player.on).toBe(true); await playing(page);
  const k = (await state(page)).cur.key; await btn(page, 'Überspringen').click(); await expect.poll(async () => (await state(page)).cur?.key !== k && !!(await state(page)).cur).toBe(true);
  await expect(page.locator('.count')).toContainText('Song 1'); await expect(page.locator('.score > b')).toHaveText('0'); await expect.poll(() => world.player.repeat).toBe('track');
});

test('Jahresrad: ziehen, schnippen, einrasten, Jahrzehnt antippen', async ({ browser }) => {
  const { page } = await ready(browser); await startRound(page); const y = page.locator('.year'); const r = await page.locator('.dial').boundingBox(); const y0 = Number(await y.textContent());
  await page.mouse.move(200, r.y + 30); await page.mouse.down(); for (let i = 1; i <= 21; i++) { await page.mouse.move(200 + i * 3, r.y + 30); await page.waitForTimeout(12); } await page.waitForTimeout(200); await page.mouse.up();
  await expect(y).toHaveText(String(y0 - 3)); // 63 px = 3 Jahre
  await page.mouse.move(300, r.y + 30); await page.mouse.down(); for (let i = 1; i <= 6; i++) { await page.mouse.move(300 - i * 22, r.y + 30); await page.waitForTimeout(8); } await page.mouse.up(); await page.waitForTimeout(1100);
  const flung = Number(await y.textContent()); expect(flung).toBeGreaterThan(y0 + 6);
  await btn(page, '70er').click(); await expect.poll(async () => Math.floor(Number(await y.textContent()) / 10)).toBe(197);
  await page.waitForTimeout(700); const pos = await page.evaluate(() => Number(document.querySelector('.yearbox').getAttribute('aria-valuenow'))); expect(Number.isInteger(pos)).toBe(true);
});

test('Mehrere Sets, Song ausschließen, Set löschen', async ({ browser }) => {
  const { page } = await ready(browser); await btn(page, 'Sets').click(); await btn(page, 'Neues Set').click();
  await page.getByLabel('Name des Sets').fill('Deutsch'); await btn(page, 'Anlegen').click(); await page.getByLabel('Playlist-Links').fill(`https://open.spotify.com/playlist/${PL.gute}`); await btn(page, 'Playlist laden').click(); await page.getByText(/20 Songs geladen/).waitFor();
  await page.getByRole('button', { name: /Songs ansehen/ }).click(); await page.getByLabel('Suchen').fill('nena'); await expect(page.locator('.row.song')).toHaveCount(1); await btn(page, 'Ausschließen').click(); await page.getByRole('tab', { name: /Raus/ }).click(); await page.getByLabel('Suchen').fill(''); await expect(page.locator('.row.song')).toContainText('99 Luftballons');
  await back(page); await expect(page.getByText(/^19 Songs im Pool/)).toBeVisible(); await back(page); await btn(page, 'Sets').click(); await expect(page.locator('.rowmain')).toHaveCount(2); await expect(page.locator('.rowmain', { hasText: 'Party' })).toContainText('20 Songs');
  await btn(page, 'Deutsch bearbeiten').click(); await btn(page, 'Set löschen').click(); await page.locator('.sheet').getByRole('button', { name: 'Set löschen' }).click(); expect((await idb(page, 'sets')).length).toBe(1);
});

test('Tastatur verdeckt kein Eingabefeld', async ({ browser }) => {
  const { page, world } = await phone(browser, 'pro');
  await page.addInitScript(() => { // iOS verkleinert nur den visualViewport, nicht das Fenster
    const vv = new EventTarget(); let h = 0, top = 0; Object.defineProperties(vv, { height: { get: () => innerHeight - h }, offsetTop: { get: () => top }, width: { get: () => innerWidth }, scale: { get: () => 1 } });
    Object.defineProperty(window, 'visualViewport', { get: () => vv }); window.__kb = (x, t = 0) => { h = x; top = t; vv.dispatchEvent(new Event('resize')); };
  });
  await signedIn(page, world); await addPlaylist(page);
  const seen = async (loc, kb = 336, top = 0) => { await loc.focus(); await page.evaluate(([k, t]) => window.__kb(k, t), [kb, top]); await page.waitForTimeout(400); const r = await loc.boundingBox(); expect(r.y).toBeGreaterThanOrEqual(top); expect(r.y + r.height).toBeLessThanOrEqual(852 - kb + top); await loc.blur(); await page.evaluate(() => window.__kb(0)); await page.waitForTimeout(200); };
  await seen(page.getByLabel('Playlist-Links')); await seen(page.getByLabel('Name des Sets')); await seen(page.getByLabel('Playlist-Links'), 336, 60);
  await back(page); await btn(page, 'Einstellungen').click(); await seen(page.getByLabel('Client ID')); await back(page);
  await btn(page, 'Sets').click(); await btn(page, 'Neues Set').click(); await seen(page.getByLabel('Name des Sets'));
  expect((await page.locator('#app').boundingBox()).height).toBe(852);
});

test('Offline startbar, Version sichtbar, alle Dateien im Cache', async ({ browser }) => {
  const own = await serve(4174); const { page } = await phone(browser, 'pro', { sw: true, setup: false }); await page.goto(URL0.replace('4173', '4174'));
  await page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).length)).toBeGreaterThan(18);
  const missing = await page.evaluate(async () => { const c = await caches.open((await caches.keys())[0]); const out = []; for (const e of performance.getEntriesByType('resource')) if (e.name.startsWith(location.origin) && !(await c.match(e.name, { ignoreSearch: true })) && !e.name.endsWith('sw.js')) out.push(e.name); return out; }); expect(missing).toEqual([]);
  own.closeAllConnections(); await new Promise((ok) => own.close(ok)); await page.reload(); // Server ist weg await expect(page.locator('.logo')).toHaveText('Zeitrille'); await expect(page.locator('.version')).toHaveText(/^Version \d+$/);
});
