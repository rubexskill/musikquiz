// Aussehen und Gefühl: nichts überlappt, nichts ist abgeschnitten, Tastatur, Offline-Start, Ruckeln.
const { test, expect, World, ALL, SIZES, APP, CLIENT, LINK, asApp, signIn, addPlaylist, home, begin, ready, guess, tap, current, running } = require('./base.cjs');
const { test: raw } = require('playwright/test'); const { spawn } = require('node:child_process');

// Sucht Knöpfe und Texte, die sich überdecken, aus dem Bild ragen, zu klein oder abgeschnitten sind.
const problems = (page) => page.evaluate(() => {
  const css = getComputedStyle(document.documentElement), px = (n) => parseFloat(css.getPropertyValue(n)) || 0, safe = { t: px('--sat'), b: px('--sab'), l: px('--sal'), r: px('--sar') }, out = [];
  const sheet = document.querySelector('.scrim.on .sheet'), root = sheet ?? document.getElementById('app'), W = innerWidth, H = innerHeight;
  const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('[inert], [hidden]');
  const name = (e) => `<${e.tagName.toLowerCase()} ${(e.className?.baseVal ?? e.className) || ''}> ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30)}`;
  if (document.scrollingElement.scrollWidth > W || document.scrollingElement.scrollHeight > H + 1) out.push('Seite lässt sich verschieben');
  const parts = [...root.querySelectorAll('button, a, input:not([role=switch]), textarea, h1, h2, p, .count, .flame, .number, .dial-rail, .chip, .version, .knew')].filter(seen).filter((e) => !e.closest('.front')), clip = (e) => { // nur der sichtbare Teil zählt, wenn eine Liste scrollt
    let { left, top, right, bottom } = e.getBoundingClientRect(); for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); top = Math.max(top, q.top); bottom = Math.min(bottom, q.bottom); }
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }, box = new Map(parts.map((e) => [e, clip(e)]));
  for (const [e, r] of box) {
    if (!r.width || !r.height) continue; const scrolls = e.closest('.scroll, .sheet-body, .cta');
    if (r.left < safe.l - 1 && !e.matches('.dial-rail') || r.right > W - safe.r + 1 && !e.matches('.dial-rail')) out.push(`ragt seitlich hinaus: ${name(e)} ${Math.round(r.left)}–${Math.round(r.right)}`);
    if (!scrolls || scrolls.scrollHeight <= scrolls.clientHeight + 1) { if (r.top < safe.t - 1) out.push(`unter der Insel: ${name(e)}`); if (r.bottom > H - Math.min(safe.b, 21) + 1) out.push(`unter dem Home-Balken: ${name(e)} ${Math.round(r.bottom)}`); }
    const f = e.getBoundingClientRect(); if (e.matches('button, a, .knew') && (f.height < 37 || f.width < 37)) out.push(`zu klein zum Tippen: ${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (e.matches('button, .chip, .count, .number') && e.scrollWidth > e.clientWidth + 1) out.push(`Text abgeschnitten: ${name(e)}`);
  }
  const L = [...box].filter(([e, r]) => r.width && r.height && !e.closest('.notice') && !document.querySelector('.notice:not([hidden])'));
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const [a, x] = L[i], [b, y] = L[j]; if (a.contains(b) || b.contains(a) || a.closest('.two') && b.closest('.two') || (a.closest('.bar') !== null) !== (b.closest('.bar') !== null) && (a.closest('.scroll') || b.closest('.scroll')) || a.closest('.find') && b.closest('.find')) continue;
    const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 2 && h > 3) out.push(`überdeckt sich: ${name(a)} / ${name(b)} (${Math.round(w)}×${Math.round(h)})`);
  }
  const disc = document.querySelector('.disc')?.getBoundingClientRect(); if (disc && (disc.top < safe.t || disc.left < safe.l - 1 || disc.width < 150)) out.push(`Platte: ${JSON.stringify(disc)}`);
  return out;
});

for (const [name, { safe, ...size }] of Object.entries(SIZES)) test.describe(name, () => {
  test.use({ ...size, safe });
  test('Kein Bildschirm hat Überlappungen oder Abgeschnittenes', async ({ page, world }) => {
    const all = [], check = async (where) => { await page.waitForTimeout(420); all.push(...(await problems(page)).map((p) => `${where}: ${p}`)); };
    // Ein Song mit sehr langem Titel ist dabei, der schlimmste Fall.
    world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = [{ ...ALL[13].api, name: 'Donaudampfschifffahrtsgesellschaft und die unendlich lange Geschichte vom Regen (Teil 2)', artists: [{ name: 'Die Fantastischen Vier & Das Große Orchester' }, { name: 'Gast Nummer Zwei' }] }];
    await page.goto(APP); await check('Willkommen'); await tap(page, 'Woher bekomme ich die Client ID?'); await check('Hilfe'); await tap(page, 'Schließen');
    await signIn(page); await check('Erste Playlist'); await addPlaylist(page); await check('Set'); await home(page); await check('Start'); await page.locator('.pickset').tap(); await check('Sets'); await tap(page, 'Schließen'); await page.waitForTimeout(300);
    await tap(page, 'Runde starten'); await check('Bevor es losgeht'); await tap(page, 'Verstanden, los'); await running(page); await check('Hören'); for (const x of ['Jahrzehnt', 'Künstler', 'Titel']) await tap(page, `Hinweis: ${x}`); await check('Hinweise');
    await guess(page, 1950); await tap(page, 'Aufdecken'); await page.waitForTimeout(500); await check('Aufgedeckt'); await page.locator('.fix').first().tap(); await check('Jahr korrigieren'); await tap(page, 'Schließen'); await page.waitForTimeout(300);
    await tap(page, 'Runde verlassen'); await check('Verlassen'); await tap(page, 'Runde beenden und zurückblicken'); await check('Rückblick'); await tap(page, 'Zur Startseite'); await check('Start mit Bestwert'); await tap(page, 'Verlauf'); await check('Verlauf'); await tap(page, 'Zurück'); await tap(page, 'Einstellungen'); await check('Einstellungen');
    expect(all).toEqual([]);
  });
  test('Tastatur verdeckt nie ein Eingabefeld', async ({ page, world }) => {
    // iOS verkleinert beim Öffnen der Tastatur nur den sichtbaren Ausschnitt. Genau das wird hier nachgestellt.
    await page.addInitScript(() => { const vv = new EventTarget(); Object.assign(vv, { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: vv }); window.__kb = (h) => { vv.height = innerHeight - h; vv.dispatchEvent(new Event('resize')); }; });
    const kb = Math.round(size.viewport.height * (size.viewport.width > size.viewport.height ? 0.55 : 0.42));
    const visible = async (loc, what) => { await loc.focus(); await page.evaluate((h) => window.__kb(h), kb); await page.waitForTimeout(450); const r = await loc.boundingBox(), limit = size.viewport.height - kb; expect(r.y, `${what} oben`).toBeGreaterThanOrEqual(0); expect(r.y + r.height, `${what} unten`).toBeLessThanOrEqual(limit); await loc.blur(); await page.evaluate(() => window.__kb(0)); await page.waitForTimeout(100); };
    await page.goto(APP); await visible(page.getByLabel('Client ID'), 'Client ID'); await signIn(page); await tap(page, 'Playlist hinzufügen'); await visible(page.getByLabel('Playlist-Links'), 'Link'); await visible(page.getByLabel('Name des Sets'), 'Set-Name');
    await tap(page, 'Zurück'); await tap(page, 'Einstellungen'); await visible(page.getByLabel('Client ID'), 'Client ID in den Einstellungen');
    await tap(page, 'Verbindung trennen'); await page.evaluate(() => localStorage.setItem('jahrgang.pkce', '{"verifier":"x","state":"y"}')); await page.reload(); await tap(page, 'Anmeldung hängt?'); await page.waitForTimeout(350); await visible(page.getByLabel('Adresse nach der Anmeldung'), 'Adresse');
  });
});

test('Drehen mitten im Song: alles bleibt', async ({ page, world }) => {
  await ready(page, world); await begin(page); await guess(page, 1977); await page.setViewportSize({ width: 852, height: 393 }); await page.waitForTimeout(400); await expect(page.locator('.number')).toHaveText('1977');
  const mid = () => page.evaluate(() => { const r = document.querySelector('.dial-rail'); return Math.round(r.scrollLeft / 22) + +r.getAttribute('aria-valuemin'); }); expect(await mid()).toBe(1977); await page.setViewportSize({ width: 393, height: 852 }); await page.waitForTimeout(400); expect(await mid()).toBe(1977);
});
test('Version ist sichtbar, keine Punkte, nichts von fremden Servern', async ({ page, world }) => {
  const hosts = new Set(); page.on('request', (r) => hosts.add(new URL(r.url()).host)); await ready(page, world); await expect(page.locator('.version')).toHaveText(/^Version \d+$/); await begin(page); await running(page);
  expect([...hosts].sort()).toEqual(['127.0.0.1:4173', 'accounts.spotify.com', 'api.spotify.com', 'musicbrainz.org']);
});
raw.describe('Offline', () => {
  raw.use({ serviceWorkers: 'allow', ...(({ safe, ...s }) => s)(SIZES.gross) });
  raw('Startet ohne Internet, auch wenn der Server weg ist', async ({ page }, info) => {
    // Eigener Server auf eigenem Port, der mittendrin abgeschaltet wird.
    const port = 4300 + info.workerIndex, url = `http://127.0.0.1:${port}/musikquiz/`, server = spawn(process.execPath, [`${__dirname}/server.mjs`, port], { stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((ok) => server.stdout.once('data', ok));
    const w = new World(); await asApp(page); await w.attach(page); await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => page.evaluate(async () => (await (await caches.open((await caches.keys()).find((k) => k.startsWith('jahrgang-')))).keys()).length)).toBeGreaterThan(20);
    // Der Server ist weg: Alles muss aus dem Zwischenspeicher kommen.
    const gone = new Promise((ok) => server.once('exit', ok)); server.kill(); await gone; await expect(fetch(url)).rejects.toThrow();
    await page.reload(); await expect(page.locator('.brand h1')).toHaveText('Jahrgang'); await expect(page.getByLabel('Client ID')).toBeVisible(); expect(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.status === 'loaded'); }), 'Schrift ist da').toBe(true); expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'Gestaltung ist da').not.toBe('rgba(0, 0, 0, 0)');
  });
});
