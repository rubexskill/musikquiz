// Version 10, Teil 1: Party-Modus. Das iPad ist der Spielleiter, jedes Handy eine eigene Seite. Alle reden über den nachgebauten Vermittler.
const { test, expect, SIZES, ready, begin, guess, tap, round, current, running, sure, guest, store } = require('./base.cjs'), { Broker, HOSTS } = require('./broker.cjs'), { problems } = require('./blick.cjs');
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

// ---- Jeder mit eigenem Handy ----
const NAMES = ['Anna', 'Ben', 'Clara'];
const crowd = async (page, world, browser, { easy = false, names = NAMES, size } = {}) => {
  const b = new Broker(); await b.attach(page); sure(world); await ready(page, world); await tap(page, 'Mit Handys spielen'); await page.getByRole('radio', { name: /Jeder mit eigenem Handy/ }).tap(); if (easy) await page.getByRole('radio', { name: 'Locker' }).tap();
  await tap(page, 'QR-Code zeigen'); await tap(page, 'Verstanden, los'); await expect(page.locator('.lobby .qr')).toBeVisible(); const code = await page.evaluate(() => history.state.arg.party.code);
  const all = await Promise.all(names.map(() => guest(browser, b, code, { size }))); for (const [i, n] of names.entries()) { const p = all[i]; await p.getByLabel('Dein Name').fill(n); await ui(p, 'Mitspielen'); await expect(p.getByText(`Du bist dabei, ${n}`)).toBeVisible(); }
  return { b, code, all };
};
const go = async (page, all) => { await tap(page, 'Runde starten'); for (const p of all) await expect(p.locator('.play.each .dial')).toBeVisible(); await running(page); return current(page); };
const tipp = async (p, y) => { await guess(p, y); await ui(p, 'Fertig'); await expect(p.getByRole('button', { name: 'Tipp ändern' })).toBeVisible(); };
const pts = async (p, n) => expect(p.locator('.g-pts b')).toHaveText(String(n));

