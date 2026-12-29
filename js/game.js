// Spielregeln ohne Punkte: nur eine Serie.
import { norm, sameTitle, splitTitle } from './text.js';
export const NEAR = 2;

export const diffOf = (guess, year) => (guess == null || !year ? null : Math.abs(guess - year));
export const verdict = (diff) => (diff == null ? 'Ohne Tipp' : diff === 0 ? 'Genau!' : diff === 1 ? 'Nur 1 Jahr daneben' : `${diff} Jahre daneben`);
// Die Serie wächst, wenn das Jahr auf ±2 stimmt oder ihr Künstler bzw. Titel wusstet.
export const keeps = ({ guess, year, artist, title }) => { const d = diffOf(guess, year); return !!artist || !!title || (d != null && d <= NEAR); };

// mode „year“: Jahr raten. mode „title“: nur Titel und/oder Künstler (ask), Antwort per „gewusst“ oder aus 4 (how).
export const newRound = ({ mode = 'year', ask = 'both', how = 'knew', sel, size, streak = 0 }) => ({ mode, ask, how, sel, size, items: [], phase: 'play', cur: null, start: streak, streak, longest: 0, at: Date.now(), ms: 0 });
export const asks = (round) => (round.mode === 'title' && round.ask !== 'both' ? [round.ask] : ['title', 'artist']);

const answerOf = (song, what) => (what === 'title' ? splitTitle(song.title).base : song.artists[0]);
// Vier Antworten: die richtige und drei falsche aus derselben Playlist, möglichst aus derselben Zeit.
export const choices = (song, year, others, what, random = Math.random) => {
  const right = answerOf(song, what), used = new Set([norm(right), ...(what === 'artist' ? song.artists.map(norm) : [])]);
  const list = others.filter((o) => (what === 'title' ? !sameTitle(o.song.title, song.title) : true)).map((o) => ({ text: answerOf(o.song, what), d: Math.abs(o.year - year) + random() * 14 })).sort((a, b) => a.d - b.d);
  const wrong = [];
  for (const o of list) { const k = norm(o.text) || o.text; if (used.has(k)) continue; used.add(k); wrong.push(o.text); if (wrong.length === 3) break; }
  return [right, ...wrong].map((text) => [random(), text]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
};

export const recap = (round) => {
  const played = round.items.filter((i) => !i.skipped);
  const rated = played.map((i) => ({ ...i, diff: diffOf(i.guess, i.year) })).filter((i) => i.diff != null);
  const far = rated.reduce((a, b) => (!a || b.diff > a.diff ? b : a), null), best = rated.reduce((a, b) => (!a || b.diff < a.diff ? b : a), null);
  return {
    songs: played.length, longest: round.longest,
    near: rated.filter((i) => i.diff <= NEAR).length, exact: rated.filter((i) => i.diff === 0).length, rated: rated.length,
    avg: rated.length ? rated.reduce((s, i) => s + i.diff, 0) / rated.length : null,
    best, far: far && far.diff > best.diff ? far : null, // die beste und die schlechteste Schätzung, falls sie sich unterscheiden
    title: played.filter((i) => i.title).length, artist: played.filter((i) => i.artist).length, both: played.filter((i) => i.title && i.artist).length,
  };
};

export const position = (round) => round.items.filter((i) => !i.skipped).length + (round.cur ? 1 : 0);
export const isOver = (round) => round.size > 0 && round.items.filter((i) => !i.skipped).length >= round.size;
