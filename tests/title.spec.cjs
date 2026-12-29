// Zweiter Modus „Titel & Künstler“, Lyrics und das Herz.
const { test, expect, ALL, signIn, addPlaylist, home, begin, ready, tap, round, current, store, running } = require('./base.cjs');
const mode = async (page, ask, how) => { await page.getByRole('radio', { name: /^Titel & Künstler/ }).tap(); await page.getByRole('radio', { name: ask, exact: true }).tap(); await page.getByRole('radio', { name: how, exact: true }).tap(); };
const streak = (page) => page.locator('.play .flame b'), name = (s) => s.api.name.replace(/ - .*/, ''), option = (page, text) => page.locator('.option').filter({ hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) });

test('Nur gewusst oder nicht: kein Jahr, keine Schnur, eigene Serie und eigener Bestwert', async ({ page, world }) => {
  await ready(page, world); await page.evaluate(() => { const k = 'jahrgang.pref'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage[k] ?? '{}'), streak: 5, best: 9 })); }); await page.reload(); await mode(page, 'Beides', 'Gewusst?'); await begin(page); await running(page); await expect(streak(page)).toHaveText('0');
  await expect(page.locator('.rope, .dial-rail, .number')).toHaveCount(0); const s = await current(page), html = await page.evaluate(() => document.getElementById('app').innerHTML); expect(html).not.toContain(name(s)); expect(html).not.toContain(String(s.orig));
  await tap(page, 'Aufdecken'); await expect(page.locator('.behind .c-song')).toHaveText(name(s)); await expect(page.locator('.behind .c-artist')).toHaveText(s.api.artists[0].name); await expect(page.locator('.behind .c-year')).toHaveCount(0);
  await page.getByRole('switch', { name: 'Titel gewusst' }).tap(); await expect(streak(page)).toHaveText('1'); await tap(page, 'Weiter'); await expect(page.locator('.play:not(.open)')).toBeVisible(); await tap(page, 'Aufdecken'); await expect(page.locator('.play .flame.cold')).toBeVisible(); await tap(page, 'Weiter'); await expect(streak(page)).toHaveText('0');
  await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken'); await expect(page.locator('.facts')).toContainText('1 von 2'); await expect(page.locator('.recap .rope')).toHaveCount(0); await expect(page.locator('.recap .cell')).toHaveCount(2); await tap(page, 'Zur Startseite');
  await expect(page.locator('.best')).toContainText('1'); await page.getByRole('radio', { name: /^Jahr raten/ }).tap(); await expect(page.locator('.best')).toContainText('9'); expect(await page.evaluate(() => JSON.parse(localStorage['jahrgang.pref']).streak), 'die andere Serie bleibt').toBe(5);
});
test('4 Antworten: falsche aus derselben Playlist, beide Fragen, Runde bis zum Ende', async ({ page, world }) => {
  test.setTimeout(80000); world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = ALL.slice(0, 20).map((t) => t.api); await ready(page, world); await mode(page, 'Beides', '4 Antworten'); await begin(page); await running(page);
  const titles = ALL.slice(0, 20).map(name), artists = ALL.slice(0, 20).map((t) => t.api.artists[0].name); let expected = 0, longest = 0;
  for (let i = 0; i < 10; i++) {
    const s = await current(page), rightTitle = i % 4 !== 2, rightArtist = i % 4 === 1; await expect(page.locator('.question h2')).toContainText('Wie heißt der Song?'); const t = await page.locator('.option').allTextContents(); expect(new Set(t).size).toBe(4); for (const x of t) expect(titles).toContain(x); expect(t).toContain(name(s));
    if (i === 3) { await page.reload(); expect(await page.locator('.option').allTextContents(), 'gleiche Antworten nach dem Schließen').toEqual(t); await running(page); }
    await option(page, rightTitle ? name(s) : t.find((x) => x !== name(s))).tap(); await expect(option(page, name(s))).toHaveClass(/right/); await expect(page.locator('.option.wrong')).toHaveCount(rightTitle ? 0 : 1);
    await expect(page.locator('.question h2')).toContainText('Von wem ist das?'); const a = await page.locator('.option').allTextContents(); expect(new Set(a).size).toBe(4); for (const x of a) expect(artists).toContain(x); await option(page, rightArtist ? s.api.artists[0].name : a.find((x) => x !== s.api.artists[0].name)).tap();
    await expect(page.locator('.play.open')).toBeVisible(); await expect(page.locator('.knew.fixed')).toHaveText([rightArtist ? /richtig/ : /falsch/, rightTitle ? /richtig/ : /falsch/]); expected = rightTitle || rightArtist ? expected + 1 : 0; longest = Math.max(longest, expected); if (expected) await expect(streak(page)).toHaveText(String(expected)); await page.locator('.answer .main').tap(); if (i < 9) await expect(page.locator('.play:not(.open)')).toBeVisible();
  }
  await expect(page.locator('.facts .hot b')).toHaveText(String(longest)); await expect(page.locator('.facts')).toContainText('8 von 10');
});
for (const [ask, question, none] of [['Titel', 'Wie heißt der Song?', 'Künstler gewusst'], ['Künstler', 'Von wem ist das?', 'Titel gewusst']]) test(`Nur ${ask} raten`, async ({ page, world }) => {
  await ready(page, world); await mode(page, ask, 'Gewusst?'); await begin(page); await running(page); await expect(page.locator('.question')).toContainText(question); await expect(page.getByRole('button', { name: 'Hinweis: Titel' })).toHaveCount(ask === 'Titel' ? 1 : 0); await tap(page, 'Aufdecken'); await expect(page.getByRole('switch', { name: none })).toHaveCount(0); await expect(page.getByRole('switch')).toHaveCount(1);
});

