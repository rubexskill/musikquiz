// Nachgebaute Spotify-, MusicBrainz- und Bild-Server. Alles läuft über page.route, nichts geht ins Netz.
const zlib = require('node:zlib');
const ORIGIN = 'http://127.0.0.1:4173', APP = `${ORIGIN}/musikquiz/`, CLIENT = '0123456789abcdef0123456789abcdef';

// [Titel, Künstler, Original-Jahr, Jahr bei Spotify, Land]
const SONGS = [
  ['Rock Around The Clock', 'Bill Haley & His Comets', 1954, 1971, 'US'], ['Jailhouse Rock', 'Elvis Presley', 1957, 2002, 'US'],
  ['Paint It, Black', 'The Rolling Stones', 1966, 1966, 'GB'], ['Good Vibrations - Remastered 2001', 'The Beach Boys', 1966, 2003, 'US'], ['Suspicious Minds', 'Elvis Presley', 1969, 1993, 'US'],
  ['Superstition', 'Stevie Wonder', 1972, 2007, 'US'], ['Dreams - 2004 Remaster', 'Fleetwood Mac', 1977, 1977, 'GB'], ['Dancing Queen', 'ABBA', 1976, 1992, 'SE'], ['Bohemian Rhapsody - Remastered 2011', 'Queen', 1975, 2011, 'GB'], ['September', 'Earth, Wind & Fire', 1978, 2018, 'US'],
  ['Take on Me', 'a-ha', 1985, 2010, 'NO'], ['99 Luftballons', 'Nena', 1983, 1983, 'DE'], ['Everybody Wants to Rule the World', 'Tears for Fears', 1985, 2014, 'GB'], ['Major Tom (Völlig losgelöst)', 'Peter Schilling', 1982, 2003, 'DE'], ['Billie Jean', 'Michael Jackson', 1982, 2009, 'US'], ['Skandal im Sperrbezirk', 'Spider Murphy Gang', 1981, 2018, 'DE'],
  ['Wonderwall - Remastered', 'Oasis', 1995, 2014, 'GB'], ['Smells Like Teen Spirit', 'Nirvana', 1991, 1991, 'US'], ['What Is Love', 'Haddaway', 1993, 1999, 'DE'], ['Engel', 'Rammstein', 1997, 1997, 'DE'],
  ['Hey Ya!', 'OutKast', 2003, 2003, 'US'], ['Haus am See', 'Peter Fox', 2008, 2008, 'DE'], ['Mr. Brightside', 'The Killers', 2003, 2004, 'US'],
  ['Tage wie diese', 'Die Toten Hosen', 2012, 2012, 'DE'], ['Wake Me Up', 'Avicii', 2013, 2013, 'SE'], ['Auf uns', 'Andreas Bourani', 2014, 2014, 'DE'],
];
const FILL = Array.from({ length: 74 }, (_, i) => [`Neuer Hit Nr. ${i + 1}`, `Band ${String.fromCharCode(65 + (i % 26))}${i}`, 2020 + (i % 6), 2020 + (i % 6), 'DE']);
const id = (n) => `aB3cD4eF5gH6iJ7kL8${String(n).padStart(4, '0')}`;
const isrc = (n, y) => `DEXX1${String(y % 100).padStart(2, '0')}${String(n).padStart(5, '0')}`;
const track = ([title, artist, orig, shown, land], n) => ({ orig, land, n, api: {
  type: 'track', id: id(n), uri: `spotify:track:${id(n)}`, name: title, duration_ms: 200000 + (n % 250) * 731, is_local: false, artists: [{ id: `ar${n}`, name: artist }],
  album: { id: `al${n}`, name: `${title} Album`, release_date: `${shown}-05-01`, images: [{ url: `https://i.scdn.co/image/${n}`, width: 640, height: 640 }, { url: `https://i.scdn.co/image/${n}`, width: 300, height: 300 }] },
  external_ids: { isrc: isrc(n, shown) }, external_urls: { spotify: `https://open.spotify.com/track/${id(n)}` } } });
