// Version 10, Teil 1: Party-Modus. Das iPad ist der Spielleiter, jedes Handy eine eigene Seite. Alle reden über den nachgebauten Vermittler.
const { test, expect, SIZES, ready, begin, guess, tap, round, current, running, sure, guest } = require('./base.cjs'), { Broker, HOSTS } = require('./broker.cjs');
const { safe: padSafe, ...pad } = SIZES.pad;
test.use({ ...pad, safe: padSafe });
// Runde mit Handys einrichten: bis zum QR-Code. Gibt den Code zurück.
const invite = async (page, world, broker, before) => {
  await broker.attach(page); sure(world); await ready(page, world); await before?.(); await tap(page, 'Mit Handys spielen'); await tap(page, 'QR-Code zeigen'); await tap(page, 'Verstanden, los'); await expect(page.locator('.lobby .qr svg')).toBeVisible();
  return page.evaluate(() => history.state.arg.party.code);
};
const ui = (p, name) => p.getByRole('button', { name, exact: true }).tap();
const start = async (page, world, browser, before) => { const b = new Broker(), code = await invite(page, world, b, before), phone = await guest(browser, b, code); await expect(phone.getByText('Verbunden')).toBeVisible(); return { b, code, phone }; };
const words = (t) => [t.api.name.replace(/ [-(].*/, ''), t.api.artists[0].name];

test('Fernbedienung: Runde starten, Jahr drehen, Hinweise, aufdecken, Herz, gewusst, weiter', async ({ page, world, browser }) => {
  const { phone } = await start(page, world, browser); await expect(page.locator('.lobby')).toContainText('Ein Handy ist verbunden');
  await ui(phone, 'Runde starten'); await expect(page.locator('.play.playing')).toBeVisible(); await expect(phone.locator('.play.remote.playing')).toBeVisible(); const s = await current(page); await running(page);
  await expect(phone.locator('.count')).toHaveText('1 von 10'); expect(await phone.locator('body').innerHTML(), 'nichts verraten').not.toContain(words(s)[0]);
  // Das Jahr am Handy dreht das Rad auf dem iPad mit, und umgekehrt.
  await guess(phone, s.orig); await expect(page.locator('.play .number')).toHaveText(String(s.orig)); await expect.poll(async () => (await round(page)).cur.guess).toBe(s.orig);
  await guess(page, 1971); await expect(phone.locator('.number')).toHaveText('1971'); await page.waitForTimeout(700); await expect(page.locator('.play .number'), 'kein Hin und Her').toHaveText('1971');
  await ui(phone, 'Hinweis: Jahrzehnt'); await expect(phone.locator('.chip.open')).toContainText('er'); await expect(page.locator('.chip.open')).toBeVisible(); await ui(phone, 'Hinweis: Künstler'); await expect(phone.locator('.clue')).toHaveCount(1); await expect(page.locator('.clue')).toHaveCount(1);
  await guess(phone, s.orig); await ui(phone, 'Aufdecken'); await expect(page.locator('.play.open')).toBeVisible(); await expect(page.locator('.verdict b')).toHaveText('Genau!');
  await expect(phone.locator('.verdict b')).toHaveText('Genau!'); await expect(phone.locator('.names h1')).toHaveText(words(s)[0]); await expect(phone.locator('.behind .c-year')).toHaveText(String(s.orig)); await expect(phone.locator('.flame b')).toHaveText('1');
  await phone.getByRole('switch', { name: 'Titel gewusst' }).tap(); await expect.poll(async () => (await round(page)).cur.title).toBe(true); await expect(page.getByRole('switch', { name: 'Titel gewusst' })).toBeChecked();
  await page.getByRole('switch', { name: 'Künstler gewusst' }).tap(); await expect(phone.getByRole('switch', { name: 'Künstler gewusst' })).toBeChecked();
  await phone.waitForTimeout(400); await ui(phone, 'Weiter'); await expect(phone.locator('.count')).toHaveText('2 von 10'); await expect(page.locator('.count')).toHaveText('2 von 10'); expect((await round(page)).items[0]).toMatchObject({ guess: s.orig, title: true, artist: true });
  await expect(phone.getByRole('button', { name: 'Aufdecken' })).toBeVisible();
});
test('Fernbedienung: Pause, Spulen, 15 Sekunden, Überspringen und Zwischenstand', async ({ page, world, browser }) => {
  const { phone } = await start(page, world, browser); await ui(phone, 'Runde starten'); await expect(phone.locator('.play.remote.playing')).toBeVisible(); await running(page); const s = await current(page);
  await ui(phone, 'Pause'); await expect.poll(() => world.player.is_playing).toBe(false); await expect(page.getByRole('button', { name: 'Abspielen' })).toBeVisible(); await expect(phone.getByRole('button', { name: 'Abspielen' })).toBeVisible();
  await ui(phone, 'Abspielen'); await expect.poll(() => world.player.is_playing).toBe(true); await running(page); const at = world.progress(); await ui(phone, '15 Sekunden vor'); await expect.poll(() => world.progress()).toBeGreaterThan(at + 13000);
  const t = await phone.locator('.p-track').boundingBox(); await phone.touchscreen.tap(t.x + t.width * 0.5, t.y + t.height / 2); const half = s.api.duration_ms / 2; await expect.poll(() => Math.abs(world.progress() - half), { timeout: 8000 }).toBeLessThan(5000);
  await expect.poll(async () => { const v = (l) => l.locator('.p-track').getAttribute('aria-valuenow'); return Math.abs(await v(phone) - await v(page)); }, { message: 'beide Leisten zeigen dieselbe Stelle' }).toBeLessThanOrEqual(2);
  await ui(phone, 'Überspringen'); await expect.poll(async () => (await round(page)).items.length).toBe(1); await expect.poll(async () => (await current(page)).api.id).not.toBe(s.api.id); await running(page);
  await guess(phone, 1990); await ui(phone, 'Aufdecken'); await expect(phone.locator('.verdict')).toBeVisible(); await phone.waitForTimeout(500); await ui(phone, 'Zwischenstand'); await expect(page.locator('.recap h1')).toContainText('Zwischenstand'); await expect(phone.locator('.g-over h1')).toContainText('Zwischenstand'); await expect(phone.locator('.g-over .peg')).toHaveCount(1);
  await ui(phone, 'Weiterspielen'); await expect(page.locator('.play.open')).toBeVisible(); await expect(phone.locator('.g-over')).toHaveCount(0); await expect.poll(() => world.player.is_playing).toBe(true); await ui(phone, 'Weiter'); await expect(phone.locator('.count')).toHaveText('2 von 10');
});
test('Fernbedienung bei Titel & Künstler mit vier Antworten', async ({ page, world, browser }) => {
  const { phone } = await start(page, world, browser, async () => { await page.getByRole('radio', { name: /Titel & Künstler/ }).tap(); await page.getByRole('radio', { name: '4 Antworten' }).tap(); });
  await ui(phone, 'Runde starten'); await expect(phone.locator('.option')).toHaveCount(4); const s = await current(page), [title, artist] = words(s);
  await expect(phone.locator('.question h2')).toContainText('Wie heißt der Song?'); await phone.locator('.option', { hasText: title }).first().tap(); await expect(page.locator('.question h2')).toContainText('Von wem ist das?'); await expect(phone.locator('.question h2')).toContainText('Von wem ist das?');
  const wrong = (await round(page)).cur.options.artist.find((x) => x !== artist); await phone.locator('.option', { hasText: wrong }).first().tap(); await expect(phone.locator('.option.wrong')).toHaveCount(1); await expect(phone.locator('.option.right')).toHaveText(artist);
  await expect(phone.locator('.names h1')).toHaveText(title); await expect(phone.locator('.knew.yes')).toHaveCount(1); await expect(page.locator('.play.open')).toBeVisible();
});
test('Bis zum Rückblick und noch eine Runde: Das Handy bleibt verbunden', async ({ page, world, browser }) => {
  const { phone, code } = await start(page, world, browser); await ui(phone, 'Runde starten'); await expect(phone.locator('.play.remote.playing')).toBeVisible();
  for (let i = 1; i <= 10; i++) { await expect(phone.locator('.count')).toHaveText(`${i} von 10`); await guess(phone, 1980 + i); await ui(phone, 'Aufdecken'); await expect(phone.locator('.verdict')).toBeVisible(); await phone.waitForTimeout(150); await ui(phone, i === 10 ? 'Zum Rückblick' : 'Weiter'); }
  await expect(page.locator('.recap h1')).toContainText('Rückblick'); await expect(phone.locator('.g-over h1')).toContainText('Rückblick'); await expect(phone.locator('.g-over .peg')).toHaveCount(10);
  await ui(phone, 'Noch eine Runde'); await expect(phone.locator('.count')).toHaveText('1 von 10'); await expect(page.locator('.play')).toBeVisible(); expect((await round(page)).party.code).toBe(code); await expect(phone.locator('.g-over')).toHaveCount(0);
});
test('Verbindung weg, iPad neu gestartet, Handy neu geladen: Es geht von selbst weiter, kein Tipp geht verloren', async ({ page, world, browser }) => {
  test.slow(); const { phone, b, code } = await start(page, world, browser); await ui(phone, 'Runde starten'); await expect(phone.locator('.play.remote.playing')).toBeVisible(); await running(page);
  for (const x of HOSTS) b.kill(x); await expect(phone.locator('.g-lost.on')).toContainText('Keine Verbindung'); await guess(phone, 1966); await ui(phone, 'Aufdecken'); await expect(page.locator('.play.open')).toHaveCount(0);
  b.down.clear(); await expect(page.locator('.play.open'), 'der Tipp kommt nach').toBeVisible({ timeout: 25000 }); expect((await round(page)).cur.guess).toBe(1966); await expect(phone.locator('.verdict')).toBeVisible(); await expect(phone.locator('.g-lost.on')).toHaveCount(0);
  await page.reload(); await expect(page.locator('.play.open')).toBeVisible(); await phone.waitForTimeout(600); await ui(phone, 'Weiter'); await expect(phone.locator('.count')).toHaveText('2 von 10', { timeout: 15000 }); expect((await round(page)).items).toHaveLength(1);
  await phone.reload(); await expect(phone.locator('.count')).toHaveText('2 von 10', { timeout: 15000 }); await ui(phone, 'Überspringen'); await expect.poll(async () => (await round(page)).items.length).toBe(2);
  // Runde verlassen: Das Handy wartet. Weiterspielen: Es geht weiter, ohne neuen QR-Code.
  await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await expect(phone.getByText('Sobald die Runde auf dem iPad weitergeht')).toBeVisible(); await page.locator('.home').getByRole('button', { name: 'Weiterspielen', exact: true }).tap(); await expect(phone.locator('.count')).toHaveText('2 von 10', { timeout: 15000 }); expect((await round(page)).party.code).toBe(code);
});
test('Handy kommt erst mitten in der Runde dazu, und der Party-Modus lässt sich wieder beenden', async ({ page, world, browser }) => {
  const b = new Broker(); await b.attach(page); sure(world); await ready(page, world); await begin(page); await running(page); await guess(page, 1988); await page.waitForTimeout(300);
  await tap(page, 'Runde verlassen'); await tap(page, 'Mit Handys spielen'); await tap(page, 'QR-Code zeigen'); await expect(page.locator('.lobby')).toBeVisible(); const { code } = (await round(page)).party, phone = await guest(browser, b, code); await ui(phone, 'Weiterspielen');
  await expect(page.locator('.play.beam .number')).toHaveText('1988'); await expect(phone.locator('.number')).toHaveText('1988'); await expect.poll(() => world.player.is_playing).toBe(true);
  // Akku leer: Ein anderes Handy kommt über das Symbol oben dazu.
  await page.waitForTimeout(400); await tap(page, 'Handys: 1 verbunden'); await expect(page.locator('.party-sheet .qr')).toBeVisible(); const other = await guest(browser, b, code); await expect(other.locator('.number')).toHaveText('1988'); await expect(page.locator('.scrim')).toHaveCount(0);
  await tap(page, 'Handys: 2 verbunden'); await tap(page, 'Party-Modus beenden'); await expect(page.locator('.play:not(.beam)')).toBeVisible(); expect((await round(page)).party).toBeFalsy(); await expect(page.locator('.play .number')).toHaveText('1988'); await expect(phone.getByText('Pause.')).toBeVisible();
});
test('Falscher oder halber Code: klare Worte, Code von Hand eingeben klappt', async ({ page, world, browser }) => {
  const b = new Broker(), code = await invite(page, world, b), phone = await guest(browser, b, 'ABC'); await expect(phone.getByText('Dieser Link ist unvollständig')).toBeVisible();
  await phone.getByLabel('Code').fill('abc'); await ui(phone, 'Verbinden'); await expect(phone.getByText('Der Code hat acht Zeichen')).toBeVisible(); await phone.getByLabel('Code').fill(`${code.slice(0, 4).toLowerCase()} ${code.slice(4).toLowerCase()}`); await ui(phone, 'Verbinden'); await expect(phone.getByText('Verbunden')).toBeVisible();
  const lost = await guest(browser, b, 'ZZZZ9999'); await expect(lost.getByText('Das iPad meldet sich nicht')).toBeVisible({ timeout: 20000 }); await expect(lost.getByRole('button', { name: 'Anderen Code eingeben' })).toBeVisible();
});
