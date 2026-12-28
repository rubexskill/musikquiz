// Steuert die Spotify-App auf dem iPhone über die Player-Endpunkte.
import { AppError } from './errors.js';
import { api } from './spotify.js';
import { local } from './store.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let device = null, lastOk = 0, repeatBefore = null, order = 0;

export const usable = (d) => d.id && !d.is_restricted;
// Reihenfolge: selbst gewähltes Gerät, dann das Handy, dann was gerade läuft, dann irgendeins.
export const pickDevice = (list, wanted) => {
  const ok = list.filter(usable);
  return ok.find((d) => wanted && (d.id === wanted.id || d.name === wanted.name))
    ?? ok.find((d) => /smartphone/i.test(d.type) && d.is_active) ?? ok.find((d) => /smartphone/i.test(d.type))
    ?? ok.find((d) => d.is_active) ?? ok[0] ?? null;
};

export const devices = async () => (await api('GET', '/me/player/devices'))?.devices ?? [];

const findDevice = async () => {
  const list = await devices();
  device = pickDevice(list, local.get('device'));
  if (!device) throw new AppError(list.length ? 'restricted' : 'device');
  return device;
};

export const ready = () => findDevice().then(() => true, () => false);

const start = (d, body) => api('PUT', '/me/player/play', { query: { device_id: d.id }, body });

// Spielt genau einen Song. Findet das Gerät selbst und versucht es einmal gründlich neu.
export const play = async (track, positionMs = 0) => {
  const mine = ++order, body = { uris: [track.uri], position_ms: Math.round(positionMs) };
  const fresh = Date.now() - lastOk > 120000;
  try {
    await start(device ?? await findDevice(), body);
  } catch (e) {
    if (e.code !== 'device' && e.code !== 'restricted') throw e;
    const d = await findDevice();
    await api('PUT', '/me/player', { body: { device_ids: [d.id], play: false } }).catch(() => {});
    await sleep(500);
    if (mine !== order) return;
    await start(d, body).catch((x) => { throw x.code === 'restricted' ? new AppError('song') : x; });
  }
  // Nach längerer Pause prüfen, ob wirklich etwas läuft: Spotify nimmt Befehle manchmal an und schläft weiter.
  let s;
  if (fresh) {
    await sleep(1300);
    if (mine !== order) return;
    s = await state().catch(() => undefined);
    if (s === null || (s && !s.is_playing)) {
      const d = await findDevice();
      await start(d, body);
      await sleep(1300);
      if (mine !== order) return;
      const again = await state().catch(() => undefined);
      if (again === null || (again && !again.is_playing)) { device = null; throw new AppError('device'); }
    }
  }
  lastOk = Date.now();
  // Song wiederholen, sonst spielt Spotify danach von selbst etwas anderes. Am Ende stellen wir es zurück.
  if (repeatBefore === null) {
    repeatBefore = s?.repeat_state ?? 'off';
    await api('PUT', '/me/player/repeat', { query: { state: 'track' } }).catch(() => {});
  }
};

export const state = () => api('GET', '/me/player');
export const pause = async () => { order++; try { await api('PUT', '/me/player/pause'); } catch (e) { if (!['restricted', 'device'].includes(e.code)) throw e; } };
export const resume = async () => { const d = device ?? await findDevice(); await api('PUT', '/me/player/play', { query: { device_id: d.id } }); lastOk = Date.now(); };
export const finish = async () => {
  await pause().catch(() => {});
  if (repeatBefore !== null) { const r = repeatBefore; repeatBefore = null; await api('PUT', '/me/player/repeat', { query: { state: r } }).catch(() => {}); }
};
export const forget = () => { device = null; lastOk = 0; };