test('Gegen Freunde: alle tippen, dann wird aufgedeckt, Punkte zählen, weiter erst wenn alle so weit sind', async ({ page, world, browser }) => {
  test.slow(); const { all, b } = await crowd(page, world, browser), [anna, ben, clara] = all; await expect(page.locator('.lobby .tag')).toHaveText(NAMES); const s = await go(page, all);
  await expect(anna.locator('.hints, .deck')).toHaveCount(0); await expect(page.locator('.beam .dial')).toHaveCount(0); await expect(page.locator('.beam .streak .flame')).toHaveCount(0);
  await tipp(anna, s.orig); await expect(page.locator('.tag.ok')).toHaveText(['Anna']); await expect(page.locator('.crowd-n')).toHaveText('1 von 3 hat getippt'); await expect(anna.locator('.g-wait').first()).toContainText('Ben und Clara fehlen noch');
  await tipp(ben, s.orig - 3); await ui(ben, 'Tipp ändern'); await expect(page.locator('.tag.ok')).toHaveCount(1); await tipp(ben, s.orig - 4); expect(await page.locator('.play').innerHTML(), 'Tipps bleiben geheim').not.toContain(String(s.orig - 4)); await page.waitForTimeout(900); await expect(page.locator('.play.open')).toHaveCount(0);
  await tipp(clara, s.orig - 25); await expect(page.locator('.play.open')).toBeVisible();
  for (const p of all) { await expect(p.locator('.g-card .c-year')).toHaveText(String(s.orig)); await expect(p.locator('.g-card .c-title')).toHaveText(words(s)[0]); await expect(p.locator('.g-card .c-artist')).toContainText(words(s)[1]); }
  await expect(anna.locator('.verdict b')).toHaveText('Genau!'); await expect(ben.locator('.verdict b')).toHaveText('4 Jahre daneben'); await expect(ben.locator('.g-plus')).toHaveText('+6 Punkte'); await pts(anna, 10); await pts(ben, 6); await pts(clara, 0);
  await expect(page.locator('.verdict.team b')).toHaveText('Genau! Anna'); await expect(page.locator('.scores li b')).toHaveText(NAMES); await expect(page.locator('.scores .plus')).toHaveText(['+10', '+6', '+0']); for (const p of all) await expect(p.locator('.peg')).toHaveCount(1); await expect(page.locator('.play .peg')).toHaveCount(1);
  // Die Musik läuft weiter, bis alle „Weiter“ getippt haben.
  await ui(anna, 'Weiter'); await ui(ben, 'Weiter'); await expect(page.locator('.scores .ok b')).toHaveText(['Anna', 'Ben']); await expect(page.locator('.crowd.out .crowd-n')).toHaveText('2 von 3 sind weiter'); await expect(ben.locator('.answer .g-wait')).toHaveText('Clara fehlt noch.'); await page.waitForTimeout(1000); await expect(page.locator('.play.open')).toBeVisible(); expect(world.player.is_playing).toBe(true);
  await ui(clara, 'Weiter'); await expect(page.locator('.count')).toHaveText('2 von 10'); for (const p of all) { await expect(p.locator('.count')).toHaveText('2 von 10'); await expect(p.locator('.number')).toHaveClass(/faint/); }
  const r = await round(page); expect(Object.values(r.items[0].tips).sort()).toEqual([s.orig, s.orig - 4, s.orig - 25].sort()); expect(r.items[0].guess).toBeNull(); const h = (await store(page, 'history'))[0]; expect(h.guess).toBeNull(); expect(h.knows).toBeUndefined();
  for (const m of b.heard) expect(m.body.toString('latin1')).not.toMatch(/Anna|Clara/);
  // Der Spielleiter deckt auf, bevor alle fertig sind: Ein gedrehtes Rad zählt auch ohne „Fertig“, wer nichts gedreht hat, bleibt ohne Tipp.
  const t = await current(page); await running(page); await guess(anna, t.orig - 1); await anna.waitForTimeout(400); await tap(page, 'Aufdecken'); await expect(anna.locator('.verdict b')).toHaveText('Nur 1 Jahr daneben'); await expect(ben.locator('.verdict b')).toHaveText('Ohne Tipp'); await pts(anna, 19);
  await page.waitForTimeout(500); await tap(page, 'Weiter'); await expect(ben.locator('.count')).toHaveText('3 von 10'); await expect(ben.locator('.peg')).toHaveCount(2);
  // Zwischenstand und Ende
  await tap(page, 'Runde verlassen'); await tap(page, 'Zwischenstand'); await expect(page.locator('.recap .ranks b')).toHaveText(NAMES); await expect(page.locator('.recap .ranks strong').first()).toContainText('19'); await expect(ben.locator('.g-end li b')).toHaveText(NAMES); await page.getByRole('button', { name: 'Weiterspielen' }).first().tap(); await expect(ben.locator('.each:not(.over) .dial')).toBeVisible();
  await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden'); await tap(page, 'Beenden und zurückblicken'); await expect(page.locator('.ranking h2')).toHaveText('Anna gewinnt!'); await expect(anna.locator('.g-end h2')).toHaveText('Gewonnen!'); await expect(clara.locator('.g-end h2')).toHaveText('Platz 3');
  await tap(page, 'Noch eine Runde'); for (const p of all) { await expect(p.locator('.count')).toHaveText('1 von 10'); await pts(p, 0); await expect(p.locator('.peg')).toHaveCount(0); }
});
test('Locker: Nur kurz am Beamer, wer am nächsten dran war, und nur dieses Handy freut sich. Keine Punkte', async ({ page, world, browser }) => {
  const { all } = await crowd(page, world, browser, { easy: true }), [anna, ben, clara] = all, s = await go(page, all); await tipp(anna, s.orig - 9); await tipp(ben, s.orig - 2); await tipp(clara, s.orig - 12);
  await expect(page.locator('.verdict.team b')).toHaveText('Ben war am nächsten dran'); await expect(ben.locator('.verdict b')).toHaveText('Du warst am nächsten!'); for (const p of [anna, clara]) { await expect(p.locator('.verdict b')).toContainText('Dein Tipp:'); await expect(p.locator('body')).not.toContainText('am nächsten'); } for (const p of [page, ...all]) await expect(p.locator('.scores, .g-plus, .g-pts b')).toHaveCount(0);
  await expect(page.locator('.verdict.team b')).toHaveText(String(s.orig), { timeout: 12000 }); await expect(page.locator('.names h1')).toHaveText(words(s)[0]); await expect(clara.locator('.g-card .c-year')).toHaveText(String(s.orig)); expect(world.player.is_playing).toBe(true);
  for (const p of all) await ui(p, 'Weiter'); await expect(page.locator('.count')).toHaveText('2 von 10');
  const t = await current(page); await running(page); await tipp(anna, t.orig - 1); await tipp(ben, t.orig - 1); await tipp(clara, t.orig - 7); await expect(page.locator('.verdict.team b')).toHaveText('Anna und Ben waren am nächsten dran'); await expect(anna.locator('.verdict b')).toHaveText('Du warst am nächsten!');
});
test('Ein Handy fällt aus, eins kommt dazu, eins lädt neu, das iPad startet neu: Die Runde läuft weiter', async ({ page, world, browser }) => {
  test.slow(); const { all, b, code } = await crowd(page, world, browser), [anna, ben, clara] = all, s = await go(page, all); await tipp(anna, s.orig); await guess(ben, s.orig - 2); await ben.waitForTimeout(400); await ben.reload(); await expect(ben.locator('.each .number')).toHaveText(String(s.orig - 2)); await expect(ben.locator('.g-name')).toHaveText('Ben'); await ui(ben, 'Fertig');
  await page.waitForTimeout(300); await page.reload(); await expect(page.locator('.play.beam')).toBeVisible(); await expect(page.locator('.tag.ok')).toHaveText(['Anna', 'Ben']); await page.waitForTimeout(1500); await expect(page.locator('.play.open'), 'wartet auf Clara').toHaveCount(0);
  await clara.close(); await expect(page.locator('.play.open'), 'nach einer Weile ohne Clara').toBeVisible({ timeout: 45000 }); await pts(anna, 10); await pts(ben, 8);
  const dora = await guest(browser, b, code); await dora.getByLabel('Dein Name').fill('anna'); await ui(dora, 'Mitspielen'); await expect(dora.locator('.g-name')).toHaveText('anna 2'); await expect(dora.locator('.g-card .c-year')).toHaveText(String(s.orig)); await expect(dora.locator('.peg')).toHaveCount(1); await pts(dora, 0);
  for (const p of [anna, ben]) await ui(p, 'Weiter'); await page.waitForTimeout(900); await expect(page.locator('.play.open'), 'die Neue zählt mit').toBeVisible(); await ui(dora, 'Weiter'); await expect(page.locator('.count')).toHaveText('2 von 10');
});

