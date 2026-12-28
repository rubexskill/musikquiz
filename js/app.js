// Start der App: Navigation, Rückkehr vom Login, Wiederaufnahme, Service Worker.
import { h, btn, sheet, closeSheet, toast, watchKeyboard } from './ui.js';
import { S, loadAll, activeSet, checkYears, years } from './state.js';
import * as sp from './spotify.js';
import * as play from './play.js';
import * as screens from './screens.js';
import { theme, stopConfetti } from './fx.js';

const root = document.getElementById('screen');
let here = '';

const nav = {
  go(name, arg) {
    if (name.startsWith('set:')) { arg = name.slice(4); name = 'set'; }
    if (here === 'play' && name !== 'play') play.leave();
    if (here !== name) stopConfetti();
    const make = { home: screens.home, sets: screens.sets, set: screens.editSet, songs: screens.songList, history: screens.history, settings: screens.settings, result: screens.result, handover: screens.handover, play: play.screen }[name];
    const el = make(arg);
    document.body.dataset.screen = name;
    const same = here === name;
    here = name;
    root.replaceChildren(el);
    if (!same) { el.classList.add('come'); window.scrollTo(0, 0); }
  },
  async login() {
    if (!sp.clientId()) { closeSheet(); return nav.go('settings'); }
    const url = await sp.loginUrl();
    const s = sheet({ title: 'Weiter zu Spotify', body: h('p', 'Spotify öffnet sich gleich zur Anmeldung.'), actions: [h('a.cta', { href: url, role: 'button' }, 'Anmeldung öffnen')] });
    setTimeout(() => { if (s.isConnected) location.assign(url); }, 350);
  },
  // Rückkehr von Spotify, entweder direkt oder über eine eingefügte Adresse
  async callback(href) {
    let url; try { url = new URL(href); } catch { return toast('Das ist keine vollständige Adresse.'); }
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) return toast('In dieser Adresse fehlt der Anmelde-Code.');
    const s = sheet({ title: 'Anmeldung wird abgeschlossen', body: h('p', 'Dauert nur einen Moment.') });
    try {
      const r = await sp.finishLogin(url.href);
      if (s.isConnected) closeSheet();
      if (r === 'foreign') return nav.go('handover', url.href);
      toast('Mit Spotify verbunden');
      if (S.round?.cur) await play.resume(); else nav.go('home');
    } catch (e) { closeSheet(); nav.go(S.round?.cur ? 'home' : 'settings'); screens.problem(e); }
  },
};
play.setNav(nav); screens.setNav(nav);

async function boot() {
  watchKeyboard(); theme(1980);
  const href = location.href;
  const back = /[?&](code|error)=/.test(location.search);
  if (back) window.history.replaceState(null, '', location.pathname);
  try { await loadAll(); } catch {
    document.body.classList.add('ready');
    root.replaceChildren(h('section.page', h('header.head', h('h1', 'Speicher blockiert')), h('div.scroll', h('p.big', 'Die App kommt gerade nicht an ihren Speicher. Im privaten Modus von Safari geht das nicht.'), btn('cta', 'Neu laden', () => location.reload()))));
    return;
  }
  document.body.classList.add('ready');
  if (back) { nav.go('home'); await nav.callback(href); } else if (S.round?.cur) await play.resume(); else nav.go('home');
  checkYears(activeSet());
  knownLogin = sp.loggedIn();
  navigator.storage?.persist?.().catch(() => {});
}

// Zurück in der App: Spiel abgleichen, Jahresprüfung fortsetzen, Login aus einem Extrafenster übernehmen
let knownLogin = null;
function comeBack() {
  if (document.visibilityState !== 'visible') return;
  if (here === 'play') play.onVisible();
  if (years.error) years.retry(); else checkYears(activeSet());
  const now = sp.loggedIn();
  if (knownLogin !== null && now !== knownLogin && ['home', 'settings'].includes(here)) { closeSheet(); nav.go(here); }
  knownLogin = now;
}
document.addEventListener('visibilitychange', comeBack);
addEventListener('online', comeBack);
addEventListener('storage', (e) => { if (e.key === 'zr.auth') comeBack(); });
addEventListener('pageshow', (e) => { if (e.persisted && here === 'play') play.onVisible(); });
addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Etwas ist schiefgelaufen. Versuch es noch einmal.'); });
document.addEventListener('gesturestart', (e) => e.preventDefault());

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg?.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Neue Version ist da.', ['Laden', () => location.reload()]); });
}
boot();
