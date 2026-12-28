// Misst die Trefferquote an echten MusicBrainz-Daten.
//   node tests/years/measure.mjs          (fragt MusicBrainz, höchstens 1 Anfrage pro Sekunde)
//   CACHE=datei.json node …/measure.mjs   (merkt sich Antworten für wiederholte Läufe)
import fs from 'node:fs';
import { MusicBrainz, resolveYears } from '../../js/years.js';
const cases = JSON.parse(fs.readFileSync(new URL(process.argv[2] ?? 'cases.json', import.meta.url)));
const file = process.env.CACHE; const cache = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
let net = 0, busy = 0;
const mb = new MusicBrainz({ fetch: async (u, o) => {
  if (cache[u]) return { ok: true, status: 200, json: async () => cache[u] };
  net++;
  // Node nennt sich sonst „node“ und wird abgewiesen; Browser schicken immer ihre eigene Kennung mit.
  const r = await fetch(u, { ...o, headers: { ...o.headers, 'User-Agent': 'song-year-lookup/1.0' } }); if (!r.ok) { busy++; return r; }
  const j = await r.json(); if (file) { cache[u] = j; fs.writeFileSync(file, JSON.stringify(cache)); }
  return { ok: true, status: 200, json: async () => j };
} });
if (file) { const g = mb.gap; Object.defineProperty(mb, 'gap', { get: () => (net ? g : 0) }); }
const t0 = Date.now(); const res = new Map();
await resolveYears(cases, mb, { onResult: (t, r) => res.set(t, r) });
const groups = {};
for (const c of cases) {
  const r = res.get(c), ok = c.truth.includes(r.year), g = (groups[c.group] ??= { n: 0, app: 0, stream: 0, quiet: 0, off2: 0 });
  g.n++; g.app += ok; g.stream += c.truth.includes(c.shownYear); g.off2 += Math.min(...c.truth.map((y) => Math.abs(y - r.year))) <= 2; if (!ok && r.flag !== 'unsicher') g.quiet++;
  console.log(ok ? '✓' : '✗', `${c.artists[0]} – ${c.title}`.slice(0, 66).padEnd(67), 'Original', c.truth.join('/').padEnd(9), 'Streaming', c.shownYear, ' App', r.year, r.flag ?? '', r.why ? `(${r.why})` : '');
}
console.log('\nGruppe      Songs  App richtig  App ±2  Streaming-Jahr richtig  still falsch');
for (const [k, g] of Object.entries(groups)) console.log(k.padEnd(11), String(g.n).padEnd(6), String(g.app).padEnd(12), String(g.off2).padEnd(7), String(g.stream).padEnd(23), g.quiet);
console.log(`${net} Anfragen (davon ${busy} wegen Überlast abgewiesen und wiederholt), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
