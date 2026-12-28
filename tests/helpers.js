const { World, PL } = require('./mock.js');
const URL0 = 'http://127.0.0.1:4173/musikquiz/';
const CLIENT = '0123456789abcdef0123456789abcdef';

// iPhone als Home-Bildschirm-App: standalone, mit Dynamic Island und Home-Balken
const PHONES = {
  pro: { viewport: { width: 393, height: 852 }, sat: 59, sab: 34 },
  max: { viewport: { width: 440, height: 956 }, sat: 62, sab: 34 },
  se: { viewport: { width: 375, height: 667 }, sat: 20, sab: 0 },
  quer: { viewport: { width: 852, height: 393 }, sat: 0, sab: 21, sal: 59, sar: 59 },
};
async function phone(browser, name = 'pro', opts = {}) {
  const d = PHONES[name];
  const context = await browser.newContext({ viewport: d.viewport, deviceScaleFactor: opts.scale || 1, hasTouch: true, isMobile: true, serviceWorkers: opts.sw ? 'allow' : 'block', locale: 'de-DE', reducedMotion: opts.calm ? 'reduce' : 'no-preference',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  await context.addInitScript((d) => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q.includes('display-mode: standalone') ? { matches: true, addEventListener() {}, removeEventListener() {} } : mm(q));
    const inset = () => { const s = document.documentElement?.style; if (!s) return; for (const k of ['sat', 'sab', 'sal', 'sar']) s.setProperty(`--${k}`, `${d[k] || 0}px`); };
    document.addEventListener('DOMContentLoaded', inset); inset();
  }, d);
  const world = new World();
  if (opts.setup !== false) await world.attach(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => { if (!/access control checks/.test(String(e))) errors.push(String(e)); }); // Abbruch laufender Anfragen beim Neuladen
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|access control|ERR_|Refused to apply a stylesheet/i.test(m.text())) errors.push(m.text()); });
  return { context, page, world, errors };
}
// Angemeldet starten, ohne den Login jedes Mal durchzuspielen
async function signedIn(page, world, settings = {}) {
  const t = world.grant();
  await page.addInitScript(([id, t, s]) => {
    if (localStorage.getItem('zr.clientId')) return;
    localStorage.setItem('zr.clientId', JSON.stringify(id));
    localStorage.setItem('zr.auth', JSON.stringify({ access: t.access_token, refresh: t.refresh_token, until: Date.now() + 36e5, since: Date.now() }));
    localStorage.setItem('zr.settings', JSON.stringify(s));
  }, [CLIENT, t, settings]);
  await page.goto(URL0);
}
async function addPlaylist(page, id = PL.gute) {
  await page.getByRole('button', { name: /Playlist einfügen/ }).click();
  await page.getByLabel('Playlist-Links').fill(`https://open.spotify.com/playlist/${id}?si=abc123`);
  await page.getByRole('button', { name: 'Playlist laden' }).click();
  await page.getByText(/Songs? geladen/).waitFor();
}
const back = (page) => page.getByRole('button', { name: 'Zurück' }).click();
// App wechseln und zurückkommen
async function hide(page) { await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); }); }
async function show(page) { await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }); }
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('zr.round')));
module.exports = { phone, signedIn, addPlaylist, back, hide, show, state, PHONES, URL0, CLIENT, PL };
