// Die Karte: quadratisch, oben der Künstler, in der Mitte das Jahr, unten der Titel. Jedes Jahrzehnt hat eine feste Farbe.
import { h } from './ui.js';
import { decadeOf } from './pool.js';
import { splitTitle } from './text.js';

// hell, dunkel (Verlauf). Nach Jahren sortiert ergibt die Schnur einen Regenbogen. Muss zu css/cards.css passen.
export const COLORS = {
  1950: ['#fc7964', '#e84652'], 1960: ['#ffb66a', '#f8871e'], 1970: ['#fdf279', '#f3ca13'], 1980: ['#65dc85', '#52bd37'],
  1990: ['#94f3f1', '#62d8c9'], 2000: ['#6dacf9', '#2f8fe6'], 2010: ['#b98af0', '#9169e2'], 2020: ['#ffb3ce', '#ef86c1'],
};
export const colorOf = (y) => Math.max(1950, Math.min(2020, decadeOf(y)));
export const decadeClass = (y) => `d${colorOf(y)}`;

// Schriftgröße in Prozent der Kartenbreite: so groß wie möglich, aber das längste Wort und alle Zeilen passen.
// Sehr lange Texte bekommen eine Zeile mehr und etwas kleinere Schrift, statt mit „…“ zu enden.
const rows = (words, f, wide) => { // wie viele Zeilen braucht der Text bei Größe f?
  const room = 86 / (f * wide); let n = 1, used = 0;
  for (const w of words) { if (w.length > room) { n += (used ? 1 : 0) + Math.ceil(w.length / room) - 1; used = w.length % room; } else if (used && used + 1 + w.length > room) { n++; used = w.length; } else used += (used ? 1 : 0) + w.length; }
  return n;
};
export const fit = (text, { max, min, lines, wide = 0.56 }) => {
  const words = text.split(/\s+/), word = Math.max(...words.map((w) => w.length), 1), soft = Math.max(min, 86 / (word * wide)); // Wörter möglichst nicht zerreißen
  for (const [n, top, low] of [[lines, Math.min(max, soft), min], [lines + 1, min, min * 0.72]]) for (let f = top; f >= low - 0.001; f -= 0.2) if (rows(words, f, wide) <= n) return { '--f': f.toFixed(2), '--l': n };
  return { '--f': (min * 0.72).toFixed(2), '--l': lines + 1 };
};

// kind: „year“ zeigt das Jahr groß, „title“ (Modus ohne Jahr) den Titel.
export const card = (song, year, { kind = 'year', tag = 'div', cls = '', ...props } = {}) => {
  const { base } = splitTitle(song.title), artist = song.artists.slice(0, 2).join(', ');
  const inner = kind === 'title'
    ? [h('b', { class: 'c-artist', vars: fit(artist, { max: 9, min: 5.6, lines: 2 }) }, artist), h('strong', { class: 'c-song', vars: fit(base, { max: 17, min: 7, lines: 4, wide: 0.6 }) }, base)]
    : [h('b', { class: 'c-artist', vars: fit(artist, { max: 9, min: 5.6, lines: 2 }) }, artist), h('strong', { class: 'c-year' }, String(year)), h('i', { class: 'c-title', vars: fit(base, { max: 8.6, min: 5.4, lines: 2, wide: 0.5 }) }, base)];
  return h(tag, { class: `card ${kind} ${decadeClass(year)} ${cls}`, ...props }, h('span', { class: 'c-in' }, inner));
};
