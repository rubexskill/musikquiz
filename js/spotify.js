// Spotify: Anmeldung (Authorization Code + PKCE, ohne Server und ohne Secret) und Web API.
// Stand: Personal-Tarif, Changelogs Februar bis Dezember 2026.
import { AppError } from './errors.js';
import { db, local } from './store.js';
import { codeOf } from './text.js';
import { toast } from './ui.js';

const ACCOUNTS = 'https://accounts.spotify.com', API = 'https://api.spotify.com/v1';
const BASE = 'playlist-read-private playlist-read-collaborative user-read-playback-state user-modify-playback-state user-read-currently-playing';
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
  session = s; local.set('signedIn', true); local.set('scope', s.scope);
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
// Welche Erlaubnisse hat Spotify gegeben? Zusätzliche werden erst erfragt, wenn man sie braucht.
export const allowed = (scope) => local.get('scope', BASE).split(' ').includes(scope);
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
const keep = (j, old) => save({ scope: j.scope ?? old?.scope ?? BASE, access: j.access_token, refresh: j.refresh_token ?? old?.refresh, exp: Date.now() + (j.expires_in ?? 3600) * 1000 });

export const login = async (extra = []) => {
  // Ohne Internet landet die App sonst auf einer leeren Fehlerseite, aus der es auf dem Home-Bildschirm kein Zurück gibt.
  if (navigator.onLine === false) return toast('Keine Verbindung. Zum Anmelden braucht es Internet.');
  const scope = [...new Set([...BASE.split(' '), ...local.get('scope', BASE).split(' '), ...(Array.isArray(extra) ? extra : [])])].join(' ');
  const verifier = random(48), state = random(12);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  local.set('pkce', { verifier, state });
  location.assign(`${ACCOUNTS}/authorize?${new URLSearchParams({ client_id: clientId(), response_type: 'code', redirect_uri: redirectUri(), code_challenge_method: 'S256', code_challenge: challenge, state, scope })}`);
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

// Alle Seiten einer Liste einsammeln.
const pages = async (path, limit, query, each) => {
  let more = query;
  for (let offset = 0; ; offset += limit) {
    const read = () => api('GET', path, { query: { ...more, limit, offset }, timeout: 20000 });
    const page = await read().catch((e) => { if (e.status !== 400 || !more.market) throw e; const { market, ...rest } = more; more = rest; return read(); }); // ohne Länderangabe fehlt nur die Auskunft, ob ein Song hier läuft
    each(page?.items ?? [], page?.total ?? 0, offset);
    if (!page?.next || !page.items?.length) return;
  }
};

// ---- Playlists ----
export const parseLinks = (text) => {
  const ids = [...String(text).matchAll(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(?:user\/[^/\s]+\/)?playlist\/|spotify:(?:user:[^:\s]+:)?playlist:)([A-Za-z0-9]{16,40})/g)].map((m) => m[1]);
  if (ids.length) return [...new Set(ids)];
  throw new AppError(/spotify\.link|spoti\.fi/i.test(text) ? 'shortlink' : 'link');
};

export const bestImage = (images = []) => ([...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0)).find((i) => (i.width ?? 0) >= 300) ?? images[0])?.url ?? '';
const bigImage = (images = []) => [...images].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? '';
export const toTrack = (it) => {
  const t = it?.item ?? it?.track;
  if (!t || t.type !== 'track' || !t.name?.trim() || it.is_local || t.is_local || !t.id) return null;
  // Hat Spotify den Song für dieses Land ausgetauscht, bleibt die Nummer aus der Playlist die richtige. Die andere merken wir uns.
  const from = t.linked_from?.id, other = from && from !== t.id;
  return {
    id: other ? from : t.id, uri: other ? t.linked_from.uri ?? `spotify:track:${from}` : t.uri, ...(other && { alt: [t.id] }), ...(t.is_playable === false && { off: true }), title: t.name, artists: (t.artists ?? []).map((a) => a.name).filter(Boolean),
    isrc: codeOf(t), album: t.album?.name ?? '',
    shownYear: parseInt(t.album?.release_date, 10) || 0, img: bestImage(t.album?.images), big: bigImage(t.album?.images), durationMs: t.duration_ms || 0,
    url: t.external_urls?.spotify ?? `https://open.spotify.com/track/${t.id}`,
  };
};

