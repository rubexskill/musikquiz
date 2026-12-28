// Nachgebaute Spotify- und MusicBrainz-Schnittstellen für die Tests.
// Antwortformen nach der Doku-Lage Dezember 2026 (GET /playlists/{id}/items, Feld `item`).
const { readFileSync, existsSync } = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

// [Titel bei Spotify, Künstler, Album-Jahr bei Spotify, Original-Jahr, Titel bei MusicBrainz]
const SONGS = [
  ['Running Up That Hill (A Deal With God) - 2018 Remaster', 'Kate Bush', 2018, 1985],
  ['Take On Me', 'a-ha', 1985, 1985], ['Billie Jean', 'Michael Jackson', 1982, 1982], ['Dancing Queen', 'ABBA', 2014, 1976],
  ['Smells Like Teen Spirit - Remastered 2021', 'Nirvana', 2021, 1991], ['Wonderwall - Remastered', 'Oasis', 2014, 1995], ['99 Luftballons', 'Nena', 1983, 1983],
  ['Westerland', 'Die Ärzte', 1988, 1988], ['Haus am See', 'Peter Fox', 2008, 2008], ['Blinding Lights', 'The Weeknd', 2020, 2019],
  ['Respect', 'Aretha Franklin', 1967, 1967], ['Paint It, Black - Mono', 'The Rolling Stones', 2002, 1966], ['Bohemian Rhapsody - Remastered 2011', 'Queen', 2011, 1975],
  ['Hey Ya!', 'OutKast', 2003, 2003], ['Rolling in the Deep', 'Adele', 2011, 2010], ['Uptown Funk (feat. Bruno Mars)', 'Mark Ronson', 2015, 2014],
  ['Levitating', 'Dua Lipa', 2020, 2020], ['Flowers', 'Miley Cyrus', 2023, 2023], ['Hung Up', 'Madonna', 2005, 2005], ['Major Tom (völlig losgelöst)', 'Peter Schilling', 1983, 1982],
];
const isrc = (i) => `XX${String.fromCharCode(65 + (i % 26))}AA${String(SONGS_YEAR(i) % 100).padStart(2, '0')}${String(i).padStart(5, '0')}`;
const SONGS_YEAR = (i) => (SONGS[i] ? Math.max(1986, SONGS[i][2]) : 2020);

function track(i, over = {}) {
  const s = SONGS[i] || [`Neuer Song ${i}`, `Band ${i % 37}`, 2020 + (i % 6), 2020 + (i % 6)];
  return {
    id: `trk${String(i).padStart(19, '0')}`, uri: `spotify:track:trk${String(i).padStart(19, '0')}`, type: 'track', name: s[0], duration_ms: 210000 + (i % 9) * 4000, is_local: false, is_playable: true,
    artists: [{ id: `a${i}`, name: s[1] }], external_ids: { isrc: isrc(i) },
    album: { name: s[2] === s[3] ? s[0].split(' - ')[0] : 'Greatest Hits', release_date: `${s[2]}-05-01`, release_date_precision: 'day', images: [640, 300, 64].map((w) => ({ url: `https://i.scdn.co/image/c${i}-${w}`, width: w, height: w })) },
    ...over,
  };
}
const entry = (t) => ({ added_at: '2026-01-01T00:00:00Z', is_local: false, track: true, item: t });

const PL = { gute: 'aaaaaaaaaaaaaaaaaaaaaa', gross: 'bbbbbbbbbbbbbbbbbbbbbb', privat: 'cccccccccccccccccccccc', redaktion: '37i9dQZF1DX4UtSsGT1Sbe', fehlt: 'dddddddddddddddddddddd', leer: 'eeeeeeeeeeeeeeeeeeeeee' };

class World {
  constructor() {
    this.log = []; this.mb = []; this.fail = {}; this.delay = 0; this.mbDelay = 0;
    this.device = { id: 'phone1', name: 'iPhone', type: 'Smartphone', is_active: true, is_restricted: false, supports_volume: false };
    this.asleep = false; this.player = { on: false, uri: null, pos: 0, at: 0, repeat: 'off' };
    this.tokens = 0; this.valid = new Set(); this.verifierOk = null; this.odd = {};
    this.lists = {
      [PL.gute]: { name: 'Party ohne Ende', items: [...SONGS.keys()].map((i) => entry(track(i))) },
      [PL.gross]: { name: 'Alles 2020', items: [...Array.from({ length: 130 }, (_, i) => entry(track(i + 100))), entry(track(1)), entry(track(12, { id: 'trkdoppelt000000000000', name: 'Bohemian Rhapsody', external_ids: { isrc: 'GBZZZ7500001' } })), { is_local: true, item: null, track: null }, entry(null)] },
      [PL.leer]: { name: 'Leer', items: [] },
    };
  }
  count(re) { return this.log.filter((l) => re.test(l)).length; }

