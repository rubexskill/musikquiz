// Steuert die Spotify-App über die Player-Endpunkte.
// Wichtig für AirPlay und Sonos: Ohne eigene Wahl schicken wir kein Gerät mit. Spotify spielt dann genau
// dort weiter, wo die Musik gerade läuft, und nichts springt zurück auf iPad oder iPhone.
import { AppError } from './errors.js';
import { api } from './spotify.js';
import { local } from './store.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastOk = 0, armed = false, order = 0, loops = false, quiet = false;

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
  if (busy && !wanted) throw new AppError('restricted', { name: busy.name });
  const d = pickDevice(list, { wanted, last, self: isPad() ? 'tablet' : 'smartphone' });
  if (!d && wanted && list.length) throw new AppError('gone', { name: wanted.name });
  if (!d) throw new AppError(list.length ? 'restricted' : 'device', { name: list[0]?.name });
  // Zuletzt lief es auf einem Lautsprecher, der jetzt fehlt: lieber fragen, als plötzlich aus dem iPad zu spielen.
  if (!wanted && last && !d.is_active && !HAND.test(last.type) && d.name !== last.name) throw new AppError('gone', { name: last.name });
  return d;
};
export const ready = () => findDevice().then(() => true, () => false);
export const forget = () => { local.del('lastDevice'); lastOk = 0; };

let going = null; // der Startbefehl, der gerade unterwegs ist. Befehle gehen nie gleichzeitig raus: Im langsamen Netz überholen sie sich sonst.
const start = (d, body) => { const p = api('PUT', '/me/player/play', { query: d ? { device_id: d.id } : undefined, body }); going = p.catch(() => {}); return p; };
const sameSong = (s, track) => !!s?.item && (s.item.id === track.id || s.item.uri === track.uri || s.item.name === track.title);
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

// Spielt genau einen Song. Findet das Gerät selbst und versucht es einmal gründlich neu.
export const play = async (track, positionMs = 0) => {
  const mine = ++order, body = { uris: [track.uri], position_ms: Math.max(0, Math.round(positionMs)) }; quiet = false;
  await going; if (mine !== order) return undefined; // schnell weitergetippt: Nur der letzte Song wird gestartet
  const fresh = Date.now() - lastOk > 120000;
  try {
    await start(local.get('device'), body);
  } catch (e) {
    if (e.code !== 'device' && e.code !== 'restricted') throw e;
    const d = await findDevice();
    if (!d.is_active) await api('PUT', '/me/player', { body: { device_ids: [d.id], play: false } }).catch(() => {});
    await sleep(500);
    if (mine !== order) return undefined;
    await start(d, body).catch((x) => { throw x.code === 'restricted' ? new AppError('song') : x; });
  }
  // Nach längerer Pause prüfen, ob wirklich etwas läuft: Spotify nimmt Befehle manchmal an und schläft weiter.
  // Oft braucht der Ton aber nur etwas länger, besonders über AirPlay. Deshalb erst in Ruhe nachsehen: Ein zweiter
  // Startbefehl würde den Song hörbar zurückspringen lassen.
  let s;
  if (fresh) {
    s = await heard(mine, [1000, 1000, 1200, 1500]);
    if (mine !== order) return undefined;
    if (s === null) {
      const d = await findDevice();
      if (mine !== order) return undefined;
      await start(d, body); s = await heard(mine, [1300, 1500, 1500]);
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
  return sameSong(s, track) ? s : undefined;
};
// Manche Lautsprecher können nicht wiederholen. Dann hält die App den Song selbst am Ende an.
export const looping = () => loops;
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
export const release = async () => { const r = local.get('repeat'); armed = false; if (r !== null) { local.del('repeat'); await api('PUT', '/me/player/repeat', { query: { state: r } }).catch(() => {}); } };