test('Farbe und Jahrzehnt stimmen auch ohne Jahr: der laufende Song wird zuerst geprüft', async ({ page, world }) => {
  // Nur Songs, bei denen Spotify ein ganz anderes Jahrzehnt zeigt als das Original.
  world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = ALL.filter((t) => parseInt(t.api.album.release_date, 10) - t.orig > 12).map((t) => t.api); await ready(page, world); await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => { const t = r.result.transaction('years', 'readwrite'); t.objectStore('years').clear(); t.oncomplete = () => { r.result.close(); ok(); }; }; })); await page.reload();
  await mode(page, 'Beides', 'Gewusst?'); await begin(page); const s = await current(page), ten = Math.floor(s.orig / 10) * 10; await tap(page, 'Hinweis: Jahrzehnt'); await expect(page.locator('.chip.open b').first()).toHaveText(ten < 2000 ? `${ten % 100}er` : `${ten}er`, { timeout: 12000 }); await tap(page, 'Aufdecken'); await expect(page.locator('.behind .card')).toHaveClass(new RegExp(`d${ten}`)); await tap(page, 'Weiter');
  await expect.poll(async () => (await current(page)).n).not.toBe(s.n); const b = await current(page); await tap(page, 'Aufdecken'); await expect(page.locator('.behind .card')).toHaveClass(new RegExp(`d${Math.floor(b.orig / 10) * 10}`), { timeout: 15000 });
});

