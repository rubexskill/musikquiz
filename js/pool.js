// Reine Logik für den Song-Pool: Doppelte raus, filtern, ausgewogen ziehen.
import { decadeOf } from './text.js';

// tracks: Liste in Playlist-Reihenfolge. Doppelt = gleiche ISRC oder gleicher Titel + Künstler.
export function dedupe(tracks) {
  const byKey = new Map();
  const byIsrc = new Map();
  for (const t of tracks) {
    const same = (t.isrc && byIsrc.get(t.isrc)) || byKey.get(t.key);
    if (same) {
      // älteste Album-Angabe behalten, sie liegt näher am Original
      if (t.albumYear && (!same.albumYear || t.albumYear < same.albumYear)) same.albumYear = t.albumYear;
      if (t.isrc && !byIsrc.has(t.isrc)) byIsrc.set(t.isrc, same);
      continue;
    }
    const copy = { ...t };
    byKey.set(copy.key, copy);
    if (copy.isrc) byIsrc.set(copy.isrc, copy);
  }
  return [...byKey.values()];
}

// Songs, die nach Ausschluss und Zeitraum überhaupt drankommen dürfen.
export function eligible(set, tracks, yearFor) {
  const ex = new Set(set.excluded || []);
  return tracks.filter((t) => {
    if (ex.has(t.key)) return false;
    const y = yearFor(t);
    if (!y) return true;
    return (!set.from || y >= set.from) && (!set.to || y <= set.to);
  });
}

export function decadeCounts(tracks, yearFor) {
  const m = new Map();
  for (const t of tracks) {
    const y = yearFor(t);
    if (y) m.set(decadeOf(y), (m.get(decadeOf(y)) || 0) + 1);
  }
  return new Map([...m].sort((a, b) => a[0] - b[0]));
}

// Wunschanteil je Jahrzehnt. balance 0 = wie im Pool, 1 = alle gleich oft.
export function targetShares(counts, balance) {
  const out = new Map();
  let sum = 0;
  for (const [d, n] of counts) { const w = n > 0 ? n ** (1 - balance) : 0; out.set(d, w); sum += w; }
  for (const [d, w] of out) out.set(d, sum ? w / sum : 0);
  return out;
}

// Zieht den nächsten Song. recent = Jahrzehnte der zuletzt gezogenen Songs,
// damit die Mischung auch in einer kurzen Runde ausgewogen ist.
export function drawNext({ pool, played, yearFor, balance = 0, recent = [], rng = Math.random, avoid = [] }) {
  const done = new Set(played);
  const skip = new Set(avoid);
  let rest = pool.filter((t) => !done.has(t.key) && !skip.has(t.key));
  let reset = false;
  if (!rest.length) {
    // Pool ist einmal durch: neu mischen, aber die gerade gehörten zuerst meiden
    reset = true;
    const keep = Math.min(Math.floor(pool.length / 2), 30);
    const last = new Set(keep ? played.slice(-keep) : []);
    rest = pool.filter((t) => !last.has(t.key) && !skip.has(t.key));
    if (!rest.length) rest = pool.filter((t) => !skip.has(t.key));
    if (!rest.length) return { track: null, reset: false };
  }
  const groups = new Map();
  for (const t of rest) {
    const y = yearFor(t);
    const d = y ? decadeOf(y) : 0;
    if (!groups.has(d)) groups.set(d, []);
    groups.get(d).push(t);
  }
  const counts = new Map([...groups].map(([d, l]) => [d, l.length]));
  const share = targetShares(counts, balance);
  const window = recent.slice(-20);
  const weights = [...groups.keys()].map((d) => {
    const expected = share.get(d) * (window.length + 1);
    const got = window.filter((x) => x === d).length;
    return share.get(d) * Math.exp(1.2 * balance * (expected - got));
  });
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < weights.length - 1 && (r -= weights[i]) > 0) i++;
  const list = groups.get([...groups.keys()][i]);
  return { track: list[Math.floor(rng() * list.length)], reset };
}
