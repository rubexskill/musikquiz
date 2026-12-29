// Version 6: Laufende Runde anpassen und der Rückblick. Auch mit einer Runde, die Version 4 gespeichert hat.
const { test, expect, ALL, asV4, past, addPlaylist, begin, ready, home, guess, tap, round, current, store, running, sure } = require('./base.cjs');
const PARTY = '3cEYpjA9oz9GiPac4AsH4n', DEUTSCH = '5dEUTSCHaaaabbbbcccc01', DE = 'https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01';
const reveal = async (page) => { await tap(page, 'Aufdecken'); await expect(page.locator('.play.open')).toBeVisible(); };
const song = async (page, off = 0) => { const s = await current(page); await guess(page, Math.min(2026, s.orig + off)); await reveal(page); return s; };
const further = async (page) => { const n = (await round(page)).items.length; await tap(page, 'Weiter'); await expect.poll(async () => { const r = await round(page); return r.items.length === n + 1 && r.phase === 'play' && !!r.cur; }).toBe(true); await expect(page.locator('.play:not(.open)')).toBeVisible(); };
const box = (page, name) => page.getByRole('checkbox', { name });
const slide = (page, label, value) => page.getByLabel(label).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, value);
const adjust = async (page) => { await tap(page, 'Runde verlassen'); await tap(page, 'Auswahl anpassen'); await expect(page.locator('.livenote')).toBeVisible(); };

