// Bekannte Hits je Jahrzehnt: die Suche bei Spotify und die Auswahl der richtigen Aufnahme. Die Listen selbst stehen in hitdata.js.
import { codeOf, kindOf, isReRecording, norm, sameArtist, sameTitle, splitTitle } from './text.js';
import { decadeName } from './pool.js';
export { isPack } from './pool.js';

export const packId = (d) => `hits-${d}`;
export const packName = (d) => `Hits ${decadeName(+d)}`;
export const hitKey = ([title, artist]) => `${title}|${artist}`;

// Spotify versteht „track:“ und „artist:“ in der Suche. Klammern und Satzzeichen stören dabei nur.
const words = (s) => s.replace(/[’‘`´]/g, "'").replace(/["“”:*]/g, ' ').replace(/\s+/g, ' ').trim();
const plain = (title) => { const p = words(title.replace(/[([][^()[\]]*[)\]]/g, ' ')); return norm(p) ? p : words(title); };
export const hitQueries = ([title, artist]) => {
  const one = artist.split(/\s*(?:,|&|\+|\band\b|\bund\b)\s*/i)[0];
  return [...new Set([`track:${plain(title)} artist:${words(artist)}`, ...(norm(one) && one !== artist ? [`track:${plain(title)} artist:${words(one)}`] : []), `${plain(title)} ${words(artist)}`])];
};

const people = (a) => a.split(/\s*(?:,|&|\+|\band\b|\bund\b)\s*/i).filter((x) => norm(x));
const byThem = (t, artist) => (t.artists ?? []).some((a) => sameArtist(a.name, artist) || people(artist).some((p) => sameArtist(a.name, p)));
// Längere Fassung desselben Titels: „Da sprach der alte Häuptling“ heißt bei Spotify „Da sprach der alte Häuptling der Indianer“.
const longer = (name, title) => { const a = norm(splitTitle(name).base), b = norm(plain(title)); return b.split(' ').length >= 3 && a.startsWith(`${b} `); };
const FAKE = /karaoke|tribute|made famous|in the style of|sound-?a-?like|originally performed/i;
// Der passende Treffer: gleicher Titel, gleicher Künstler, keine Karaoke- oder Live-Fassung. Am liebsten eine Ausgabe aus der Zeit der
// Charts, sonst ein Album vor einem Sampler. Ein Remix nur, wenn es nichts anderes gibt: Manchmal war genau er der Hit.
export const pickHit = ([title, artist, year], items) => {
  const kind = splitTitle(title).kind, rank = [];
  items.forEach((t, i) => {
    if (!t?.id || t.is_playable === false || (t.duration_ms && t.duration_ms < 60000) || !byThem(t, artist) || FAKE.test([t.name, t.album?.name, ...t.artists.map((a) => a.name)].join(' '))) return;
    const same = sameTitle(t.name, title), mine = splitTitle(t.name).kind; if (!same && !longer(t.name, title)) return; if (mine !== kind && mine !== 'remix' && kind !== 'remix') return; if (['live', 'karaoke', 'instrumental', 'demo'].includes(mine)) return;
    const shown = parseInt(t.album?.release_date, 10) || 2100, off = Math.abs(shown - year), live = kindOf(`(${t.album?.name ?? ''})`) === 'live';
    rank.push([i + (same ? 0 : 30) + (mine === kind ? 0 : 40) + (isReRecording(t.name) ? 60 : 0) + (live ? 25 : 0) + (t.album?.album_type === 'compilation' ? 6 : 0) + (off <= 1 ? -8 : Math.min(8, off / 6)) + (codeOf(t) ? 0 : 3), t]);
  });
  return rank.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
};
