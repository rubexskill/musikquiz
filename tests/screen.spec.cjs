// Aussehen und Gefühl: nichts überlappt, nichts ist abgeschnitten, Tastatur, Offline-Start, Ruckeln.
const { test, expect, World, ALL, past, SIZES, APP, CLIENT, LINK, asApp, signIn, addPlaylist, home, begin, ready, guess, tap, current, running, finish } = require('./base.cjs');
const { test: raw } = require('playwright/test'); const png = require('./png.cjs'); const { spawn } = require('node:child_process');

// Sucht Knöpfe und Texte, die sich überdecken, aus dem Bild ragen, zu klein oder abgeschnitten sind.
const problems = (page) => page.evaluate(() => {
  const css = getComputedStyle(document.documentElement), px = (n) => parseFloat(css.getPropertyValue(n)) || 0, safe = { t: px('--sat'), b: px('--sab'), l: px('--sal'), r: px('--sar') }, out = [];
  const sheet = document.querySelector('.scrim.on .sheet'), root = sheet ?? document.getElementById('app'), W = innerWidth, H = innerHeight;
  const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('[inert], [hidden]');
  const name = (e) => `<${e.tagName.toLowerCase()} ${(e.className?.baseVal ?? e.className) || ''}> ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30)}`;
  if (document.scrollingElement.scrollWidth > W || document.scrollingElement.scrollHeight > H + 1) out.push('Seite lässt sich verschieben');
  const fill = document.body.getBoundingClientRect(); if (fill.top > 0 || fill.bottom < H || fill.left > 0 || fill.right < W) out.push(`Hintergrund füllt nicht: ${JSON.stringify(fill)}`);
  const mids = document.querySelector('.home .hero')?.getBoundingClientRect(); if (mids && W < H && Math.abs(mids.left + mids.width / 2 - W / 2) > 2) out.push('Startseite ist nicht mittig');
  const parts = [...root.querySelectorAll('button, a, input:not([role=switch]), textarea, h1, h2, p, .count, .flame, .number, .dial-rail, .chip, .version, .knew, .clue, .verdict b, .p-row, .ly-foot, .fact b, .fact span, .chart-say, .edge-d b, .axis, .from')].filter(seen).filter((e) => !e.closest('.front, .deko, .behind') && !(e.matches('.peg') || e.closest('.peg, .cell'))), clip = (e) => { // nur der sichtbare Teil zählt, wenn eine Liste scrollt
    let { left, top, right, bottom } = e.getBoundingClientRect(); for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); top = Math.max(top, q.top); bottom = Math.min(bottom, q.bottom); }
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }, box = new Map(parts.map((e) => [e, clip(e)]));
  for (const [e, r] of box) {
    if (!r.width || !r.height) continue; const scrolls = e.closest('.scroll, .sheet-body, .cta, .ly-scroll');
    if (r.left < safe.l - 1 && !e.matches('.dial-rail') || r.right > W - safe.r + 1 && !e.matches('.dial-rail')) out.push(`ragt seitlich hinaus: ${name(e)} ${Math.round(r.left)}–${Math.round(r.right)}`);
    if (!scrolls || scrolls.scrollHeight <= scrolls.clientHeight + 1) { if (r.top < safe.t - 1) out.push(`unter der Insel: ${name(e)}`); if (r.bottom > H - Math.min(safe.b, 21) + 1) out.push(`unter dem Home-Balken: ${name(e)} ${Math.round(r.bottom)}`); }
    const f = e.getBoundingClientRect(); if (e.matches('button:not(.col1), a, .knew') && /* über die Balken im Diagramm lässt sich mit dem Finger fahren */ (f.height < 37 || f.width < 37)) out.push(`zu klein zum Tippen: ${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (e.matches('button, .chip, .count, .number, .clue, .clue-words') && e.scrollWidth > e.clientWidth + 1) out.push(`Text abgeschnitten: ${name(e)}`);
  }
  const L = [...box].filter(([e, r]) => r.width && r.height && !e.closest('.notice') && !document.querySelector('.notice:not([hidden])'));
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const [a, x] = L[i], [b, y] = L[j]; if (a.contains(b) || b.contains(a) || a.closest('.two') && b.closest('.two') || (a.closest('.bar') !== null) !== (b.closest('.bar') !== null) && (a.closest('.scroll') || b.closest('.scroll')) || a.closest('.find') && b.closest('.find')) continue;
    const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 2 && h > 3) out.push(`überdeckt sich: ${name(a)} / ${name(b)} (${Math.round(w)}×${Math.round(h)})`);
  }
  for (let t, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); (t = w.nextNode());) if (/^(false|null|undefined|NaN|\[object.*)$/.test(t.data.trim())) out.push(`Programmtext sichtbar: ${t.data}`);
  const disc = document.querySelector('.disc')?.getBoundingClientRect(); if (disc && !document.querySelector('.play.hung') && getComputedStyle(document.querySelector('.front')).opacity !== '0' && (disc.top < safe.t || disc.left < safe.l - 1 || disc.width < 80)) out.push(`Platte: ${JSON.stringify(disc)}`);
  // Karten: Text bleibt in der Karte und ist nicht abgeschnitten.
  for (const c of root.querySelectorAll('.card')) if (seen(c) && c.offsetWidth > 60) for (const t of c.querySelectorAll('.c-artist, .c-year, .c-title, .c-song')) { const lines = t.scrollHeight - t.clientHeight, over = t.scrollWidth - t.clientWidth; if (lines > t.clientHeight * 0.4 || over > 2) out.push(`Karte abgeschnitten: ${t.className} ${t.textContent.slice(0, 40)}`); }
  return out;
});

const gone = (page) => page.locator('.scrim').waitFor({ state: 'detached' });
for (const [name, { safe, ...size }] of Object.entries(SIZES)) test.describe(name, () => {
  test.use({ ...size, safe });
  test('Kein Bildschirm hat Überlappungen oder Abgeschnittenes', async ({ page, world }) => {
    const all = [], check = async (where) => { await page.waitForTimeout(420); all.push(...(await problems(page)).map((p) => `${where}: ${p}`)); };
    // Ein Song mit sehr langem Titel ist dabei, der schlimmste Fall.
    world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = [{ ...ALL[13].api, name: 'Donaudampfschifffahrtsgesellschaft und die unendlich lange Geschichte vom Regen (Teil 2)', artists: [{ name: 'Die Fantastischen Vier & Das Große Orchester' }, { name: 'Gast Nummer Zwei' }] }];
    await page.goto(APP); await check('Willkommen'); await tap(page, 'Woher bekomme ich die Client ID?'); await check('Hilfe'); await tap(page, 'Schließen'); await gone(page);
    await signIn(page); await check('Erste Playlist'); await tap(page, 'Playlist hinzufügen'); await tap(page, 'Aus meinem Spotify auswählen'); await page.locator('.mine li').first().waitFor(); await check('Hinzufügen'); await page.getByLabel('Playlist-Links').fill(LINK); await tap(page, 'Hinzufügen'); await page.locator('.ok').waitFor(); await check('Hinzugefügt'); await tap(page, 'Schließen'); await gone(page);
    await check('Bibliothek'); await tap(page, 'Auswahl als Set speichern'); await check('Set speichern'); await tap(page, 'Speichern'); await gone(page); await tap(page, 'Party für alle bearbeiten'); await check('Playlist bearbeiten'); await tap(page, 'Schließen'); await gone(page); await home(page); await check('Start');
    await tap(page, 'Runde starten'); await check('Bevor es losgeht'); await tap(page, 'Verstanden, los'); await gone(page); await running(page); await check('Hören'); for (const x of ['Jahrzehnt', 'Künstler', 'Titel']) await tap(page, `Hinweis: ${x}`); await check('Hinweise');
    await guess(page, 1950); await tap(page, 'Aufdecken'); await page.waitForTimeout(500); await check('Aufgedeckt'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(900); await check('An der Schnur'); await page.locator('.fix:visible, .pen:visible').first().tap(); await check('Jahr korrigieren'); await tap(page, 'Schließen'); await gone(page);
    await page.waitForTimeout(1500); await page.locator('.peg').first().tap(); await check('Karte'); await tap(page, 'Nochmal hören'); await check('Karte spielt'); await tap(page, 'Schließen'); await gone(page);
    await tap(page, 'Runde verlassen'); await check('Verlassen'); await finish(page); await check('Rückblick'); await tap(page, 'Zur Startseite'); await check('Start mit Bestwert'); await tap(page, 'Verlauf'); await check('Verlauf'); await tap(page, 'Zurück'); await tap(page, 'Einstellungen'); await check('Einstellungen'); await page.getByRole('button', { name: /^Gerät/ }).tap(); await check('Geräte'); await tap(page, 'Zurück');
    await tap(page, 'Playlists'); await page.getByText('Songs ansehen').tap(); await check('Songs'); await tap(page, 'Zurück'); await page.getByText('Jahre prüfen').tap(); await check('Jahre prüfen');
    expect(all).toEqual([]);
  });
  test('Titelmodus und Lyrics: nichts überlappt', async ({ page, world }) => {
    const all = [], check = async (where) => { await page.waitForTimeout(420); all.push(...(await problems(page)).map((p) => `${where}: ${p}`)); };
    world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = ALL.slice(0, 10).map((t, i) => ({ ...t.api, name: `${t.api.name.replace(/ - .*/, '')} und die unendlich lange Geschichte vom Regen ${i}`, artists: [{ name: `Das Große Orchester mit ${t.api.artists[0].name}` }] }));
    await ready(page, world); await page.getByRole('radio', { name: /^Titel & Künstler/ }).tap(); await check('Start'); await page.getByRole('radio', { name: '4 Antworten' }).tap(); await begin(page); await running(page); await check('4 Antworten'); await page.locator('.option').first().tap(); await check('Antwort'); await page.waitForTimeout(1200); await page.locator('.option').first().tap(); await page.locator('.play.open').waitFor(); await page.waitForTimeout(500); await check('Aufgedeckt');
    await page.locator('.play.hung').waitFor(); await page.waitForTimeout(500); await check('Lyrics'); const r = await page.locator('.ly-scroll').boundingBox(); expect(r.height, 'Lyrics haben Platz').toBeGreaterThan(size.viewport.height < 500 ? 140 : 150); await tap(page, 'In „Music“ merken'); await check('Herz'); await tap(page, 'Schließen'); await gone(page); await tap(page, 'Runde verlassen'); await finish(page); await check('Rückblick');
    expect(all).toEqual([]);
  });
  test('Runde anpassen, Rückblick mit Pausen und Statistik: nichts überlappt', async ({ page, world }) => {
    const all = [], check = async (where) => { await page.waitForTimeout(420); all.push(...(await problems(page)).map((p) => `${where}: ${p}`)); }, down = async (where) => { await page.locator('.scroll').evaluate((e) => e.scrollTo(0, e.scrollTop + e.clientHeight * 0.8)); await check(where); };
    for (const t of ['3cEYpjA9oz9GiPac4AsH4n', '5dEUTSCHaaaabbbbcccc01']) world.lists[t].name += ' und die unendlich lange Donaudampfschifffahrtsnacht'; await ready(page, world);
    await past(page, Array.from({ length: 13 }, (_, i) => ({ ago: 1 + i * 2, set: 'x', mode: i % 4 ? 'year' : 'title', songs: ALL.slice(i * 6, i * 6 + 11).map((s, j) => [s, (i * j) % 23]) })));
    await begin(page); await running(page); await page.evaluate(() => { const r = JSON.parse(localStorage['jahrgang.round']); Object.assign(r, { ms: 754 * 60000, about: true, size: 0, items: Array.from({ length: 12 }, (_, i) => ({ k: r.cur.k, id: r.cur.id, guess: 1950 + i, year: 1980 })) }); const keep = JSON.stringify(r); addEventListener('pagehide', () => { localStorage['jahrgang.round'] = keep; }); }); await page.reload(); await page.locator('.play').waitFor();
    await tap(page, 'Runde verlassen'); await check('Menü'); await tap(page, 'Runde beenden'); await page.waitForTimeout(300); await check('Beenden?'); await tap(page, 'Abbrechen'); await gone(page); await tap(page, 'Runde verlassen'); await tap(page, 'Zwischenstand'); await gone(page); await check('Zwischenstand'); await down('Zwischenstand unten'); await tap(page, 'Weiterspielen'); await page.locator('.play').waitFor(); await tap(page, 'Runde verlassen'); await tap(page, 'Auswahl anpassen'); await check('Anpassen'); await down('Anpassen unten'); await tap(page, 'Fertig'); await page.locator('.play').waitFor(); await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await gone(page); await check('Start mit Runde');
    // Mehrere Runden mit langem Namen, das Blatt dazu, umbenennen, löschen, eine neue einrichten
    await page.evaluate(() => { const r = JSON.parse(localStorage['jahrgang.round']), more = [2, 3, 4, 5, 6].map((n) => ({ ...r, at: r.at - n, no: n, mode: n % 2 ? 'year' : 'title', size: n % 2 ? 0 : 20, seen: Date.now() - n * 5 * 864e5, name: n === 2 ? 'Silvester mit den Nachbarn und Kindern'.slice(0, 30) : '' })); localStorage['jahrgang.parked'] = JSON.stringify(more); }); await page.reload(); await page.locator('.rounds li').nth(5).waitFor({ state: 'attached' }); await check('Viele Runden'); await page.locator('.rounds').evaluate((el) => { el.scrollTop = 9999; }); await check('Viele Runden unten');
    await tap(page, 'Runde 1: mehr'); await check('Blatt zur Runde'); await tap(page, 'Umbenennen'); await page.getByLabel('Name der Runde').waitFor(); await page.waitForTimeout(400); await check('Umbenennen'); await tap(page, 'Schließen'); await gone(page); await tap(page, 'Runde 1: mehr'); await tap(page, 'Löschen'); await page.waitForTimeout(400); await check('Löschen?'); await tap(page, 'Abbrechen'); await gone(page);
    await tap(page, 'Neue Runde'); await page.locator('.pickset').waitFor(); await page.waitForTimeout(400); await page.getByRole('radio', { name: /^Titel & K/ }).first().tap(); await check('Weitere Runde'); await tap(page, 'Playlists'); await tap(page, 'Hits 50er'); await tap(page, 'Hits 2000er'); await page.waitForTimeout(700); await page.locator('.hitbox').scrollIntoViewIfNeeded(); await check('Hits'); await page.locator('.parts').scrollIntoViewIfNeeded(); await check('Hits gemischt'); await tap(page, 'Fertig'); await tap(page, 'Zu den offenen Runden'); await page.locator('.rounds').waitFor(); await page.evaluate(() => { localStorage.removeItem('jahrgang.parked'); }); await page.reload(); await page.locator('.rounds, .play').first().waitFor(); if (await page.locator('.play').count()) { await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await gone(page); }
    await tap(page, 'Weiterspielen'); await page.locator('.play').waitFor(); await tap(page, 'Runde verlassen'); await finish(page); await gone(page); await check('Rückblick'); await down('Rückblick Mitte'); await down('Rückblick unten'); await tap(page, 'Zur Startseite');
    await tap(page, 'Statistik'); await page.locator('.stats .fact').first().waitFor(); await check('Statistik'); await down('Statistik Mitte'); await down('Statistik unten'); await page.getByRole('radio', { name: 'Titel & Künstler' }).tap(); await check('Statistik Titel');
    expect(all).toEqual([]);
  });
  test('Playlist des Songs, fremde Songs im Verlauf, Autoplay-Tipp: nichts überlappt', async ({ page, world }) => {
    const all = [], check = async (where) => { await page.waitForTimeout(420); all.push(...(await problems(page)).map((p) => `${where}: ${p}`)); };
    world.lists['3cEYpjA9oz9GiPac4AsH4n'].name = 'Die allerbesten Partyhits für lange Nächte'; world.lists['5dEUTSCHaaaabbbbcccc01'].name = 'Deutsche Klassiker aus fünf Jahrzehnten'; world.lists['3cEYpjA9oz9GiPac4AsH4n'].items = world.lists['5dEUTSCHaaaabbbbcccc01'].items.map((t, i) => ({ ...t, name: `${t.name.replace(/ - .*/, '')} und die Geschichte vom Regen ${i}` })); world.lists['5dEUTSCHaaaabbbbcccc01'].items = world.lists['3cEYpjA9oz9GiPac4AsH4n'].items;
    await ready(page, world); await tap(page, 'Playlists'); await addPlaylist(page, 'https://open.spotify.com/playlist/5dEUTSCHaaaabbbbcccc01'); await home(page); await begin(page); await running(page); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(900); await expect(page.locator('.answer .from')).toBeVisible(); await check('Playlist'); await page.locator('.peg').first().tap(); await check('Karte'); await tap(page, 'Schließen'); await gone(page);
    await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await page.locator('.home').waitFor(); await past(page, [{ ago: 1, songs: [0, 5, 7].map((n) => [{ ...ALL[n], api: { ...ALL[n].api, id: `fRemd${n}`, name: `Nie gehört ${n}` } }, n]) }]); await tap(page, 'Verlauf'); await check('Verlauf'); await tap(page, 'Entfernen'); await check('Entfernen?'); await tap(page, 'Abbrechen'); await gone(page); await tap(page, 'Zurück');
    await tap(page, 'Statistik'); await page.locator('.oddnote').scrollIntoViewIfNeeded(); await check('Statistik'); await tap(page, 'Zurück'); await tap(page, 'Einstellungen'); await page.locator('.notes').scrollIntoViewIfNeeded(); await check('Tipp'); expect(all).toEqual([]);
  });
  test('Tastatur verdeckt nie ein Eingabefeld', async ({ page, world }) => {
    // iOS verkleinert beim Öffnen der Tastatur nur den sichtbaren Ausschnitt. Genau das wird hier nachgestellt.
    await page.addInitScript(() => { const vv = new EventTarget(); Object.assign(vv, { height: innerHeight, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(window, 'visualViewport', { value: vv }); window.__kb = (h) => { vv.height = innerHeight - h; vv.dispatchEvent(new Event('resize')); }; });
    const kb = Math.round(size.viewport.height * (size.viewport.width > size.viewport.height ? 0.55 : 0.42));
    const visible = async (loc, what) => { await loc.focus(); await page.evaluate((h) => window.__kb(h), kb); await page.waitForTimeout(450); const r = await loc.boundingBox(), limit = size.viewport.height - kb; expect(r.y, `${what} oben`).toBeGreaterThanOrEqual(0); expect(r.y + r.height, `${what} unten`).toBeLessThanOrEqual(limit); await loc.blur(); await page.evaluate(() => window.__kb(0)); await page.waitForTimeout(100); };
    await page.goto(APP); await visible(page.getByLabel('Client ID'), 'Client ID'); await signIn(page); await tap(page, 'Playlist hinzufügen'); await page.waitForTimeout(400); await visible(page.getByLabel('Playlist-Links'), 'Link'); await page.getByLabel('Playlist-Links').fill(LINK); await tap(page, 'Hinzufügen'); await page.locator('.ok').waitFor(); await tap(page, 'Schließen'); await gone(page); await tap(page, 'Auswahl als Set speichern'); await page.waitForTimeout(400); await visible(page.getByLabel('Name des Sets'), 'Set-Name'); await tap(page, 'Schließen'); await gone(page);
    await tap(page, 'Zurück'); await tap(page, 'Einstellungen'); await visible(page.getByLabel('Client ID'), 'Client ID in den Einstellungen');
    await tap(page, 'Verbindung trennen'); await page.evaluate(() => localStorage.setItem('jahrgang.pkce', '{"verifier":"x","state":"y"}')); await page.reload(); await tap(page, 'Anmeldung hängt?'); await page.waitForTimeout(350); await visible(page.getByLabel('Adresse nach der Anmeldung'), 'Adresse');
  });
});

test.describe('iPad als Home-Bildschirm-App', () => {
  const { safe, ...pad } = SIZES.pad; test.use({ ...pad, safe });
  test('Kein Zoom, kein Gummiband: Gesten werden abgewiesen, die Kopfzeile bleibt stehen', async ({ page, world }) => {
    await ready(page, world); await tap(page, 'Playlists'); const meta = await page.locator('meta[name=viewport]').getAttribute('content'); expect(meta).toContain('user-scalable=no'); expect(meta).toContain('maximum-scale=1'); expect(meta).toContain('viewport-fit=cover');
    const blocked = await page.evaluate(() => { const at = document.querySelector('.scroll'), out = {}; for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) out[n] = !at.dispatchEvent(new Event(n, { bubbles: true, cancelable: true })); const two = new Event('touchmove', { bubbles: true, cancelable: true }); two.touches = [1, 2]; out.zwei = !at.dispatchEvent(two); const one = new Event('touchmove', { bubbles: true, cancelable: true }); one.touches = [1]; out.einer = !at.dispatchEvent(one); return out; });
    expect(blocked).toEqual({ gesturestart: true, gesturechange: true, gestureend: true, dblclick: true, zwei: true, einer: false });
    expect(await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => /auto|manipulation|pinch/.test(getComputedStyle(e).touchAction) && !e.matches('input, textarea, head *, html, head')).length), 'überall ohne Fingerzoom').toBe(0);
    const bar = () => page.locator('.bar').boundingBox(), y = (await bar()).y; await page.locator('.scroll').evaluate((e) => e.scrollTo(0, 9999)); await page.evaluate(() => { window.scrollTo(0, 300); document.body.scrollTop = 300; }); await page.waitForTimeout(200); expect((await bar()).y).toBe(y); expect(await page.evaluate(() => [scrollY, document.body.scrollTop, visualViewport.scale])).toEqual([0, 0, 1]); expect(await page.evaluate(() => [document.documentElement, document.body, document.querySelector('.scroll')].map((e) => getComputedStyle(e).overscrollBehaviorY))).toEqual(['none', 'none', 'contain']);
  });
  test('Tastatur offen und gleich auf den Knopf: Der Tipp kommt an, danach steht alles wieder richtig', async ({ page, world }) => {
    // Wie auf iOS: Die Tastatur kommt mit dem Feld und geht, sobald ein Knopf angetippt wird.
    await page.addInitScript(() => { const vv = new EventTarget(); let kb = 0; Object.assign(vv, { offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(vv, 'height', { get: () => innerHeight - kb }); Object.defineProperty(window, 'visualViewport', { value: vv }); const set = (k) => setTimeout(() => { kb = k; vv.dispatchEvent(new Event('resize')); }, 20); addEventListener('focusin', (e) => e.target.matches('input, textarea') && set(Math.round(innerHeight * 0.5))); addEventListener('focusout', () => set(0)); });
    const lifted = () => page.evaluate(() => ({ kb: getComputedStyle(document.documentElement).getPropertyValue('--kb'), move: document.querySelector('.screen').style.translate }));
    await page.goto(APP); await page.getByLabel('Client ID').fill(CLIENT); await page.waitForTimeout(500); expect((await lifted()).move).toMatch(/-/); await page.getByRole('button', { name: 'Mit Spotify verbinden' }).tap(); await page.getByText('Jetzt eine Playlist dazu').waitFor();
    await tap(page, 'Playlist hinzufügen'); await page.getByLabel('Playlist-Links').fill(LINK); await page.waitForTimeout(500); expect((await lifted()).kb).not.toBe('0px'); await tap(page, 'Hinzufügen'); await page.locator('.ok').waitFor(); await page.waitForTimeout(600); expect((await lifted()).kb).toBe('0px'); expect(world.count(/^GET \/playlists\/[^/]+\/items/)).toBe(1);
  });
  test('Abflug ohne Hänger: Alles liegt vorher bereit, beim Abflug wird nur noch bewegt', async ({ page, world }) => {
    test.setTimeout(60000); await ready(page, world); await begin(page); await running(page); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(1300); await tap(page, 'Weiter'); await running(page);
    // Mitschreiben, was sich beim Abflug am Aufbau ändert. Früher: Karte dreht sich zurück und die Schnurfläche wird breiter, beides zeichnet alle Karten neu (78 ms).
    await page.evaluate(() => { const at = (e) => { const r = e?.getBoundingClientRect(); return r && [r.left, r.top, r.width].map(Math.round); }, look = () => ({ fly: at(document.querySelector('.fly .card')), mid: at(document.querySelector('.behind .card')), turn: getComputedStyle(document.querySelector('.flip')).transform, strip: document.querySelector('.rope-strip').offsetWidth, pegs: document.querySelectorAll('.peg').length }); window.log = {};
      new MutationObserver(() => { const c = document.querySelector('.play').classList; if (c.contains('rest') && !c.contains('hung')) window.log.before ??= look(); if (c.contains('hung')) window.log.start ??= look(); }).observe(document.querySelector('.play'), { attributes: true, attributeFilter: ['class'] }); });
    await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); const { before, start } = await page.evaluate(() => window.log); expect(before, 'liegt schon vor dem Abflug bereit').toBeTruthy();
    before.fly.forEach((v, i) => expect(Math.abs(v - before.mid[i]), 'genau über der Karte in der Mitte').toBeLessThanOrEqual(1)); expect(start.turn).toBe('none'); expect(start.turn).toBe(before.turn); expect(start.strip).toBe(before.strip); expect(before.pegs).toBe(2); expect(start.pegs).toBe(2);
    await expect(page.locator('.fly')).toHaveCount(0, { timeout: 4000 }); await expect(page.locator('.peg.new')).toHaveCSS('opacity', '1');
  });
  test('Mitten im Aufdecken: Weiter, Drehen, App-Wechsel und Verlassen hinterlassen nichts', async ({ page, world }) => {
    test.setTimeout(60000); await ready(page, world); await begin(page); await running(page); const clean = async (n, where) => { await expect(page.locator('.fly'), where).toHaveCount(0); await expect(page.locator('.peg'), where).toHaveCount(n); };
    // Weiter, bevor die Karte losfliegt: Sie hängt trotzdem beim nächsten Mal an der Schnur.
    for (const wait of [200, 1300]) { await tap(page, 'Aufdecken'); await page.waitForTimeout(wait); await tap(page, 'Weiter'); await running(page); await expect(page.locator('.fly')).toHaveCount(0); await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector('.play .front')).visibility), { timeout: 1000 }).toBe('visible'); } // erst nach der halben Drehung zurück
    // Gerät drehen, während die Karte bereitliegt.
    await tap(page, 'Aufdecken'); await page.waitForTimeout(1250); await page.setViewportSize({ width: 1024, height: 1366 }); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(1300); await clean(3, 'gedreht'); await page.setViewportSize({ width: 1366, height: 1024 }); await page.waitForTimeout(400); await tap(page, 'Weiter');
    // Zu Spotify wechseln und zurück, mitten im Aufdecken.
    await tap(page, 'Aufdecken'); await page.waitForTimeout(1200); await page.evaluate(() => window.__app('hidden')); await page.waitForTimeout(1500); await page.evaluate(() => window.__app('visible')); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(1300); await clean(4, 'App-Wechsel'); await tap(page, 'Weiter');
    await tap(page, 'Aufdecken'); await page.waitForTimeout(1250); await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await page.locator('.home').waitFor(); await page.waitForTimeout(1500); await expect(page.locator('.fly')).toHaveCount(0); await expect(page.locator('.confetti')).toHaveCount(0);
    await tap(page, 'Weiterspielen'); await expect(page.locator('.play.hung')).toBeVisible(); await clean(5, 'zurück');
  });
  // So verhält sich iPadOS: Es meldet die Höhe um die Statusleiste zu klein. Unten bleibt ein Streifen, in dem nur die Farbe von html zu sehen ist.
  const short = (page, by = 32) => page.addInitScript((n) => { const real = Object.getOwnPropertyDescriptor(window, 'innerHeight').get; Object.defineProperty(window, 'innerHeight', { get: () => real.call(window) - n }); }, by);
  test('Unten: kein Streifen, und die Versionsnummer ist ganz zu sehen', async ({ page, world }) => {
    await short(page); await ready(page, world); await page.waitForTimeout(300);
    const r = await page.evaluate(() => { const v = document.querySelector('.version').getBoundingClientRect(), t = document.querySelector('.tools').getBoundingClientRect(); return { body: document.body.getBoundingClientRect().bottom, vh: document.querySelector('.probe').offsetHeight, seen: innerHeight, top: v.top, bottom: v.bottom, tools: t.bottom, html: getComputedStyle(document.documentElement).backgroundColor }; });
    expect(r.body, 'Hintergrund bis ganz unten').toBe(r.vh); expect(r.seen).toBe(r.vh - 32); expect(r.bottom, 'Versionsnummer über dem Streifen').toBeLessThanOrEqual(r.seen - 6); expect(r.top, 'Versionsnummer unter den Knöpfen').toBeGreaterThanOrEqual(r.tools);
    const p = png(await page.screenshot()), last = p.at(40, p.h - 1); expect(`rgb(${last.join(', ')})`, 'letzte Zeile hat die Farbe von html').toBe(r.html);
    await begin(page); await running(page); for (const [name, sel] of [['Aufdecken', '.ask .btn.main'], ['Leiste', '.play .deck']]) { const b = await page.locator(sel).boundingBox(); expect(b.y + b.height, name).toBeLessThanOrEqual(r.seen - 6); }
  });
  test('Oben: kein Schleier, der Hintergrund läuft auf jedem Bildschirm nahtlos hinter der Statusleiste weiter', async ({ page, world }) => {
    // iPadOS lässt seinen Weichzeichner nur weg, wenn oben eine feste, deckende Fläche über die ganze Breite liegt, höher als 10px und zuoberst.
    const look = async (where) => {
      await page.waitForTimeout(420); const r = await page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, 4), c = getComputedStyle(e), b = e.getBoundingClientRect(); return { id: e.id, pos: c.position, color: c.backgroundColor, opacity: c.opacity, top: b.top, left: b.left, right: b.right, height: b.height, W: innerWidth, html: getComputedStyle(document.documentElement).backgroundColor, sheet: !!document.querySelector('.scrim.on') }; });
      expect(r, where).toMatchObject({ id: 'edge', pos: 'fixed', opacity: '1', top: 0, left: 0, right: r.W }); expect(r.height, where).toBeGreaterThan(10); expect(r.color, where).toMatch(/^rgb\(/); if (!r.sheet) expect(r.color, where).toBe(r.html);
      const p = png(await page.screenshot()); for (const x of [3, Math.round(p.w * 0.3), Math.round(p.w / 2), p.w - 4]) { const a = p.at(x, 1), b = p.at(x, Math.ceil(r.height) + 1); for (let i = 0; i < 3; i++) expect(Math.abs(a[i] - b[i]), `${where}: Kante bei x=${x} ${a} / ${b}`).toBeLessThan(3); }
    };
    await page.goto(APP); await look('Willkommen'); await signIn(page); await look('Erste Playlist'); await addPlaylist(page); await look('Bibliothek'); await tap(page, 'Party für alle bearbeiten'); await look('Blatt'); await tap(page, 'Schließen'); await gone(page); await home(page); await look('Start'); await begin(page); await running(page); await look('Hören'); await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await page.waitForTimeout(1200); await look('Schnur'); await tap(page, 'Runde verlassen'); await finish(page); await look('Rückblick'); await tap(page, 'Zur Startseite'); await tap(page, 'Einstellungen'); await look('Einstellungen');
    expect(await page.locator('meta[name=apple-mobile-web-app-status-bar-style]').getAttribute('content')).toBe('default');
  });
  test('Split View und Drehen mitten im Song: alles bleibt', async ({ page, world }) => {
    await ready(page, world); await begin(page); await running(page); await guess(page, 1977); const s = await current(page);
    for (const [w, h] of [[1024, 1366], [678, 1024], [375, 1024], [981, 1024], [1366, 1024]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(350); await expect(page.locator('.number')).toHaveText('1977'); expect(await problems(page), `${w}×${h}`).toEqual([]); }
    await tap(page, 'Aufdecken'); await page.locator('.play.hung').waitFor(); await page.setViewportSize({ width: 375, height: 1024 }); await page.waitForTimeout(500); await expect(page.locator('.peg.new')).toBeVisible(); const b = await page.locator('.peg.new').boundingBox(); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(375); expect((await current(page)).n).toBe(s.n); await expect(page.locator('.play.playing')).toBeVisible();
  });
});
test('Drehen mitten im Song: alles bleibt', async ({ page, world }) => {
  await ready(page, world); await begin(page); await guess(page, 1977); await page.setViewportSize({ width: 852, height: 393 }); await page.waitForTimeout(400); await expect(page.locator('.number')).toHaveText('1977');
  const mid = () => page.evaluate(() => { const r = document.querySelector('.dial-rail'); return Math.round(r.scrollLeft / 22) + +r.getAttribute('aria-valuemin'); }); expect(await mid()).toBe(1977); await page.setViewportSize({ width: 393, height: 852 }); await page.waitForTimeout(400); expect(await mid()).toBe(1977);
});
test('Version ist sichtbar, keine Punkte, nichts von fremden Servern', async ({ page, world }) => {
  const hosts = new Set(); page.on('request', (r) => hosts.add(new URL(r.url()).host)); await ready(page, world); await expect(page.locator('.version')).toHaveText(/^Version \d+$/); await begin(page); await running(page);
  // i.scdn.co ist Spotifys Bilderserver: Das Cover wird schon vor dem Aufdecken geladen, damit es dann sofort da ist.
  await expect.poll(() => [...hosts].sort()).toEqual(['127.0.0.1:4173', 'accounts.spotify.com', 'api.spotify.com', 'i.scdn.co', 'mosaic.scdn.co', 'musicbrainz.org']);
});
raw.describe('Service Worker', () => {
  raw.use({ serviceWorkers: 'allow', ...(({ safe, ...s }) => s)(SIZES.gross) });
  // Mit Service Worker greifen die Nachbauten von Playwright nicht, deshalb ist das Netz hier ganz zu.
  // Eigener Server auf eigenem Port, der sich mittendrin abschalten lässt.
  const servers = new Set(); raw.afterEach(() => { for (const p of servers) p.kill(); servers.clear(); });
  const serve = async (port, version) => { const p = spawn(process.execPath, [`${__dirname}/server.mjs`, port], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...(version && { VERSION: version }) } }); servers.add(p); await new Promise((ok) => p.stdout.once('data', ok)); return () => new Promise((ok) => { p.once('exit', ok); p.kill(); }); };
  const open = async (page, url) => { await asApp(page); await page.addInitScript(() => { const real = window.fetch; window.fetch = (u, o) => (new URL(u?.url ?? u, location.href).origin === location.origin ? real(u, o) : Promise.reject(new TypeError('Kein Netz im Test'))); }); await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => page.evaluate(async () => (await (await caches.open((await caches.keys()).find((k) => k.startsWith('jahrgang-')))).keys()).length)).toBeGreaterThan(20); };
  raw('Startet ohne Internet, auch wenn der Server weg ist', async ({ page }, info) => {
    const port = 4300 + info.workerIndex, url = `http://127.0.0.1:${port}/musikquiz/`, stop = await serve(port); await open(page, url); await stop(); await expect(fetch(url)).rejects.toThrow();
    await page.reload(); await expect(page.locator('.brand h1')).toHaveText('Music'); await expect(page.getByLabel('Client ID')).toBeVisible(); expect(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.status === 'loaded'); }), 'Schrift ist da').toBe(true); expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), 'Gestaltung ist da').toBe('rgb(12, 23, 25)');
  });
  // Eine laufende Runde direkt in den Speicher legen.
  const seed = async (page) => {
    const t = ALL[13].api, k = 'peterschilling|major tom|original';
    await page.evaluate(async ({ t, k, id }) => {
      const put = (n, v) => localStorage.setItem(`jahrgang.${n}`, JSON.stringify(v)); put('client', id); put('signedIn', true); put('pref', { set: 's1', hintSeen: true });
      put('round', { setId: 's1', size: 10, items: [], phase: 'play', cur: { k, id: t.id, guess: 1984, hints: {}, from: 0, pos: 0, t: Date.now(), until: 0 }, longest: 0 });
      const d = await new Promise((ok) => { const r = indexedDB.open('jahrgang'); r.onsuccess = () => ok(r.result); }), x = d.transaction(['sets', 'tracks', 'years'], 'readwrite');
      x.objectStore('sets').put({ id: 's1', at: 1, name: 'Test', lists: [{ id: 'l', name: 'L', ids: [t.id] }], excluded: [], played: [], balance: 100, from: 1950, to: 2026 }); x.objectStore('tracks').put({ id: t.id, uri: t.uri, title: t.name, artists: ['Peter Schilling'], isrc: '', shownYear: 1982, img: '', durationMs: 2e5, url: '' }); x.objectStore('years').put({ k, rules: 1, year: 1982, flag: null });
      await new Promise((ok) => { x.oncomplete = ok; }); d.close();
    }, { t, k, id: CLIENT });
  };
  raw('Neue Version kommt genau beim Antippen von „Weiterspielen“: kein Neuladen mitten im Song', async ({ page }, info) => {
    const port = 4500 + info.workerIndex, url = `http://127.0.0.1:${port}/musikquiz/`; let stop = await serve(port, 8); await open(page, url); await seed(page); await page.reload(); await expect(page.locator('.play .number')).toHaveText('1984'); await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await expect(page.locator('.version')).toHaveText('Version 8');
    // Genau in dem Moment, in dem die App die neue Version übernimmt, wird schon weitergespielt.
    await page.evaluate(() => { window.same = true; const real = ServiceWorker.prototype.postMessage; ServiceWorker.prototype.postMessage = function (m, ...r) { if (m === 'neu') { window.took = true; [...document.querySelectorAll('.btn')].find((b) => b.textContent === 'Weiterspielen').click(); } return real.call(this, m, ...r); }; });
    await stop(); stop = await serve(port, 9); await page.evaluate(() => { window.__app('hidden'); window.__app('visible'); }); await expect.poll(() => page.evaluate(() => window.took), { timeout: 15000 }).toBe(true); await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.same), 'nicht neu geladen').toBe(true); await expect(page.locator('.play .number')).toHaveText('1984');
    await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await expect(page.locator('.version'), 'auf der Startseite kommt sie dann').toHaveText('Version 9', { timeout: 8000 }); await expect(page.getByRole('button', { name: /^Weiterspielen/ })).toBeVisible();
  });
  raw('Neue Version kommt von selbst, aber nie mitten im Spiel', async ({ page }, info) => {
    const port = 4400 + info.workerIndex, url = `http://127.0.0.1:${port}/musikquiz/`; let stop = await serve(port, '9.1'); await open(page, url); await page.reload(); await expect(page.locator('.version')).toHaveText('Version 9');
    await seed(page); await page.reload(); await expect(page.locator('.play .number')).toHaveText('1984');
    await page.waitForTimeout(1200); await stop(); stop = await serve(port, '9.2'); await page.evaluate(() => { window.__app('hidden'); window.__app('visible'); }); await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), { timeout: 15000 }).toBe(true);
    await page.waitForTimeout(500); await expect(page.locator('.play .number')).toHaveText('1984'); await tap(page, 'Runde verlassen'); await tap(page, 'Pause machen, Stand bleibt'); await page.evaluate(() => { window.__app('hidden'); window.__app('visible'); });
    await expect.poll(() => page.evaluate(() => caches.keys()), { message: 'auch bei gleicher Version zählt die Baunummer', timeout: 15000 }).toEqual(['jahrgang-v9.2']); await expect(page.getByRole('button', { name: /^Weiterspielen/ })).toBeVisible();
  });
});