// Aussehen auf fünf Paaren von Geräten, mit acht Leuten und langen Namen: nichts überlappt, nichts ist abgeschnitten.
for (const [host, phone] of [['pad', 'gross'], ['padklein', 'klein'], ['padhoch', 'max'], ['gross', 'querklein'], ['quer', 'quer']]) test.describe(`Aussehen ${host} und ${phone}`, () => {
  const { safe, ...size } = SIZES[host]; test.use({ ...size, safe });
  test('Viele Leute, lange Namen: nichts überlappt', async ({ page, world, browser }) => {
    test.slow(); const bad = [], look = async (p, where) => { await p.waitForTimeout(450); bad.push(...(await problems(p)).map((x) => `${where}: ${x}`)); }, long = ['Benjamin-Luca', 'Hildegard Marie', 'Clara', 'Donnerstagskind', 'Emil', 'Fatma', 'Gustav-Adolf'];
    const b = new Broker(); await b.attach(page); sure(world); await ready(page, world); await tap(page, 'Mit Handys spielen'); await page.getByRole('radio', { name: /Jeder mit eigenem Handy/ }).tap(); await look(page, 'Auswahl'); await tap(page, 'QR-Code zeigen'); await tap(page, 'Verstanden, los'); await expect(page.locator('.lobby .qr')).toBeVisible();
    const code = await page.evaluate(() => history.state.arg.party.code), g = await guest(browser, b, code, { size: phone }); await g.getByLabel('Dein Name').waitFor(); await look(g, 'Handy Name'); await g.getByLabel('Dein Name').fill('Wolfgang Amadé'); await ui(g, 'Mitspielen'); await g.getByText('Du bist dabei').waitFor(); await look(g, 'Handy dabei'); await page.waitForTimeout(3200); await look(page, 'Lobby');
    await tap(page, 'Runde starten'); await running(page); const s = await current(page); await look(g, 'Handy Rad');
    await page.evaluate(([names, y]) => { const r = JSON.parse(localStorage['jahrgang.round']); names.forEach((name, i) => { const id = `falsch${i}`; r.party.players.push({ id, name }); (r.cur.tips ??= {})[id] = { y: y - i - 1, ok: true }; }); const keep = JSON.stringify(r); addEventListener('pagehide', () => { localStorage['jahrgang.round'] = keep; }); }, [long, s.orig]); await page.reload(); await page.locator('.tag.ok').nth(6).waitFor(); await running(page); await look(page, 'Tippen'); if (process.env.BILD) await page.screenshot({ path: `${process.env.BILD}/a-${host}-tipp.png` });
    await guess(g, s.orig); await look(g, 'Handy Tipp'); await ui(g, 'Fertig'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(900); await look(page, 'Aufgedeckt'); if (process.env.BILD) await page.screenshot({ path: `${process.env.BILD}/a-${host}-auf.png` }); await page.waitForTimeout(1200); await look(g, 'Handy aufgedeckt'); await ui(g, 'Weiter'); await look(g, 'Handy wartet'); await look(page, 'Einer weiter');
    await tap(page, 'Weiter'); await running(page); await tap(page, 'Runde verlassen'); await tap(page, 'Zwischenstand'); await page.locator('.ranks').waitFor(); await look(page, 'Zwischenstand'); await look(g, 'Handy Zwischenstand'); await page.getByRole('button', { name: 'Weiterspielen' }).first().tap(); await page.locator('.play').waitFor();
    await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden'); await tap(page, 'Beenden und zurückblicken'); await page.locator('.ranks').waitFor(); await look(page, 'Rückblick'); await look(g, 'Handy Ende'); if (process.env.BILD) await g.screenshot({ path: `${process.env.BILD}/a-${host}-ende.png` }); expect(bad).toEqual([]);
  });
});
