// Spotify: Login (Authorization Code + PKCE, ohne Server, ohne Secret) und Web API.
// Stand der Endpunkte: Changelogs Februar bis Dezember 2026 (Personal-Tarif).
import { local } from './store.js';
import { cleanIsrc, songKey, yearOf } from './text.js';

const AUTH = 'https://accounts.spotify.com/authorize';
const TOKEN = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1';
export const SCOPES = 'playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state';
const REFRESH_LIFE = 180 * 864e5; // Spotify lässt Anmeldungen nach rund 6 Monaten ablaufen

export class SpotifyError extends Error {
  constructor(kind, detail = '', extra = {}) { super(detail || kind); this.kind = kind; Object.assign(this, extra); }
}

export const redirectUri = () => location.origin + location.pathname.replace(/[^/]*$/, '');
export const clientId = () => local.get('clientId', '');
export const setClientId = (id) => local.set('clientId', id);
export const validClientId = (s) => /^[0-9a-f]{32}$/i.test(s);
export const loggedIn = () => !!local.get('auth')?.refresh;
export function loginDaysLeft() {
  const a = local.get('auth');
  return a?.since ? Math.floor((a.since + REFRESH_LIFE - Date.now()) / 864e5) : null;
}

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));

async function timedFetch(url, opts = {}, ms = 12000) {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...opts, signal: ctl.signal });
    const text = res.status === 204 ? '' : await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { /* manche Player-Antworten sind kein JSON */ }
    return { res, body };
  } catch (e) {
    if (e.name === 'AbortError') throw new SpotifyError('timeout');
    throw new SpotifyError('offline');
  } finally { clearTimeout(id); }
}

export async function loginUrl() {
  const verifier = random(64);
  const state = random(12);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  local.set('pkce', { verifier, state, ts: Date.now() });
  return `${AUTH}?${new URLSearchParams({
    client_id: clientId(), response_type: 'code', redirect_uri: redirectUri(),
    code_challenge_method: 'S256', code_challenge: challenge, state, scope: SCOPES,
  })}`;
}

// Liest die Rückkehr von Spotify. Gibt 'none' | 'ok' | 'foreign' zurück oder wirft.
export async function finishLogin(href) {
  const q = new URL(href).searchParams;
  if (!q.has('code') && !q.has('error')) return 'none';
  const pkce = local.get('pkce');
  if (q.get('error')) throw new SpotifyError(q.get('error') === 'access_denied' ? 'denied' : 'login', q.get('error'));
  if (!pkce) return loggedIn() ? 'ok' : 'foreign'; // in Safari gelandet statt in der App
  if (pkce.state !== q.get('state')) throw new SpotifyError('login', 'state');
  const { res, body } = await timedFetch(TOKEN, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(),
      client_id: clientId(), code_verifier: pkce.verifier,
    }),
  });
  if (!res.ok) throw new SpotifyError(body?.error === 'invalid_client' ? 'client' : 'login', body?.error_description || body?.error || '');
  local.del('pkce');
  saveTokens(body, Date.now());
  return 'ok';
}

function saveTokens(b, since) {
  const old = local.get('auth') || {};
  local.set('auth', {
    access: b.access_token,
    refresh: b.refresh_token || old.refresh, // Spotify lässt das neue Refresh-Token manchmal weg
    until: Date.now() + (b.expires_in || 3600) * 1000,
    since: since || old.since || Date.now(),
  });
}
export function logout() { local.del('auth'); local.del('pkce'); }