// ---- Lyrics ----
const open = async (page, world) => { await ready(page, world); await mode(page, 'Beides', 'Gewusst?'); await begin(page); await running(page); const s = await current(page); return s; };
test('Lyrics laufen mit: richtige Zeile, folgt dem Spulen, Zeile antippen springt', async ({ page, world }) => {
  const s = await open(page, world); await tap(page, 'Aufdecken'); await expect(page.locator('.play.hung .lyrics')).toBeVisible(); const now = page.locator('.ly-line.now'), line = async () => +/\((\d+)\)/.exec(await now.textContent())[1], should = () => Math.floor(world.progress() / 4000) + 1;
  await expect.poll(async () => Math.abs((await line()) - should())).toBeLessThanOrEqual(1); const box = await now.boundingBox(), host = await page.locator('.ly-scroll').boundingBox(); expect(box.y).toBeGreaterThanOrEqual(host.y); expect(box.y + box.height).toBeLessThanOrEqual(host.y + host.height);
  await tap(page, '15 Sekunden zurück'); await tap(page, '15 Sekunden zurück'); await page.waitForTimeout(700); await expect.poll(async () => Math.abs((await line()) - should())).toBeLessThanOrEqual(1); const n = await line(); await expect.poll(line, { timeout: 9000 }).toBeGreaterThan(n);
  const next = page.locator('.ly-line.now + .ly-line'); const m = +/\((\d+)\)/.exec(await next.textContent())[1]; await next.tap(); await expect.poll(() => Math.abs(world.progress() - (m - 1) * 4000)).toBeLessThan(2500);
  await tap(page, 'Text früher'); await expect(page.locator('.ly-lag')).toContainText('+0,5 s'); await tap(page, 'Pause'); await page.waitForTimeout(300); const still = await line(); await page.waitForTimeout(4500); expect(await line(), 'in der Pause steht der Text').toBe(still);
  expect(world.lyricCalls[0].url).toContain('/api/get?'); expect(world.lyricCalls[0].client).toMatch(/^[\w-]+\/[\d.]+$/); expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Probezeile'); expect(JSON.stringify(await store(page, 'tracks')), 'Lyrics werden nie gespeichert').not.toContain('Probezeile'); expect(s.n).toBeGreaterThanOrEqual(0);
});
test('Lyrics stehen fest: nur auf und ab, und nach ein paar Sekunden von selbst zurück zur aktuellen Zeile', async ({ page, world }) => {
  await open(page, world); await tap(page, 'Aufdecken'); await expect(page.locator('.play.hung .lyrics')).toBeVisible(); await page.locator('.ly-line.now').waitFor();
  const box = page.locator('.ly-scroll'), off = () => page.evaluate(() => { const b = document.querySelector('.ly-scroll').getBoundingClientRect(), n = document.querySelector('.ly-line.now').getBoundingClientRect(); return Math.round(Math.abs(n.top + n.height / 2 - b.top - b.height * 0.38)); });
  // Seitlich bewegt sich nichts, auch nicht durch die etwas größere aktuelle Zeile.
  const side = await box.evaluate((e) => { e.scrollLeft = 80; const c = getComputedStyle(e); return { left: e.scrollLeft, over: e.scrollWidth - e.clientWidth, x: c.overflowX, bounce: c.overscrollBehaviorY, touch: [...new Set([e, ...e.querySelectorAll('*')].map((k) => getComputedStyle(k).touchAction))] }; });
  expect(side).toEqual({ left: 0, over: 0, x: 'hidden', bounce: 'none', touch: ['pan-y'] }); expect(await page.evaluate(() => { scrollTo(40, 40); return [scrollX, scrollY, document.querySelector('.play').getBoundingClientRect().left]; })).toEqual([0, 0, 0]);
  const drag = (what, by) => box.evaluate((e, [t, d]) => { if (t) e.dispatchEvent(new Event(t, { bubbles: true })); e.scrollTop += d; }, [what, by]);
  await expect.poll(off).toBeLessThan(12); await drag('touchstart', 700); await page.waitForTimeout(4800); expect(await off(), 'solange der Finger liegt, bleibt der Text dort').toBeGreaterThan(200);
  await drag('touchend', 0); await page.waitForTimeout(1500); expect(await off(), 'erst eine kurze Pause').toBeGreaterThan(200); await expect.poll(off, { timeout: 5000 }).toBeLessThan(12);
  // Auch in der Pause findet er zurück, und mehrmals schnell hintereinander stört nicht.
  await tap(page, 'Pause'); for (let i = 0; i < 4; i++) { await drag('touchstart', -200); await drag('touchend', 0); } expect(await off()).toBeGreaterThan(100); await expect.poll(off, { timeout: 7000 }).toBeLessThan(12);
});
for (const [kind, text] of [['plain', 'ohne Mitlaufen'], ['none', 'Keine Lyrics gefunden'], ['instrumental', 'Instrumental']]) test(`Lyrics: ${kind}`, async ({ page, world }) => {
  world.lyrics.all = kind; await open(page, world); await tap(page, 'Aufdecken'); await expect(page.locator('.play.hung .lyrics')).toContainText(text); if (kind === 'plain') { await expect(page.locator('.ly-line').first()).toBeVisible(); await expect(page.locator('.ly-line.now')).toHaveCount(0); } await tap(page, 'Weiter'); await expect(page.locator('.play:not(.open)')).toBeVisible(); await expect(page.locator('.ly-list')).toBeEmpty();
});
test('Lyrics-Dienst nicht erreichbar: klare Meldung, nochmal versuchen, Spiel geht weiter', async ({ page, world }) => {
  world.lyricsDown = true; await open(page, world); await tap(page, 'Aufdecken'); await expect(page.locator('.lyrics')).toContainText('gerade nicht erreichbar'); world.lyricsDown = false; await page.locator('.play.hung').waitFor(); await page.locator('.lyrics').getByRole('button', { name: 'Nochmal versuchen' }).tap(); await expect(page.locator('.ly-line.now')).toBeVisible(); await expect(page.locator('.play.playing')).toBeVisible();
});

