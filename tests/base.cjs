// Gemeinsame Grundlage: iPhone-Größe, als Home-Bildschirm-App, mit nachgebautem Spotify. Jeder Fehler auf der Seite lässt den Test scheitern.
const { test: base, expect } = require('playwright/test'); const M = require('./mock.cjs');
const { safe, ...size } = M.SIZES.gross;
const test = base.extend({
  ...size, safe: [safe, { option: true }], standalone: [true, { option: true }],
  world: async ({ page, safe: s, standalone }, use) => {
    const w = new M.World(), bad = []; page.on('pageerror', (e) => { if (!/access control checks/.test(e.message)) bad.push(e.message); }); // WebKit meldet so auch Anfragen, die ein Neuladen abbricht
    page.on('console', (m) => { if (/Refused to|Content Security/i.test(m.text()) && !/unsafe-inline/.test(m.text())) bad.push(m.text()); });
    await M.asApp(page, { safe: s, standalone }); await w.attach(page); await use(w); expect(bad, 'Fehler auf der Seite').toEqual([]);
  },
});
// Zustand der laufenden Runde und des aktuellen Songs, wie ihn die App gespeichert hat.
const round = (page) => page.evaluate(() => JSON.parse(localStorage['jahrgang.round'] ?? 'null'));
const current = async (page) => { let r; await expect.poll(async () => (r = await round(page))?.cur?.id).toBeTruthy(); return M.ALL.find((t) => t.api.id === r.cur.id); };
const tap = (page, name) => page.getByRole('button', { name, exact: true }).tap();
const store = (page, name) => page.evaluate((s) => new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }), name);
// Wartet, bis alle Jahre geprüft sind (100 Songs brauchen echt etwa 20 Sekunden, weil höchstens 1 Anfrage/s erlaubt ist).
const allYears = (page, n = 100) => expect.poll(async () => (await store(page, 'years')).length, { timeout: 60000 }).toBeGreaterThanOrEqual(n);
// Musik läuft und die App hat das geprüft.
const running = (page) => expect(page.locator('.play.playing .status')).toHaveText('');
module.exports = { ...M, test, expect, round, current, tap, store, allYears, running };