let refreshing = null;
async function accessToken(force = false) {
  const a = local.get('auth');
  if (!a?.refresh) throw new SpotifyError('auth');
  if (!force && a.access && a.until - 60000 > Date.now()) return a.access;
  // Nur eine Erneuerung gleichzeitig, auch über mehrere Fenster
  refreshing ||= (navigator.locks ? navigator.locks.request('zr-token', () => refresh(a.access)) : refresh(a.access))
    .finally(() => { refreshing = null; });
  return refreshing;
}
async function refresh(stale) {
  const a = local.get('auth');
  if (!a?.refresh) throw new SpotifyError('auth');
  if (a.access !== stale && a.until - 60000 > Date.now()) return a.access; // anderes Fenster war schneller
  const { res, body } = await timedFetch(TOKEN, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: a.refresh, client_id: clientId() }),
  });
  if (res.ok) { saveTokens(body); return body.access_token; }
  if (body?.error === 'invalid_client') throw new SpotifyError('client');
  if (body?.error === 'invalid_grant') { local.del('auth'); throw new SpotifyError('auth'); }
  throw new SpotifyError(res.status === 429 ? 'rate' : 'server');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(path, { method = 'GET', body, tries = 0 } = {}) {
  const token = await accessToken();
  const call = () => timedFetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  // Direkt nach dem App-Wechsel ist das Netz oft noch kurz weg: einmal still wiederholen
  const { res, body: data } = await call().catch(async (e) => { if (e.kind !== 'offline') throw e; await sleep(800); return call(); });
  if (res.ok) return data;
  const err = data?.error || {};
  const reason = String(err.reason || data?.reason || '');
  const msg = String(err.message || (typeof data?.error === 'string' ? data.error : '') || '');
  const again = () => api(path, { method, body, tries: tries + 1 });
  if (res.status === 401 && tries < 1) { await accessToken(true); return again(); }
  if (res.status === 401) throw new SpotifyError('auth', msg);
  if (res.status === 429) {
    if (reason === 'QUOTA_EXCEEDED' || /quota/i.test(msg)) throw new SpotifyError('quota', msg);
    const secs = Number(res.headers.get('Retry-After')) || 2;
    if (secs <= 5 && tries < 2) { await sleep(secs * 1000 + 200); return again(); }
    throw new SpotifyError('rate', msg, { secs });
  }
  if (res.status >= 500 && tries < 1) { await sleep(900); return again(); }
  if (res.status === 403) {
    if (/PREMIUM/i.test(reason) || /premium/i.test(msg)) throw new SpotifyError('premium', msg);
    throw new SpotifyError('forbidden', msg, { reason });
  }
  if (res.status === 404) {
    throw new SpotifyError(path.startsWith('/me/player') ? 'nodevice' : 'notfound', msg, { reason });
  }
  throw new SpotifyError(res.status >= 500 ? 'server' : 'unknown', msg || `Status ${res.status}`);
}

const pickImage = (images, min) => [...(images || [])].filter((i) => i?.url).sort((a, b) => (a.width || 0) - (b.width || 0))
  .find((i) => (i.width || 0) >= min)?.url || images?.[0]?.url || null;

export function toTrack(entry) {
  // Seit Februar 2026 steckt der Song in `item`; `track` ist nur noch ein Wahrheitswert oder fehlt
  const t = entry?.item && typeof entry.item === 'object' ? entry.item : typeof entry?.track === 'object' ? entry.track : null;
  if (!t || entry.is_local || t.is_local || !t.id || (t.type && t.type !== 'track')) return null;
  const artists = (t.artists || []).map((a) => a?.name).filter(Boolean);
  if (!t.name || !artists.length) return null;
  return {
    key: songKey(t.name, artists[0]), id: t.id, uri: t.uri || `spotify:track:${t.id}`, title: t.name, artists,
    album: t.album?.name || '', albumYear: yearOf(t.album?.release_date), isrc: cleanIsrc(t.external_ids?.isrc),
    img: pickImage(t.album?.images, 300), thumb: pickImage(t.album?.images, 60), dur: t.duration_ms || 0,
    ...(t.is_playable === false ? { blocked: true } : {}),
  };
}

export async function loadPlaylist(id, onProgress = () => {}, alive = () => true) {
  const meta = await api(`/playlists/${id}?fields=id,name,images,owner(id,display_name)`);
  const spotifyOwned = meta?.owner?.id === 'spotify';
  const name = meta?.name || 'Playlist';
  const tracks = [];
  let skipped = 0, offset = 0, total = null;
  try {
    for (;;) {
      if (!alive()) throw new SpotifyError('cancelled');
      const page = await api(`/playlists/${id}/items?limit=50&offset=${offset}`);
      const items = page?.items || [];
      total = page?.total ?? total ?? items.length;
      for (const it of items) { const t = toTrack(it); if (t && !t.blocked) tracks.push(t); else skipped++; }
      offset += items.length;
      onProgress({ name, done: offset, total });
      if (!items.length || offset >= total) break;
    }
  } catch (e) {
    if (spotifyOwned && (e.kind === 'notfound' || e.kind === 'forbidden')) throw new SpotifyError('editorial', name);
    throw e;
  }
  return { id, name, image: pickImage(meta?.images, 200), tracks, skipped, total };
}
