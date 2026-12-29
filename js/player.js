// Steuert die Spotify-App über die Player-Endpunkte.
// Wichtig für AirPlay und Sonos: Ohne eigene Wahl schicken wir kein Gerät mit. Spotify spielt dann genau
// dort weiter, wo die Musik gerade läuft, und nichts springt zurück auf iPad oder iPhone.
import { AppError } from './errors.js';
import { api } from './spotify.js';
import { local } from './store.js';
import { sameSong } from './text.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastOk = 0, armed = false, order = 0, loops = false, quiet = false, single = false, asked = false, setting = null;
// Der Song steht mehrmals im Startbefehl. Lässt sich „Wiederholen“ nicht einschalten, liegt die App im Hintergrund oder tippt jemand am
// Kopfhörer auf „Weiter“, kommt so derselbe Song noch einmal statt Spotifys Autoplay.
const COPIES = 8;

export const isPad = () => /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const thisDevice = () => (isPad() ? 'dieses iPad' : /iPhone|iPod/.test(navigator.userAgent) ? 'dieses iPhone' : 'dieses Gerät');
const HAND = /smartphone|tablet|computer/i;
export const usable = (d) => d.id && !d.is_restricted;
// Wenn gerade nichts aktiv ist: selbst gewähltes Gerät, zuletzt benutztes, dann dieses Gerät, dann irgendeins.
export const pickDevice = (list, { wanted, last, self = 'smartphone' } = {}) => {
  const ok = list.filter(usable), hit = (x) => x && (ok.find((d) => d.id === x.id) ?? ok.find((d) => d.name === x.name));
  return hit(wanted) ?? (wanted ? null : ok.find((d) => d.is_active) ?? hit(last) ?? ok.find((d) => new RegExp(self, 'i').test(d.type)) ?? ok.find((d) => HAND.test(d.type)) ?? ok[0] ?? null);
};

export const devices = async () => (await api('GET', '/me/player/devices'))?.devices ?? [];
const recent = () => { const l = local.get('lastDevice'); return l && Date.now() - l.at < 12 * 36e5 ? l : null; };
const remember = (d) => { if (d?.name && !d.is_restricted && recent()?.name !== d.name) local.set('lastDevice', { id: d.id, name: d.name, type: d.type, at: Date.now() }); };

const findDevice = async () => {
  const list = await devices(), wanted = local.get('device'), last = recent();
  const busy = list.find((d) => d.is_active && d.is_restricted);
  if (busy && !wanted) throw new AppError('restricted', { who: busy.name });
  const d = pickDevice(list, { wanted, last, self: isPad() ? 'tablet' : 'smartphone' });
  if (!d && wanted && list.length) throw new AppError('gone', { who: wanted.name });
  if (!d) throw new AppError(list.length ? 'restricted' : 'device', { who: list[0]?.name, none: !list.length });
  // Zuletzt lief es auf einem Lautsprecher, der jetzt fehlt: lieber fragen, als plötzlich aus dem iPad zu spielen.
  if (!wanted && last && !d.is_active && !HAND.test(last.type) && d.name !== last.name) throw new AppError('gone', { who: last.name });
  return d;
};
export const ready = () => findDevice().then(() => true, () => false);
// Spotify nimmt Befehle an, bleibt aber still: beim nächsten Start wieder gründlich nachsehen.
export const unsure = () => { lastOk = 0; };
export const forget = () => { local.del('lastDevice'); lastOk = 0; };

let going = null; // der Startbefehl, der gerade unterwegs ist. Befehle gehen nie gleichzeitig raus: Im langsamen Netz überholen sie sich sonst.
const start = (d, body) => {
  const send = () => api('PUT', '/me/player/play', { query: d ? { device_id: d.id } : undefined, body, timeout: 7000 });
  const p = send().catch((e) => { if (e.status !== 400 || body.uris.length < 2) throw e; single = true; body.uris.length = 1; return send(); }); going = p.catch(() => {}); return p;
};
// Schaut nach, bis Spotify wirklich spielt. Rückgabe: Stand, null (nichts zu hören) oder undefined (abgebrochen oder unbekannt).
const heard = async (mine, waits) => {
  let s;
  for (const ms of waits) {
    await sleep(ms); if (mine !== order) return undefined;
    s = await state().catch(() => undefined); if (mine !== order) return undefined;
    if (s === undefined || s?.is_playing) return s;
  }
  return null;
};

