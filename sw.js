// Offline-Start: alle App-Dateien liegen im Cache. Spotify und MusicBrainz laufen immer übers Netz.
importScripts('version.js');
const CACHE = `zeitrille-v${self.ZR_VERSION}`;
const FILES = [
  './', 'version.js', 'manifest.webmanifest', 'css/app.css', 'fonts/archivo.woff2', 'fonts/archivo-ext.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/dial.js', 'js/errors.js', 'js/fx.js', 'js/game.js', 'js/play.js', 'js/player.js', 'js/pool.js',
  'js/screens.js', 'js/spotify.js', 'js/state.js', 'js/store.js', 'js/text.js', 'js/ui.js', 'js/years.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('zeitrille-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(new URL('./', location).pathname)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
