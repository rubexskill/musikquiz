const { test, expect, ALL, LINK, track, signIn, addPlaylist, home, begin, ready, tap, store, allYears, current } = require('./base.cjs');
const bars = (page) => page.locator('.bar-d').evaluateAll((l) => l.map((e) => +e.style.getPropertyValue('--h')));

test('Playlist über 100 Songs: neuer Endpunkt /items, seitenweise, Unbrauchbares fällt raus', async ({ page, world }) => {
  const extra = Array.from({ length: 145 }, (_, i) => track(['Extra ' + i, 'Gruppe ' + i, 1990, 1990, 'DE'], 100 + i));
  world.lists.lang12345678901234567890 = { name: 'Lang', owner: 'freund', items: [...extra.map((t) => t.api), null, { ...extra[0].api, id: 'pod', type: 'episode' }, { ...extra[1].api, id: null, is_local: true }, extra[2].api] };
  await signIn(page); await addPlaylist(page, 'https://open.spotify.com/playlist/lang12345678901234567890?si=x');
  await expect(page.locator('.ok')).toContainText('Lang: 146 Songs'); await home(page); await expect(page.locator('.pickset')).toContainText('145 Songs');
  expect(world.count(/GET \/playlists\/\w+\/items\?/)).toBe(2); expect(world.count(/\/tracks/)).toBe(0); expect(world.calls.find((c) => /items/.test(c))).toMatch(/limit=100/);
});
test('Mehrere Links auf einmal, Doppelte per ISRC und per Titel entfernt', async ({ page, world }) => {
  const a = ALL.slice(0, 10).map((t) => t.api), same = { ...a[0], id: 'andere0', name: 'Ganz anderer Name' }, remaster = { ...a[1], id: 'andere1', name: `${a[1].name} - 2015 Remaster`, external_ids: { isrc: 'USXX11500001' } };
  world.lists.aaaaaaaaaaaaaaaaaaaaaa = { name: 'A', owner: 'ich', items: a }; world.lists.bbbbbbbbbbbbbbbbbbbbbb = { name: 'B', owner: 'ich', items: [same, remaster, ALL[10].api] };
  await signIn(page); await addPlaylist(page, 'https://open.spotify.com/playlist/aaaaaaaaaaaaaaaaaaaaaa?si=1 https://open.spotify.com/intl-de/playlist/bbbbbbbbbbbbbbbbbbbbbb');
  await expect(page.locator('.ok')).toHaveCount(2); await home(page); await expect(page.locator('.pickset')).toContainText('11 Songs');
});
test('Fehler beim Einfügen sind verständlich, und danach geht es weiter', async ({ page, world }) => {
  world.lists['37i9dQZF1DXcBWIGoYBM5M'] = { name: 'Today’s Top Hits', owner: 'spotify', items: [] };
  world.lists.leerleerleerleerleerle = { name: 'Leer', owner: 'ich', items: [] };
  await signIn(page); await tap(page, 'Playlist hinzufügen');
  const box = page.getByLabel('Playlist-Links'), tryLink = async (l, text) => { await box.fill(l); await tap(page, 'Hinzufügen'); await expect(page.locator('.errcard')).toContainText(text); };
  await tryLink('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=1', 'Diese Playlist gehört Spotify');
  await tryLink('https://open.spotify.com/playlist/gibtesnichtgibtesnicht', 'Playlist nicht lesbar');
  await tryLink('https://open.spotify.com/album/123', 'kein Playlist-Link'); await tryLink('https://spotify.link/abc', 'Kurzlink'); await tryLink('spotify:playlist:leerleerleerleerleerle', 'Keine Songs gefunden');
  world.fail['GET /playlists'] = { status: 429, reason: 'QUOTA_EXCEEDED', message: 'quota', retry: 7200, times: 1 };
  await tryLink(LINK, 'Spotify-Limit erreicht'); await expect(page.locator('.errcard')).toContainText(/ab \d\d:\d\d Uhr/);
  const before = world.calls.length; await tap(page, 'Nochmal versuchen'); await expect(page.locator('.errcard')).toContainText('Spotify-Limit erreicht'); expect(world.calls.length, 'kein sinnloses Weiterfragen').toBe(before);
  await page.evaluate(() => localStorage.removeItem('jahrgang.blocked')); await page.reload(); await page.getByRole('button', { name: 'Playlist hinzufügen' }).waitFor(); world.fail = {}; await addPlaylist(page); await expect(page.locator('.ok')).toContainText('100 Songs');
});
test('Kurze Bremse (429 mit Retry-After) wird von selbst überbrückt', async ({ page, world }) => {
  world.fail['GET /playlists/.*/items'] = { status: 429, message: 'rate', retry: 1, times: 2 }; await signIn(page); await addPlaylist(page); await expect(page.locator('.ok')).toContainText('100 Songs'); expect(world.count(/items/)).toBe(3);
});
test('Spotify hängt: Ladeanzeige endet mit Ausweg', async ({ page, world }) => {
  test.setTimeout(60000);
  await signIn(page); world.fail['GET /playlists'] = { hang: true, times: 1 }; await tap(page, 'Playlist hinzufügen'); await page.getByLabel('Playlist-Links').fill(LINK); await tap(page, 'Hinzufügen');
  await expect(page.locator('.loading')).toBeVisible(); await expect(page.getByText('Spotify antwortet nicht')).toBeVisible({ timeout: 15000 }); await tap(page, 'Nochmal versuchen'); await expect(page.locator('.ok')).toContainText('100 Songs');
});
test('Ausgleich, Zeitraum und Song ausschließen wirken und bleiben gespeichert', async ({ page, world }) => {
  test.setTimeout(80000); await ready(page, world); await allYears(page); await tap(page, 'Set anpassen');
  const balance = page.getByLabel('Jahrzehnte ausgleichen'), set = (loc, v) => loc.evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
  expect(new Set((await bars(page)).filter(Boolean)).size, 'alle Balken gleich hoch').toBe(1);
  await set(balance, 0); const raw = await bars(page); expect(raw.at(-1)).toBe(1); expect(raw[1]).toBeLessThan(0.1);
  await set(balance, 100); await set(page.getByLabel('Von Jahr'), 1970); await set(page.getByLabel('Bis Jahr'), 2010); await expect(page.locator('.mix')).toContainText('1970 bis 2010');
  const inside = ALL.filter((t) => t.orig >= 1970 && t.orig <= 2010).length; await expect(page.locator('.mix')).toContainText(`${inside} Songs`);
  await page.getByText('Songs ansehen').tap(); await page.getByLabel('Suchen').fill('dancing'); await expect(page.locator('.list li')).toHaveCount(1); await tap(page, 'Ausschließen'); await expect(page.getByRole('button', { name: 'Wieder dabei' })).toBeVisible();
  await page.reload(); await tap(page, 'Set anpassen'); await expect(page.locator('.mix')).toContainText(`${inside - 1} Songs`); await expect(page.getByText('1 ausgeschlossen')).toBeVisible();
});
test('Mehrere Sets: anlegen, umbenennen, wechseln, löschen', async ({ page, world }) => {
  await ready(page, world); await page.locator('.pickset').tap(); await tap(page, 'Neues Set');
  const name = page.getByLabel('Name des Sets'); await expect(name).toHaveValue('Party'); await name.fill('Deutsch'); await name.press('Enter');
  world.lists.dddddddddddddddddddddd = { name: 'NDW', owner: 'ich', items: ALL.slice(10, 16).map((t) => t.api) }; await page.getByLabel('Playlist-Links').fill('spotify:playlist:dddddddddddddddddddddd'); await tap(page, 'Hinzufügen'); await page.locator('.ok').waitFor();
  await home(page); await expect(page.locator('.pickset')).toContainText(/Deutsch.*6 Songs/); await page.reload(); await page.locator('.pickset').tap(); await page.getByRole('button', { name: /^Unsere Songs 100/ }).tap(); await expect(page.locator('.pickset')).toContainText(/Unsere Songs.*100 Songs/);
  await page.locator('.pickset').tap(); await tap(page, 'Deutsch bearbeiten'); await tap(page, 'Set löschen'); await tap(page, 'Löschen'); await page.locator('.pickset').tap(); await expect(page.locator('.sheet .list li')).toHaveCount(1); expect(await store(page, 'sets')).toHaveLength(1);
});
