// Version 6: Statistik über alle Runden, rückwirkend aus dem Verlauf älterer Versionen.
const { test, expect, ALL, past, begin, ready, guess, tap, current, sure, store } = require('./base.cjs');
const old = ALL.filter((t) => t.orig >= 1970 && t.orig < 1980).slice(0, 4), eighty = ALL.filter((t) => t.orig >= 1980 && t.orig < 1990).slice(0, 4);
const f = (page, t) => page.locator('.fact', { hasText: t }).locator('b');
const open = async (page) => { await page.reload(); await page.locator('.home').waitFor(); await tap(page, 'Statistik'); await page.locator('.stats .fact').first().waitFor(); };

test('Verlauf aus Version 5 zählt rückwirkend mit', async ({ page, world }) => {
  await ready(page, world); await past(page, [{ ago: 9, songs: eighty.map((s, i) => [s, [0, 1, 2, 5][i]]) }, { ago: 2, songs: old.map((s, i) => [s, [0, 12, 12, 12][i]]) }, { ago: 1, mode: 'title', songs: eighty.map((s) => [s, 0]) }]); await open(page);
  await expect(f(page, 'Runden')).toHaveText('3'); await expect(f(page, 'Songs').first()).toHaveText('12'); await expect(f(page, 'Spielzeit')).toHaveText('12 min'); await expect(page.locator('.foot-note')).toContainText('geschätzt');
  await expect(f(page, 'auf ±2')).toHaveText('50 %'); await expect(f(page, 'Genau')).toHaveText('25 %'); await expect(f(page, 'im Schnitt')).toHaveText('5,5');
  await expect(page.locator('.edge-d').first()).toContainText('80er'); await expect(page.locator('.edge-d').first()).toContainText('75 %'); await expect(page.locator('.edge-d').last()).toContainText('25 %'); await expect(page.locator('.tops')).toContainText('Party für alle');
  // Entwicklung: zwei Tage, antippbar, umschaltbar
  await expect(page.locator('.col1')).toHaveCount(2); await expect(page.locator('.chart-say')).toContainText('25 % Treffer'); await page.locator('.col1').first().tap(); await expect(page.locator('.chart-say')).toContainText('75 % Treffer'); const r = await page.locator('.col1').last().boundingBox(); await page.locator('.plot').dispatchEvent('pointermove', { clientX: r.x + 5, clientY: r.y + 5, pointerType: 'touch', bubbles: true }); await expect(page.locator('.chart-say'), 'mit dem Finger darüberfahren').toContainText('25 % Treffer'); await page.locator('.col1').first().tap(); await page.getByRole('radio', { name: 'Songs' }).tap(); await expect(page.locator('.chart-say')).toContainText('4 Songs');
  // Bei alten Songs im Modus „Titel & Künstler“ wurde „gewusst“ nicht gespeichert: Das steht ehrlich da.
  await page.getByRole('radio', { name: 'Titel & Künstler' }).tap(); await expect(page.locator('.stats')).toContainText('wurde noch nicht gemerkt'); await expect(f(page, 'Titel gewusst')).toHaveText('–');
});
test('Neue Runden kommen genau dazu, mit Playlist und Spielzeit', async ({ page, world }) => {
  sure(world); await ready(page, world); await begin(page); for (const off of [0, 1, 5]) { const s = await current(page); await guess(page, s.orig - off); await tap(page, 'Aufdecken'); await page.locator('.play.open').waitFor(); await tap(page, 'Weiter'); await expect(page.locator('.play:not(.open)')).toBeVisible(); }
  await page.waitForTimeout(700); await page.locator('.p-key.skip').tap(); await expect(page.locator('#toast')).toContainText('Übersprungen'); await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await tap(page, 'Statistik'); await expect(f(page, 'Runde')).toHaveText('1'); await expect(f(page, 'Songs').first()).toHaveText('3'); await expect(f(page, 'auf ±2')).toHaveText('67 %'); await expect(f(page, 'Beste Serie')).toHaveText('2'); await expect(page.locator('.foot-note')).toHaveCount(0); await expect(page.locator('.tops')).toContainText('3 Songs'); await expect(page.locator('.stats')).toContainText('Sobald ihr an zwei verschiedenen Tagen');
  const h = await store(page, 'history'); expect(h.every((e) => e.r && e.in[0][1] === 'Party für alle')).toBe(true);
});
test('Jahr nachträglich korrigiert: Die Statistik rechnet mit dem richtigen', async ({ page, world }) => {
  await ready(page, world); await past(page, [{ ago: 1, songs: [[eighty[0], 0], [eighty[1], 0]] }]); await page.evaluate(async (k) => { const d = await new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => ok(r.result); }), t = d.transaction(['fixes', 'history'], 'readwrite'); const s = t.objectStore('fixes'); s.put({ [s.keyPath]: k, year: 1950 }); await new Promise((ok) => { t.oncomplete = ok; }); d.close(); }, eighty[0].api.id); await open(page); await expect(f(page, 'auf ±2')).toHaveText('50 %');
});
test('Viele Abende werden zu Wochen und Monaten zusammengefasst, das Diagramm bleibt ruhig', async ({ page, world }) => {
  await ready(page, world); await past(page, Array.from({ length: 200 }, (_, i) => ({ ago: i * 2, songs: ALL.slice(i % 90, i % 90 + 5).map((s, j) => [s, j]) }))); await open(page); await expect(f(page, 'Songs').first()).toHaveText('1.000'); const n = await page.locator('.col1').count(); expect(n).toBeGreaterThan(8); expect(n).toBeLessThanOrEqual(14); await expect(page.locator('.chart-say')).toContainText(/2\d\d\d/);
});
test('Verlauf hängt: Nach kurzer Zeit gibt es einen Ausweg', async ({ page, world }) => {
  await ready(page, world); await past(page, [{ ago: 1, songs: [[eighty[0], 0]] }]); await page.evaluate(() => { const real = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (s, m) { return s === 'history' && !window.__frei ? { objectStore: () => ({ getAll: () => ({}) }) } : real.call(this, s, m); }; }); await tap(page, 'Statistik'); await expect(page.getByText('Einen Moment')).toBeVisible(); await expect(page.getByText('gerade nicht lesbar')).toBeVisible({ timeout: 10000 }); await page.evaluate(() => { window.__frei = true; }); await tap(page, 'Nochmal versuchen'); await expect(page.locator('.stats .fact').first()).toBeVisible();
});
