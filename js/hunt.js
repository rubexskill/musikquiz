// Sucht die ausgewählten Hits nach und nach bei Spotify, die bekanntesten zuerst. Jeder Fund wird gemerkt, gesucht wird also nur einmal.
import { S, checkYears, emit, keepHit, on, openHits, rounds } from './state.js';
import { hitKey, hitQueries, pickHit } from './hits.js';
import { searchTracks, signedIn, toTrack } from './spotify.js';
import { here } from './nav.js';
import { AppError } from './errors.js';

// status: idle, running, waiting (geht gleich von selbst weiter) oder stopped (dann steht in error, warum)
export const hunt = { status: 'idle', error: null };
// Während ihr spielt, wird langsamer gesucht: Spotify zählt alle Anfragen der App zusammen, und die Fernsteuerung geht vor.
const gap = (found) => (found < 6 ? 120 : here() === 'play' ? 1000 : 450), skip = new Set();
const tell = (status, error = null) => { Object.assign(hunt, { status, error }); emit('hits'); };
const using = () => (['play', 'interim'].includes(here()) || S.tune ? S.round?.sel : null) ?? S.sel;
const nextHit = () => { for (const sel of [using(), S.sel, ...rounds().map((r) => r.sel)]) { const x = openHits(sel).find(([, hit]) => !skip.has(hitKey(hit))); if (x) return x; } return null; };
const pause = (ms) => new Promise((ok) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); removeEventListener('online', done); ok(); } addEventListener('online', done, { once: true }); });

let running = false;
export const findHits = async () => {
  if (running || !signedIn() || !nextHit()) return; running = true; let found = 0, bad = 0; tell('running');
  try {
    for (let x; (x = nextHit());) {
      const [d, hit] = x, key = hitKey(hit);
      try {
        let track = null;
        for (const q of hitQueries(hit)) { const t0 = Date.now(); track = pickHit(hit, await searchTracks(q)); await new Promise((r) => setTimeout(r, Math.max(0, gap(found) - (Date.now() - t0)))); if (track) break; }
        const t = track && toTrack({ item: track }); if (t) delete t.off;
        await keepHit(d, key, t && { ...t, chart: hit[2] }); bad = 0; tell('running');
        // Die ersten Jahre schnell prüfen, damit es losgehen kann, danach in größeren Portionen.
        if (t && ([3, 10].includes(++found) || found % 20 === 0)) checkYears(using());
      } catch (e) {
        if (['login', 'client', 'premium', 'user', 'restricted', 'quota'].includes(e.code)) { tell('stopped', e.code === 'restricted' ? new AppError('search') : e); break; }
        if (e.status === 400) { skip.add(key); if (++bad > 4) { tell('stopped', e); break; } continue; }
        tell('waiting', e); await pause(e.code === 'rate' ? Math.min(120, (e.retryAfter || 10) + 2) * 1000 : 12000);
      }
    }
  } finally { running = false; }
  if (hunt.status !== 'stopped') tell('idle'); if (found) checkYears(using());
};
on('sel', () => { findHits(); });