test('Mitten in der Runde eine Playlist dazunehmen und eine abwählen: Schnur, Serie und Stand bleiben', async ({ page, world }) => {
  test.setTimeout(60000); sure(world); world.lists[PARTY].items = ALL.filter((t) => t.land !== 'DE').slice(0, 20).map((t) => t.api); await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, DE); await box(page, 'Deutsch').tap(); await home(page);
  await begin(page); const seen = []; for (let i = 0; i < 2; i++) { seen.push((await song(page)).n); await further(page); } const now = await current(page);
  await adjust(page); await expect(box(page, 'Party für alle')).toBeChecked(); await expect(box(page, 'Deutsch')).not.toBeChecked(); await box(page, 'Deutsch').tap(); await box(page, 'Party für alle').tap(); await tap(page, 'Fertig');
  // Der laufende Song bleibt und spielt von selbst weiter.
  await page.locator('.play.playing').waitFor(); await running(page); expect((await current(page)).n).toBe(now.n); await expect(page.locator('.count')).toHaveText('3 von 10'); await expect(page.locator('.play .flame b')).toHaveText('2');
  await song(page); await expect(page.locator('.play.hung .peg')).toHaveCount(3); await further(page); seen.push(now.n);
  for (let i = 0; i < 3; i++) { const s = await song(page); expect(s.land, 'ab dem nächsten Song nur noch aus „Deutsch“').toBe('DE'); expect(seen).not.toContain(s.n); seen.push(s.n); await further(page); }
  await expect(page.locator('.play .flame b')).toHaveText('6'); await expect(page.locator('.count')).toHaveText('7 von 10'); expect((await round(page)).sel.lists).toEqual([DEUTSCH]);
});
test('Zeitraum und Ausgleich ändern: Der laufende Song behält sein Jahresrad, der nächste kommt aus dem neuen Zeitraum', async ({ page, world }) => {
  sure(world); await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, DE); await home(page); await begin(page); await current(page); const rail = page.locator('.dial-rail'), min = await rail.getAttribute('aria-valuemin'); await guess(page, 1961);
  await adjust(page); await slide(page, 'Von', 1990); await slide(page, 'Jahrzehnte ausgleichen', 20); await slide(page, 'Playlists ausgleichen', 40); await tap(page, 'Fertig'); await page.locator('.play').waitFor();
  await expect(page.locator('.number')).toHaveText('1961'); expect(await rail.getAttribute('aria-valuemin')).toBe(min); expect((await round(page)).sel).toMatchObject({ from: 1990, balance: 20, even: 40 });
  await reveal(page); await further(page); for (let i = 0; i < 4; i++) { expect((await current(page)).orig).toBeGreaterThanOrEqual(1990); await expect(rail).toHaveAttribute('aria-valuemin', '1990'); await reveal(page); await further(page); }
});
test('Runde aus Version 4 weiterspielen und von der Startseite aus anpassen', async ({ page, world }) => {
  test.setTimeout(60000); sure(world); await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, DE); await box(page, 'Deutsch').tap(); await home(page); await begin(page); const seen = []; for (let i = 0; i < 3; i++) { seen.push((await song(page, i ? 0 : 1)).n); await further(page); }
  await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await page.locator('.home').waitFor(); await page.waitForTimeout(300); await asV4(page); const old = await round(page); expect(old.ms).toBeUndefined(); expect(old.sel.even).toBeUndefined();
  await page.reload(); await page.locator('.play').waitFor(); const r = await round(page); expect(r.items).toEqual(old.items); expect(r.cur.id).toBe(old.cur.id); expect(r.about).toBe(true); expect(r.ms).toBeGreaterThanOrEqual(0);
  // Im Verlauf steht jetzt, zu welcher Runde die Songs gehören.
  expect((await store(page, 'history')).every((e) => e.r === r.at && 'title' in e.knows)).toBe(true);
  await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await page.locator('.scrim').waitFor({ state: 'detached' }); await tap(page, 'Auswahl anpassen'); await box(page, 'Deutsch').tap(); await slide(page, 'Von', 1980); await tap(page, 'Fertig'); await tap(page, 'Weiterspielen'); await page.locator('.play').waitFor();
  await expect(page.locator('.count')).toHaveText('4 von 10'); await expect(page.locator('.play .flame b')).toHaveText('3'); seen.push((await song(page)).n); await expect(page.locator('.play.hung .peg')).toHaveCount(4); await further(page);
  for (let i = 0; i < 3; i++) { const s = await song(page); expect(s.orig).toBeGreaterThanOrEqual(1980); expect(seen).not.toContain(s.n); seen.push(s.n); await further(page); }
  await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken'); await expect(page.locator('.facts')).toContainText('geschätzt'); await expect(page.locator('.recap .peg')).toHaveCount(7);
});
test('Alles abgewählt: Die Runde behält ihre Playlists. Kein Song im Zeitraum: anpassen, ohne die Runde zu verlieren', async ({ page, world }) => {
  sure(world); world.lists[PARTY].items = world.lists[PARTY].items.slice(0, 8); await ready(page, world); await begin(page); await song(page); await further(page); await adjust(page); await box(page, 'Party für alle').tap(); await expect(page.getByRole('button', { name: 'Fertig' })).toBeDisabled(); await tap(page, 'Zurück'); await page.locator('.play').waitFor(); expect((await round(page)).sel.lists).toEqual([PARTY]);
  await adjust(page); await expect(box(page, 'Party für alle')).toBeChecked(); await tap(page, 'Zurück'); await page.locator('.play').waitFor();
  // Auch ein Zeitraum ohne Songs kostet die Runde nicht.
  await page.evaluate(() => { const r = JSON.parse(localStorage['jahrgang.round']); r.sel.from = 1950; r.sel.to = 1951; r.cur = null; localStorage['jahrgang.round'] = JSON.stringify(r); window.onpagehide = null; Object.defineProperty(document, 'visibilityState', { get: () => 'visible' }); }); await page.evaluate(() => { const keep = localStorage['jahrgang.round']; addEventListener('pagehide', () => { localStorage['jahrgang.round'] = keep; }); }); await page.reload();
  await expect(page.getByText('Kein Song passt')).toBeVisible({ timeout: 15000 }); await tap(page, 'Auswahl anpassen'); await slide(page, 'Bis', 2026); await tap(page, 'Fertig'); await page.locator('.play.playing').waitFor(); await expect(page.locator('.count')).toHaveText('2 von 10'); expect((await round(page)).items).toHaveLength(1);
});
test('Anpassen verändert kein gespeichertes Set', async ({ page, world }) => {
  await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, DE); await tap(page, 'Auswahl als Set speichern'); await page.getByLabel('Name des Sets').fill('Samstag'); await tap(page, 'Speichern'); await page.locator('.scrim').waitFor({ state: 'detached' }); await home(page); await begin(page); await adjust(page); await expect(page.locator('.chip.set.on')).toHaveText('Samstag');
  await slide(page, 'Von', 1980); await expect(page.locator('.chip.set.on')).toHaveCount(0); expect((await store(page, 'sets'))[0].from).toBeLessThan(1960); await tap(page, 'Samstag'); await expect.poll(async () => (await round(page)).sel.from).toBeLessThan(1960); expect((await round(page)).sel.name).toBe('Samstag');
});
test('Dieselbe Aufnahme aus einer anderen Playlist kommt in der Runde nicht noch einmal', async ({ page, world }) => {
  // Gleiche ISRC, andere Nummer: Erst in der einen Playlist, nach dem Umschalten in der anderen.
  const two = ALL.filter((t) => t.orig > 1960).slice(0, 4), twin = two.map((t, i) => ({ ...t.api, id: `tW${t.api.id.slice(2)}`, uri: `spotify:track:tW${t.api.id.slice(2)}` })), extra = ALL.slice(60, 64).map((t) => t.api);
  world.lists[PARTY].items = two.map((t) => t.api); world.lists[DEUTSCH].items = [...twin, ...extra]; await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, DE); await box(page, 'Deutsch').tap(); await home(page); await begin(page);
  for (let i = 0; i < 3; i++) { await reveal(page); await further(page); } await adjust(page); await box(page, 'Deutsch').tap(); await box(page, 'Party für alle').tap(); await tap(page, 'Fertig'); await page.locator('.play').waitFor(); await reveal(page); await further(page);
  const ids = new Set(extra.map((t) => t.id)); for (let i = 0; i < 4; i++) { const r = await round(page); expect(ids.has(r.cur.id), 'nur Songs, die noch nicht liefen').toBe(true); if (i < 3) { await reveal(page); await further(page); } }
});
test('Rückblick: Spielzeit, Treffer, Schnitt, beste und schlechteste Schätzung, Jahrzehnte', async ({ page, world }) => {
  sure(world); world.lists[PARTY].items = world.lists[PARTY].items.filter((t) => { const s = ALL.find((x) => x.api.id === t.id); return s.orig > 1970 && s.orig < 2010; }); await ready(page, world); await begin(page); const seen = []; for (const off of [0, 2, 10, 0]) { seen.push({ ...(await song(page, off)), off }); await further(page); }
  await page.evaluate(() => { const r = JSON.parse(localStorage['jahrgang.round']); r.ms = 25 * 60000; const keep = JSON.stringify(r); addEventListener('pagehide', () => { localStorage['jahrgang.round'] = keep; }); }); await page.reload(); await page.locator('.play').waitFor();
  await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken'); const facts = page.locator('.facts'), f = (t) => facts.locator('.fact', { hasText: t }).locator('b');
  await expect(f('Spielzeit')).toHaveText('25 min'); await expect(f('Songs')).toHaveText('4'); await expect(f('auf ±2')).toHaveText('3 von 4'); await expect(f('Genau')).toHaveText('2'); await expect(f('im Schnitt')).toHaveText('3'); await expect(f('Längste Serie')).toHaveText('2');
  await expect(page.locator('.far').first()).toContainText('Genau!'); await expect(page.locator('.far').last()).toContainText('10 Jahre daneben'); await expect(page.locator('.far').last()).toContainText(seen[2].api.artists[0].name);
  const want = {}; for (const s of seen) want[Math.floor(s.orig / 10) * 10 % 100] = (want[Math.floor(s.orig / 10) * 10 % 100] ?? 0) + 1; const got = Object.fromEntries((await page.locator('.told .bar-d:not(.off)').evaluateAll((l) => l.map((e) => [+e.querySelector('span').textContent, +e.querySelector('b').textContent])))); expect(got).toEqual(want);
  const [rec] = (await store(page, 'meta')).filter((m) => /^round-/.test(m.id)); expect(rec).toMatchObject({ mode: 'year', songs: 4, about: false, longest: 2 }); expect(rec.ms).toBeGreaterThanOrEqual(25 * 60000);
});
test('Rückblick bei „Titel & Künstler“: gewusst, Jahrzehnte und Bild', async ({ page, world }) => {
  sure(world); await page.addInitScript(() => { navigator.canShare = () => true; navigator.share = async (d) => { const b = await createImageBitmap(d.files[0]); window.__bild = { w: b.width, h: b.height }; }; }); await ready(page, world); await page.getByRole('radio', { name: /^Titel & Künstler/ }).tap(); await page.getByRole('radio', { name: 'Beides' }).tap(); await begin(page);
  for (const [t, a] of [[1, 1], [1, 0], [0, 0]]) { await current(page); await reveal(page); if (t) await page.getByRole('switch', { name: 'Titel gewusst' }).tap(); if (a) await page.getByRole('switch', { name: 'Künstler gewusst' }).tap(); await further(page); }
  await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken'); const f = (t) => page.locator('.fact', { hasText: t }).locator('b'); await expect(f('Titel')).toHaveText('2 von 3'); await expect(f('Künstler')).toHaveText('1 von 3'); await expect(f('Beides')).toHaveText('1 von 3'); await expect(f('Spielzeit')).toContainText('min'); await expect(page.locator('.far')).toHaveCount(0); await expect(page.locator('.told .bar-d')).toHaveCount(8);
  await tap(page, 'Als Bild sichern'); await expect.poll(() => page.evaluate(() => window.__bild?.w)).toBe(2048); expect((await store(page, 'history')).map((e) => +e.knows.title + +e.knows.artist).sort()).toEqual([0, 1, 2]);
});
test('Spielzeit: lange Pausen zählen nicht, kurze App-Wechsel schon', async ({ page, world }) => {
  await page.clock.install(); await ready(page, world); await begin(page); await current(page); const ms = async () => (await round(page)).ms, go = async (min) => { await page.clock.fastForward(min * 60000); }; const a = await ms();
  await go(3); await expect.poll(ms).toBeGreaterThan(a + 170000); expect(await ms()).toBeLessThan(a + 200000); await page.locator('.count').tap(); const b = await ms(); await go(25); await page.locator('.count').tap(); await page.clock.runFor(500); const c = await ms(); expect(c - b).toBeGreaterThan(560000); expect(c - b).toBeLessThan(640000);
});