  async attach(context) {
    await context.route('https://accounts.spotify.com/**', (r) => this.accounts(r));
    await context.route('https://api.spotify.com/**', (r) => this.api(r));
    await context.route('https://musicbrainz.org/**', (r) => this.brainz(r));
    await context.route('https://i.scdn.co/**', (r) => {
      const n = Number(/c(\d+)-/.exec(r.request().url())?.[1] || 0); const hue = (n * 47) % 360;
      r.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl(${hue} 55% 34%)"/><circle cx="${30 + (n % 5) * 10}" cy="42" r="30" fill="hsl(${(hue + 60) % 360} 70% 62%)"/><rect y="70" width="100" height="12" fill="hsl(${(hue + 180) % 360} 60% 70%)"/></svg>` });
    });
  }
  json(route, status, body, headers = {}) {
    return route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'Retry-After', 'content-type': 'application/json', ...headers }, body: body == null ? '' : JSON.stringify(body) }).catch(() => {});
  }
  grant() { const t = `access-${++this.tokens}`; this.valid = new Set([t]); return { access_token: t, token_type: 'Bearer', expires_in: 3600, refresh_token: `refresh-${this.tokens}`, scope: '' }; }

  async accounts(route) {
    const req = route.request(); const url = new URL(req.url());
    if (url.pathname === '/authorize') {
      this.authorize = Object.fromEntries(url.searchParams);
      const back = new URL(url.searchParams.get('redirect_uri'));
      if (this.fail.login) back.searchParams.set('error', 'access_denied'); else back.searchParams.set('code', 'code-123');
      back.searchParams.set('state', url.searchParams.get('state'));
      return route.fulfill({ status: 200, contentType: 'text/html', body: `<title>Spotify Login (Test)</title><a id="ok" href="${back}">Zustimmen</a>` });
    }
    const q = new URLSearchParams(req.postData()); this.log.push(`TOKEN ${q.get('grant_type')}`);
    if (q.has('client_secret')) throw new Error('Client Secret darf nie gesendet werden');
    if (this.fail.token) return this.json(route, 400, { error: this.fail.token });
    if (q.get('grant_type') === 'authorization_code') {
      const { createHash } = require('node:crypto');
      this.verifierOk = createHash('sha256').update(q.get('code_verifier')).digest('base64url') === this.authorize.code_challenge;
      if (!this.verifierOk || q.get('redirect_uri') !== this.authorize.redirect_uri) return this.json(route, 400, { error: 'invalid_grant' });
    }
    return this.json(route, 200, this.grant());
  }

  err(route, status, message, reason, headers) { return this.json(route, status, { error: { status, message, ...(reason ? { reason } : {}) } }, headers); }

  async api(route) {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type', 'access-control-allow-methods': '*, PUT' } });
    const url = new URL(req.url()); const p = url.pathname.replace('/v1', ''); const line = `${req.method()} ${p}${url.search}`;
    this.log.push(line);
    if (this.delay) await new Promise((r) => setTimeout(r, this.delay));
    if (this.fail.hang?.test(line)) return; // antwortet nie
    if (this.fail.offline) return route.abort().catch(() => {});
    if (!this.valid.has((req.headers().authorization || '').replace('Bearer ', ''))) return this.err(route, 401, 'The access token expired');
    if (this.fail.quota) return this.err(route, 429, 'API quota exceeded', 'QUOTA_EXCEEDED');
    if (this.fail.rate) return this.err(route, 429, 'Too many requests', undefined, { 'Retry-After': '240' });
    let m;
    if (/\/tracks\b/.test(p) && p.startsWith('/playlists')) return this.err(route, 403, 'Forbidden'); // alter Endpunkt ist weg
    if ((m = /^\/playlists\/([^/]+)(\/items)?$/.exec(p))) {
      const id = m[1];
      if (id === PL.redaktion) return m[2] ? this.err(route, 404, 'Resource not found') : this.json(route, 200, { id, name: 'All Out 80s', owner: { id: 'spotify', display_name: 'Spotify' }, images: [] });
      if (id === PL.privat) return m[2] ? this.err(route, 403, 'Forbidden') : this.json(route, 200, { id, name: 'Fremde Liste', owner: { id: 'x' }, images: [] });
      const l = this.lists[id]; if (!l) return this.err(route, 404, 'Resource not found');
      if (!m[2]) return this.json(route, 200, { id, name: l.name, owner: { id: 'ich' }, images: [{ url: 'https://i.scdn.co/image/c3-300', width: 300 }] });
      const off = Number(url.searchParams.get('offset') || 0), lim = Number(url.searchParams.get('limit') || 20);
      if (lim > 50) return this.err(route, 400, 'Invalid limit');
      return this.json(route, 200, { items: l.items.slice(off, off + lim), total: l.items.length, limit: lim, offset: off, next: off + lim < l.items.length ? 'x' : null });
    }
    if (p === '/me/player/devices') return this.json(route, 200, { devices: this.device && !this.asleep ? [this.device] : [] });
    if (p === '/me/player') { if (!this.player.uri) return this.json(route, 204); return this.json(route, 200, { device: this.device, is_playing: this.player.on, progress_ms: this.pos(), repeat_state: this.player.repeat, item: { uri: this.player.uri, name: this.player.title || 'x' } }); }
    if (this.fail.premium) return this.err(route, 403, 'Player command failed: Premium required', 'PREMIUM_REQUIRED');
    if (this.asleep || !this.device) return this.err(route, 404, 'Player command failed: No active device found', 'NO_ACTIVE_DEVICE');
    if (p === '/me/player/play') {
      if (url.searchParams.get('device_id') !== this.device.id) return this.err(route, 404, 'Device not found');
      const b = JSON.parse(req.postData() || '{}');
      if (this.fail.silent) return this.json(route, 204);
      this.player = { ...this.player, on: true, uri: b.uris[0], pos: b.position_ms || 0, at: Date.now() }; return this.json(route, 204);
    }
    if (p === '/me/player/pause') { this.player.pos = this.pos(); this.player.on = false; return this.json(route, 204); }
    if (p === '/me/player/seek') { this.player.pos = Number(url.searchParams.get('position_ms')); this.player.at = Date.now(); return this.json(route, 204); }
    if (p === '/me/player/repeat') { this.player.repeat = url.searchParams.get('state'); return this.json(route, 204); }
    return this.err(route, 404, `Unbekannt: ${line}`);
  }
  pos() { return this.player.on ? this.player.pos + Date.now() - this.player.at : this.player.pos; }

  async brainz(route) {
    const q = new URL(route.request().url()).searchParams.get('query'); this.mb.push({ t: Date.now(), q });
    if (this.mbDelay) await new Promise((r) => setTimeout(r, this.mbDelay));
    if (this.fail.mb) return this.json(route, 503, { error: 'rate limit' });
    const rel = (d) => ({ date: `${d}-06-01`, status: 'Official', 'release-group': { 'secondary-types': [] } });
    const out = [];
    const all = [...new Map(Object.values(this.lists).flatMap((l) => l.items).map((e) => e.item).filter(Boolean).map((t) => [t.id, t])).values()];
    const orig = (t) => { const s = SONGS.find((x) => x[1] === t.artists[0].name); return s ? s[3] : Number(t.album.release_date.slice(0, 4)); };
    const rec = (t, y, more = {}) => ({ title: t.name.replace(/ [-(].*$/, ''), 'artist-credit': [{ name: t.artists[0].name }], isrcs: [t.external_ids.isrc], releases: [rel(y), rel(y), rel(y + 9)], 'first-release-date': `${y}-06-01`, ...more });
    if (q.startsWith('isrc:')) {
      // Remaster haben hier oft eine eigene Aufnahme mit spätem Jahr, genau wie in echt
      for (const t of all) if (q.includes(t.external_ids.isrc) && !this.odd.missing?.test(t.name)) out.push(rec(t, /remaster/i.test(t.name) ? Number(t.album.release_date.slice(0, 4)) : orig(t)));
    } else {
      const artist = /artist:"([^"]+)"/.exec(q)[1], title = /recording:"([^"]+)"/.exec(q)[1], until = Number(/TO (\d+)/.exec(q)[1]);
      const t = all.find((x) => x.artists[0].name === artist && x.name.startsWith(title));
      if (t && !this.odd.missing?.test(t.name)) {
        const y = orig(t);
        if (y <= until) out.push(rec(t, y));
        out.push(rec(t, y - 4, { disambiguation: 'live' }), rec(t, y - 6, { 'artist-credit': [{ name: 'Ganz Andere' }] }));
        if (this.odd.early?.test(t.name)) out.push(rec(t, y - 11, { releases: [rel(y - 11)] }));
      }
    }
    return this.json(route, 200, { count: out.length, recordings: out });
  }
}

let server;
function serve(port = 4173) {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (!p.startsWith('/musikquiz/')) { res.writeHead(404).end(); return; }
      p = p.slice('/musikquiz'.length); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain', 'cache-control': 'no-store' }).end(readFileSync(f));
    }).listen(port, () => resolve(server));
  });
}
if (require.main === module) serve().then(() => console.log('http://127.0.0.1:4173/musikquiz/'));
module.exports = { World, SONGS, PL, serve, track, entry };