// ---- Herz ----
const music = (world) => Object.values(world.lists).find((l) => l.name === 'Music');
test('Herz: fragt einmal nach der einen Erlaubnis, legt „Music“ an, speichert, entfernt', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); const s = await current(page); await tap(page, 'Aufdecken'); expect(world.auth.scope).not.toContain('playlist-modify'); await tap(page, 'In „Music“ merken'); await expect(page.locator('.sheet')).toContainText('zusätzliche Erlaubnis'); expect(music(world)).toBeUndefined();
  await tap(page, 'Erlauben'); await expect(page.locator('#toast.on')).toHaveText('In „Music“ gemerkt'); const asked = world.auth.scope.split(' '); expect(asked).toContain('playlist-modify-private'); expect(asked).not.toContain('playlist-modify-public'); expect(asked).toHaveLength(6);
  expect((await current(page)).n, 'gleicher Song, gleiche Stelle').toBe(s.n); await expect(page.locator('.play.open')).toBeVisible(); expect(music(world).items.map((t) => t.id)).toEqual([s.api.id]); expect(music(world).pub).toBe(false); await expect(page.locator('.heart')).toHaveClass(/on/);
  await tap(page, 'Aus „Music“ entfernen'); await expect.poll(() => music(world).items.length).toBe(0); await tap(page, 'In „Music“ merken'); await expect.poll(() => music(world).items.length).toBe(1); await expect(page.locator('.sheet')).toHaveCount(0); expect(Object.values(world.lists).filter((l) => l.name === 'Music')).toHaveLength(1);
  // Auch auf der Karte an der Schnur und im Verlauf ist das Herz da und zeigt den richtigen Stand.
  await page.waitForTimeout(2600); await page.locator('.peg').first().tap(); await expect(page.locator('.detail .heart')).toHaveClass(/on/); await tap(page, 'Schließen');
});
test('Herz: vorhandene öffentliche Playlist „Music“ wird benutzt, nichts darin geht verloren', async ({ page, world }) => {
  world.lists.mmmmmmmmmmmmmmmmmmmmmm = { name: 'Music', owner: 'ich', pub: true, items: [ALL[40].api, ALL[41].api] }; world.lists.fremdfremdfremdfremdfr = { name: 'Music', owner: 'jemand', pub: true, items: [] };
  await ready(page, world); await begin(page); await running(page); await tap(page, 'Aufdecken'); await tap(page, 'In „Music“ merken'); await tap(page, 'Erlauben'); await expect(page.locator('#toast.on')).toHaveText('In „Music“ gemerkt'); expect(world.auth.scope).toContain('playlist-modify-public'); expect(world.auth.scope).not.toContain('playlist-modify-private'); expect(world.lists.mmmmmmmmmmmmmmmmmmmmmm.items).toHaveLength(3); expect(world.lists.fremdfremdfremdfremdfr.items).toHaveLength(0); expect(world.count(/POST \/me\/playlists/)).toBe(0);
});
test('Herz: abgelehnt oder Fehler heißt „nicht gespeichert“, die Runde läuft weiter', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); const s = await current(page); await tap(page, 'Aufdecken'); await tap(page, 'In „Music“ merken'); world.deny = true; await tap(page, 'Erlauben'); await expect(page.locator('#toast.on')).toContainText('Ohne Erlaubnis'); await expect(page.locator('.play.open')).toBeVisible(); expect((await current(page)).n).toBe(s.n); await expect(page.locator('.heart')).not.toHaveClass(/on/);
  world.deny = false; await tap(page, 'In „Music“ merken'); await tap(page, 'Erlauben'); await expect(page.locator('.heart')).toHaveClass(/on/); world.fail['DELETE /playlists'] = { status: 502, message: 'x' }; await tap(page, 'Aus „Music“ entfernen'); await expect(page.locator('#toast.on')).toContainText('Nicht gespeichert', { timeout: 15000 }); await expect(page.locator('.heart'), 'zeigt den echten Stand').toHaveClass(/on/);
});
