// Fernsteuerung der Spotify-App über die Web API.
import { api, SpotifyError } from './spotify.js';
import { local } from './store.js';

let deviceId = null;

export async function devices() {
  const d = await api('/me/player/devices');
  return (d?.devices || []).filter((x) => x && x.id && !x.is_restricted);
}

export function chooseDevice(list, wish) {
  if (wish) {
    const w = list.find((d) => d.id === wish.id) || list.find((d) => d.name === wish.name);
    if (w) return w;
  }
  return list.find((d) => d.is_active)
    || list.find((d) => /smartphone/i.test(d.type) && /iphone/i.test(d.name))
    || list.find((d) => /smartphone/i.test(d.type))
    || list[0] || null;
}

async function findDevice() {
  const d = chooseDevice(await devices(), local.get('device'));
  if (!d) throw new SpotifyError('nodevice');
  deviceId = d.id;
  return d.id;
}
export const forgetDevice = () => { deviceId = null; };

const send = (uri, pos) => api(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
  method: 'PUT', body: { uris: [uri], position_ms: Math.max(0, Math.round(pos)) },
});

export async function play(uri, pos = 0) {
  if (!deviceId) await findDevice();
  try { await send(uri, pos); } catch (e) {
    if (e.kind !== 'nodevice') throw e;
    await findDevice(); // Geräte-IDs können sich ändern
    await send(uri, pos);
  }
}

// Nachsehen, ob wirklich etwas läuft. Spotify sagt manchmal „ok“, obwohl das iPhone schläft.
export async function check() {
  const s = await api('/me/player');
  if (!s) return { playing: false, none: true };
  return { playing: !!s.is_playing, pos: s.progress_ms || 0, uri: s.item?.uri || null, title: s.item?.name || null, repeat: s.repeat_state, device: s.device?.name || null };
}

export const seek = (ms) => api(`/me/player/seek?position_ms=${Math.max(0, Math.round(ms))}`, { method: 'PUT' });

export async function pause() {
  // „Restriction violated“ heißt hier nur: ist schon pausiert
  try { await api('/me/player/pause', { method: 'PUT' }); } catch (e) { if (e.kind !== 'forbidden' && e.kind !== 'nodevice') throw e; }
}

// Song in Schleife, sonst spielt Spotify nach dem Ende irgendetwas Ähnliches weiter
export const repeat = (state) => api(`/me/player/repeat?state=${state}`, { method: 'PUT' }).catch(() => {});
