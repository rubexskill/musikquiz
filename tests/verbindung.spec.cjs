// Version 10, Punkt 1: Die Verbindung zwischen iPad und Handys, unabhängig vom Spiel.
const { test, expect } = require('playwright/test'), { Broker, HOSTS } = require('./broker.cjs');
const URL0 = 'http://127.0.0.1:4173/musikquiz/x.html';
const open = async (browser, broker, role, me, code = 'ABCD2345') => {
  const c = await browser.newContext(); await broker.attach(c); const p = await c.newPage(); await p.route('**/x.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><p>x' })); await p.goto(URL0);
  await p.evaluate(async ([role, me, code]) => { const m = await import('/musikquiz/js/link.js'); window.got = []; window.L = m.link({ code, role, me, onMessage: (b, f) => window.got.push([f, b]) }); await window.L.ready; }, [role, me, code]);
  p.up = (n) => expect.poll(() => p.evaluate(() => window.L.up), { timeout: 15000 }).toBe(n); p.say = (b) => p.evaluate((x) => window.L.send(x), b); p.heard = () => p.evaluate(() => window.got); return p;
};
test('Jede Nachricht kommt genau einmal an, in der richtigen Reihenfolge und nur bei der anderen Seite', async ({ browser }) => {
  const b = new Broker(), pad = await open(browser, b, 'h', 'pad'), a = await open(browser, b, 'g', 'anna'), c = await open(browser, b, 'g', 'ben'), other = await open(browser, b, 'g', 'fremd', 'WXYZ2345');
  for (const p of [pad, a, c, other]) await p.up(3);
  for (let i = 1; i <= 20; i++) await a.say({ n: i }); await pad.say({ hallo: 'Grüße 🎵' });
  await expect.poll(async () => (await pad.heard()).length).toBe(20); expect((await pad.heard()).map((x) => x[1].n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1)); expect((await pad.heard())[0][0]).toBe('anna');
  for (const p of [a, c]) await expect.poll(p.heard).toEqual([['pad', { hallo: 'Grüße 🎵' }]]); expect(await other.heard(), 'andere Runde').toEqual([]);
  expect(b.heard.length).toBe(63); for (const m of b.heard) { expect(m.topic).toMatch(/^music\/[0-9a-f]{32}\/[hg]$/); expect(m.body.toString('latin1')).not.toMatch(/hallo|anna|ABCD2345/); }
});
test('Zwei von drei Vermittlern fallen aus: Es läuft weiter. Fallen alle aus, kommt das Wichtigste danach an', async ({ browser }) => {
  const b = new Broker(), pad = await open(browser, b, 'h', 'pad'), a = await open(browser, b, 'g', 'anna'); for (const p of [pad, a]) await p.up(3);
  b.kill(HOSTS[0]); b.kill(HOSTS[1]); await a.up(1); await a.say({ n: 1 }); await expect.poll(pad.heard).toEqual([['anna', { n: 1 }]]);
  b.kill(HOSTS[2]); await a.up(0); await a.say({ n: 2 }); b.down.clear(); await a.up(3); await pad.up(3); await a.say({ n: 3 });
  await expect.poll(async () => (await pad.heard()).at(-1), { timeout: 10000 }).toEqual(['anna', { n: 3 }]);
});
