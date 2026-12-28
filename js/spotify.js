// Spotify: Anmeldung (Authorization Code + PKCE, ohne Server und ohne Secret) und Web API.
// Stand: Personal-Tarif, Changelogs Februar bis Dezember 2026.
import { AppError } from './errors.js';
import { db, local } from './store.js';

const ACCOUNTS = 'https://accounts.spotify.com', API = 'https://api.spotify.com/v1';
const SCOPES = 'playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state user-read-currently-playing';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));

export const redirectUri = () => new URL('./', location.origin + location.pathname).href;
export const clientId = () => local.get('client', '');
export const setClientId = (id) => { if (id !== clientId()) { local.set('client', id); signOut(); } };
export const validClientId = (id) => /^[0-9a-f]{32}$/i.test(id);

// ---- Token: verschlüsselt abgelegt, der Schlüssel ist nicht auslesbar ----
let session; // undefined = noch nicht geladen, null = abgemeldet
const vault = async () => {
  let k = (await db.get('keys', 'token'))?.key;
  if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await db.put('keys', { id: 'token', key: k }); }
  return k;
};
const save = async (s) => {
  session = s; local.set('signedIn', true);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vault(), new TextEncoder().encode(JSON.stringify(s)));
  local.set('session', { iv: b64(iv), data: b64(data) });
};
const load = async () => {
  const raw = local.get('session');
  if (!raw) return null;
  try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(raw.iv) }, await vault(), bytes(raw.data)))); }
  catch { return null; }
};
export const signedIn = () => local.get('signedIn', false) && !!clientId();
export const signOut = () => { session = null; local.del('session'); local.del('signedIn'); };

const timed = async (url, init = {}, ms = 10000) => {
  try { return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) }); }
  catch (e) { throw new AppError(e.name === 'TimeoutError' || e.name === 'AbortError' ? 'timeout' : 'offline'); }
};

