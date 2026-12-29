// Bildschirmfotos aller Ansichten.   node tests/shots.cjs [ordner] [größen] [teil: basis|jahr|titel]
const { webkit } = require('playwright'); const { World, SIZES, asApp, signIn, addPlaylist, home, begin, guess, ALL } = require('./mock.cjs');
const dir = process.argv[2] ?? 'test-results/bilder', only = process.argv[3]?.split(','), part = process.argv[4]?.split(',') ?? ['basis', 'jahr', 'titel'];
(async () => {
  const b = await webkit.launch(process.env.WEBKIT ? { executablePath: process.env.WEBKIT } : {});
  const jobs = Object.entries(SIZES).filter(([n]) => !only || only.includes(n)).flatMap(([n, z]) => part.map((x) => [n, z, x]));
  const one = async ([name, { safe, ...size }, what]) => {
    const c = await b.newContext({ ...size, deviceScaleFactor: +(process.env.SCALE ?? 1), locale: 'de-DE', serviceWorkers: 'block' }), p = await c.newPage(), w = new World(); w.unknown.add(8);
    p.on('pageerror', (e) => console.log(name, what, 'FEHLER', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/unsafe-inline|Service Worker|404/.test(m.text()) && console.log(name, m.text()));
    let n = 0; const shot = async (t, ms = 450) => { await p.waitForTimeout(ms); await p.screenshot({ path: `${dir}/${name}-${what}-${String(++n).padStart(2, '0')}-${t}.png` }); };
    const tap = (t, exact = true) => p.getByRole('button', { name: t, exact }).first().tap();
    const cur = async () => { const r = await p.evaluate(() => JSON.parse(localStorage['jahrgang.round'])); return ALL.find((t) => t.api.id === r.cur.id); };
    try {
      await asApp(p, { safe }); await w.attach(p);
      if (what === 'basis') { await p.goto('http://127.0.0.1:4173/musikquiz/'); await shot('willkommen', 900); }
      await signIn(p); if (what === 'basis') await shot('erste-playlist');
      if (what === 'basis') { await p.getByRole('button', { name: 'Playlist hinzufügen' }).first().tap(); await tap('Aus meinem Spotify auswählen'); await p.getByRole('button', { name: /Deutsch/ }).waitFor(); await p.getByRole('button', { name: /Deutsch/ }).tap(); await shot('hinzufuegen', 900); await p.getByRole('button', { name: /Klassiker/ }).tap(); await tap('Schließen'); await p.waitForTimeout(400); await p.getByRole('checkbox', { name: /Klassiker/ }).waitFor(); }
      await addPlaylist(p); await p.waitForTimeout(1500);
      if (what === 'basis') {
        await shot('bibliothek'); await p.locator('.scroll').evaluate((e) => e.scrollTo(0, 9999)); await shot('bibliothek-unten'); await tap('Auswahl als Set speichern'); await shot('set-speichern'); await tap('Speichern'); await p.waitForTimeout(400);
        await tap('Deutsch bearbeiten'); await shot('playlist-bearbeiten'); await tap('Schließen'); await p.waitForTimeout(300);
        await home(p); await shot('start', 900); await p.getByRole('radio', { name: /Titel & Künstler/ }).tap(); await shot('start-titel'); await tap('Einstellungen'); await shot('einstellungen'); return;
      }
      await home(p);
      if (what === 'titel') { await p.getByRole('radio', { name: /Titel & Künstler/ }).tap(); await p.getByRole('radio', { name: '4 Antworten' }).tap(); }
      await begin(p); await p.waitForTimeout(1600); await shot('hoeren');
      if (what === 'titel') {
        const t = await cur(); await p.locator('.option').first().tap(); await shot('antwort', 300); await p.waitForTimeout(1300); await p.locator('.option', { hasText: t.api.artists[0].name }).first().tap(); await p.waitForTimeout(700); await shot('aufgedeckt', 900); await shot('lyrics', 2200); await tap('In „Music“ merken'); await shot('herz', 900); await tap('Schließen'); return;
      }
      for (const x of ['Jahrzehnt', 'Künstler', 'Titel', 'Herkunft']) await p.getByRole('button', { name: `Hinweis: ${x}` }).tap().catch(() => {}); await p.waitForTimeout(1500);
      for (let i = 0; i < 7; i++) {
        const t = await cur(), y = t.orig; await guess(p, i % 3 === 1 ? y : Math.max(1951, y - 3)); if (!i) await shot('tipp');
        await tap('Aufdecken'); if (!i) { await shot('aufgedeckt', 1000); await shot('flug', 1150); } if (i === 6) await p.waitForTimeout(1900); await p.locator('.play.hung').waitFor(); if (!i || i === 6) await shot(`schnur-${i + 1}`, 2300);
        await p.getByRole('switch', { name: 'Künstler gewusst' }).tap(); if (i === 6) { await p.locator('.peg.new').tap(); await shot('karte', 600); await tap('Nochmal hören'); await shot('karte-spielt', 700); await tap('Schließen'); await p.waitForTimeout(400); }
        if (i < 6) await tap('Weiter'); await p.waitForTimeout(250);
      }
      await tap('Runde verlassen'); await shot('verlassen'); await tap('Runde beenden'); await tap('Beenden und zurückblicken'); await shot('rueckblick', 1200); await tap('Zur Startseite'); await tap('Verlauf'); await shot('verlauf', 800); await tap('Zurück');
      w.devices = []; w.player.is_playing = false; await tap('Runde starten'); await p.locator('.errcard').waitFor(); await shot('kein-geraet');
    } catch (e) { console.log(name, what, 'ABBRUCH', e.message.slice(0, 400)); await shot('abbruch'); } finally { await c.close(); }
  };
  const next = async () => { while (jobs.length) await one(jobs.shift()); };
  await Promise.all([1, 2, 3, 4].map(next)); await b.close();
})();
