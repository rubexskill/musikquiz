// Bildschirmfotos aller Ansichten.   node tests/shots.cjs [ordner] [größe]
const { webkit } = require('playwright'); const { World, SIZES, asApp, signIn, addPlaylist, home, begin, guess, ALL } = require('./mock.cjs');
const dir = process.argv[2] ?? 'test-results/bilder', only = process.argv[3]?.split(',');
(async () => {
  const b = await webkit.launch(process.env.WEBKIT ? { executablePath: process.env.WEBKIT } : {});
  await Promise.all(Object.entries(SIZES).filter(([n]) => !only || only.includes(n)).map(async ([name, { safe, ...size }]) => {
    const c = await b.newContext({ ...size, deviceScaleFactor: +(process.env.SCALE ?? 1), locale: 'de-DE', serviceWorkers: 'block' }), p = await c.newPage(), w = new World(); w.unknown.add(8);
    p.on('pageerror', (e) => console.log(name, 'FEHLER', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/unsafe-inline|Service Worker|404/.test(m.text()) && console.log(name, m.text()));
    let n = 0; const shot = async (t) => { await p.waitForTimeout(450); await p.screenshot({ path: `${dir}/${name}-${String(++n).padStart(2, '0')}-${t}.png` }); };
    try {
      await asApp(p, { safe }); await w.attach(p); await p.goto('http://127.0.0.1:4173/musikquiz/'); await shot('willkommen');
      await signIn(p); await shot('erste-playlist'); await addPlaylist(p); await p.waitForTimeout(3000); await shot('set'); await p.locator('.scroll').evaluate((e) => e.scrollTo(0, 9999)); await shot('set-unten'); await home(p); await shot('start');
      await p.getByRole('button', { name: 'Runde starten' }).tap(); await shot('hinweis'); await p.getByRole('button', { name: 'Verstanden, los' }).tap(); await p.locator('.play.playing').waitFor(); await p.waitForTimeout(1800); await shot('hoeren');
      await p.getByRole('button', { name: 'Hinweis: Jahrzehnt' }).tap(); await p.getByRole('button', { name: 'Hinweis: Künstler' }).tap(); await p.getByRole('button', { name: 'Hinweis: Titel' }).tap(); await p.getByRole('button', { name: 'Hinweis: Herkunft' }).tap().catch(() => {}); await p.waitForTimeout(1500);
      const cur = await p.evaluate(() => JSON.parse(localStorage['jahrgang.round']).cur); const y = ALL.find((t) => t.api.id === cur.id).orig; await guess(p, y - 2); await shot('tipp');
      await p.getByRole('button', { name: 'Aufdecken' }).tap(); await p.waitForTimeout(900); await shot('aufgedeckt'); await p.getByRole('switch', { name: 'Künstler gewusst' }).tap(); await shot('gewusst');
      await p.locator('.fix').first().tap(); await shot('jahr-korrigieren'); await p.getByRole('button', { name: 'Schließen' }).tap(); await p.waitForTimeout(300);
      w.devices = []; w.player.is_playing = false; await p.getByRole('button', { name: 'Weiter', exact: true }).tap(); await p.locator('.errcard').waitFor(); await shot('kein-geraet');
    } catch (e) { console.log(name, 'ABBRUCH', e.message.slice(0, 300)); await shot('abbruch'); }
    await c.close();
  }));
  await b.close();
})();
