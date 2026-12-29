// Echtes Spotify verhält sich anders als bestellt: andere Ausgabe desselben Songs (Relinking), gesperrte Songs, alte Antworten, gerade erst aufgewacht.
const { test, expect, ALL, begin, ready, tap, round, current, running, store, home } = require('./base.cjs');
const LIST = '3cEYpjA9oz9GiPac4AsH4n', away = (page) => page.evaluate(() => window.__app('hidden')), back = (page) => page.evaluate(() => window.__app('visible'));
const seconds = (page) => page.evaluate(() => { const [m, s] = document.querySelector('.p-time').textContent.split(':'); return +m * 60 + +s; });
const go = async (page) => { await tap(page, 'Runde starten'); await tap(page, 'Verstanden, los'); };
// Merkt sich jede Statuszeile und jede Meldung, auch wenn sie nur kurz da war.
const watch = (page) => page.evaluate(() => { window.said = []; new MutationObserver(() => { for (const q of ['.status', '#toast.on', '.errcard strong']) { const t = document.querySelector(q)?.textContent; if (t && !window.said.includes(t)) window.said.push(t); } }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true }); });
const said = (page) => page.evaluate(() => window.said.join(' | '));
// Die Playlist ist schon in der App. Danach spielt Spotify von jedem Song eine andere Ausgabe.
const relinkAll = (world, change) => ALL.forEach((t) => world.relink(t, change(t)));
const plays = (world) => world.count(/PUT \/me\/player\/play/);

for (const [name, change, setup] of [
  ['andere Nummer, anderer Zusatz im Titel', (t) => ({ name: `${t.api.name.replace(/ - .*/, '')} - 1999 Digital Remaster` })],
  ['andere Nummer und anderer Titel, nur die ISRC ist gleich', (t) => ({ name: `Ausgabe ${t.n}`, artists: [{ name: 'Verschiedene' }] })],
  ['nur die Ursprungsnummer (linked_from) verrät es', (t) => ({ name: `Ausgabe ${t.n}`, artists: [{ name: 'Verschiedene' }], external_ids: {} }), (w) => { w.linkedFrom = true; }],
  ['alles anders: Spotify wird nach dem Song gefragt', (t) => ({ name: `Ausgabe ${t.n}`, artists: [{ name: 'Verschiedene' }], external_ids: { isrc: `XXYY1${String(t.n).padStart(7, '0')}` } })],
]) test(`Relinking, ${name}: Der Song läuft weiter`, async ({ page, world }) => {
  await ready(page, world); relinkAll(world, change); setup?.(world); await go(page); await watch(page); const s = await current(page);
  await page.waitForTimeout(5200); await running(page); expect(world.player.item.id).toBe(world.twins[s.api.id].id);
  const a = await seconds(page); await page.waitForTimeout(6500); expect(await seconds(page), 'die Zeit läuft weiter').toBeGreaterThan(a + 4); expect(Math.abs(world.progress() / 1000 - await seconds(page))).toBeLessThan(2);
  expect(await said(page)).not.toMatch(/etwas anderes|Nicht abspielbar|Pause/); expect(plays(world), 'nur einmal gestartet').toBe(1); expect((await current(page)).n).toBe(s.n);
  // App-Wechsel: Die Ausgabe wird auch danach erkannt.
  await away(page); await back(page); await page.waitForTimeout(900); await running(page); await tap(page, 'Aufdecken'); await expect(page.locator('.names h1')).toBeVisible();
});
test('Relinking: Die gemerkte Nummer überlebt ein Neuladen mitten im Song', async ({ page, world }) => {
  await ready(page, world); relinkAll(world, (t) => ({ name: `Ausgabe ${t.n}`, artists: [{ name: 'Verschiedene' }], external_ids: {} })); await go(page); await running(page); await page.waitForTimeout(3500); await running(page); await page.reload();
  await page.locator('.play.playing').waitFor(); await watch(page); await page.waitForTimeout(3000); await running(page); expect(await said(page)).not.toContain('etwas anderes'); expect(world.count(/GET \/tracks/), 'nur einmal gefragt').toBe(1);
});
test('Alte Antwort: Spotify meldet noch den Song davor, die App wartet einfach', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); await page.waitForTimeout(2500); await watch(page); world.stale = 4000; const n = plays(world); await tap(page, 'Überspringen'); await page.waitForTimeout(6500);
  await running(page); expect(plays(world), 'kein zweiter Start').toBe(n + 1); expect(await said(page)).not.toContain('etwas anderes'); expect(world.player.item.id).toBe((await current(page)).api.id); expect(Math.abs(world.progress() / 1000 - await seconds(page))).toBeLessThan(2);
});
test('Etwas anderes in Spotify, während ihr Pause habt: Das bleibt in Ruhe, und kommt der Song zurück, läuft es von selbst weiter', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); const s = await current(page); await page.waitForTimeout(2500); await tap(page, 'Pause'); await expect.poll(() => world.player.is_playing).toBe(false); await page.waitForTimeout(1300); const n = plays(world); await away(page); Object.assign(world.player, { item: ALL.find((t) => t.n !== s.n && t.api.name !== s.api.name).api, is_playing: true, at: Date.now() }); await page.waitForTimeout(1500); await back(page);
  await expect(page.locator('.status')).toContainText('etwas anderes', { timeout: 9000 }); expect(plays(world)).toBe(n); world.player.item = s.api; await expect(page.locator('.play.playing')).toBeVisible({ timeout: 9000 }); await running(page);
});