const tokenRequest = async (params) => {
  const r = await timed(`${ACCOUNTS}/api/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId(), ...params }) });
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (j.error === 'invalid_client') throw new AppError('client');
  if (j.error === 'invalid_grant') throw new AppError('login');
  if (r.status === 429) throw new AppError('rate', { retryAfter: +r.headers.get('Retry-After') || 60 });
  throw new AppError(r.status >= 500 ? 'server' : 'login');
};
const keep = (j, old) => save({ access: j.access_token, refresh: j.refresh_token ?? old?.refresh, exp: Date.now() + (j.expires_in ?? 3600) * 1000 });

export const login = async () => {
  const verifier = random(48), state = random(12);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  local.set('pkce', { verifier, state });
  location.assign(`${ACCOUNTS}/authorize?${new URLSearchParams({ client_id: clientId(), response_type: 'code', redirect_uri: redirectUri(), code_challenge_method: 'S256', code_challenge: challenge, state, scope: SCOPES })}`);
};

// Rückweg von Spotify. Rückgabe: null (kein Rückweg), 'ok', 'denied' oder 'elsewhere'.
// „elsewhere“: iOS hat die Rückkehr in Safari statt in der App geöffnet, dort fehlt der Prüfwert.
export const finishLogin = async (search = location.search) => {
  const p = new URLSearchParams(search);
  if (!p.has('code') && !p.has('error')) return null;
  const pk = local.get('pkce');
  if (!pk || pk.state !== p.get('state')) return 'elsewhere';
  local.del('pkce');
  if (p.has('error')) return 'denied';
  await keep(await tokenRequest({ grant_type: 'authorization_code', code: p.get('code'), redirect_uri: redirectUri(), code_verifier: pk.verifier }));
  return 'ok';
};

let refreshing = null;
const refresh = () => (refreshing ??= (async () => {
  const work = async () => {
    const latest = await load();
    if (latest && latest.exp - 60000 > Date.now() && latest.access !== session?.access) { session = latest; return latest.access; }
    const s = latest ?? session;
    if (!s?.refresh) throw new AppError('login');
    try { await keep(await tokenRequest({ grant_type: 'refresh_token', refresh_token: s.refresh }), s); }
    catch (e) { if (e.code === 'login') signOut(); throw e; }
    return session.access;
  };
  // Nur ein Fenster erneuert gleichzeitig: Spotify macht den alten Refresh-Token sofort ungültig.
  return navigator.locks ? navigator.locks.request('jahrgang-token', { signal: AbortSignal.timeout(15000) }, work) : work();
})().finally(() => { refreshing = null; }));

const accessToken = async (force) => {
  if (!clientId()) throw new AppError('client');
  if (session === undefined) session = await load();
  if (!session) throw new AppError('login');
  return force || session.exp - 60000 < Date.now() ? refresh() : session.access;
};

// ---- Web API ----
export const api = async (method, path, { query, body, timeout = 10000 } = {}) => {
  const blocked = local.get('blocked', 0);
  if (blocked > Date.now()) throw new AppError('quota', { retryAfter: (blocked - Date.now()) / 1000 });
  const url = `${API}${path}${query ? `?${new URLSearchParams(query)}` : ''}`;
  let renewed = false;
  for (let i = 0; ; i++) {
    const token = await accessToken(false);
    const r = await timed(url, { method, headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) }, timeout);
    const text = r.status === 204 ? '' : await r.text().catch(() => '');
    let j = null; try { j = text ? JSON.parse(text) : null; } catch { /* Player-Endpunkte antworten manchmal ohne JSON */ }
    if (r.ok) return j;
    const reason = j?.error?.reason ?? '', msg = j?.error?.message ?? text, retryAfter = +r.headers.get('Retry-After') || 0;
    if (r.status === 401) {
      if (renewed) { signOut(); throw new AppError('login'); }
      renewed = true; await accessToken(true); continue;
    }
    if (r.status === 429) {
      if (reason === 'QUOTA_EXCEEDED') { local.set('blocked', Date.now() + (retryAfter || 300) * 1000); throw new AppError('quota', { retryAfter: retryAfter || 300 }); }
      if (i < 3 && retryAfter <= 8) { await sleep((retryAfter || 1) * 1000); continue; }
      throw new AppError('rate', { retryAfter });
    }
    if (r.status >= 500) { if (i < 1) { await sleep(700); continue; } throw new AppError('server'); }
    if (r.status === 403) {
      if (/not be registered|not registered/i.test(msg)) throw new AppError('user');
      if (/premium/i.test(reason + msg)) throw new AppError('premium');
      throw new AppError('restricted', { reason: reason || msg });
    }
    if (r.status === 404) throw new AppError(/device/i.test(reason + msg) || path.startsWith('/me/player') ? 'device' : 'missing');
    throw Object.assign(new AppError('request', { status: r.status }), { message: msg || `Spotify-Fehler ${r.status}` });
  }
};

// ---- Playlists ----
export const parseLinks = (text) => {
  const ids = [...String(text).matchAll(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(?:user\/[^/\s]+\/)?playlist\/|spotify:(?:user:[^:\s]+:)?playlist:)([A-Za-z0-9]{16,40})/g)].map((m) => m[1]);
  if (ids.length) return [...new Set(ids)];
  throw new AppError(/spotify\.link|spoti\.fi/i.test(text) ? 'shortlink' : 'link');
};

const bestImage = (images = []) => ([...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0)).find((i) => (i.width ?? 0) >= 300) ?? images[0])?.url ?? '';
export const toTrack = (it) => {
  const t = it?.item ?? it?.track;
  if (!t || t.type !== 'track' || it.is_local || t.is_local || !t.id || t.is_playable === false) return null;
  return {
    id: t.id, uri: t.uri, title: t.name, artists: (t.artists ?? []).map((a) => a.name).filter(Boolean),
    isrc: t.external_ids?.isrc?.toUpperCase().replace(/[^A-Z0-9]/g, '') || '', album: t.album?.name ?? '',
    shownYear: parseInt(t.album?.release_date, 10) || 0, img: bestImage(t.album?.images), durationMs: t.duration_ms || 0,
    url: t.external_urls?.spotify ?? `https://open.spotify.com/track/${t.id}`,
  };
};

export const readPlaylist = async (id, onProgress) => {
  const editorial = id.startsWith('37i9dQZ');
  try {
    const head = await api('GET', `/playlists/${id}`, { query: { fields: 'id,name,owner(id,display_name),external_urls' } });
    if (head?.owner?.id === 'spotify') throw new AppError('editorial');
    const tracks = [];
    let total = 0, skipped = 0;
    for (let offset = 0; ; offset += 100) {
      const page = await api('GET', `/playlists/${id}/items`, { query: { limit: 100, offset, additional_types: 'track' }, timeout: 20000 });
      total = page?.total ?? 0;
      for (const it of page?.items ?? []) { const t = toTrack(it); if (t && t.artists.length) tracks.push(t); else skipped++; }
      onProgress?.(Math.min(offset + 100, total), total);
      if (!page?.next || !page.items?.length) break;
    }
    if (!tracks.length) throw new AppError('empty');
    return { id, name: head?.name || 'Playlist', url: head?.external_urls?.spotify ?? `https://open.spotify.com/playlist/${id}`, total, skipped, tracks };
  } catch (e) {
    if ((e.code === 'missing' || e.code === 'restricted') && editorial) throw new AppError('editorial');
    if (e.code === 'restricted') throw new AppError('missing');
    throw e;
  }
};
