// Start: Speicher laden, Rückkehr von Spotify behandeln, richtigen Bildschirm zeigen.
import { S, boot, setPref, currentSet } from './state.js';
import { h, sheet, toast, watchKeyboard, withLimit, button } from './ui.js';
import { explain } from './errors.js';
import { finishLogin, redirectUri } from './spotify.js';
import { go, here } from './nav.js';
import './lists.js';
import './play.js';
import './setup.js';

const problem = (e) => { const x = explain(e); sheet(x.title, (close) => [h('p', {}, x.text), h('div', { class: 'stack' }, button('Verstanden', close, 'main'))]); };

const workers = async () => {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  let asked = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload(); });
  // Neue Version nur übernehmen, wenn gerade niemand spielt.
  const swap = () => { if (reg.waiting && navigator.serviceWorker.controller && here() === 'home') { asked = true; reg.waiting.postMessage('neu'); } };
  reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', () => setTimeout(swap, 0)));
  swap();
  navigator.serviceWorker.ready.then((r) => r.active?.postMessage('auffuellen'));
  addEventListener('popstate', () => setTimeout(swap, 300));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { reg.update().catch(() => {}); swap(); } });
};

(async () => {
  watchKeyboard();
  history.replaceState({ name: 'home', depth: 0 }, '');
  let result = null, error = null;
  await withLimit(boot(), 12000, new Error('Speicher')).catch((e) => console.warn(e));
  if (/[?&](code|error)=/.test(location.search)) {
    const url = location.href;
    history.replaceState({ name: 'home', depth: 0 }, '', redirectUri());
    document.getElementById('app').replaceChildren(h('p', { class: 'wait' }, 'Verbinde mit Spotify …'));
    try { result = await withLimit(finishLogin(new URL(url).search), 15000, Object.assign(new Error(), { code: 'timeout' })); } catch (e) { error = e; }
    if (result === 'elsewhere') self.LOGIN_URL = url;
  }
  if (S.sets.length && currentSet()) setPref('set', currentSet().id);
  if (result === 'elsewhere') go('elsewhere', null, { replace: true });
  else { go('home', null, { replace: true }); if (S.round && !error && result !== 'denied') go('play'); }
  if (error) problem(error);
  if (result === 'ok' && currentSet()?.lists.length) toast('Mit Spotify verbunden');
  if (result === 'denied') toast('Spotify wurde nicht verbunden');
  navigator.storage?.persist?.().catch(() => {});
  workers().catch(() => {});
})();
