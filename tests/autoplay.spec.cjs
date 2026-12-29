// Version 8: Nur Songs aus den Playlists der Runde. Spotifys Autoplay hängt fremde Songs an, vom selben Künstler und fast gleich lang.
const { test, expect, ALL, asV4, past, ready, begin, tap, round, current, running, store, home, addPlaylist, sure } = require('./base.cjs');
const LIST = '3cEYpjA9oz9GiPac4AsH4n', DE = 'https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01', away = (page) => page.evaluate(() => window.__app('hidden')), back = (page) => page.evaluate(() => window.__app('visible'));
const plays = (world) => world.count(/PUT \/me\/player\/play/), foreign = (world) => /^rAdio/.test(world.player.item?.id ?? '');
const go = async (page, world) => { await ready(page, world); world.autoplay = true; await begin(page); await running(page); await page.waitForTimeout(3200); return current(page); };
// Nichts Fremdes in Runde, Verlauf oder auf dem Bildschirm, und nie Spotifys „nächster Song“.
const clean = async (page, world) => {
  const known = new Set(ALL.map((t) => t.api.id)), r = await round(page); expect([...r.items, r.cur].filter(Boolean).every((i) => known.has(i.id))).toBe(true); expect((await store(page, 'history')).every((i) => known.has(i.id))).toBe(true);
  expect(await page.locator('body').innerText()).not.toContain('Radiohit'); expect(world.count(/player\/(next|previous|queue)/)).toBe(0);
};
const own = async (page, world, s) => { await expect.poll(() => world.player.item.id, { timeout: 12000 }).toBe(s.api.id); await expect.poll(() => world.player.is_playing).toBe(true); await running(page); expect((await current(page)).n, 'derselbe Song bleibt dran').toBe(s.n); await clean(page, world); };