// War Spotify ganz geschlossen oder ist gerade erst aufgewacht, scheitern die ersten Befehle oft: kein Gerät, „Restriction violated“
// oder ein Serverfehler. Ein paar Sekunden später geht dasselbe. Deshalb leise noch einmal versuchen, bevor eine Meldung kommt.
const SOFT = { device: [1800], restricted: [1200, 2000], server: [1500, 2500, 3500], timeout: [500], offline: [900] };
const patient = async (mine, fresh, work) => {
  const used = {};
  for (;;) {
    try { return await work(); } catch (e) {
      const wait = SOFT[e.code]?.[used[e.code] ??= 0]; used[e.code]++;
      // Ohne Netz und bei einem Gerät, das wir beim Namen kennen (Sonos), hilft Warten nicht. Lief eben noch Musik, liegt ein Nein am Song.
      if (mine !== order || !wait || e.who || (e.code === 'offline' && navigator.onLine === false) || (e.code === 'restricted' && !fresh)) throw e;
      await sleep(wait); if (mine !== order) return undefined;
    }
  }
};

// Spielt genau einen Song. Findet das Gerät selbst und versucht es in Ruhe noch einmal. „alt“: die Nummer, unter der Spotify ihn hier führt.
export const play = async (track, positionMs = 0, { alt = false } = {}) => {
  const mine = ++order, uri = alt && track.alt?.length ? `spotify:track:${track.alt.at(-1)}` : track.uri, body = { uris: Array(single ? 1 : COPIES).fill(uri), position_ms: Math.max(0, Math.round(positionMs)) }; quiet = false; asked = false;
  await going; if (mine !== order) return undefined; // schnell weitergetippt: Nur der letzte Song wird gestartet
  const fresh = Date.now() - lastOk > 120000;
  let d = local.get('device');
  await patient(mine, fresh, async () => {
    try { await start(d, body); } catch (e) {
      if (e.code !== 'device' && e.code !== 'restricted') throw e;
      d = await findDevice(); if (mine !== order) return;
      if (!d.is_active) await api('PUT', '/me/player', { body: { device_ids: [d.id], play: false } }).catch(() => {});
      await sleep(500); if (mine !== order) return;
      await start(d, body);
    }
  }).catch((e) => { throw e.code === 'restricted' && !e.who ? new AppError('song') : e; });
  if (mine !== order) return undefined;
  // Nach längerer Pause prüfen, ob wirklich etwas läuft: Spotify nimmt Befehle manchmal an und schläft weiter.
  // Oft braucht der Ton aber nur etwas länger, besonders über AirPlay. Deshalb erst in Ruhe nachsehen: Ein zweiter
  // Startbefehl würde den Song hörbar zurückspringen lassen.
  let s;
  if (fresh) {
    s = await heard(mine, [1000, 1000, 1200, 1500]);
    if (mine !== order) return undefined;
    if (s === null) {
      await patient(mine, true, async () => { const x = await findDevice(); if (mine === order) await start(x, body); }); if (mine !== order) return undefined;
      s = await heard(mine, [1300, 1500, 1500]);
      if (mine !== order) return undefined;
      if (s === null) throw new AppError('device');
    }
  }
  lastOk = Date.now();
  // Song wiederholen, sonst spielt Spotify danach von selbst etwas anderes. Am Ende stellen wir es zurück.
  // Was vorher eingestellt war, steht im Speicher: iOS beendet die App manchmal mitten in der Runde.
  if (!armed) {
    armed = true; if (local.get('repeat') === null) local.set('repeat', (s ?? await state().catch(() => null))?.repeat_state ?? 'off');
    loops = await api('PUT', '/me/player/repeat', { query: { state: 'track' } }).then(() => true, () => false);
  }
  return sameSong(s?.item, track) ? s : undefined;
};
// Manche Lautsprecher können nicht wiederholen. Dann hält die App den Song selbst am Ende an.
export const looping = () => loops;
// Hat Spotify „Wiederholen“ zwischendurch ausgeschaltet, einmal je Song wieder einschalten.
export const keepLoop = (s) => {
  if (!armed || asked || !s?.repeat_state || s.repeat_state === 'track') return; asked = true;
  setting = api('PUT', '/me/player/repeat', { query: { state: 'track' } }).then(() => { loops = true; }, () => {});
};
// Bricht einen Start ab, auf den niemand mehr wartet.
export const drop = () => { order++; };

export const state = async () => { const s = await api('GET', '/me/player'); if (s) { remember(s.device); if (s.repeat_state) loops = s.repeat_state === 'track'; } return s; };
export const seek = (ms) => { order++; return api('PUT', '/me/player/seek', { query: { position_ms: Math.max(0, Math.round(ms)) } }); };
export const pause = async () => {
  order++; quiet = true;
  // Ist der Startbefehl noch unterwegs, muss die Pause danach ankommen, sonst spielt es trotzdem los.
  await going; if (!quiet) return;
  try { await api('PUT', '/me/player/pause'); } catch (e) { if (!['restricted', 'device'].includes(e.code)) throw e; }
};
export const finish = async () => {
  await pause().catch(() => {}); await release();
};
export const release = async () => { const r = local.get('repeat'); armed = false; await setting; if (r !== null) { local.del('repeat'); await api('PUT', '/me/player/repeat', { query: { state: r } }).catch(() => {}); } };
