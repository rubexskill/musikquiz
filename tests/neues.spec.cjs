// Version 10, Teil 2 und 3: Rahmen, Startpunkt, „Nicht mehr spielen“, Geräusch, Fehler-Runde, Kurz-Ausschnitt.
const { test, expect, ALL, APP, SIZES, begin, ready, guess, tap, current, running, round, sure, store, finish, asApp, World, signIn, addPlaylist, home } = require('./base.cjs');
const lum = (c) => { const [r, g, b] = c.map((x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('Rahmen der neuen Karte: hell, mit dunklem Spalt, auf jeder Jahrzehnt-Farbe gut zu sehen, nur an einer Karte', async ({ page, world }) => {
  sure(world); await ready(page, world); await begin(page); await running(page); await tap(page, 'Aufdecken'); await expect(page.locator('.peg.new')).toHaveCount(1); await tap(page, 'Weiter'); await expect(page.locator('.peg')).toHaveCount(1); await expect(page.locator('.peg.new')).toHaveCount(0); await running(page); await tap(page, 'Aufdecken'); await expect(page.locator('.peg')).toHaveCount(2); await expect(page.locator('.peg.new')).toHaveCount(1);
  const shadow = await page.locator('.peg.new .c-in').evaluate((e) => getComputedStyle(e).boxShadow), rings = [...shadow.matchAll(/rgba?\(([^)]+)\) 0px 0px 0px ([\d.]+)px/g)].map((m) => ({ c: m[1].split(',').map(Number), w: +m[2] })); expect(rings.length).toBe(2);
  const [gap, rim] = rings; expect(gap.w).toBeGreaterThanOrEqual(1.5); expect(rim.w - gap.w).toBeGreaterThanOrEqual(2.4); expect(shadow).toMatch(/rgba\([^)]*0\.\d+\) 0px 0px \d/); // dazu das Leuchten
  const cards = await page.evaluate(async () => { const { COLORS } = await import('./js/card.js'); return Object.values(COLORS).flat().map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16))); }); expect(cards.length).toBe(16);
  for (const c of cards) expect(contrast(c, gap.c), `Karte ${c} gegen den Spalt`).toBeGreaterThan(4); expect(contrast(gap.c, rim.c), 'Spalt gegen den Rand').toBeGreaterThan(12);
});
