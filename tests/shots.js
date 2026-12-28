// Bildschirmfotos aller Ansichten: node tests/shots.js [pro|se|quer|max]
const { webkit } = require('playwright');
const { mkdirSync } = require('node:fs');
const { serve } = require('./mock.js');
const { phone, signedIn, addPlaylist, back } = require('./helpers.js');
(async () => {
  const server = await serve(); const browser = await webkit.launch();
  const which = process.argv.slice(2).length ? process.argv.slice(2) : ['pro'];
  await Promise.all(which.map(async (dev) => {
    const dir = `${__dirname}/shots/${dev}`; mkdirSync(dir, { recursive: true });
    const { page, world, errors } = await phone(browser, dev);
    const shot = (n) => page.screenshot({ path: `${dir}/${n}.png` });
    world.odd = { missing: /Westerland/, early: /Hung Up/ };
    await signedIn(page, world); await page.waitForTimeout(1200); await shot('01-einrichten');
    await addPlaylist(page); await shot('02-set'); await page.locator('.scroll').evaluate((e) => e.scrollTo(0, 9999)); await page.waitForTimeout(200); await shot('03-set-unten');
    await back(page); await page.waitForTimeout(1200); await shot('04-start');
    await page.getByRole('button', { name: 'Runde starten' }).click();
    await page.locator('html[data-audio=playing]').waitFor(); await page.waitForTimeout(900); await shot('05-spiel');
    await page.getByRole('button', { name: /Jahrzehnt −1/ }).click(); await page.getByRole('button', { name: /Anfangsbuchstabe/ }).click(); await page.waitForTimeout(900); await shot('06-hilfen');
    await page.getByRole('button', { name: 'Aufdecken' }).click();
    for (const [i, ms] of [60, 160, 160, 160, 160, 160, 200, 240, 300, 500].entries()) { await page.waitForTimeout(ms); await shot(`07-aufdecken-${i}`); }
    await page.getByRole('button', { name: 'Gewusst', exact: true }).first().click(); await page.waitForTimeout(500); await shot('08-antworten');
    await page.getByRole('button', { name: /Jahr falsch|unsicher/ }).click(); await page.waitForTimeout(500); await shot('09-korrektur');
    await page.getByRole('button', { name: 'Schließen' }).click();
    await page.getByRole('button', { name: 'Runde beenden' }).click(); await page.waitForTimeout(500); await shot('10-pause');
    await page.getByRole('button', { name: /auswerten/ }).click(); await page.waitForTimeout(900); await shot('11-auswertung');
    await page.getByRole('button', { name: 'Verlauf' }).click(); await page.waitForTimeout(400); await shot('12-verlauf'); await back(page);
    await page.getByRole('button', { name: 'Einstellungen' }).click(); await page.waitForTimeout(400); await shot('13-einstellungen'); await back(page);
    world.asleep = true; await page.getByRole('button', { name: 'Runde starten' }).click(); await page.getByText('Spotify öffnen', { exact: true }).waitFor(); await page.waitForTimeout(500); await shot('14-wecken');
    console.log(dev, 'ok', errors);
  }));
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