test('Gesperrte Songs beim Hinzufügen: fallen gleich raus, und die App sagt es', async ({ page, world }) => {
  ALL.slice(0, 7).forEach((t) => world.blocked.add(t.api.id)); await ready(page, world); await expect(page.locator('.pickset')).toContainText('93 Songs'); await tap(page, 'Playlists'); await tap(page, 'Party für alle bearbeiten'); await expect(page.locator('.sheet')).toContainText('93 Songs, 7 hier nicht abspielbar');
});
test('Gesperrte Songs in einer Playlist von früher: leise nachgesehen, ausgelassen, und später wieder dabei', async ({ page, world }) => {
  await ready(page, world); await expect(page.locator('.pickset')).toContainText('100 Songs'); ALL.slice(0, 7).forEach((t) => world.blocked.add(t.api.id));
  const old = () => page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => { const s = r.result.transaction('lists', 'readwrite').objectStore('lists'); s.getAll().onsuccess = (e) => { const l = e.target.result[0]; delete l.checked; s.put(l).onsuccess = () => { r.result.close(); ok(); }; }; }; }));
  await old(); await page.reload(); await expect(page.locator('#toast.on')).toContainText('7 Songs spielt Spotify hier nicht ab', { timeout: 9000 }); await expect(page.locator('.pickset'), 'Zahl stimmt sofort').toContainText('93 Songs');
  const asked = world.count(/items/); await page.reload(); await page.waitForTimeout(3500); expect(world.count(/items/), 'höchstens einmal pro Woche').toBe(asked);
  world.blocked.clear(); await old(); await page.reload(); await expect(page.locator('.pickset')).toContainText('100 Songs', { timeout: 9000 });
});
test('Gesperrter Song erst beim Abspielen bemerkt: still weiter, kleiner Hinweis, er zählt nicht', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); await page.waitForTimeout(2200); await watch(page);
  const list = world.lists[LIST].items; list.forEach((t) => world.blocked.add(t.id)); await tap(page, 'Überspringen'); const s = await current(page), t0 = Date.now(); world.blocked = new Set([s.api.id]);
  await expect(page.locator('#toast.on')).toContainText('Nicht abspielbar, übersprungen', { timeout: 6000 }); expect(Date.now() - t0, 'schnell weiter').toBeLessThan(5000); await expect.poll(async () => (await current(page)).n).not.toBe(s.n);
  await page.locator('.play.playing').waitFor(); await running(page); await expect(page.locator('.count')).toHaveText('1 von 10'); await expect(page.locator('.notice')).toBeHidden(); expect((await round(page)).items.some((i) => i.id === s.api.id), 'nicht im Rückblick').toBe(false);
  expect((await store(page, 'lists'))[0].off).toEqual([s.api.id]); expect((await store(page, 'history')).some((i) => i.id === s.api.id)).toBe(false);
});
test('Gar nichts läuft: nach drei Songs eine klare Meldung statt endlosem Springen', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); await page.waitForTimeout(2200); ALL.forEach((t) => world.blocked.add(t.api.id)); await tap(page, 'Überspringen');
  await expect(page.locator('.errcard')).toContainText('Song nicht verfügbar', { timeout: 20000 }); const n = plays(world); await page.waitForTimeout(3500); expect(plays(world), 'es wird nicht weiter probiert').toBe(n);
  world.blocked.clear(); await page.locator('.errcard button').tap(); await page.locator('.play.playing').waitFor(); await running(page); await expect(page.locator('.notice')).toBeHidden();
});
test('Ohne Auskunft und immer ein anderer Song: ein zweiter Versuch, dann geht es ohne ihn weiter', async ({ page, world }) => {
  test.setTimeout(60000); await ready(page, world); await begin(page); await running(page); await page.waitForTimeout(2200); world.secret = true; await watch(page);
  ALL.forEach((t) => world.relink(t, { name: 'Etwas ganz anderes', artists: [{ name: 'Niemand' }], external_ids: {}, duration_ms: 90000 })); const n = plays(world); await tap(page, 'Überspringen'); const s = await current(page); await page.waitForTimeout(3000); world.twins = { [s.api.id]: world.twins[s.api.id] };
  await expect(page.locator('#toast.on')).toContainText('Nicht abspielbar', { timeout: 20000 }); expect(plays(world)).toBeGreaterThanOrEqual(n + 2); await page.locator('.play.playing').waitFor(); await running(page); expect(await said(page)).not.toContain('etwas anderes');
});
test('Spotify versteht die Länderangabe nicht: Playlist wird trotzdem gelesen', async ({ page, world }) => { world.noMarket = true; await ready(page, world); await expect(page.locator('.pickset')).toContainText('100 Songs'); });
test('Herz: Liegt der Song in „Music“ unter einer anderen Nummer, ist es gefüllt, und Entfernen trifft den richtigen', async ({ page, world }) => {
  world.lists['7nEUzzzzzzzzzzzzzzzzz0'] = { name: 'Music', owner: 'ich', items: ALL.map((t) => ({ ...t.api, id: `mM${t.api.id.slice(2)}`, uri: `spotify:track:mM${t.api.id.slice(2)}` })) }; world.grant = 'playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-modify-private playlist-modify-public';
  await ready(page, world); await begin(page); const s = await current(page); await tap(page, 'Aufdecken'); await expect(page.locator('.heart')).toHaveClass(/on/, { timeout: 8000 }); await tap(page, 'Aus „Music“ entfernen'); await expect(page.locator('.heart')).not.toHaveClass(/on/); await expect.poll(() => world.lists['7nEUzzzzzzzzzzzzzzzzz0'].items.length).toBe(99); expect(world.lists['7nEUzzzzzzzzzzzzzzzzz0'].items.some((t) => t.id === `mM${s.api.id.slice(2)}`)).toBe(false);
});

