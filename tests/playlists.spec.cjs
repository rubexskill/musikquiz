const { test, expect, ALL, LINK, track, signIn, addPlaylist, home, ready, tap, store, allYears } = require('./base.cjs');
const bars = (page) => page.locator('.bar-d').evaluateAll((l) => l.map((e) => +e.style.getPropertyValue('--h')));

test('Playlist über 100 Songs: neuer Endpunkt /items, seitenweise, Unbrauchbares fällt raus', async ({ page, world }) => {
  const extra = Array.from({ length: 145 }, (_, i) => track(['Extra ' + i, 'Gruppe ' + i, 1990, 1990, 'DE'], 100 + i));
  world.lists.lang12345678901234567890 = { name: 'Lang', owner: 'freund', items: [...extra.map((t) => t.api), null, { ...extra[0].api, id: 'pod', type: 'episode' }, { ...extra[1].api, id: null, is_local: true }, extra[2].api] };
  await signIn(page); await addPlaylist(page, 'https://open.spotify.com/playlist/lang12345678901234567890?si=x');
  await expect(page.locator('.pls')).toContainText(/Lang\s*14[56] Songs/); await home(page); await expect(page.locator('.pickset')).toContainText('145 Songs');
  expect(world.count(/GET \/playlists\/\w+\/items\?/)).toBe(2); expect(world.count(/\/tracks/)).toBe(0); expect(world.calls.find((c) => /items/.test(c))).toMatch(/limit=100/);
});
test('Mehrere Links auf einmal, Doppelte per ISRC und per Titel entfernt', async ({ page, world }) => {
  const a = ALL.slice(0, 10).map((t) => t.api), same = { ...a[0], id: 'andere0', name: 'Ganz anderer Name' }, remaster = { ...a[1], id: 'andere1', name: `${a[1].name} - 2015 Remaster`, external_ids: { isrc: 'USXX11500001' } };
  world.lists.aaaaaaaaaaaaaaaaaaaaaa = { name: 'A', owner: 'ich', items: a }; world.lists.bbbbbbbbbbbbbbbbbbbbbb = { name: 'B', owner: 'ich', items: [same, remaster, ALL[10].api] };
  await signIn(page); await addPlaylist(page, 'https://open.spotify.com/playlist/aaaaaaaaaaaaaaaaaaaaaa?si=1 https://open.spotify.com/intl-de/playlist/bbbbbbbbbbbbbbbbbbbbbb');
  await expect(page.locator('.pls li')).toHaveCount(2); await home(page); await expect(page.locator('.pickset')).toContainText('11 Songs');
});
test('Fehler beim Einfügen sind verständlich, und danach geht es weiter', async ({ page, world }) => {
  world.lists['37i9dQZF1DXcBWIGoYBM5M'] = { name: 'Today’s Top Hits', owner: 'spotify', items: [] };
  world.lists.leerleerleerleerleerle = { name: 'Leer', owner: 'ich', items: [] };
  await signIn(page); await tap(page, 'Playlist hinzufügen'); await page.getByLabel('Playlist-Links').waitFor();
  const box = page.getByLabel('Playlist-Links'), tryLink = async (l, text) => { await box.fill(l); await tap(page, 'Hinzufügen'); await expect(page.locator('.errcard')).toContainText(text); };
  await tryLink('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=1', 'Diese Playlist gehört Spotify');
  await tryLink('https://open.spotify.com/playlist/gibtesnichtgibtesnicht', 'Playlist nicht lesbar');
  await tryLink('https://open.spotify.com/album/123', 'kein Playlist-Link'); await tryLink('https://spotify.link/abc', 'Kurzlink'); await tryLink('spotify:playlist:leerleerleerleerleerle', 'Keine Songs gefunden');
  world.fail['GET /playlists'] = { status: 429, reason: 'QUOTA_EXCEEDED', message: 'quota', retry: 7200, times: 1 };
  await tryLink(LINK, 'Spotify-Limit erreicht'); await expect(page.locator('.errcard')).toContainText(/ab \d\d:\d\d Uhr/);
  const before = world.calls.length; await tap(page, 'Nochmal versuchen'); await expect(page.locator('.errcard')).toContainText('Spotify-Limit erreicht'); expect(world.calls.length, 'kein sinnloses Weiterfragen').toBe(before);
  await page.evaluate(() => localStorage.removeItem('jahrgang.blocked')); await page.reload(); await page.getByRole('button', { name: 'Playlist hinzufügen' }).waitFor(); world.fail = {}; await addPlaylist(page); await expect(page.locator('.pls')).toContainText('100 Songs');
});
test('Kurze Bremse (429 mit Retry-After) wird von selbst überbrückt', async ({ page, world }) => {
  world.fail['GET /playlists/.*/items'] = { status: 429, message: 'rate', retry: 1, times: 2 }; await signIn(page); await addPlaylist(page); await expect(page.locator('.pls')).toContainText('100 Songs'); expect(world.count(/items/)).toBe(3);
});
test('Spotify hängt: Ladeanzeige endet mit Ausweg', async ({ page, world }) => {
  test.setTimeout(60000);
  await signIn(page); world.fail['GET /playlists'] = { hang: true, times: 1 }; await tap(page, 'Playlist hinzufügen'); await page.getByLabel('Playlist-Links').fill(LINK); await tap(page, 'Hinzufügen');
  await expect(page.locator('.loading')).toBeVisible(); await expect(page.getByText('Spotify antwortet nicht')).toBeVisible({ timeout: 15000 }); await tap(page, 'Nochmal versuchen'); await expect(page.locator('.ok')).toContainText('100 Songs');
});
test('Ausgleich, Zeitraum und Song ausschließen wirken und bleiben gespeichert', async ({ page, world }) => {
  test.setTimeout(80000); await ready(page, world); await allYears(page); await tap(page, 'Playlists');
  const balance = page.getByLabel('Jahrzehnte ausgleichen'), set = (loc, v) => loc.evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
  expect(new Set((await bars(page)).filter(Boolean)).size, 'alle Balken gleich hoch').toBe(1);
  await set(balance, 0); const raw = await bars(page); expect(raw.at(-1)).toBe(1); expect(raw[1]).toBeLessThan(0.1);
  await set(balance, 100); await set(page.getByLabel('Von Jahr'), 1970); await set(page.getByLabel('Bis Jahr'), 2010); await expect(page.locator('.mix')).toContainText('1970 bis 2010');
  const inside = ALL.filter((t) => t.orig >= 1970 && t.orig <= 2010).length; await expect(page.locator('.mix')).toContainText(`${inside} Songs`);
  await page.getByText('Songs ansehen').tap(); await page.getByLabel('Suchen').fill('dancing'); await expect(page.locator('.list li')).toHaveCount(1); await tap(page, 'Ausschließen'); await expect(page.getByRole('button', { name: 'Wieder dabei' })).toBeVisible();
  await page.reload(); await tap(page, 'Playlists'); await expect(page.locator('.mix')).toContainText(`${inside - 1} Songs`); await expect(page.getByText('1 ausgeschlossen')).toBeVisible();
});
const picked = (page) => page.locator('.pls [aria-checked=true] b').allTextContents();
test('Bibliothek: echte Namen und Cover, aus dem eigenen Spotify wählen, umbenennen, neu laden, entfernen', async ({ page, world }) => {
  await signIn(page); await tap(page, 'Playlist hinzufügen'); await tap(page, 'Aus meinem Spotify auswählen');
  const mine = page.locator('.mine'); await expect(mine.locator('li')).toHaveCount(3); await mine.getByRole('button', { name: /Deutsch/ }).tap(); await mine.getByRole('button', { name: /Klassiker/ }).tap(); await expect(mine.locator('.row:not(:disabled)')).toHaveCount(3); await tap(page, 'Schließen');
  const list = page.locator('.pls li'); await expect(list).toHaveCount(2); await expect(list.first()).toContainText(/Deutsch\s*8 Songs/); await expect(list.first().locator('img')).toHaveJSProperty('complete', true); expect(await list.first().locator('img').evaluate((e) => e.naturalWidth)).toBeGreaterThan(0); expect(await picked(page), 'neue Playlists sind gleich ausgewählt').toHaveLength(2);
  await tap(page, 'Deutsch bearbeiten'); await page.getByLabel('Name der Playlist').fill('Auf Deutsch'); await tap(page, 'Speichern'); await expect(list.first()).toContainText('Auf Deutsch');
  // In Spotify kommt ein Song dazu und der Name ändert sich: Neu laden holt beides, der eigene Name bleibt.
  world.lists['5dEUTSCHaaaabbbbcccc01'].items.push(ALL[1].api); world.lists['5dEUTSCHaaaabbbbcccc01'].name = 'Deutsch neu';
  await tap(page, 'Auf Deutsch bearbeiten'); await tap(page, 'Neu laden'); await expect(list.first()).toContainText(/Auf Deutsch\s*9 Songs/); await page.locator('.scrim').waitFor({ state: 'detached' });
  await page.reload(); await tap(page, 'Playlists'); await expect(list.first()).toContainText('Auf Deutsch'); await tap(page, 'Auf Deutsch bearbeiten'); await page.getByLabel('Name der Playlist').fill(''); await tap(page, 'Speichern'); await expect(list.first(), 'leer heißt: wieder der Name aus Spotify').toContainText('Deutsch neu');
  await tap(page, 'Deutsch neu bearbeiten'); await tap(page, 'Aus der App entfernen'); await tap(page, 'Entfernen'); await expect(list).toHaveCount(1); expect(await store(page, 'lists')).toHaveLength(1); expect(world.count(/^(DELETE|POST) /), 'in Spotify ändert sich nichts').toBe(0);
});
test('Abgelaufenes Cover: Platzhalter statt kaputtem Bild, danach frisch geholt', async ({ page, world }) => {
  await signIn(page); await addPlaylist(page); await page.route(/mosaic\.scdn\.co\/300\/3$/, (r) => r.fulfill({ status: 404 })); world.lists['3cEYpjA9oz9GiPac4AsH4n'].img = 5;
  await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => { const s = r.result.transaction('lists', 'readwrite').objectStore('lists'), q = s.getAll(); q.onsuccess = () => { s.put({ ...q.result[0], seen: Date.now() - 864e5 }); s.transaction.oncomplete = () => { r.result.close(); ok(); }; }; }; }));
  await page.reload(); await tap(page, 'Playlists'); await expect.poll(async () => (await store(page, 'lists'))[0].img).toContain('/300/5'); await expect(page.locator('.pls img, .pls .nocover')).toHaveCount(1);
});
test('Sets: Auswahl per Häkchen, Name wird vorgeschlagen, wechseln, umbenennen, löschen', async ({ page, world }) => {
  const [party, deutsch, klassik] = Object.keys(world.lists); await signIn(page); await addPlaylist(page, [party, deutsch, klassik].map((i) => `spotify:playlist:${i}`).join(' '));
  await expect(page.locator('.sum')).toHaveText(/Alle Playlists: 100 Songs/); await page.getByRole('checkbox', { name: 'Party für alle' }).tap(); expect(await picked(page)).toEqual(['Deutsch', 'Klassiker aus fünf Jahrzehnten']); await page.getByRole('checkbox', { name: /Klassiker/ }).tap(); await expect(page.locator('.sum')).toHaveText('Deutsch: 8 Songs');
  await page.getByRole('checkbox', { name: /Klassiker/ }).tap(); await page.getByRole('checkbox', { name: 'Party für alle' }).tap(); await page.getByRole('checkbox', { name: /Klassiker/ }).tap();
  await tap(page, 'Auswahl als Set speichern'); const name = page.getByLabel('Name des Sets'); await expect(name, 'aus den Playlist-Namen').toHaveValue(/Deutsch \+ Party für alle|Party für alle \+ Deutsch/); await name.press('Enter'); await expect(page.locator('.chip.set.on')).toContainText('Party für alle');
  await page.getByLabel('Von Jahr').evaluate((e) => { e.value = 1980; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await tap(page, 'Alle auswählen'); await expect(page.locator('.chip.set.on')).toHaveCount(0); await page.locator('.chip.set').tap(); expect((await picked(page)).sort()).toEqual(['Deutsch', 'Party für alle']); await expect(page.locator('.mix'), 'Mischen gehört zum Set').toContainText('1980 bis heute');
  await page.waitForTimeout(300); await tap(page, 'Bearbeiten'); await name.fill('Freitag'); await tap(page, 'Speichern'); await home(page); await expect(page.locator('.pickset')).toContainText('Freitag'); await page.reload(); await expect(page.locator('.pickset')).toContainText('Freitag');
  await tap(page, 'Playlists'); await tap(page, 'Bearbeiten'); await tap(page, 'Set löschen'); await tap(page, 'Löschen'); await expect(page.locator('.chip.set')).toHaveCount(0); expect(await store(page, 'sets')).toHaveLength(0); await expect(page.locator('.pls li')).toHaveCount(3);
  await tap(page, 'Alle auswählen'); await tap(page, 'Keine'); await expect(page.getByRole('button', { name: 'Fertig' })).toBeDisabled();
});
test('Umzug von Version 1: Sets, Ausschlüsse, gespielte Songs und die laufende Runde bleiben', async ({ page, world }) => {
  const A = ALL.slice(0, 12), B = ALL.slice(10, 22), { dedupeKey } = await import('../js/text.js'), key = (t) => dedupeKey({ title: t.api.name, artists: [t.api.artists[0].name] });
  await page.goto('about:blank'); await page.route('**/musikquiz/leer', (r) => r.fulfill({ contentType: 'text/html', body: '<p>leer</p>' })); await page.goto('http://127.0.0.1:4173/musikquiz/leer');
  // Genau so lagen die Daten in Version 1: Datenbank Nummer 1 ohne „lists“ und „meta“, Playlists steckten in den Sets.
  await page.evaluate(async ({ A, B, keys, id }) => {
    const put = (n, v) => localStorage.setItem(`jahrgang.${n}`, JSON.stringify(v)); put('client', id); put('signedIn', true); put('pref', { set: 's2', hintSeen: true, best: 7, streak: 3 });
    put('round', { setId: 's1', size: 10, items: [{ k: keys[1], id: A[1].id, guess: 1990, year: 1991, artist: true }], phase: 'play', cur: { k: keys[2], id: A[2].id, guess: 1977, hints: {}, from: 0, pos: 0, t: Date.now(), until: 0 }, longest: 1 });
    const d = await new Promise((ok, no) => { const r = indexedDB.open('jahrgang', 1); r.onupgradeneeded = () => { for (const [n, k] of [['sets', 'id'], ['tracks', 'id'], ['years', 'k'], ['fixes', 'k'], ['history', 'at']]) r.result.createObjectStore(n, { keyPath: k }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const x = d.transaction(['sets', 'tracks', 'years', 'fixes'], 'readwrite'), list = (i, name, T) => ({ id: i, name, at: 5, ids: T.map((t) => t.id), url: '#', skipped: 0 });
    x.objectStore('sets').put({ id: 's1', at: Date.now() - 5e8, name: 'Unsere Songs', lists: [list('la', 'Erste', A)], excluded: [keys[0]], played: [keys[1], keys[2]], balance: 50, from: 1900, to: 2026 }); x.objectStore('sets').put({ id: 's2', at: Date.now() - 4e8, name: 'Party', lists: [list('la', 'Erste', A), list('lb', 'Zweite', B)], excluded: [], played: [], balance: 100, from: 1970, to: 2010 });
    for (const t of [...A, ...B]) x.objectStore('tracks').put({ id: t.id, uri: t.uri, title: t.name, artists: t.artists.map((a) => a.name), isrc: t.external_ids.isrc, shownYear: 2000, img: '', durationMs: t.duration_ms, url: '#' }); x.objectStore('fixes').put({ k: keys[2], year: 1988 });
    await new Promise((ok) => { x.oncomplete = ok; }); d.close();
  }, { A: A.map((t) => t.api), B: B.map((t) => t.api), keys: A.map(key), id: '0123456789abcdef0123456789abcdef' });
  world.refresh = 'alt'; await page.goto('http://127.0.0.1:4173/musikquiz/');
  await expect(page.locator('.play .number')).toHaveText('1977'); await expect(page.locator('.count')).toHaveText('2 von 10'); await expect(page.locator('.peg')).toHaveCount(1);
  await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await expect(page.locator('.best')).toContainText('7'); await tap(page, 'Playlists');
  await expect(page.locator('.pls li')).toHaveCount(2); await expect(page.locator('.chip.set')).toHaveText(['Unsere Songs', 'Party']); await expect(page.locator('.chip.set.on'), 'die Auswahl der laufenden Runde').toHaveText('Unsere Songs'); await expect(page.locator('.mix'), '„bis heute“ bleibt heute').toContainText('Alle Jahre'); await expect(page.getByText('1 ausgeschlossen')).toBeVisible();
  await page.locator('.chip.set').last().tap(); await expect(page.locator('.mix')).toContainText('1970 bis 2010'); await page.locator('.chip.set').first().tap(); await expect(page.locator('.mix')).toContainText('Alle Jahre'); expect((await store(page, 'meta')).find((m) => m.id === 'played-year').list).toHaveLength(2); await page.reload(); await expect(page.locator('.play .number')).toHaveText('1977');
});
test('Playlists ausgleichen: Regler nur bei mehreren, Vorschau je Playlist, bleibt gespeichert und gehört zum Set', async ({ page, world }) => {
  test.setTimeout(80000); const L = { groooooooooooooooooss1: ['Riesig', ALL.slice(26, 96)], mitteeeeeeeeeeeeeeell2: ['Mittel', ALL.slice(0, 20)], kleiiiiiiiiiiiiiiiiin3: ['Klein', ALL.slice(20, 26)] };
  world.lists = Object.fromEntries(Object.entries(L).map(([k, [name, l]]) => [k, { name, owner: 'ich', img: 3, items: l.map((t) => t.api) }]));
  await signIn(page); await addPlaylist(page, Object.keys(L).map((i) => `spotify:playlist:${i}`).join(' ')); await allYears(page, 96);
  const slider = page.getByLabel('Playlists ausgleichen'), part = async () => Object.fromEntries(await page.locator('.part').evaluateAll((l) => l.map((e) => [e.querySelector('span').textContent, parseInt(e.querySelector('b').textContent, 10)]))), set = (v) => slider.evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
  await expect(slider).toHaveValue('85'); let p = await part(); expect(p.Riesig).toBeGreaterThan(p.Mittel); expect(p.Mittel).toBeGreaterThan(p.Klein); expect(p.Klein, 'die kleine geht nicht unter').toBeGreaterThan(24); expect(p.Riesig).toBeLessThan(43);
  await set(0); expect(await part()).toEqual({ Riesig: 73, Mittel: 21, Klein: 6 }); const raw = await bars(page); await set(100); p = await part(); expect(Object.values(p)).toEqual([33, 33, 33]); expect(await bars(page), 'die Jahrzehnte verschieben sich mit').not.toEqual(raw);
  await set(40); await tap(page, 'Auswahl als Set speichern'); await page.getByLabel('Name des Sets').press('Enter'); await page.getByRole('checkbox', { name: 'Riesig' }).tap(); await expect(slider, 'bei zwei Playlists noch da').toBeVisible(); await page.getByRole('checkbox', { name: 'Mittel' }).tap(); await expect(slider, 'bei einer nicht mehr').toHaveCount(0); await expect(page.locator('.part')).toHaveCount(0);
  await page.locator('.chip.set').tap(); await expect(slider).toHaveValue('40'); await page.reload(); await tap(page, 'Playlists'); await expect(slider).toHaveValue('40');
});
