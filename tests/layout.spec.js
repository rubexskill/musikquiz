// Prüft jede Ansicht in vier iPhone-Formaten: nichts überlappt, nichts ragt über den Rand,
// kein Text ist abgeschnitten, nichts liegt unter Dynamic Island oder Home-Balken.
const { test, expect } = require('playwright/test');
const { phone, signedIn, addPlaylist, back, PHONES, PL } = require('./helpers.js');
const { track, entry } = require('./mock.js');

const audit = (page, selectors, d) => page.evaluate(([sels, d]) => {
  const out = []; const W = innerWidth, H = innerHeight;
  const vis = (e) => { const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.width > 0 && c.visibility !== 'hidden' && !e.closest('[inert]'); };
  const els = sels.flatMap((s) => [...document.querySelectorAll(s)].filter(vis).map((e, i) => ({ n: `${s}#${i}`, e, r: e.getBoundingClientRect() })));
  for (const { n, e, r } of els) {
    if (r.left < (d.sal || 0) - 1 || r.right > W - (d.sar || 0) + 1 || r.top < d.sat - 1 || r.bottom > H - d.sab + 1) out.push(`${n} ragt hinaus: ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.matches('.res .song, .meta, .face, .discbox')) out.push(`${n} Text zu breit: ${e.scrollWidth} > ${e.clientWidth} „${e.textContent.slice(0, 40)}“`);
  }
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (x > 1 && y > 1) out.push(`${a.n} und ${b.n} überlappen um ${Math.round(x)}×${Math.round(y)}`);
  }
  return out;
}, [selectors, d]);

for (const [name, d] of Object.entries(PHONES)) {
  test(`Layout ${name}`, async ({ browser }) => {
    const { page, world, context } = await phone(browser, name, { calm: true });
    // härtester Fall: sehr langer Titel und Künstler
    world.lists[PL.gute].items = [entry(track(0, { name: 'Es ist an der Zeit, dass wir Donaudampfschifffahrtsgesellschaften besingen und niemals aufhören (Deluxe Edition)', artists: [{ name: 'Die Fantastischen Rhabarberbarbarabarbarbaren & Freunde' }] }))];
    await signedIn(page, world); await page.locator('.logo').waitFor(); await page.waitForTimeout(700);
    const check = async (label, sel) => expect.soft(await audit(page, sel, d), `${label} (${name})`).toEqual([]);
    await check('Einrichten', ['.logo', '.claim', '.step', '.tab', '.version']);
    await addPlaylist(page); await back(page); await page.waitForTimeout(700);
    await page.evaluate(() => document.getElementById('toast').classList.remove('on'));
    await check('Start', ['.logo', '.claim', '.setcard', '.progress', '.seg', '.homemain .cta', '.tab', '.version']);
    await page.getByRole('button', { name: 'Runde starten' }).click(); await page.locator('html[data-audio=playing]').waitFor(); await page.waitForTimeout(350);
    const game = ['.bar .round', '.count', '.score', '.discbox', '.tool', '.hint', '.year', '.dec', '.foot .cta'];
    await check('Spiel', game); await check('Rad', ['.tool', '.hint', '.decades', '.dial', '.foot .cta'].filter((s) => s !== '.dial'));
    const [dial, cta] = await Promise.all([page.locator('.dial').boundingBox(), page.locator('.foot .cta').boundingBox()]); expect.soft(dial.y + dial.height, 'Rad endet über dem Knopf').toBeLessThanOrEqual(cta.y + 1);
    expect.soft((await page.locator('.discbox').boundingBox()).width, 'Schallplatte groß genug').toBeGreaterThan(name === 'se' || name === 'quer' ? 130 : 220);
    await page.getByRole('button', { name: /Jahrzehnt −1/ }).click(); await page.getByRole('button', { name: /Anfangsbuchstabe/ }).click(); await page.waitForTimeout(250); await check('Hilfen', game);
    await page.getByRole('button', { name: 'Aufdecken' }).click(); await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Gewusst', exact: true }).nth(0).click(); await page.getByRole('button', { name: 'Gewusst', exact: true }).nth(1).click();
    await check('Aufgedeckt', ['.bar .round', '.count', '.score', '.bigyear', '.diff', '.tip', '.res .cover', '.res .meta', '.fix', '.minidisc', '.ans', '.ansrow > span', '.pts', '.foot .cta']);
    await page.locator('.fix').click(); await page.waitForTimeout(100); await check('Korrektur', ['.sheethead h2', '.sheethead .round', '.sheet .chip', '.stepper', '.sheetacts .cta']); await page.getByRole('button', { name: 'Schließen' }).click();
    await page.getByRole('button', { name: 'Runde beenden' }).click(); await page.waitForTimeout(100); await check('Pause', ['.sheethead h2', '.sheethead .round', '.sheetbody p', '.sheetacts > *']);
    await page.getByRole('button', { name: /auswerten/ }).click(); await page.waitForTimeout(300); await check('Auswertung', ['.foot .cta', '.two2 > *']);
    await context.close();
  });
}
