// Aus Playlists einen Pool machen: doppelte Songs entfernen, ausgleichen, ziehen.
import { dedupeKey } from './text.js';

export const decadeOf = (y) => Math.floor(y / 10) * 10;
export const decadeName = (d) => (d < 2000 ? `${String(d).slice(2)}er` : d === 2000 ? '2000er' : `${d}er`);

// Gleich ist, was dieselbe ISRC hat oder denselben Titel vom selben Künstler.
export const dedupe = (tracks) => {
  const byKey = new Map(), byIsrc = new Map(), out = [];
  for (const t of tracks) {
    const k = dedupeKey(t);
    const seen = byKey.get(k) ?? (t.isrc && byIsrc.get(t.isrc));
    if (seen) {
      // Die früheste bekannte Fassung hat meist das bessere Jahr und das Original-Cover.
      if (t.shownYear && t.shownYear < (seen.shownYear || 9999)) Object.assign(seen, t, { k: seen.k });
      byKey.set(k, seen); if (t.isrc) byIsrc.set(t.isrc, seen);
      continue;
    }
    const e = { ...t, k };
    out.push(e); byKey.set(k, e); if (t.isrc) byIsrc.set(t.isrc, e);
  }
  return out;
};

// Anteil jedes Jahrzehnts beim Ziehen. balance 0 = wie in der Playlist, 1 = alle gleich.
export const shares = (counts, balance) => {
  const w = Object.entries(counts).filter(([, n]) => n > 0).map(([d, n]) => [+d, n ** (1 - balance)]);
  const sum = w.reduce((s, [, x]) => s + x, 0) || 1;
  return new Map(w.map(([d, x]) => [d, x / sum]));
};

export const countDecades = (list) => list.reduce((c, e) => { const d = decadeOf(e.year); c[d] = (c[d] ?? 0) + 1; return c; }, {});

// Zieht einen Song. pool: [{k, year}], recent: Jahrzehnte der letzten Songs (neueste zuletzt).
// Mit Ausgleich kommt dasselbe Jahrzehnt seltener direkt hintereinander.
export const draw = (pool, { balance = 1, recent = [], random = Math.random } = {}) => {
  if (!pool.length) return null;
  const share = shares(countDecades(pool), balance);
  const last = recent.slice(-3);
  const w = [...share].map(([d, x]) => [d, x * 0.45 ** (balance * last.filter((r) => r === d).length)]);
  let r = random() * w.reduce((s, [, x]) => s + x, 0), decade = w[w.length - 1][0];
  for (const [d, x] of w) { r -= x; if (r < 0) { decade = d; break; } }
  const from = pool.filter((e) => decadeOf(e.year) === decade);
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))];
};
