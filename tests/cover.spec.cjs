// Cover antippen: groß im Vollbild, auf iPad und iPhone. Vor dem Aufdecken ist nirgends ein Cover zu sehen oder anzutippen.
const { test: base, expect, SIZES, ready, begin, tap, current, running, guess } = require('./base.cjs');
const box = (l) => l.evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; });
const big = (page) => page.getByRole('button', { name: 'Cover groß zeigen' }), view = (page) => page.locator('.viewer');
const open = async (page) => { await big(page).last().tap(); await expect(page.locator('.viewer.on')).toBeVisible(); await expect.poll(() => view(page).evaluate((e) => +getComputedStyle(e).opacity)).toBe(1); await page.waitForTimeout(120); };
const close = async (page) => { await view(page).getByRole('button', { name: 'Schließen' }).tap(); await expect(view(page)).toHaveCount(0); };

for (const name of ['pad', 'padhoch', 'mini', 'halb', 'gross', 'klein', 'quer', 'querklein']) base.describe(name, () => {
  const { safe, ...size } = SIZES[name]; base.use({ ...size, safe });
  base(`Cover im Vollbild, ${name}: groß, ganz zu sehen, X oben links daneben`, async ({ page, world }) => {
    await ready(page, world); await begin(page); await running(page); await expect(big(page), 'vor dem Aufdecken nichts').toHaveCount(0); await expect(page.locator('.play img')).toHaveCount(0);
    await tap(page, 'Aufdecken'); await page.waitForTimeout(500); await open(page); const pic = await box(view(page).locator('img')), x = await box(view(page).getByRole('button')), { width: w, height: h } = size.viewport;
    expect(Math.abs(pic.width - pic.height)).toBeLessThan(1); expect(pic.width, 'groß').toBeGreaterThan(Math.min(w - safe[2] - safe[3], h - safe[0] - safe[1]) * 0.8);
    expect(pic.left).toBeGreaterThanOrEqual(safe[2]); expect(pic.right).toBeLessThanOrEqual(w - safe[3]); expect(pic.top).toBeGreaterThanOrEqual(safe[0]); expect(pic.bottom).toBeLessThanOrEqual(h - safe[1]);
    expect(x.left).toBeLessThan(w * 0.2); expect(x.left).toBeGreaterThanOrEqual(safe[2]); expect(x.top).toBeGreaterThanOrEqual(safe[0]); expect(x.width).toBeGreaterThanOrEqual(44); expect(x.right <= pic.left || x.bottom <= pic.top, 'X liegt nicht auf dem Bild').toBe(true);
    const back = await view(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [getComputedStyle(e).backgroundColor, r.width, r.height]; }); expect(back).toEqual(['rgb(5, 8, 9)', w, h]);
    // Doppeltipp auf das X: Darunter liegt „Runde verlassen“. Der zweite Tipp darf dort nicht ankommen.
    const at = [(x.left + x.right) / 2, (x.top + x.bottom) / 2]; await page.touchscreen.tap(...at); await page.touchscreen.tap(...at); await expect(view(page)).toHaveCount(0); await expect(page.locator('.sheet')).toHaveCount(0); await expect(page.locator('.play.open')).toBeVisible(); await expect(page.locator('.play.playing'), 'die Musik läuft weiter').toBeVisible();
  });
});
const test = base;
test('Cover weich ein und aus, größeres Bild wird nachgeladen, daneben tippen und Escape schließen', async ({ page, world }) => {
  // Einträge aus früheren Versionen kennen nur das kleine Bild. Die Adresse des großen folgt daraus.
  const list = world.lists['3cEYpjA9oz9GiPac4AsH4n']; list.items = list.items.map((t) => ({ ...t, album: { ...t.album, images: [{ url: 'https://i.scdn.co/image/ab67616d00001e0277', width: 300, height: 300 }] } }));
  await ready(page, world); await begin(page); await page.evaluate(() => { window.seen = []; const look = () => { const v = document.querySelector('.viewer'); if (v) window.seen.push(+getComputedStyle(v).opacity); requestAnimationFrame(look); }; look(); });
  await tap(page, 'Aufdecken'); await page.waitForTimeout(500); await open(page); await expect(view(page).locator('img')).toHaveAttribute('src', 'https://i.scdn.co/image/ab67616d0000b27377'); let seen = await page.evaluate(() => window.seen); expect(seen.filter((o) => o > 0.02 && o < 0.98).length, `Einblenden ${seen.slice(0, 30)}`).toBeGreaterThan(3);
  await page.evaluate(() => { window.seen = []; }); await page.touchscreen.tap(size0.width - 20, size0.height - 60); await expect(view(page)).toHaveCount(0); seen = await page.evaluate(() => window.seen); expect(seen.filter((o) => o > 0.02 && o < 0.98).length, `Ausblenden ${seen.slice(0, 30)}`).toBeGreaterThan(3);
  await open(page); await page.keyboard.press('Escape'); await expect(view(page)).toHaveCount(0); await expect(page.locator('.play.open')).toBeVisible();
});
const size0 = SIZES.gross.viewport;
test('Cover an der Schnur, im Rückblick und im Verlauf: über dem Blatt, danach ist das Blatt noch da', async ({ page, world }) => {
  await ready(page, world); await begin(page); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); const s = await current(page), check = async () => { await page.locator('.scrim.on:not(.new)').waitFor(); await expect(page.locator('.sheet .cov')).toBeVisible(); await open(page); await expect(view(page).locator('img')).toHaveAttribute('src', s.api.album.images[0].url); await close(page); await expect(page.locator('.sheet')).toBeVisible(); await tap(page, 'Schließen'); await page.locator('.scrim').waitFor({ state: 'detached' }); };
  await page.locator('.peg .card').first().tap(); await check(); await tap(page, 'Runde verlassen'); await tap(page, 'Runde beenden und zurückblicken'); await page.locator('.recap .peg .card').first().tap(); await check();
  await tap(page, 'Zur Startseite'); await tap(page, 'Verlauf'); await page.locator('.cell').first().tap(); await check();
});
test('Nie zu früh: Auch bei „Titel & Künstler“ gibt es vor dem Aufdecken und beim nächsten Song kein Cover', async ({ page, world }) => {
  await ready(page, world); await page.getByRole('radio', { name: /^Titel & Künstler/ }).tap(); await begin(page); await running(page); await expect(page.locator('.play img')).toHaveCount(0); await tap(page, 'Aufdecken'); await expect(big(page)).toBeVisible(); await page.waitForTimeout(500);
  await tap(page, 'Weiter'); await page.waitForTimeout(60); expect(await page.locator('.zoom').evaluateAll((l) => l.every((e) => e.closest('[inert]'))), 'das alte Cover ist beim Wechsel nicht mehr antippbar').toBe(true); await page.waitForTimeout(700); await expect(page.locator('.play img')).toHaveCount(0);
});
test('Ohne Cover: der Platzhalter lässt sich nicht antippen', async ({ page, world }) => {
  world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = world.lists['3cEYpjA9oz9GiPac4AsH4n'].items.map((t) => ({ ...t, album: { ...t.album, images: [] } })); await ready(page, world); await begin(page); await tap(page, 'Aufdecken'); await expect(page.locator('.song .nocover')).toBeVisible(); await expect(big(page)).toHaveCount(0);
});