const ALL = [...SONGS, ...FILL].map(track);
// Die bekannten Hits aus der App, als gäbe es sie alle bei Spotify. Nummern ab 1000, bei Spotify steht oft das Jahr eines Samplers.
const HITS = require('node:fs').readFileSync(`${__dirname}/../js/hitdata.js`, 'utf8').split('\n').map((l) => / \| .* \| \d{4}$/.test(l) && !l.startsWith('//') && l.split(' | ')).filter(Boolean).map(([t, a, y], i) => track([t, a, +y, i % 3 ? +y : 2005, 'US'], 1000 + i));
const EVERY = [...ALL, ...HITS], flat = (s) => s.toLowerCase().replace(/[([][^()[\]]*[)\]]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ''), found = new Map(HITS.map((t) => [t, [flat(t.api.name) || t.api.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''), t.api.artists[0].name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')]]));

// Einfaches Cover als PNG: zwei weiche Farbflächen
const cover = (n) => {
  const s = 96, px = Buffer.alloc((s * 3 + 1) * s), h = (n * 67) % 360;
  const rgb = (H, S, L) => { const a = S * Math.min(L, 1 - L), f = (k0) => { const k = (k0 + H / 30) % 12; return Math.round(255 * (L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const inC = (x - s * 0.62) ** 2 + (y - s * 0.4) ** 2 < (s * 0.27) ** 2; px.set(inC ? rgb((h + 40) % 360, 0.6, 0.7) : rgb((h + y / 3) % 360, 0.38, 0.28 + (y / s) * 0.18), y * (s * 3 + 1) + 1 + x * 3); }
  const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(s, 0); head.writeUInt32BE(s, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(px)), part('IEND', Buffer.alloc(0))]);
};

class World {
  constructor() {
    Object.assign(this, {
      calls: [], tokens: 0, valid: new Set(), refresh: null, fail: {}, mbDelay: 0, mbDown: false, mbCalls: [], unknown: new Set(), deny: false, delay: 0,
      devices: [{ id: 'phone1', name: 'Mein iPhone', type: 'Smartphone', is_active: true, is_restricted: false }],
      player: { is_playing: false, item: null, progress_ms: 0, at: Date.now(), repeat_state: 'off' },
      lists: { '3cEYpjA9oz9GiPac4AsH4n': { name: 'Party für alle', owner: 'ich', img: 3, items: ALL.map((t) => t.api) }, '5dEUTSCHaaaabbbbcccc01': { name: 'Deutsch', owner: 'ich', img: 11, items: ALL.filter((t) => t.land === 'DE' && t.n < 26).map((t) => t.api) }, '6kLASSIKaaaabbbbcccc02': { name: 'Klassiker aus fünf Jahrzehnten', owner: 'jemand', img: 7, items: ALL.slice(0, 20).map((t) => t.api) } },
      grant: null, made: 0, lyrics: {}, lyricCalls: [], lyricsDown: false, noRepeat: false,
      // Relinking: twins[Nummer der Playlist] ist die Ausgabe, die Spotify hier wirklich spielt. linkedFrom: ob Spotify die Ursprungsnummer
      // verrät (für private Apps seit Februar 2026 nicht mehr). blocked: Songs, die hier gar nicht laufen. stale: So lange (ms) meldet
      // Spotify nach einem Start noch den Song davor. secret: Spotify gibt keine Auskunft zu einzelnen Songs.
      twins: {}, linkedFrom: false, blocked: new Set(), stale: 0, before: null, secret: false, noMarket: false,
      // Autoplay: Ist ein Song zu Ende und nichts mehr da, spielt Spotify von selbst etwas Ähnliches weiter: selber Künstler, fast gleich
      // lang, aber in keiner Playlist. Dasselbe passiert, wenn ein Song hier gesperrt ist. order: was nach dem Song noch kommt.
      autoplay: false, radio: 0, order: [], lost: new Set(),
    });
  }
  // Ein Song, wie ihn Spotify mit „market“ beschreibt: ausgetauscht oder gesperrt, falls nötig.
  here(t) {
    if (!t?.id) return t; const twin = this.twins[t.id]; if (this.blocked.has(t.id)) return { ...t, is_playable: false, restrictions: { reason: 'market' } };
    return { ...(twin ?? t), is_playable: true, ...(twin && this.linkedFrom && { linked_from: { id: t.id, uri: t.uri, type: 'track' } }) };
  }
  // Legt für einen Song eine zweite Ausgabe an, wie sie Spotify beim Relinking liefert.
  relink(t, change = {}) { return (this.twins[t.api.id] = { ...t.api, id: `zZ${t.api.id.slice(2)}`, uri: `spotify:track:zZ${t.api.id.slice(2)}`, ...change }); }
  item(uri) { const nr = uri.split(':')[2]; return this.twins[nr] ?? EVERY.find((t) => t.api.id === nr)?.api ?? Object.values(this.twins).find((t) => t.id === nr); }
  // Ein fremder Song vom Autoplay
  stray(like = this.player.item, change = {}) { const n = ++this.radio, nr = `rAdio${String(n).padStart(17, '0')}`; return { ...like, id: nr, uri: `spotify:track:${nr}`, name: `Fremder Radiohit ${n}`, duration_ms: like.duration_ms + 900, external_ids: { isrc: `GBFRE99${String(n).padStart(5, '0')}` }, external_urls: { spotify: `https://open.spotify.com/track/${nr}` }, ...change }; }
  // Was seit dem letzten Blick passiert ist: Song zu Ende, dann Wiederholung, der nächste aus dem Startbefehl oder Autoplay.
  advance() {
    const p = this.player; if (!this.autoplay) return;
    while (p.is_playing && p.item && Date.now() - p.at + p.progress_ms >= p.item.duration_ms) {
      const over = Date.now() - p.at + p.progress_ms - p.item.duration_ms; p.at = Date.now(); p.progress_ms = over; if (p.repeat_state === 'track') continue;
      p.item = this.order.length ? this.item(this.order.shift()) : this.stray();
    }
  }
  // Springt kurz vor das Ende des laufenden Songs.
  nearEnd(left = 3000) { this.player.progress_ms = this.player.item.duration_ms - left; this.player.at = Date.now(); }
  // Jemand tippt auf dem Sperrbildschirm oder am Kopfhörer auf „Weiter“: Das gilt auch, wenn „Wiederholen“ an ist.
  pressNext() { this.player.item = this.order.length ? this.item(this.order.shift()) : this.stray(); this.player.progress_ms = 0; this.player.at = Date.now(); this.player.is_playing = true; }
  progress() { this.advance(); return this.player.progress_ms + (this.player.is_playing ? Math.max(0, Date.now() - this.player.at) : 0); }
  count(re) { return this.calls.filter((c) => re.test(c)).length; }

  async spotify(route) {
    const q = route.request(), u = new URL(q.url()), p = u.pathname.replace('/v1', ''), m = q.method(), key = `${m} ${p}`;
    const json = (status, body, headers = {}) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'Retry-After', ...headers }, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, Authorization, Content-Type', 'access-control-allow-methods': 'GET, PUT, POST, DELETE' } });
    this.calls.push(`${key}${u.search}`);
    if (this.delay) await new Promise((r) => setTimeout(r, this.delay));
    this.advance();
    const err = (status, message, reason, headers) => json(status, { error: { status, message, ...(reason && { reason }) } }, headers);
    const token = (q.headers().authorization ?? '').replace('Bearer ', '');
    if (!this.valid.has(token)) return err(401, 'The access token expired');
    for (const [pattern, f] of Object.entries(this.fail)) if (new RegExp(pattern).test(key)) { if (f.times !== undefined && f.times-- <= 0) continue; if (f.hang) return undefined; if (f.abort) return route.abort('connectionfailed'); return err(f.status, f.message ?? 'Fehler', f.reason, f.retry ? { 'Retry-After': String(f.retry) } : {}); }
    if (p === '/me') return json(200, { id: 'ich', type: 'user' });
    const may = (l) => (this.scope ?? '').split(' ').includes(l?.pub ? 'playlist-modify-public' : 'playlist-modify-private');
    const image = (l) => (l.img == null ? [] : [{ url: `https://mosaic.scdn.co/300/${l.img}`, width: 300, height: 300 }]);
    if (p === '/me/playlists') {
      if (m === 'POST') { if (!may({})) return err(403, 'Insufficient client scope'); const b = q.postDataJSON(), nid = `7nEUaaaabbbbccccdddd0${++this.made}`; this.lists[nid] = { name: b.name, owner: 'ich', pub: b.public !== false, items: [] }; return json(201, { id: nid, name: b.name }); }
      const all = Object.entries(this.lists).filter(([, l]) => !l.foreign).map(([i, l]) => ({ id: i, name: l.name, owner: { id: l.owner }, public: !!l.pub, collaborative: false, images: image(l), items: { total: l.items.length } }));
      return json(200, { items: all, total: all.length, next: null });
    }
    const pl = /^\/playlists\/([^/]+)(\/items|\/tracks)?$/.exec(p);
    if (pl) {
      if (pl[2] === '/tracks') return err(404, 'Not found: endpoint removed in February 2026');
      const l = this.lists[pl[1]];
      if (!l) return err(404, 'Resource not found');
      if (!pl[2]) return json(200, { id: pl[1], snapshot_id: `s${l.items.map((t) => t?.id ?? '-').join().split('').reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 7)}`, name: l.name, owner: { id: l.owner }, images: image(l), external_urls: { spotify: `https://open.spotify.com/playlist/${pl[1]}` } });
      if (m === 'POST' || m === 'DELETE') { if (l.owner !== 'ich' || !may(l)) return err(403, 'Insufficient client scope'); const b = q.postDataJSON(); if (m === 'POST') l.items.push(...b.uris.map((x) => ALL.find((t) => t.api.uri === x)?.api ?? Object.values(this.twins).find((t) => t.uri === x))); else l.items = l.items.filter((t) => !b.items.some((x) => x.uri === t.uri)); return json(m === 'POST' ? 201 : 200, { snapshot_id: 's' }); }
      if (l.owner === 'spotify') return err(404, 'Resource not found');
      const off = +u.searchParams.get('offset') || 0, lim = +u.searchParams.get('limit') || 100;
      if (lim > 100) return err(400, 'Invalid limit');
      const market = u.searchParams.get('market'); if (market && this.noMarket) return err(400, 'Invalid market code');
      return json(200, { total: l.items.length, limit: lim, offset: off, next: off + lim < l.items.length ? 'mehr' : null, items: l.items.slice(off, off + lim).map((t) => (t && t.wrap ? t.wrap : { is_local: !!t?.is_local, item: market ? this.here(t) : t })) });
    }
    // Suche: höchstens 10 Treffer je Anfrage. lost: Titel, die es bei Spotify nicht gibt.
    if (p === '/search') {
      if ((+u.searchParams.get('limit') || 5) > 10) return err(400, 'Invalid limit');
      const [, title, artist] = /^track:(.*) artist:(.*)$/.exec(u.searchParams.get('q')) ?? [], t = title && HITS.find((x) => { const [a, b] = found.get(x); return a === flat(title) && b.startsWith(flat(artist)); });
      const fake = t && { ...t.api, id: `kAra${t.api.id.slice(4)}`, name: `${t.api.name} (Karaoke Version)`, artists: [{ name: 'Karaoke Stars' }] };
      return json(200, { tracks: { items: t && !this.lost.has(t.api.name) ? [fake, { ...t.api, is_playable: true }] : [], total: t ? 2 : 0 } });
    }
    const one = /^\/tracks\/([^/]+)$/.exec(p);
    if (one && this.player.item?.id === one[1] && /^rAdio/.test(one[1])) return json(200, this.player.item);
    if (one) { const t = EVERY.find((x) => x.api.id === one[1])?.api ?? Object.values(this.twins).find((x) => x.id === one[1]); return this.secret || !t ? err(404, 'Not found') : json(200, u.searchParams.get('market') ? this.here(t) : t); }
    if (p === '/me/player/devices') return json(200, { devices: this.devices });
    if (p === '/me/player' && m === 'GET' && this.before && Date.now() < this.before.until) return json(200, { ...this.before.player, progress_ms: this.before.player.progress_ms + Date.now() - this.before.player.at, device: this.devices[0] });
    if (p === '/me/player' && m === 'GET') return this.player.item ? json(200, { ...this.player, is_playing: this.player.is_playing && Date.now() >= this.player.at, progress_ms: this.progress(), device: this.devices.find((d) => d.is_active) ?? this.devices[0] }) : route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    if (p.startsWith('/me/player')) {
      const want = u.searchParams.get('device_id'), d = this.devices.find((x) => (want ? x.id === want : x.is_active));
      if (!d) return err(404, 'Player command failed: No active device found', 'NO_ACTIVE_DEVICE');
      if (d.is_restricted) return err(403, 'Player command failed: Restricted device', 'UNKNOWN');
      if (p.endsWith('/play')) this.devices.forEach((x) => { x.is_active = x === d; });
      if (p.endsWith('/seek')) { this.player.progress_ms = +u.searchParams.get('position_ms'); this.player.at = Date.now(); }
      if (p.endsWith('/play') && this.stale && this.player.item) this.before = { until: Date.now() + this.stale, player: { ...this.player, progress_ms: this.progress(), at: Date.now() } };
      if (p.endsWith('/play') && this.blocked.has(q.postDataJSON()?.uris?.[0].split(':')[2])) { if (this.autoplay) { this.player.item = this.stray(this.item(q.postDataJSON().uris[0])); this.order = []; this.player.progress_ms = 0; this.player.at = Date.now(); this.player.is_playing = true; } else { this.player.progress_ms = this.progress(); this.player.is_playing = false; } return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); } // Spotify sagt „in Ordnung“ und spielt nichts
      if (p.endsWith('/play')) { const b = q.postDataJSON(); if (b?.uris) { this.player.item = this.item(b.uris[0]); this.order = b.uris.slice(1); } this.player.progress_ms = b?.position_ms ?? this.progress(); this.player.at = Date.now() + (this.slowSound ?? 0); this.player.is_playing = !this.sleepy; } // slowSound: so lange bleibt es nach dem Start still, wie bei AirPlay
      if (p.endsWith('/pause')) { if (!this.player.is_playing) return err(403, 'Player command failed: Restriction violated', 'UNKNOWN'); this.player.progress_ms = this.progress(); this.player.is_playing = false; }
      if (p.endsWith('/repeat') && this.noRepeat) return err(403, 'Player command failed: Restriction violated', 'UNKNOWN');
      if (p.endsWith('/repeat')) this.player.repeat_state = u.searchParams.get('state');
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    return err(404, 'Service not found');
  }

  async accounts(route) {
    const q = route.request(), u = new URL(q.url());
    if (u.pathname === '/authorize') {
      this.auth = Object.fromEntries(u.searchParams);
      const back = new URLSearchParams(this.deny ? { error: 'access_denied', state: this.auth.state } : { code: 'CODE1', state: this.auth.state });
      return route.fulfill({ status: 200, contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(`${this.auth.redirect_uri}?${back}`)})</script>` });
    }
    const b = new URLSearchParams(q.postData()); this.calls.push(`TOKEN ${b.get('grant_type')}`); this.lastToken = Object.fromEntries(b);
    const out = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (this.tokenError) return out(400, { error: this.tokenError });
    if (b.get('grant_type') === 'refresh_token' && b.get('refresh_token') !== this.refresh) return out(400, { error: 'invalid_grant' });
    if (b.get('grant_type') === 'authorization_code') this.scope = this.grant ?? this.auth.scope;
    const access = `access${++this.tokens}`; this.valid = new Set([access]); this.refresh = `refresh${this.tokens}`;
    return out(200, { access_token: access, refresh_token: this.refresh, token_type: 'Bearer', scope: this.scope, expires_in: this.expires ?? 3600 });
  }

  async musicbrainz(route) {
    const q = route.request(), u = new URL(q.url()), head = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'User-Agent' };
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: head });
    this.mbCalls.push({ t: Date.now(), agent: q.headers()['user-agent'], url: u.pathname, q: u.searchParams.get('query') ?? '' });
    if (this.mbDown) return route.fulfill({ status: 503, headers: { ...head, 'Retry-After': '1' }, contentType: 'application/json', body: '{"error":"busy"}' });
    if (this.mbDelay) await new Promise((r) => setTimeout(r, this.mbDelay));
    const send = (b) => route.fulfill({ status: 200, headers: head, contentType: 'application/json', body: JSON.stringify(b) });
    const ar = /\/artist\/mb(\d+)/.exec(u.pathname);
    if (ar) return send({ id: `mb${ar[1]}`, country: EVERY.find((t) => t.n === +ar[1]).land, genres: [{ name: 'pop rock', count: 3 }] });
    const query = u.searchParams.get('query'), found = [];
    for (const t of EVERY) {
      const code = t.api.external_ids.isrc; if (this.unknown.has(t.n) || (t.n >= 1000 && !query.includes(code) && ALL.some((x) => x.api.artists[0].name === t.api.artists[0].name))) continue;
      const rec = (year, extra) => ({ id: `r${t.n}${year}`, title: t.api.name.replace(/ - .*/, ''), 'artist-credit': [{ name: t.api.artists[0].name, artist: { id: `mb${t.n}`, name: t.api.artists[0].name } }], 'first-release-date': String(year), releases: Array.from({ length: 5 }, () => ({ status: 'Official', date: String(year), 'release-group': { 'primary-type': 'Album' } })), ...extra });
      if (query.includes(code)) found.push(rec(t.n % 2 ? t.orig : +t.api.album.release_date.slice(0, 4), { isrcs: [code] }));
      else { const to = new RegExp(`recording:"[^"]*" AND artist:"${t.api.artists[0].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" AND firstreleasedate:\\[1900 TO (\\d+)\\]`).exec(query); if (to && t.orig <= +to[1]) found.push(rec(t.orig, {})); }
    }
    return send({ count: found.length, recordings: found });
  }

  // Frei erfundene Zeilen statt echter Lyrics. lyrics[n] kann „none“, „plain“ oder „instrumental“ sein.
  async lrclib(route) {
    const q = route.request(), u = new URL(q.url()), head = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-user-agent,lrclib-client' };
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: head });
    this.lyricCalls.push({ url: u.pathname + u.search, client: q.headers()['lrclib-client'] });
    if (this.lyricsDown) return route.abort('connectionfailed');
    const send = (status, b) => route.fulfill({ status, headers: head, contentType: 'application/json', body: JSON.stringify(b) });
    const t = EVERY.find((x) => x.api.name.startsWith(u.searchParams.get('track_name')) && x.api.artists[0].name === u.searchParams.get('artist_name')), kind = this.lyrics[t?.n] ?? this.lyrics.all ?? 'synced', list = u.pathname.endsWith('/search');
    if (!t || kind === 'none') return list ? send(200, []) : send(404, { name: 'TrackNotFound', statusCode: 404 });
    const secs = Math.round(t.api.duration_ms / 1000), words = Array.from({ length: Math.floor(secs / 4) }, (_, i) => (i % 11 === 10 ? '' : ['Das hier ist nur eine Probezeile', 'La la la, wir singen mit', 'Die Platte dreht sich weiter durch die lange Nacht', 'Noch einmal von vorn'][i % 4] + ` (${i + 1})`));
    const at = (x) => `[${String(Math.floor(x / 60)).padStart(2, '0')}:${(x % 60).toFixed(2).padStart(5, '0')}]`;
    const rec = { id: t.n, trackName: t.api.name, artistName: t.api.artists[0].name, duration: secs, instrumental: kind === 'instrumental', plainLyrics: kind === 'instrumental' ? null : words.join('\n'), syncedLyrics: kind === 'synced' ? words.map((w, i) => `${at(i * 4)} ${w}`).join('\n') : null };
    return send(200, list ? [rec] : rec);
  }

  async attach(page) {
    await page.route('https://lrclib.net/**', (r) => this.lrclib(r));
    await page.route('https://api.spotify.com/**', (r) => this.spotify(r)); await page.route('https://accounts.spotify.com/**', (r) => this.accounts(r)); await page.route('https://musicbrainz.org/**', (r) => this.musicbrainz(r));
    await page.route(/https:\/\/(i|mosaic)\.scdn\.co\//, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: cover(+r.request().url().split('/').pop()) }));
  }
}

const PHONE = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', isMobile: true, hasTouch: true };
const PAD = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', isMobile: true, hasTouch: true };
const SIZES = {
  pad: { ...PAD, viewport: { width: 1366, height: 1024 }, safe: [24, 20, 0, 0] }, padhoch: { ...PAD, viewport: { width: 1024, height: 1366 }, safe: [24, 20, 0, 0] }, padklein: { ...PAD, viewport: { width: 1133, height: 744 }, safe: [24, 20, 0, 0] },
  mini: { ...PAD, viewport: { width: 744, height: 1133 }, safe: [24, 20, 0, 0] },
  halb: { ...PAD, viewport: { width: 678, height: 1024 }, safe: [24, 20, 0, 0] }, drittel: { ...PAD, viewport: { width: 375, height: 1024 }, safe: [24, 20, 0, 0] }, zweidrittel: { ...PAD, viewport: { width: 981, height: 1024 }, safe: [24, 20, 0, 0] },
  gross: { ...PHONE, viewport: { width: 393, height: 852 }, safe: [59, 34, 0, 0] }, max: { ...PHONE, viewport: { width: 440, height: 956 }, safe: [62, 34, 0, 0] }, klein: { ...PHONE, viewport: { width: 375, height: 667 }, safe: [20, 0, 0, 0] },
  quer: { ...PHONE, viewport: { width: 852, height: 393 }, safe: [0, 21, 59, 59] }, querklein: { ...PHONE, viewport: { width: 667, height: 375 }, safe: [0, 0, 0, 0] },
};
// Tut so, als liefe die App vom Home-Bildschirm: standalone, sichere Ränder, echte App-Wechsel.
const asApp = async (page, { safe = [59, 34, 0, 0], standalone = true } = {}) => {
  await page.addInitScript(({ s, standalone: on }) => {
    Object.defineProperty(navigator, 'standalone', { value: on, configurable: true });
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: on, media: q, addEventListener() {}, removeEventListener() {} } : real(q));
    const put = () => ['--sat', '--inb', '--sal', '--sar'].forEach((n, i) => document.documentElement.style.setProperty(n, `${s[i]}px`));
    if (document.documentElement) put(); document.addEventListener('DOMContentLoaded', put);
    let state = 'visible'; Object.defineProperty(document, 'visibilityState', { get: () => state, configurable: true }); Object.defineProperty(document, 'hidden', { get: () => state !== 'visible', configurable: true });
    window.__app = (v) => { state = v; document.dispatchEvent(new Event('visibilitychange')); };
  }, { s: safe, standalone });
};
const signIn = async (page) => {
  await page.goto(APP); await page.getByLabel('Client ID').fill(CLIENT); await page.getByRole('button', { name: 'Mit Spotify verbinden' }).tap(); await page.getByText('Jetzt eine Playlist dazu').waitFor();
};
const LINK = 'https://open.spotify.com/playlist/3cEYpjA9oz9GiPac4AsH4n?si=abc123';
const addPlaylist = async (page, link = LINK) => {
  const plus = page.getByRole('button', { name: 'Playlist hinzufügen' }).first(); await plus.waitFor(); await plus.tap();
  await page.getByLabel('Playlist-Links').fill(link); await page.getByRole('button', { name: 'Hinzufügen', exact: true }).tap(); await page.locator('.ok').first().waitFor(); await page.getByRole('button', { name: 'Schließen' }).tap(); await page.locator('.scrim').waitFor({ state: 'detached' });
};
const home = async (page) => { await page.getByRole('button', { name: 'Zurück' }).tap(); await page.locator('.home .pickset').waitFor(); };
const begin = async (page) => { await page.getByRole('button', { name: 'Runde starten' }).tap(); const ok = page.getByRole('button', { name: 'Verstanden, los' }); await ok.waitFor(); await ok.tap(); await page.locator('.play.playing').waitFor(); };
const ready = async (page, world) => { await world.attach(page); await signIn(page); await addPlaylist(page); await home(page); };
const guess = async (page, year) => {
  await page.locator('.dial-rail').evaluate((el, y) => { const from = +el.getAttribute('aria-valuemin'); el.dispatchEvent(new Event('touchstart')); el.scrollTo({ left: (y - from) * 22, behavior: 'instant' }); }, year);
  await page.waitForFunction((y) => document.querySelector('.number').textContent === String(y), year);
};
module.exports = { World, ALL, HITS, EVERY, SONGS, SIZES, APP, ORIGIN, CLIENT, LINK, asApp, signIn, addPlaylist, home, begin, ready, guess, track };
