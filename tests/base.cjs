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
const current = async (page) => { let r; await expect.poll(async () => (r = await round(page))?.cur?.id).toBeTruthy(); return M.EVERY.find((t) => t.api.id === r.cur.id); };
const tap = (page, name) => page.getByRole('button', { name, exact: true }).tap();
// Runde vorzeitig beenden: Knopf, dann einmal bestätigen.
const finish = async (page) => { await tap(page, 'Runde beenden'); await tap(page, 'Beenden und zurückblicken'); };
const store = (page, name) => page.evaluate((s) => new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }), name);
// Wartet, bis alle Jahre geprüft sind (100 Songs brauchen echt etwa 20 Sekunden, weil höchstens 1 Anfrage/s erlaubt ist).
const allYears = (page, n = 100) => expect.poll(async () => (await store(page, 'years')).length, { timeout: 60000 }).toBeGreaterThanOrEqual(n);
// Musik läuft und die App hat das geprüft.
const running = (page) => expect(page.locator('.play.playing .status')).toHaveText('');
// Nur Songs mit eindeutigem Jahr: Zeigt Spotify genau ein Jahr später, sind Single- und Album-Jahr beide richtig (siehe years.js).
const sure = (world) => { world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = M.ALL.filter((t) => parseInt(t.api.album.release_date, 10) - t.orig !== 1).map((t) => t.api); };
// Verlauf, wie ihn Version 5 gespeichert hat: ohne Zugehörigkeit zu einer Runde, ohne „gewusst“, ohne Spielzeit.
// evenings: [{ ago: Tage, mode, set, songs: [[Song, Abstand zum Jahr]] }]. Zwischen zwei Songs liegt immer eine Minute.
const DAY = 864e5, seven = () => new Date().setHours(19, 0, 0, 0);
const past = (page, evenings) => page.evaluate(async (list) => { const d = await new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => ok(r.result); }), t = d.transaction('history', 'readwrite'); list.forEach((e) => t.objectStore('history').put(e)); await new Promise((ok) => { t.oncomplete = ok; }); d.close(); },
  evenings.flatMap((v) => v.songs.map(([s, off], i) => ({ at: seven() - v.ago * DAY + i * 60000, k: s.api.id, id: s.api.id, title: s.api.name, artists: s.api.artists.map((a) => a.name), img: '', url: '', year: s.orig, guess: v.mode === 'title' ? null : s.orig - off, skipped: false, set: v.set ?? 'Party für alle', mode: v.mode ?? 'year' }))));
// Macht aus der laufenden Runde eine, wie Version 4 sie gespeichert hat.
const asV4 = (page) => page.evaluate(async () => {
  const r = JSON.parse(localStorage['jahrgang.round']); delete r.ms; delete r.about; delete r.sel.even; if (r.cur) { delete r.cur.span; delete r.cur.in; } localStorage['jahrgang.round'] = JSON.stringify(r);
  const d = await new Promise((ok) => { const q = indexedDB.open('jahrgang'); q.onsuccess = () => ok(q.result); }), t = d.transaction(['history', 'meta'], 'readwrite'), h = t.objectStore('history'), m = t.objectStore('meta');
  h.getAll().onsuccess = (e) => e.target.result.forEach((x) => { delete x.r; delete x.knows; delete x.in; h.put(x); }); m.getAllKeys().onsuccess = (e) => e.target.result.filter((k) => /^round-/.test(k)).forEach((k) => m.delete(k));
  await new Promise((ok) => { t.oncomplete = ok; }); d.close();
});
module.exports = { ...M, finish, past, asV4, sure, test, expect, round, current, tap, store, allYears, running };
