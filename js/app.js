// Start: Speicher laden, Rückkehr von Spotify behandeln, richtigen Bildschirm zeigen.
import { S, boot, rounds } from './state.js';
import { button, fillScreen, h, lockZoom, sheet, toast, watchKeyboard, withLimit } from './ui.js';
import { explain } from './errors.js';
import { finishLogin, redirectUri } from './spotify.js';
import { health, local } from './store.js';
import { go, here } from './nav.js';
import { resumeHeart } from './heart.js';
import { siftLists, syncLists } from './lists.js';
import { warmUp } from './play.js';
import { findHits } from './hunt.js';
import './setup.js';
import './statsview.js';

const problem = (e) => { const x = explain(e); sheet(x.title, (close) => [h('p', {}, x.text), h('div', { class: 'stack' }, button('Verstanden', close, 'main'))]); };

const workers = async () => {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  // Neu geladen wird nur auf der Startseite. Wer in dem Moment schon auf „Runde starten“ getippt hat, spielt ungestört weiter.
  let asked = false, ready = false;
  const reload = () => { if (ready && here() === 'home' && !document.querySelector('.scrim')) { ready = false; sessionStorage.setItem('jahrgang.stay', '1'); location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) { ready = true; reload(); } });
  // Neue Version nur übernehmen, wenn gerade niemand spielt.
  const swap = () => { if (reg.waiting && navigator.serviceWorker.controller && here() === 'home' && !document.querySelector('.scrim')) { asked = true; reg.waiting.postMessage('neu'); } };
  const watch = () => reg.installing?.addEventListener('statechange', () => setTimeout(swap, 0));
  watch(); reg.addEventListener('updatefound', watch);
  swap();
  reg.active?.postMessage('auffuellen');
  addEventListener('bildschirm', () => setTimeout(() => { swap(); reload(); }, 300));
  // Nie direkt im Ereignis nach Updates fragen: Geschieht das beim Verlassen der Seite, bleibt die
  // Warteschlange von WebKit stehen und es kommt nie wieder ein Update an.
  let ask = 0;
  document.addEventListener('visibilitychange', () => { clearTimeout(ask); if (document.visibilityState === 'visible') { swap(); reload(); ask = setTimeout(() => reg.update().catch(() => {}), 1000); } });
};

(async () => {
  watchKeyboard(); lockZoom(); fillScreen();
  history.replaceState({ name: 'home', depth: 0 }, '');
  // Nach dem stillen Neuladen für eine neue Version auf der Startseite bleiben.
  const stay = sessionStorage.getItem('jahrgang.stay'); sessionStorage.removeItem('jahrgang.stay');
  let result = null, error = null;
  const app = document.getElementById('app'), late = setTimeout(() => app.replaceChildren(h('p', { class: 'wait' }, 'Einen Moment …')), 1500);
  const loaded = await withLimit(boot(), 12000, new Error('Speicher')).then(() => health.ok, (e) => { console.warn(e); return false; }); clearTimeout(late);
  if (!loaded && local.get('signedIn')) { go('stuck', null, { replace: true }); return workers().catch(() => {}); }
  if (/[?&](code|error)=/.test(location.search)) {
    const url = location.href;
    history.replaceState({ name: 'home', depth: 0 }, '', redirectUri());
    app.replaceChildren(h('p', { class: 'wait' }, 'Verbinde mit Spotify …'));
    try { result = await withLimit(finishLogin(new URL(url).search), 15000, Object.assign(new Error(), { code: 'timeout' })); } catch (e) { error = e; }
    if (result === 'elsewhere') self.LOGIN_URL = url;
  }
  if (result === 'elsewhere') go('elsewhere', null, { replace: true });
  else { go('home', null, { replace: true }); const inside = S.round && (S.round.done || rounds().length < 2 || local.get('inplay') === S.round.at); if (inside && !stay && !error && (result !== 'denied' || local.get('pendingHeart'))) go('play'); }
  if (error) problem(error);
  // Kam die Anmeldung vom Herz, wird der Song jetzt gemerkt.
  if (!(result === 'ok' || result === 'denied') || !(await resumeHeart(result === 'ok'))) {
    if (result === 'ok' && S.lists.length) toast('Mit Spotify verbunden');
    if (result === 'denied') toast('Spotify wurde nicht verbunden');
  }
  const warm = () => setTimeout(() => warmUp().catch(() => {}), 700); warm(); addEventListener('bildschirm', warm);
  const sift = () => setTimeout(() => { if (here() === 'home') syncLists().then(siftLists); }, 2500); sift(); addEventListener('bildschirm', sift);
  // Auch mitten in der Runde: beim Öffnen und wenn ihr aus Spotify zurückkommt, wo ihr vielleicht gerade eine Playlist geändert habt.
  const sync = () => setTimeout(() => { if (document.visibilityState === 'visible') syncLists(); }, 4000); sync(); document.addEventListener('visibilitychange', sync);
  // Die Schrift für den Songtitel auf der Karte kommt sonst erst beim ersten Aufdecken und lässt das Bild springen.
  setTimeout(findHits, 1500);
  document.fonts?.load('italic 500 20px Jost').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
  workers().catch(() => {});
})();
