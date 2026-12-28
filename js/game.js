// Spielregeln ohne Punkte: nur eine Serie.
export const NEAR = 2;

export const diffOf = (guess, year) => (guess == null || !year ? null : Math.abs(guess - year));
export const verdict = (diff) => (diff == null ? 'Ohne Tipp' : diff === 0 ? 'Genau!' : diff === 1 ? 'Nur 1 Jahr daneben' : `${diff} Jahre daneben`);
// Die Serie wächst, wenn das Jahr auf ±2 stimmt oder ihr Künstler bzw. Titel wusstet.
export const keeps = ({ guess, year, artist, title }) => { const d = diffOf(guess, year); return !!artist || !!title || (d != null && d <= NEAR); };

export const newRound = (setId, size, streak) => ({ setId, size, items: [], phase: 'play', cur: null, start: streak, longest: 0, at: Date.now() });

export const recap = (round) => {
  const played = round.items.filter((i) => !i.skipped);
  const rated = played.map((i) => ({ ...i, diff: diffOf(i.guess, i.year) })).filter((i) => i.diff != null);
  const far = rated.reduce((a, b) => (!a || b.diff > a.diff ? b : a), null);
  return {
    songs: played.length, longest: round.longest,
    near: rated.filter((i) => i.diff <= NEAR).length, exact: rated.filter((i) => i.diff === 0).length, rated: rated.length,
    far: far && far.diff > NEAR ? far : null,
  };
};

export const position = (round) => round.items.filter((i) => !i.skipped).length + (round.cur ? 1 : 0);
export const isOver = (round) => round.size > 0 && round.items.filter((i) => !i.skipped).length >= round.size;
