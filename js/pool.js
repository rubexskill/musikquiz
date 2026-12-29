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
      if (t.in) seen.in = [...new Set([...(seen.in ?? []), ...t.in])]; // steht in mehreren Playlists und zählt anteilig zu jeder
      // Die früheste bekannte Fassung hat meist das bessere Jahr und das Original-Cover.
      if (t.shownYear && t.shownYear < (seen.shownYear || 9999)) Object.assign(seen, t, { k: seen.k, in: seen.in });
      byKey.set(k, seen); if (t.isrc) byIsrc.set(t.isrc, seen);
      continue;
    }
    const e = { ...t, k };
    out.push(e); byKey.set(k, e); if (t.isrc) byIsrc.set(t.isrc, e);
  }
  return out;
};

// Anteile beim Ziehen. balance 0 = nach Anzahl, 1 = alle gleich oft.
const even = (counts, balance) => {
  const w = [...counts].filter(([, n]) => n > 0).map(([key, n]) => [key, n ** (1 - balance)]), sum = w.reduce((s, [, x]) => s + x, 0) || 1;
  return new Map(w.map(([key, x]) => [key, x / sum]));
};
export const shares = (counts, balance) => even(Object.entries(counts).map(([d, n]) => [+d, n]), balance);

export const countDecades = (list) => list.reduce((c, e) => { const d = decadeOf(e.year); c[d] = (c[d] ?? 0) + 1; return c; }, {});

// Der Pool, aufgeteilt nach Playlists und darin nach Jahrzehnten. Ein Song aus zwei Playlists zählt in jeder zur Hälfte.
const homes = (e) => (e.in?.length ? e.in : ['']);
const byList = (pool) => {
  const lists = new Map();
  for (const e of pool) for (const id of homes(e)) {
    if (!lists.has(id)) lists.set(id, { n: 0, decades: {} });
    const l = lists.get(id), d = decadeOf(e.year), part = 1 / homes(e).length;
    l.n += part; l.decades[d] = (l.decades[d] ?? 0) + part;
  }
  return lists;
};
const listShares = (lists, balance) => even([...lists].map(([id, l]) => [id, l.n]), balance);

// Wie oft kommt jede Playlist und jedes Jahrzehnt ungefähr dran? Für die Vorschau unter „Mischen“.
export const chances = (pool, { even: e = 0, balance = 1 } = {}) => {
  const lists = byList(pool), share = listShares(lists, e), decades = new Map();
  for (const [id, p] of share) for (const [d, x] of shares(lists.get(id).decades, balance)) decades.set(d, (decades.get(d) ?? 0) + p * x);
  return { lists: share, decades };
};

const pickBy = (weights, random) => {
  let r = random() * weights.reduce((s, [, x]) => s + x, 0);
  for (const [key, x] of weights) { r -= x; if (r < 0) return key; }
  return weights[weights.length - 1][0];
};
// Zieht einen Song: erst die Playlist (even), dann darin das Jahrzehnt (balance), dann den Song.
// pool: [{k, year, in: [Playlists]}], nur Songs, die noch nicht dran waren. Ist eine Playlist durch, verteilt sich der Rest von selbst
// auf die übrigen. recent: Jahrzehnte der letzten Songs. Mit Ausgleich kommt dasselbe Jahrzehnt seltener direkt hintereinander.
export const draw = (pool, { even: e = 0, balance = 1, recent = [], random = Math.random } = {}) => {
  if (!pool.length) return null;
  const lists = byList(pool), list = pickBy([...listShares(lists, e)], random), last = recent.slice(-3);
  const decade = pickBy([...shares(lists.get(list).decades, balance)].map(([d, x]) => [d, x * 0.45 ** (balance * last.filter((r) => r === d).length)]), random);
  return pickBy(pool.filter((s) => decadeOf(s.year) === decade && homes(s).includes(list)).map((s) => [s, 1 / homes(s).length]), random);
};
