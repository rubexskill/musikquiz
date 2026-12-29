// Macht die App offline startbar. Zwischenspeicher tragen den Namen „jahrgang-…“, weil sich alle
// GitHub-Pages-Seiten eines Kontos denselben Speicher teilen: fremde Einträge bleiben unberührt.
// So hieß die App bis Version 4. Der Name bleibt, damit alte Zwischenspeicher aufgeräumt werden.
importScripts('version.js');
const CACHE = `jahrgang-v${self.APP_VERSION}.${self.APP_BUILD ?? 0}`;
const FILES = ['./', 'version.js', 'manifest.webmanifest', 'css/app.css', 'css/cards.css', 'css/play.css', 'css/party.css', 'mit.html', 'fonts/jost.woff2', 'fonts/jost-ext.woff2', 'fonts/jost-italic.woff2', 'icons/icon-180.png', 'icons/icon-192.png',
  ...['app', 'bar', 'bits', 'card', 'crowd', 'deck', 'detail', 'dial', 'each', 'errors', 'fx', 'game', 'guest', 'heart', 'hitdata', 'hits', 'hunt', 'line', 'link', 'lists', 'lobby', 'lyrics', 'nav', 'party', 'picture', 'play', 'player', 'pool', 'qr', 'remote', 'setup', 'spotify', 'state', 'stats', 'statsview', 'store', 'text', 'ui', 'years'].map((f) => `js/${f}.js`)];

const fill = async () => {
  const c = await caches.open(CACHE);
  const have = new Set((await c.keys()).map((r) => r.url));
  const missing = FILES.map((f) => new URL(f, self.registration.scope).href).filter((u) => !have.has(u));
  await Promise.all(missing.map(async (u) => { const r = await fetch(u, { cache: 'reload' }); if (!r.ok) throw new Error(u); await c.put(u, r); }));
};

self.addEventListener('install', (e) => e.waitUntil(fill()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('jahrgang-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => {
  if (e.data === 'neu') self.skipWaiting();
  // Falls eine andere Seite desselben Kontos den Speicher geleert hat: nachfüllen.
  if (e.data === 'auffuellen') e.waitUntil(fill().catch(() => {}));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  // Die Seite für die Handys (mit.html) ist eine eigene Seite, alles andere ist die App.
  const guest = /\/mit(\.html)?$/.test(u.pathname), key = e.request.mode !== 'navigate' ? u.origin + u.pathname : self.registration.scope + (guest ? 'mit.html' : '');
  e.respondWith((async () => {
    const hit = await (await caches.open(CACHE)).match(key);
    return hit ?? fetch(e.request);
  })());
});
