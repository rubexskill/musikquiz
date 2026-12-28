const { test, expect, ALL, home, begin, ready, guess, tap, round, current, store, allYears } = require('./base.cjs');
const streak = (page) => page.locator('.play .flame b');
const reveal = async (page) => { await tap(page, 'Aufdecken'); await expect(page.locator('.play.open')).toBeVisible(); };

test('Komplette 10er-Runde mit Serie, Bestwert, Rückblick und Verlauf', async ({ page, world }) => {
  test.setTimeout(80000); await ready(page, world); await begin(page);
  // Abstand zum Jahr, Künstler gewusst, Titel gewusst → erwartete Serie
  const plan = [[0, 0, 0, 1], [1, 0, 0, 2], [2, 0, 0, 3], [3, 0, 0, 0], [15, 1, 0, 1], [9, 0, 1, 2], [2, 0, 0, 3], [1, 1, 1, 4], [12, 0, 0, 0], [0, 0, 0, 1]], seen = [];
  for (const [i, [off, artist, title, expected]] of plan.entries()) {
    const s = await current(page); seen.push({ ...s, off }); await expect(page.locator('.count')).toHaveText(`${i + 1} von 10`);
    // Vor dem Aufdecken steht nirgends im Dokument, was läuft.
    await expect(page.locator('.answer')).toBeEmpty();
    const text = await page.evaluate(() => document.getElementById('app').innerHTML); expect(text).not.toContain(s.api.name.replace(/ - .*/, '').replace('&', '&amp;')); expect(text).not.toContain('i.scdn.co');
    const y = s.orig + off <= 2026 ? s.orig + off : s.orig - off; await guess(page, y); await reveal(page);
    await expect(page.locator('.behind .year')).toHaveText(String(s.orig)); await expect(page.locator('.verdict')).toHaveText(off === 0 ? 'Genau!' : off === 1 ? 'Nur 1 Jahr daneben' : `${off} Jahre daneben`);
    await expect(page.locator('.names h1')).toHaveText(s.api.name.replace(/ - .*/, '')); await expect(page.locator('.names p')).toHaveText(s.api.artists[0].name); await expect(page.locator('.song img')).toHaveJSProperty('complete', true);
    if (artist) await page.getByRole('switch', { name: 'Künstler gewusst' }).tap(); if (title) await page.getByRole('switch', { name: 'Titel gewusst' }).tap();
    if (expected) await expect(streak(page)).toHaveText(String(expected)); else await expect(page.locator('.play .flame.cold')).toBeVisible();
    await tap(page, i === 9 ? 'Zum Rückblick' : 'Weiter'); if (i < 9) { await expect(page.locator('.play:not(.open)')).toBeVisible(); await expect(streak(page)).toHaveText(String(expected)); }
  }
  expect(new Set(seen.map((s) => s.n)).size, 'kein Song doppelt').toBe(10);
  const facts = page.locator('.facts'); await expect(facts.locator('.big b')).toHaveText('4'); await expect(facts).toContainText('6 von 10'); await expect(facts.locator('.fact').last()).toContainText('2');
  await expect(page.locator('.far')).toContainText(`Tipp ${seen[4].orig + 15 <= 2026 ? seen[4].orig + 15 : seen[4].orig - 15}`); await expect(page.locator('.recap .list li')).toHaveCount(10); await expect(page.locator('.recap')).not.toContainText(/Punkt/i);
  expect(world.player.is_playing, 'Musik ist am Ende aus').toBe(false); expect(world.player.repeat_state, 'Wiederholen zurückgestellt').toBe('off');
  await tap(page, 'Zur Startseite'); await expect(page.locator('.brand')).toContainText('4'); await tap(page, 'Verlauf'); await expect(page.locator('.list li')).toHaveCount(10); await expect(page.getByText('Heute')).toBeVisible();
  await page.getByLabel('Suchen').fill(seen[3].api.artists[0].name); await expect(page.locator('.list li').first()).toContainText(seen[3].api.artists[0].name);
});
test('Hinweise sind frei: Jahrzehnt, Buchstaben, Genre und Land', async ({ page, world }) => {
  await ready(page, world); await begin(page); const s = await current(page), d = Math.floor(s.orig / 10) * 10, L = (t) => t.replace(/^(The|Die|Der|Das) /, '')[0].toUpperCase();
  await tap(page, 'Hinweis: Jahrzehnt'); await expect(page.getByRole('button', { name: `Jahrzehnt: ${d < 2000 ? `${d % 100}er` : `${d}er`}` })).toBeVisible();
  await tap(page, 'Hinweis: Künstler'); await expect(page.getByRole('button', { name: `Künstler: ${L(s.api.artists[0].name)} …` })).toBeVisible();
  await tap(page, 'Hinweis: Titel'); await expect(page.getByRole('button', { name: `Titel: ${s.api.name[0].toUpperCase()} …` })).toBeVisible();
  await tap(page, 'Hinweis: Herkunft'); await expect(page.getByRole('button', { name: /Herkunft: Pop Rock, (Deutschland|Schweden|Norwegen|Vereinigt)/ })).toBeVisible();
  await page.reload(); await expect(page.getByRole('button', { name: /^Jahrzehnt: / }), 'bleibt nach dem Schließen').toBeVisible();
});
test('Nochmal hören, Später im Song, Überspringen, Pause', async ({ page, world }) => {
  await ready(page, world); await begin(page); const s = await current(page), from = (await round(page)).cur.from;
  expect(from).toBeGreaterThan(s.api.duration_ms * 0.14); await tap(page, 'Später im Song'); await expect.poll(() => world.progress()).toBeGreaterThan(from + 29000);
  await page.waitForTimeout(400); await tap(page, 'Nochmal hören'); await expect.poll(() => world.progress()).toBeLessThan(from + 5000);
  await expect.poll(() => page.locator('.status').textContent()).toBe(''); await tap(page, 'Pause'); await expect.poll(() => world.player.is_playing).toBe(false); await tap(page, 'Weiterhören'); await expect.poll(() => world.player.is_playing).toBe(true);
  await tap(page, 'Überspringen'); await expect(page.locator('#toast.on')).toContainText(s.api.artists[0].name); await expect.poll(async () => (await current(page)).n).not.toBe(s.n); await expect(page.locator('.count')).toHaveText('1 von 10');
});
test('Jahr beim Aufdecken korrigieren: gilt sofort, für die Serie und für immer', async ({ page, world }) => {
  await ready(page, world); await begin(page); const s = await current(page); await guess(page, s.orig - 3 >= 1950 ? s.orig - 3 : s.orig + 3); await reveal(page); await expect(streak(page)).toHaveText('0');
  await page.locator('.fix').first().tap(); for (let i = 0; i < 1; i++) await tap(page, s.orig - 3 >= 1950 ? 'Ein Jahr früher' : 'Ein Jahr später'); await tap(page, 'Speichern');
  const now = s.orig - 3 >= 1950 ? s.orig - 1 : s.orig + 1; await expect(page.locator('.behind .year')).toHaveText(String(now)); await expect(page.locator('.verdict')).toHaveText('2 Jahre daneben'); await expect(streak(page)).toHaveText('1');
  await page.reload(); await expect(page.locator('.behind .year')).toHaveText(String(now)); expect((await store(page, 'fixes'))[0].year).toBe(now);
});
test('Jahre prüfen: Unsichere stehen in der Liste, ein Tipp genügt', async ({ page, world }) => {
  test.setTimeout(80000); world.unknown.add(8).add(21); await ready(page, world); await allYears(page); await tap(page, 'Set anpassen'); await expect(page.getByText('2 unsicher')).toBeVisible(); await page.getByText('Jahre prüfen').tap();
  await expect(page.getByText('Unsicher (2)')).toBeVisible(); const row = page.locator('.check', { hasText: 'Bohemian Rhapsody' }); await expect(row).toContainText('2011'); await expect(row).toContainText('nicht gefunden');
  await row.getByRole('button', { name: /^2011/ }).tap(); for (let i = 0; i < 3; i++) await tap(page, 'Ein Jahr früher'); await tap(page, 'Speichern'); await expect(row.locator('.yr')).toHaveText('2008'); await expect(row).toContainText('Von euch festgelegt');
  await page.locator('.check', { hasText: 'Haus am See' }).getByRole('button', { name: 'Stimmt' }).tap(); await page.reload(); await tap(page, 'Set anpassen'); await expect(page.getByText('Nichts Unsicheres')).toBeVisible();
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
  await expect(page.locator('.status')).toHaveText('Zeit ist um'); await expect.poll(() => world.player.is_playing).toBe(false); await tap(page, 'Weiterhören'); await expect.poll(() => world.player.is_playing).toBe(true);
});
test('Zweite Runde: Serie läuft weiter, nichts wiederholt sich; Pool zu Ende → neu gemischt', async ({ page, world }) => {
  test.setTimeout(60000); world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = ALL.slice(10, 22).map((t) => t.api); await ready(page, world); await begin(page); const seen = [];
  const play = async (n) => { for (let i = 0; i < n; i++) { const s = await current(page); seen.push(s.n); await guess(page, s.orig); await reveal(page); await page.locator('.answer .main').tap(); if (i < n - 1) await expect(page.locator('.play:not(.open)')).toBeVisible(); } };
  await play(10); await tap(page, 'Noch eine Runde'); await page.locator('.play').waitFor(); await expect(streak(page)).toHaveText('10'); await play(2); expect(new Set(seen).size).toBe(12);
  await expect(page.locator('#toast.on')).toContainText('neu gemischt'); const again = await current(page); expect(seen.slice(-5), 'nicht gleich dasselbe').not.toContain(again.n);
});
test('Endlos: Runde beenden zeigt den Rückblick, auch nach dem Schließen', async ({ page, world }) => {
  await ready(page, world); await page.getByRole('radio', { name: 'Endlos' }).or(page.getByRole('button', { name: 'Endlos' })).first().tap(); await begin(page); await expect(page.locator('.count')).toHaveText('Song 1');
  const s = await current(page); await guess(page, s.orig); await reveal(page); await tap(page, 'Weiter'); await expect(page.locator('.count')).toHaveText('Song 2'); await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken');
  await expect(page.getByText('Längste Serie')).toBeVisible(); await expect(page.getByText('1 Song', { exact: true })).toBeVisible(); await page.reload(); await expect(page.getByText('Längste Serie')).toBeVisible();
});