// ---- Spotify war ganz geschlossen ----
test('Spotify wacht gerade erst auf: zweiter Versuch von selbst, keine Meldung', async ({ page, world }) => {
  await ready(page, world); const d = world.devices; world.devices = []; await tap(page, 'Runde starten'); await watch(page); await tap(page, 'Verstanden, los'); setTimeout(() => { world.devices = d; }, 1300);
  await page.locator('.play.playing').waitFor(); await expect.poll(() => world.player.is_playing).toBe(true); await running(page); expect(await said(page)).not.toMatch(/Spotify kurz öffnen|Problem|gesucht/);
});
for (const [name, fail] of [['Serverfehler', { status: 502, message: 'Bad gateway', times: 5 }], ['Nein, obwohl das Gerät da ist', { status: 403, message: 'Player command failed: Restriction violated', reason: 'UNKNOWN', times: 3 }], ['kurz keine Verbindung', { abort: true, times: 1 }]])
  test(`Zurück aus Spotify, erste Befehle scheitern (${name}): läuft von selbst, ohne Meldung`, async ({ page, world }) => {
    await ready(page, world); const d = world.devices; world.devices = []; await go(page); await expect(page.getByText('Spotify kurz öffnen, dann zurück')).toBeVisible(); await away(page); world.devices = d; world.fail['PUT /me/player/play'] = fail; await watch(page); await page.waitForTimeout(300); await back(page);
    await expect(page.locator('.notice')).toBeHidden({ timeout: 4000 }); await expect.poll(() => world.player.is_playing, { timeout: 15000 }).toBe(true); await running(page); expect(await said(page)).not.toMatch(/Problem|Nicht abspielbar|nicht verfügbar|Keine Verbindung/); await expect(page.locator('.notice')).toBeHidden();
  });
test('Split View: Spotify wird daneben geöffnet, ohne App-Wechsel geht es von selbst weiter', async ({ page, world }) => {
  await ready(page, world); const d = world.devices; world.devices = []; await go(page); await expect(page.getByText('Spotify kurz öffnen, dann zurück')).toBeVisible(); world.devices = d; await expect(page.locator('.notice')).toBeHidden({ timeout: 8000 }); await expect.poll(() => world.player.is_playing).toBe(true);
});
test('Meldung offen und Runde verlassen: Es wird nicht weiter gesucht', async ({ page, world }) => {
  await ready(page, world); world.devices = []; await go(page); await expect(page.getByText('Spotify kurz öffnen, dann zurück')).toBeVisible(); await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await page.waitForTimeout(500); const n = world.count(/devices/); await page.waitForTimeout(4000); expect(world.count(/devices/)).toBe(n);
});
