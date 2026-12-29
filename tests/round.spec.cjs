const { test, expect, ALL, home, begin, ready, guess, tap, round, current, store, allYears, running, sure } = require('./base.cjs');
const streak = (page) => page.locator('.play .flame b');
// Die Karten an der Schnur von links nach rechts, nach ihrer echten Lage auf dem Bildschirm.
const order = (page) => page.locator('.peg').evaluateAll((l) => l.map((e) => ({ x: new DOMMatrix(e.style.transform).m41, y: +e.querySelector('.c-year').textContent })).sort((a, b) => a.x - b.x).map((e) => e.y));
const reveal = async (page) => { await tap(page, 'Aufdecken'); await expect(page.locator('.play.open')).toBeVisible(); };

test('Komplette 10er-Runde mit Serie, Bestwert, Rückblick und Verlauf', async ({ page, world }) => {
  test.setTimeout(80000); sure(world); await ready(page, world); await begin(page);
  // Abstand zum Jahr, Künstler gewusst, Titel gewusst → erwartete Serie
  const plan = [[0, 0, 0, 1], [1, 0, 0, 2], [2, 0, 0, 3], [3, 0, 0, 0], [15, 1, 0, 1], [9, 0, 1, 2], [2, 0, 0, 3], [1, 1, 1, 4], [12, 0, 0, 0], [0, 0, 0, 1]], seen = [];
  for (const [i, [off, artist, title, expected]] of plan.entries()) {
    const s = await current(page); seen.push({ ...s, off }); await expect(page.locator('.count')).toHaveText(`${i + 1} von 10`);
    // Vor dem Aufdecken steht nirgends im Dokument, was läuft.
    await expect(page.locator('.answer')).toBeEmpty();
    const text = await page.evaluate(() => { const c = document.getElementById('app').cloneNode(true); c.querySelector('.rope').remove(); return c.innerHTML; }); expect(text).not.toContain(s.api.name.replace(/ - .*/, '').replace('&', '&amp;')); expect(text).not.toContain('i.scdn.co');
    const y = s.orig + off <= 2026 ? s.orig + off : s.orig - off; await guess(page, y); await reveal(page);
    await expect(page.locator('.behind .c-year')).toHaveText(String(s.orig)); await expect(page.locator('.verdict b')).toHaveText(off === 0 ? 'Genau!' : off === 1 ? 'Nur 1 Jahr daneben' : `${off} Jahre daneben`); await expect(page.locator('.behind .c-artist')).toHaveText(s.api.artists[0].name); await expect(page.locator('.behind .c-title')).toHaveText(s.api.name.replace(/ - .*/, ''));
    await expect(page.locator('.names h1')).toHaveText(s.api.name.replace(/ - .*/, '')); await expect(page.locator('.names p')).toHaveText(s.api.artists[0].name); await expect(page.locator('.song img')).toHaveJSProperty('complete', true);
    if (artist) await page.getByRole('switch', { name: 'Künstler gewusst' }).tap(); if (title) await page.getByRole('switch', { name: 'Titel gewusst' }).tap();
    if (expected) await expect(streak(page)).toHaveText(String(expected)); else await expect(page.locator('.play .flame.cold')).toBeVisible();
    // Die Karte ordnet sich ein: Die Schnur ist immer nach Jahr sortiert. Bei jeder zweiten wird sofort weitergetippt.
    if (i % 2 === 0) { await expect(page.locator('.play.hung .peg')).toHaveCount(i + 1); await expect(page.locator('.fly')).toHaveCount(0); await expect.poll(() => order(page)).toEqual(seen.map((x) => x.orig).sort((a, b) => a - b)); await expect(page.locator('.peg.new .c-year')).toHaveText(String(s.orig)); if (off) await expect(page.locator('.rope-tip')).toHaveText(`Tipp ${y}`); else await expect(page.locator('.rope-tip')).toBeHidden(); }
    await tap(page, i === 9 ? 'Zum Rückblick' : 'Weiter'); if (i < 9) { await expect(page.locator('.play:not(.open)')).toBeVisible(); await expect(streak(page)).toHaveText(String(expected)); }
  }
  expect(new Set(seen.map((s) => s.n)).size, 'kein Song doppelt').toBe(10);
  const facts = page.locator('.facts'); await expect(facts.locator('.hot b')).toHaveText('4'); await expect(facts).toContainText('6 von 10'); await expect(facts.locator('.fact', { hasText: 'Genau' })).toContainText('2'); await expect(facts.locator('.fact', { hasText: 'im Schnitt' })).toContainText('4,5');
  await expect(page.locator('.far').last()).toContainText(`Tipp ${seen[4].orig + 15 <= 2026 ? seen[4].orig + 15 : seen[4].orig - 15}`); await expect(page.locator('.recap .peg')).toHaveCount(10); await expect.poll(() => order(page)).toEqual(seen.map((x) => x.orig).sort((a, b) => a - b)); await expect(page.locator('.recap')).not.toContainText(/Punkt/i);
  expect(world.player.is_playing, 'Musik ist am Ende aus').toBe(false); expect(world.player.repeat_state, 'Wiederholen zurückgestellt').toBe('off');
  await tap(page, 'Zur Startseite'); await expect(page.locator('.brand')).toContainText('4'); await tap(page, 'Verlauf'); await expect(page.locator('.grid .cell')).toHaveCount(10); await expect(page.getByText('Heute')).toBeVisible();
  await page.getByLabel('Suchen').fill(seen[3].api.artists[0].name); await expect(page.locator('.grid .cell').first()).toContainText(seen[3].api.artists[0].name); await page.locator('.grid').getByRole('button', { name: `, ${seen[3].orig}` }).first().tap(); await expect(page.locator('.detail')).toContainText(seen[3].api.artists[0].name); await expect(page.locator('.detail')).toContainText(String(seen[3].orig));
});
test('Hinweise sind frei: Jahrzehnt, Buchstaben, Genre und Land', async ({ page, world }) => {
  await ready(page, world); await begin(page); const s = await current(page), d = Math.floor(s.orig / 10) * 10; const words = (t) => t.split(' ').map((w) => [...w].filter((c) => /[\p{L}\p{N}]/u.test(c)).length).filter(Boolean);
  // Der Hinweis zeigt jedes Wort mit Anfangsbuchstaben und genau so vielen Strichen, vollständig sichtbar.
  const clue = async (what, text) => { await tap(page, `Hinweis: ${what}`); const c = page.locator('.clue', { hasText: what }); await expect(c).toBeVisible(); expect(await c.locator('.clue-word').evaluateAll((l) => l.map((w) => w.querySelectorAll('i').length).filter(Boolean))).toEqual(words(text)); await expect(c.locator('.clue-word i').first()).toHaveText(text.replace(/^[^\p{L}\p{N}]+/u, '')[0].toUpperCase()); const box = await c.boundingBox(); expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width); };
  await tap(page, 'Hinweis: Jahrzehnt'); await expect(page.getByRole('button', { name: `Jahrzehnt: ${d < 2000 ? `${d % 100}er` : `${d}er`}` })).toBeVisible();
  await clue('Künstler', s.api.artists[0].name); await clue('Titel', s.api.name.replace(/ - .*/, ''));
  await tap(page, 'Hinweis: Herkunft'); await expect(page.getByRole('button', { name: /Herkunft: Pop Rock, (Deutschland|Schweden|Norwegen|Vereinigt)/ })).toBeVisible();
  await page.reload(); await expect(page.getByRole('button', { name: /^Jahrzehnt: / }), 'bleibt nach dem Schließen').toBeVisible(); await expect(page.locator('.clue')).toHaveCount(2);
});
test('Player-Leiste: ziehen, antippen, 15 Sekunden vor und zurück, Pause, Überspringen', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); const s = await current(page), len = s.api.duration_ms, bar = page.getByRole('slider', { name: 'Stelle im Song' }), box = await bar.boundingBox(), at = () => bar.getAttribute('aria-valuenow').then(Number), near = async (ms, why) => { await expect.poll(() => Math.abs(world.progress() - ms), { message: why }).toBeLessThan(2500); expect(Math.abs((await at()) * 1000 - world.progress()), 'Anzeige = Spotify').toBeLessThan(2500); };
  await expect(page.locator('.deck')).not.toContainText(s.api.artists[0].name); await expect(page.locator('.deck img')).toHaveCount(0);
  const none = world.count(/player\/seek/); await page.touchscreen.tap(box.x + box.width * 0.25, box.y + box.height / 2);
  await expect.poll(() => world.count(/player\/seek/), 'erst der Befehl, dann vergleichen: Der Song startet zufällig, manchmal schon neben dem Ziel').toBe(none + 1); await near(len * 0.25, 'antippen'); const plays = world.count(/player\/play/);
  // Ziehen: Während des Ziehens läuft nur die Anzeige mit, erst beim Loslassen geht ein Befehl raus.
  const seeks = () => world.count(/player\/seek/), before = seeks(), y = box.y + box.height / 2; await page.mouse.move(box.x + box.width * 0.25, y); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width * (0.25 + i * 0.04), y);
  await expect.poll(async () => (await at()) * 1000 / len).toBeGreaterThan(0.6); expect(seeks()).toBe(before); await page.mouse.up(); await near(len * 0.65, 'ziehen'); expect(seeks()).toBe(before + 1);
  let p = world.progress(); await tap(page, '15 Sekunden zurück'); await near(p - 15000, 'zurück'); await page.waitForTimeout(400); p = world.progress(); const n = seeks(); for (let i = 0; i < 3; i++) await tap(page, '15 Sekunden vor'); await near(Math.min(p + 45000, len - 1500), 'dreimal vor'); expect(seeks() - n, 'schnelles Tippen bündeln').toBeLessThanOrEqual(2);
  expect(world.count(/player\/play/), 'Spulen startet den Song nicht neu').toBe(plays);
  await tap(page, 'Pause'); await expect.poll(() => world.player.is_playing).toBe(false); await page.touchscreen.tap(box.x + box.width * 0.1, y); await page.waitForTimeout(400); await tap(page, 'Abspielen'); await expect.poll(() => world.player.is_playing).toBe(true); await near(len * 0.1, 'in der Pause gespult');
  await tap(page, 'Überspringen'); await expect(page.locator('#toast.on')).toContainText(s.api.artists[0].name); await expect.poll(async () => (await current(page)).n).not.toBe(s.n); await expect(page.locator('.count')).toHaveText('1 von 10');
});
test('Die Zeit gleicht sich mit Spotify ab, auch wenn dort jemand spult', async ({ page, world }) => {
  await ready(page, world); await begin(page); await running(page); const at = () => page.getByRole('slider', { name: 'Stelle im Song' }).getAttribute('aria-valuenow').then(Number);
  await page.waitForTimeout(1500); world.player.progress_ms = 20000; world.player.at = Date.now(); await expect.poll(async () => Math.abs((await at()) * 1000 - world.progress()), { timeout: 9000 }).toBeLessThan(1500); await expect(page.locator('.play.playing')).toBeVisible();
  const calls = world.count(/GET \/me\/player$/); await page.waitForTimeout(6500); expect(world.count(/GET \/me\/player$/) - calls, 'sparsam: alle 6 Sekunden').toBeLessThanOrEqual(2);
});
test('AirPlay und Sonos: Das Gerät bleibt gleich, die Steuerung klappt weiter', async ({ page, world }) => {
  world.devices = [{ id: 'pad', name: 'iPad', type: 'Tablet', is_active: false, is_restricted: false }, { id: 'sofa', name: 'Wohnzimmer', type: 'Speaker', is_active: true, is_restricted: false }];
  await ready(page, world); await begin(page); await running(page); await page.waitForTimeout(2200); const active = () => world.devices.find((d) => d.is_active).name;
  for (let i = 0; i < 3; i++) { await tap(page, '15 Sekunden vor'); await tap(page, 'Aufdecken'); await tap(page, 'Weiter'); await running(page); expect(active()).toBe('Wohnzimmer'); } await tap(page, 'Pause'); await expect.poll(() => world.player.is_playing).toBe(false); await tap(page, 'Abspielen'); await running(page);
  expect(active()).toBe('Wohnzimmer'); expect(world.calls.filter((c) => /device_id|PUT \/me\/player$/.test(c)), 'nie wird umgeschaltet').toEqual([]);
  // Sonos über Spotify Connect lässt oft keine fremde Steuerung zu: klare Erklärung statt stillem Wechsel aufs iPad.
  world.devices[1].is_restricted = true; await tap(page, 'Aufdecken'); await tap(page, 'Weiter'); await expect(page.locator('.errcard')).toContainText('Wohnzimmer'); await expect(page.locator('.errcard')).toContainText('AirPlay'); expect(active()).toBe('Wohnzimmer');
});
test('Karte an der Schnur antippen: Details, nochmal hören, danach läuft der Ratesong weiter', async ({ page, world }) => {
  sure(world); await ready(page, world); await begin(page); await running(page); const a = await current(page); await guess(page, a.orig); await reveal(page); await expect(page.locator('.play.hung')).toBeVisible(); await tap(page, 'Weiter'); await expect.poll(async () => (await current(page)).n).not.toBe(a.n); await running(page); const b = await current(page);
  await reveal(page); await expect(page.locator('.play.hung .peg')).toHaveCount(2); await page.waitForTimeout(1000); const was = world.progress(); await page.getByRole('button', { name: new RegExp(`^${a.orig}: `) }).first().tap(); const d = page.locator('.detail'); await expect(d).toContainText(a.api.artists[0].name); await expect(d).toContainText('Genau!');
  await tap(page, 'Nochmal hören'); await expect.poll(() => world.player.item.id).toBe(a.api.id); await page.waitForTimeout(400); await page.getByRole('button', { name: 'Schließen' }).tap(); await expect.poll(() => world.player.item.id).toBe(b.api.id); expect(Math.abs(world.progress() - was)).toBeLessThan(6000); await expect(page.locator('.play.playing')).toBeVisible();
});
test('Rückblick als Bild sichern', async ({ page, world }) => {
  sure(world); await ready(page, world); await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async (d) => { const f = d.files[0], b = await createImageBitmap(f); window.__bild = { type: f.type, name: f.name, w: b.width, h: b.height, size: f.size }; }; });
  await begin(page); for (let i = 0; i < 3; i++) { const s = await current(page); await guess(page, s.orig); await reveal(page); await tap(page, 'Weiter'); await expect(page.locator('.play:not(.open)')).toBeVisible(); }
  await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken'); await tap(page, 'Als Bild sichern'); await expect.poll(() => page.evaluate(() => window.__bild)).toMatchObject({ type: 'image/png', w: 2048 }); expect((await page.evaluate(() => window.__bild)).size).toBeGreaterThan(40000);
});
test('Jahr beim Aufdecken korrigieren: gilt sofort, für die Serie und für immer', async ({ page, world }) => {
  sure(world); await ready(page, world); await begin(page); const s = await current(page); await guess(page, s.orig - 3 >= 1950 ? s.orig - 3 : s.orig + 3); await reveal(page); await expect(streak(page)).toHaveText('0');
  await page.locator('.fix:visible, .pen:visible').first().tap(); for (let i = 0; i < 1; i++) await tap(page, s.orig - 3 >= 1950 ? 'Ein Jahr früher' : 'Ein Jahr später'); await tap(page, 'Speichern');
  const now = s.orig - 3 >= 1950 ? s.orig - 1 : s.orig + 1; await expect(page.locator('.behind .c-year')).toHaveText(String(now)); await expect(page.locator('.verdict b')).toHaveText('2 Jahre daneben'); await expect(streak(page)).toHaveText('1');
  await page.reload(); await expect(page.locator('.peg .c-year')).toHaveText(String(now)); expect((await store(page, 'fixes'))[0].year).toBe(now);
});
test('Jahre prüfen: Unsichere stehen in der Liste, ein Tipp genügt', async ({ page, world }) => {
  test.setTimeout(80000); world.unknown.add(8).add(21); await ready(page, world); await allYears(page); await tap(page, 'Playlists'); await expect(page.getByText('2 unsicher')).toBeVisible(); await page.getByText('Jahre prüfen').tap();
  await expect(page.getByText('Unsicher (2)')).toBeVisible(); const row = page.locator('.check', { hasText: 'Bohemian Rhapsody' }); await expect(row).toContainText('2011'); await expect(row).toContainText('nicht gefunden');
  await row.getByRole('button', { name: /^2011/ }).tap(); for (let i = 0; i < 3; i++) await tap(page, 'Ein Jahr früher'); await tap(page, 'Speichern'); await expect(row.locator('.yr')).toHaveText('2008'); await expect(row).toContainText('Von euch festgelegt');
  await page.locator('.check', { hasText: 'Haus am See' }).getByRole('button', { name: 'Stimmt' }).tap(); await page.reload(); await tap(page, 'Playlists'); await expect(page.getByText('Nichts Unsicheres')).toBeVisible();
  await page.getByText('Jahre prüfen').tap(); await page.getByText('Weicht von Spotify ab').tap(); await expect(page.locator('details[open] .check').first()).toBeVisible();
});
test('Remaster-Jahre kommen im Spiel nie vor', async ({ page, world }) => {
  test.setTimeout(80000); await ready(page, world); await allYears(page);
  const years = await store(page, 'years'), tracks = await store(page, 'tracks'); expect(years).toHaveLength(100);
  const { dedupeKey } = await import('../js/text.js'), found = Object.fromEntries(years.map((y) => [y.k, y.year]));
  // Zeigt Spotify nur genau 1 Jahr später, sind beide Jahre erlaubt (Single oder Album, siehe years.js).
  for (const t of ALL) { const shown = parseInt(t.api.album.release_date, 10); expect(shown - t.orig === 1 ? [t.orig, shown] : [t.orig], t.api.name).toContain(found[dedupeKey({ title: t.api.name, artists: [t.api.artists[0].name] })]); }
  expect(tracks).toHaveLength(100);
  for (let i = 1; i < world.mbCalls.length; i++) expect(world.mbCalls[i].t - world.mbCalls[i - 1].t, 'höchstens 1 Anfrage pro Sekunde').toBeGreaterThan(980);
});
test('Timer: nach der Zeit ist Pause, danach kann man weiterhören', async ({ page, world }) => {
  await ready(page, world); await tap(page, 'Einstellungen'); await page.getByRole('radio', { name: '30 s' }).or(page.getByRole('button', { name: '30 s' })).first().tap(); await page.getByRole('radio', { name: 'Am Anfang' }).or(page.getByRole('button', { name: 'Am Anfang' })).first().tap(); await home(page); await begin(page);
  await expect(page.locator('.ring')).toBeVisible(); expect(world.player.progress_ms, 'ab Anfang').toBe(0);
  await expect.poll(async () => (await round(page)).cur.until).toBeGreaterThan(Date.now() + 20000);
  // Zeit im Hintergrund abgelaufen (iOS hält die App an): beim Zurückkommen wird sofort gestoppt
  await page.evaluate(() => { window.__app('hidden'); const real = Date.now; Date.now = () => real() + 31000; }); await page.evaluate(() => window.__app('visible'));
  await expect(page.locator('.status')).toHaveText('Zeit ist um'); await expect.poll(() => world.player.is_playing).toBe(false); await tap(page, 'Abspielen'); await expect.poll(() => world.player.is_playing).toBe(true);
});
test('Zweite Runde: Serie läuft weiter, nichts wiederholt sich; Pool zu Ende → neu gemischt', async ({ page, world }) => {
  test.setTimeout(60000); world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = ALL.slice(10, 22).map((t) => t.api); await ready(page, world); await begin(page); const seen = [];
  const play = async (n) => { for (let i = 0; i < n; i++) { const s = await current(page); seen.push(s.n); await guess(page, s.orig); await reveal(page); await page.locator('.answer .main').tap(); if (i < n - 1) await expect(page.locator('.play:not(.open)')).toBeVisible(); } };
  await play(10); await tap(page, 'Noch eine Runde'); await page.locator('.play').waitFor(); await expect(streak(page)).toHaveText('10'); await play(2); expect(new Set(seen).size).toBe(12);
  await expect(page.locator('#toast.on')).toContainText('neu gemischt'); const again = await current(page); expect(seen.slice(-5), 'nicht gleich dasselbe').not.toContain(again.n);
});
test('Endlos: Runde beenden zeigt den Rückblick, auch nach dem Schließen', async ({ page, world }) => {
  sure(world); await ready(page, world); await page.getByRole('radio', { name: 'Endlos' }).or(page.getByRole('button', { name: 'Endlos' })).first().tap(); await begin(page); await expect(page.locator('.count')).toHaveText('Song 1');
  const s = await current(page); await guess(page, s.orig); await reveal(page); await tap(page, 'Weiter'); await expect(page.locator('.count')).toHaveText('Song 2'); await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken');
  await expect(page.getByText('Längste Serie')).toBeVisible(); await expect(page.locator('.recap .peg')).toHaveCount(1); await page.reload(); await expect(page.getByText('Längste Serie')).toBeVisible();
});
