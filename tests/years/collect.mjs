// Sammelt echte ISRCs für die Messung. Quelle ist Deezer, weil es ohne Login geht:
// Die Labels liefern dort dieselben ISRCs und (Neu-)Veröffentlichungsdaten wie bei Spotify.
//   node tests/years/collect.mjs [songs.json cases.json]
import fs from 'node:fs';
const here = new URL('.', import.meta.url);
const list = JSON.parse(fs.readFileSync(new URL(process.argv[2] ?? 'songs.json', here)));
const get = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(12000) }); const j = await r.json(); if (!j.error) return j; } catch {} await new Promise((r) => setTimeout(r, 700)); } return null; };
const n = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
const one = async (c) => {
  const r = await get(`https://api.deezer.com/search/track?limit=40&q=${encodeURIComponent(c.query ?? `${c.artist} ${c.title}`)}`);
  const hits = (r?.data ?? []).filter((t) => n(t.artist.name).includes(n(c.artist)) && n(t.title).startsWith(n(c.title).slice(0, 12)));
  const want = c.want ? new RegExp(c.want, 'i') : null;
  const pick = (want && (hits.find((t) => want.test(`${t.title} ${t.album.title}`)))) || (want ? null : hits.find((t) => !/\b(mix|remix|live|edit|version|karaoke)\b/i.test(t.title)) ?? hits[0]);
  if (!pick) return { ...c, missing: hits.slice(0, 6).map((t) => `${t.title} / ${t.album.title}`) };
  const t = await get(`https://api.deezer.com/track/${pick.id}`);
  const al = await get(`https://api.deezer.com/album/${pick.album.id}`);
  return { group: c.group, truth: c.truth, title: t.title, artists: [t.artist.name], isrc: t.isrc, albumName: t.album.title,
    albumType: al?.record_type === 'compile' ? 'compilation' : al?.record_type ?? 'album', shownYear: +(t.album.release_date || t.release_date).slice(0, 4), durationMs: t.duration * 1000 };
};
const out = [];
for (let i = 0; i < list.length; i += 5) out.push(...await Promise.all(list.slice(i, i + 5).map(one)));
for (const m of out.filter((o) => o.missing)) console.log('FEHLT', m.artist, m.title, m.missing);
fs.writeFileSync(new URL(process.argv[3] ?? 'cases.json', here), JSON.stringify(out.filter((o) => !o.missing), null, 1) + '\n');
for (const o of out) if (!o.missing) console.log(o.group, String(o.truth).padEnd(10), o.shownYear, o.isrc, `${o.artists[0]} – ${o.title}`, `[${o.albumName}]`, o.albumType);
