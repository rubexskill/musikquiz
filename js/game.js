// Reine Spielregeln: Punkte, Hilfen, Serie, Auswertung.
import { decadeOf } from './text.js';

export const GOOD = 3;          // ab so vielen Punkten gilt ein Song als „gut“
export const STREAK_FROM = 3;   // ab dem 3. guten Song in Folge gibt es +1
export const HINT_COST = 1;

export function yearPoints(guess, year) {
  const d = Math.abs(guess - year);
  return d === 0 ? 3 : d <= 2 ? 2 : d <= 5 ? 1 : 0;
}

export function diffText(guess, year) {
  const d = Math.abs(guess - year);
  if (d === 0) return 'Volltreffer!';
  if (d === 1) return 'Nur 1 Jahr!';
  if (d === 2) return 'Nur 2 Jahre!';
  return `${d} Jahre daneben`;
}

// Punkte eines Songs ohne Serie. Hilfen kosten, aber nie unter 0.
export function songPoints(s) {
  if (s.skipped) return { year: 0, artist: 0, title: 0, hints: 0, base: 0 };
  const year = yearPoints(s.guess, s.year);
  const artist = s.artist ? 1 : 0;
  const title = s.title ? 1 : 0;
  const raw = year + artist + title;
  const cost = ((s.hints?.decade ? 1 : 0) + (s.hints?.initial ? 1 : 0)) * HINT_COST;
  const hints = Math.min(raw, cost);
  return { year, artist, title, hints, base: raw - hints };
}

// Rechnet die ganze Runde aus den Songs neu. So stimmt nach einer
// Jahr-Korrektur automatisch auch die Serie wieder.
export function tally(songs) {
  let score = 0, streak = 0, bestStreak = 0;
  const rows = songs.map((s) => {
    const p = songPoints(s);
    if (s.skipped) return { ...p, bonus: 0, total: 0, streak };
    streak = p.base >= GOOD ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
    const bonus = streak >= STREAK_FROM ? 1 : 0;
    const total = p.base + bonus;
    score += total;
    return { ...p, bonus, total, streak };
  });
  return { rows, score, streak, bestStreak };
}

export const countDone = (songs) => songs.filter((s) => !s.skipped).length;

export function summary(songs) {
  const t = tally(songs);
  const played = songs.map((s, i) => ({ ...s, pts: t.rows[i] })).filter((s) => !s.skipped);
  const best = [...played].sort((a, b) =>
    b.pts.base - a.pts.base || Math.abs(a.guess - a.year) - Math.abs(b.guess - b.year))[0] || null;
  const dec = new Map();
  for (const s of played) {
    const d = decadeOf(s.year);
    const e = dec.get(d) || { decade: d, n: 0, pts: 0, off: 0 };
    e.n++; e.pts += s.pts.year; e.off += Math.abs(s.guess - s.year);
    dec.set(d, e);
  }
  const decades = [...dec.values()].map((e) => ({ ...e, avg: e.pts / e.n, avgOff: e.off / e.n })).sort((a, b) => a.decade - b.decade);
  const worst = [...decades].sort((a, b) => a.avg - b.avg || b.avgOff - a.avgOff)[0] || null;
  const exact = played.filter((s) => s.guess === s.year).length;
  return {
    score: t.score, max: played.length * 5, bestStreak: t.bestStreak, played: played.length, exact,
    avgOff: played.length ? played.reduce((a, s) => a + Math.abs(s.guess - s.year), 0) / played.length : 0,
    best: best && best.pts.base > 0 ? best : null,
    worst: worst && worst.avgOff > 0 ? worst : null,
    decades,
  };
}