test('Song zu Ende, Wiederholen an: Er läuft von vorn, kein Autoplay', async ({ page, world }) => { const s = await go(page, world); world.nearEnd(2500); await page.waitForTimeout(6000); expect(world.radio).toBe(0); await own(page, world, s); });
test('Song zu Ende, Wiederholen geht nicht: Die App hält rechtzeitig an', async ({ page, world }) => {
  await ready(page, world); world.autoplay = world.noRepeat = true; await begin(page); await running(page); await page.waitForTimeout(2500); const n = plays(world); await page.locator('.p-track').evaluate((e) => { const r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 1, clientX: r.left + r.width * 0.985, clientY: r.top + 5 }; e.setPointerCapture = () => {}; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); });
  await expect(page.locator('.status')).toHaveText('Song zu Ende', { timeout: 9000 }); expect(world.player.is_playing).toBe(false); await page.waitForTimeout(4000); expect(world.radio).toBe(0); expect(plays(world)).toBe(n); await clean(page, world);
});
test('App im Hintergrund, Wiederholen geht nicht: Es kommt derselbe Song noch einmal statt Autoplay', async ({ page, world }) => {
  await ready(page, world); world.autoplay = world.noRepeat = true; await begin(page); await running(page); await page.waitForTimeout(2500); const s = await current(page); await away(page); world.nearEnd(800); await page.waitForTimeout(3000); expect(world.progress()).toBeLessThan(5000); expect(world.radio).toBe(0); await back(page); await own(page, world, s);
});
test('Wiederholen wurde in Spotify ausgeschaltet: Die App schaltet es wieder ein', async ({ page, world }) => { await go(page, world); world.player.repeat_state = 'off'; await expect.poll(() => world.player.repeat_state, { timeout: 9000 }).toBe('track'); });
test('„Weiter“ auf dem Sperrbildschirm: derselbe Song, nichts Fremdes', async ({ page, world }) => { const s = await go(page, world); world.pressNext(); await page.waitForTimeout(6500); expect(world.radio).toBe(0); await own(page, world, s); });
test('Ein fremder Song läuft trotzdem: sofort startet wieder der eigene, an seiner Stelle', async ({ page, world }) => {
  const s = await go(page, world), n = plays(world), at = world.progress(); world.order = []; world.pressNext(); expect(foreign(world)).toBe(true); const t = Date.now(); await expect.poll(() => foreign(world), { timeout: 9000, intervals: [100] }).toBe(false); expect(Date.now() - t).toBeLessThan(7500);
  await own(page, world, s); expect(plays(world)).toBe(n + 1); expect(world.progress(), 'nicht von vorn').toBeGreaterThan(at - 1500); await tap(page, 'Aufdecken'); await expect(page.locator('.names h1')).toHaveText(s.api.name.replace(/ - .*/, '')); await clean(page, world);
});
test('Nach dem Aufdecken kommt Autoplay: Auch da läuft wieder der eigene Song, und „Weiter“ zieht aus dem Pool', async ({ page, world }) => {
  const s = await go(page, world); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); world.order = []; world.pressNext(); await own(page, world, s); world.order = []; world.pressNext(); await tap(page, 'Weiter'); await expect.poll(async () => (await round(page)).items.length).toBe(1); const next = await current(page); expect(next.n).not.toBe(s.n); await own(page, world, next);
});
test('App war weg, Autoplay hat übernommen: Beim Zurückkommen startet der eigene Song', async ({ page, world }) => { const s = await go(page, world); await away(page); world.order = []; world.pressNext(); await page.waitForTimeout(3200); await back(page); await own(page, world, s); });
test('App beendet und neu geöffnet, Autoplay läuft: Der eigene Song startet wieder', async ({ page, world }) => { const s = await go(page, world); world.order = []; world.pressNext(); await page.reload(); await page.locator('.play').waitFor(); await own(page, world, s); });
test('Gesperrter Song, Spotify spielt dafür einen ähnlichen: nie übernommen, schnell weiter zum nächsten', async ({ page, world }) => {
  await go(page, world); world.secret = true; ALL.forEach((t) => world.blocked.add(t.api.id)); await tap(page, 'Überspringen'); await page.waitForTimeout(300); const s = await current(page); world.blocked = new Set([s.api.id]); expect(foreign(world)).toBe(true);
  await expect(page.locator('#toast.on')).toContainText('Nicht abspielbar', { timeout: 9000 }); await expect.poll(async () => (await current(page)).n).not.toBe(s.n); const next = await current(page); await own(page, world, next); expect((await round(page)).items.some((i) => i.id === s.api.id && !i.skipped)).toBe(false);
});
test('Spotify drängelt immer wieder: nach drei Versuchen Musik aus und ein klarer Hinweis, danach geht es weiter', async ({ page, world }) => {
  test.setTimeout(60000); const s = await go(page, world), pest = setInterval(() => { if (world.player.is_playing && !foreign(world) && Date.now() - world.player.at > 2600) { world.order = []; world.pressNext(); } }, 200);
  await expect(page.locator('.errcard')).toContainText('Spotify spielt etwas anderes', { timeout: 40000 }); clearInterval(pest); await expect.poll(() => world.player.is_playing).toBe(false); await tap(page, 'Nochmal versuchen'); await own(page, world, s);
});
test('Zeitlimit vorbei und Spotify versteht nur einen Song je Startbefehl: Beides geht', async ({ page, world }) => {
  await ready(page, world); let many = 0; await page.route('**/me/player/play*', async (r) => { if (r.request().method() === 'PUT' && r.request().postDataJSON().uris.length > 1) { many++; return r.fulfill({ status: 400, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"error":{"status":400,"message":"Bad uris"}}' }); } return r.fallback(); });
  await begin(page); await running(page); expect(world.player.is_playing).toBe(true); await tap(page, 'Überspringen'); await page.waitForTimeout(1500); await running(page); expect(many, 'nur einmal probiert').toBe(1);
});

// ---- Playlists abgleichen ----
test('Song in Spotify aus der Playlist genommen: Die App merkt es und zieht ihn nicht mehr', async ({ page, world }) => {
  await ready(page, world); await expect(page.locator('.pickset')).toContainText('100 Songs'); world.lists[LIST].items = ALL.slice(0, 12).map((t) => t.api); await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => { const s = r.result.transaction('lists', 'readwrite').objectStore('lists'); s.getAll().onsuccess = (e) => { const l = e.target.result[0]; delete l.synced; delete l.snap; s.put(l).onsuccess = () => { r.result.close(); ok(); }; }; }; }));
  await page.reload(); await expect(page.locator('#toast.on')).toContainText('abgeglichen: 88 entfernt', { timeout: 9000 }); await expect(page.locator('.pickset')).toContainText('12 Songs'); const n = world.count(/items/); await page.reload(); await page.waitForTimeout(3500); expect(world.count(/items/), 'nicht ständig neu gelesen').toBe(n);
  await begin(page); const ok = new Set(ALL.slice(0, 12).map((t) => t.api.id)); for (let i = 0; i < 6; i++) { const s = await current(page); expect(ok.has(s.api.id)).toBe(true); await page.waitForTimeout(700); await tap(page, 'Überspringen'); await page.waitForTimeout(200); }
});
test('Mitten in der Runde eine Playlist in Spotify geändert: gilt nach der Rückkehr, der laufende Song bleibt', async ({ page, world }) => {
  const s = await go(page, world), old = () => page.evaluate(() => { const real = Date.now; Date.now = () => real() + 6 * 60000; }); await away(page); world.lists[LIST].items = ALL.filter((t) => t.n >= 90).map((t) => t.api); await old(); await back(page); await expect.poll(async () => (await store(page, 'lists'))[0].ids.length, { timeout: 9000 }).toBe(10); expect((await current(page)).n).toBe(s.n); await tap(page, 'Überspringen'); await expect.poll(async () => (await round(page)).items.length).toBe(1); expect((await current(page)).n).toBeGreaterThanOrEqual(90);
});

// ---- Woher kommt der Song? ----
test('Nach dem Aufdecken steht die Playlist da, bei mehreren alle, auch an der Schnur und im Verlauf', async ({ page, world }) => {
  sure(world); world.lists[LIST].items = ALL.filter((t) => t.land === 'DE' && t.n < 26).map((t) => t.api); await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, DE); await home(page); await begin(page); await current(page); await expect(page.locator('.from'), 'vorher nichts').toHaveCount(0);
  await tap(page, 'Aufdecken'); await expect(page.locator('.answer .from')).toHaveText('Aus Party für alle, Deutsch'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(900); await page.locator('.peg').first().tap(); await expect(page.locator('.sheet .from')).toHaveText('Aus Party für alle, Deutsch'); await tap(page, 'Schließen'); await page.locator('.scrim').waitFor({ state: 'detached' });
  await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await tap(page, 'Verlauf'); await expect(page.locator('.cell small')).toHaveText('Party für alle, Deutsch'); await expect(page.locator('.errcard')).toHaveCount(0); await page.locator('.cell').tap(); await expect(page.locator('.sheet .from')).toHaveText('Aus Party für alle, Deutsch');
});
test('Runde aus Version 4: Die Playlist steht auch bei den alten Karten', async ({ page, world }) => {
  await ready(page, world); await begin(page); await current(page); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await tap(page, 'Weiter'); await expect.poll(async () => (await round(page)).items.length).toBe(1); await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await page.locator('.home').waitFor(); await page.waitForTimeout(300); await asV4(page);
  await page.evaluate(() => { const r = JSON.parse(localStorage['jahrgang.round']); r.items.forEach((i) => { delete i.in; }); localStorage['jahrgang.round'] = JSON.stringify(r); }); await page.reload(); await page.locator('.play').waitFor(); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(900); await expect(page.locator('.peg')).toHaveCount(2); await page.locator('.peg').first().tap(); await expect(page.locator('.sheet .from')).toHaveText('Aus Party für alle');
});
test('Fremde Songs von früher: im Verlauf markiert, zählen nicht in der Statistik, und lassen sich entfernen', async ({ page, world }) => {
  await ready(page, world); const fake = (n) => ({ ...ALL[n], api: { ...ALL[n].api, id: `fRemd${n}`, name: `Nie gehört ${n}` } }); await past(page, [{ ago: 2, songs: [[ALL[0], 0], [ALL[1], 1], [fake(2), 0]] }, { ago: 1, songs: [[ALL[4], 9], [fake(5), 0]] }]);
  await tap(page, 'Statistik'); await expect(page.locator('.stats .fact', { hasText: /Songs$/ }).first().locator('b')).toHaveText('3'); await expect(page.locator('.oddnote')).toContainText('2 gespielte Songs stehen in keiner eurer Playlists'); await tap(page, 'Im Verlauf ansehen');
  await expect(page.locator('.errcard.odd')).toContainText('2 Songs stehen in keiner'); await expect(page.locator('.cell')).toHaveCount(5); await expect(page.locator('.cell small.odd')).toHaveCount(2); await tap(page, 'Nur diese zeigen'); await expect(page.locator('.cell')).toHaveCount(2); await page.locator('.cell').first().tap(); await expect(page.locator('.sheet .from')).toHaveText('Steht in keiner eurer Playlists'); await tap(page, 'Schließen'); await page.locator('.scrim').waitFor({ state: 'detached' });
  await tap(page, 'Entfernen'); await tap(page, 'Abbrechen'); await page.locator('.scrim').waitFor({ state: 'detached' }); expect(await store(page, 'history')).toHaveLength(5); await tap(page, 'Entfernen'); await tap(page, 'Endgültig entfernen'); await expect(page.locator('.cell')).toHaveCount(3); await expect(page.locator('.errcard')).toHaveCount(0); expect((await store(page, 'history')).map((e) => e.title).join()).not.toContain('Nie gehört');
});
test('Playlist aus der App entfernt: Ihre Songs gelten nicht als fremd und zählen weiter', async ({ page, world }) => {
  await ready(page, world); await begin(page); await current(page); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden'); await tap(page, 'Beenden und zurückblicken'); await tap(page, 'Zur Startseite'); await tap(page, 'Playlists'); await addPlaylist(page, DE); await tap(page, 'Party für alle bearbeiten'); await tap(page, 'Aus der App entfernen'); await tap(page, 'Entfernen'); await page.locator('.scrim').waitFor({ state: 'detached' }); await home(page);
  const s = (await store(page, 'history'))[0], german = ALL.some((t) => t.api.id === s.id && t.land === 'DE' && t.n < 26); await tap(page, 'Verlauf'); await expect(page.locator('.cell small')).toHaveText('Party für alle'); await expect(page.locator('.errcard')).toHaveCount(0); await page.locator('.cell').tap(); await expect(page.locator('.sheet .from')).toHaveText(german ? 'Aus Party für alle' : 'Aus Party für alle (nicht mehr in der App)');
});
test('Einstellungen: Tipp zum Autoplay', async ({ page, world }) => { await ready(page, world); await tap(page, 'Einstellungen'); await expect(page.locator('.notes')).toContainText('Tipp: Autoplay in Spotify ausschalten'); });