// Mit „market“ sagt Spotify zu jedem Song, ob er im Land des Kontos läuft (is_playable).
const HERE = { market: 'from_token' };
// Suche nach Songs, für die Hit-Pakete. Im Personal-Tarif gibt es höchstens 10 Treffer je Anfrage (Stand Dezember 2026).
export const searchTracks = async (q) => {
  const query = { q, type: 'track', limit: 10 }, ask = (more) => api('GET', '/search', { query: { ...query, ...more }, timeout: 9000 });
  return ((await ask(HERE).catch((e) => { if (e.status !== 400) throw e; return ask({}); }))?.tracks?.items ?? []).filter(Boolean);
};
// Angeblich fast alles gesperrt? Dann stimmt eher die Auskunft nicht. Lieber beim Abspielen merken, als die Playlist zu leeren.
const believe = (ids, n) => new Set(ids.length > 4 && ids.length > n * 0.8 ? [] : ids);
// Nur nachsehen, welche Songs einer Playlist hier nicht laufen.
export const unplayable = async (list) => {
  const bad = []; let n = 0;
  await pages(`/playlists/${list}/items`, 100, { fields: 'next,total,items(item(id,is_playable,linked_from(id)))', ...HERE }, (items) => { for (const i of items) { const t = i?.item ?? i?.track; if (!t?.id) continue; n++; if (t.is_playable === false) bad.push(t.linked_from?.id ?? t.id); } });
  return believe(bad, n);
};
// Auskunft zu einem Song: Läuft er hier? Und unter welcher Nummer spielt ihn Spotify?
export const aboutTrack = async (id) => { const t = await api('GET', `/tracks/${id}`, { query: HERE, timeout: 6000 }); return { off: t?.is_playable === false, id: t?.id, isrc: codeOf(t) }; };

export const readPlaylist = async (id, onProgress) => {
  const editorial = id.startsWith('37i9dQZ');
  try {
    const head = await playlistHead(id);
    if (head.owner === 'spotify') throw new AppError('editorial');
    const all = [];
    let count = 0, skipped = 0;
    await pages(`/playlists/${id}/items`, 100, { additional_types: 'track', ...HERE }, (items, total, offset) => {
      count = total;
      for (const it of items) { const t = toTrack(it); if (t && t.artists.length) all.push(t); else skipped++; }
      onProgress?.(Math.min(offset + 100, total), total);
    });
    const bad = believe(all.filter((t) => t.off).map((t) => t.id), all.length);
    const off = all.filter((t) => bad.has(t.id)), tracks = all.filter((t) => !bad.has(t.id)); all.forEach((t) => { delete t.off; });
    if (!tracks.length) throw new AppError('empty');
    return { id, snap: head.snap, name: head.name, img: head.img, url: head.url, total: count, skipped, tracks, off };
  } catch (e) {
    if ((e.code === 'missing' || e.code === 'restricted') && editorial) throw new AppError('editorial');
    if (e.code === 'restricted') throw new AppError('missing');
    throw e;
  }
};

// Name und Cover. Cover-Adressen von Playlists laufen bei Spotify nach weniger als einem Tag ab.
export const playlistHead = async (id) => {
  const p = await api('GET', `/playlists/${id}`, { query: { fields: 'id,name,images,owner(id),external_urls,snapshot_id' } });
  return { snap: p?.snapshot_id ?? '', name: p?.name || 'Playlist', img: bestImage(p?.images ?? []), owner: p?.owner?.id, url: p?.external_urls?.spotify ?? `https://open.spotify.com/playlist/${id}` };
};
export const myPlaylists = async () => {
  const out = [];
  await pages('/me/playlists', 50, {}, (items) => out.push(...items.filter(Boolean).map((p) => ({ id: p.id, name: p.name || 'Playlist', img: bestImage(p.images ?? []), owner: p.owner?.id, isPublic: p.public, shared: !!p.collaborative, total: (p.items ?? p.tracks)?.total ?? null }))));
  return out;
};
export const me = async () => (await api('GET', '/me'))?.id;
export const createPlaylist = async (name, description) => (await api('POST', '/me/playlists', { body: { name, description, public: false } }))?.id;
export const addTo = (list, uri) => api('POST', `/playlists/${list}/items`, { body: { uris: [uri] } });
export const removeFrom = (list, uri) => api('DELETE', `/playlists/${list}/items`, { body: { items: [{ uri }] } });
// Nummern aller Songs einer Playlist, dazu die ISRC: Dieselbe Aufnahme kann dort unter einer anderen Nummer liegen.
export const trackIds = async (list) => {
  const ids = [], codes = {};
  await pages(`/playlists/${list}/items`, 100, { fields: 'next,total,items(item(id,external_ids(isrc)))' }, (items) => { for (const i of items) { const t = i?.item ?? i?.track; if (!t?.id) continue; ids.push(t.id); if (codeOf(t)) codes[codeOf(t)] ??= t.id; } });
  return { ids, codes };
};
