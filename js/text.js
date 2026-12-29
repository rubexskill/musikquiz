// Titel und Namen vergleichbar machen, Zusätze wie „2011 Remaster“ erkennen.

export const norm = (s) => String(s ?? '')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ł/g, 'l')
  .replace(/[’‘`´']/g, '')
  .replace(/&|\+/g, ' and ')
  .replace(/\$/g, 's')
  .replace(/!(?=\w)/g, 'i')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim().replace(/\s+/g, ' ');

// Zusätze, die dasselbe Lied meinen: Das Original-Jahr bleibt gültig.
const SAME = /\b(re-?master(ed|ing)?|remaster(isé|izado)?|single|album|radio|original|studio|stereo|mono|deluxe|bonus|edit|version|mix|anniversary|edition|digital|explicit|clean|extended|full length|long|short|12"|7"|12''|7''|12 inch|7 inch|theme|soundtrack|from|aus|feat\.?|featuring|ft\.?|with|mit|re-?record(ed|ing)?|rerecorded|new recording|\d{4})\b/i;

// Echte andere Fassungen: eigenes Jahr, mit dem Original nicht verwechseln.
const KINDS = [
  ['karaoke', /\b(karaoke|tribute|made famous|originally performed|in the style of|cover(ed)? (version|by)|\bcover\b)/i],
  ['live', /\b(live|unplugged|in concert|concert version|mtv unplugged)\b/i],
  ['demo', /\b(demo|rough mix|outtake|rehearsal|early take|alternate take|take \d+|home recording|session)\b/i],
  ['akustik', /\b(acoustic|akustik|piano version|orchestral|symphonic|a ?cappella|stripped)\b/i],
  ['instrumental', /\b(instrumental|backing track)\b/i],
  ['remix', /\b(remix(ed)?|rmx|re-?edit|bootleg|mash-?up|dub|vip mix|club mix|dance mix|dj[- ]mix|\d\.\d mix|sped up|slowed|nightcore|reprise)\b/i],
];
const PLAIN_MIX = /\b(original|studio|stereo|mono|album|single|radio|main|standard|7"|12") (studio )?mix\b/ig;

export const kindOf = (text) => {
  const t = String(text ?? '').replace(PLAIN_MIX, ' ');
  for (const [k, re] of KINDS) if (re.test(t)) return k;
  // „(Klaas Mix)“, „- Joel Corry Mix“: ein fremder Mix ist ein Remix.
  if (/[([-]\s*[^()[\]]*\bmix\b/i.test(t) && !/\b\d{4} mix\b/i.test(t)) return 'remix';
  return 'original';
};

export const isRemaster = (text) => /re-?master/i.test(String(text ?? ''));
export const isReRecording = (text) => /\bre-?record(ed|ing)?\b|new recording|neuaufnahme/i.test(String(text ?? ''));
// „(Taylor’s Version)“ ist eine eigene Veröffentlichung und bleibt Teil des Titels.
const OWN_VERSION = /[([]\s*(taylor['’]s version)([^)\]]*)[)\]]/i;

// Zerlegt „Heroes - 2017 Remaster“ in Grundtitel und Zusatz.
export const splitTitle = (title) => {
  let base = String(title ?? '').replace(OWN_VERSION, '$1').trim();
  const extra = [];
  const cut = (re) => {
    base = base.replace(re, (m, inner) => {
      if (kindOf(`(${inner})`) !== 'original' || SAME.test(inner)) { extra.push(inner); return ''; }
      return m;
    }).trim();
  };
  const dash = base.search(/\s[-–—]\s/);
  if (dash > 0) {
    const tail = base.slice(dash).replace(/^\s[-–—]\s/, '');
    if (/^(part|pt|teil)\b/i.test(tail)) base = `${base.slice(0, dash)} ${tail}`;
    else { extra.push(tail); base = base.slice(0, dash).trim(); }
  }
  cut(/\s*\(([^()]*)\)/g);
  cut(/\s*\[([^[\]]*)\]/g);
  if (!base) base = String(title ?? '').trim();
  return { base, extra: extra.join(' · '), kind: extra.length ? kindOf(`(${extra.join(') (')})`) : 'original' };
};

export const cleanTitle = (title) => splitTitle(title).base;

const stripParens = (s) => s.replace(/[([][^()[\]]*[)\]]/g, ' ');
export const sameTitle = (a, b) => {
  const A = cleanTitle(a), B = cleanTitle(b);
  const na = norm(A), nb = norm(B);
  if (!na || !nb) return A.trim() === B.trim();
  if (na === nb || na.replace(/ /g, '') === nb.replace(/ /g, '')) return true;
  const sa = norm(stripParens(A)), sb = norm(stripParens(B));
  return !!sa && !!sb && (sa === sb || sa === nb || na === sb);
};

const artistWords = (s) => norm(s).split(' ').filter((w) => w && !['the', 'and', 'die', 'der', 'das', 'feat', 'ft'].includes(w));
export const sameArtist = (a, b) => {
  const A = artistWords(a), B = artistWords(b);
  if (!A.length || !B.length) return norm(a) === norm(b);
  if (A.join('') === B.join('')) return true;
  const [s, l] = A.length <= B.length ? [A, new Set(B)] : [B, new Set(A)];
  return s.every((w) => l.has(w));
};

// Die ISRC ist die Nummer der Aufnahme selbst. Sie ist in jedem Land gleich, anders als die Nummer bei Spotify.
export const codeOf = (t) => t?.external_ids?.isrc?.toUpperCase().replace(/[^A-Z0-9]/g, '') || '';

// Ist das, was Spotify gerade meldet, unser Song? Spotify tauscht Songs aus, die es im eigenen Land nur in einer anderen Ausgabe gibt
// („Track Relinking“): andere Nummer, oft mit anderem Zusatz im Titel. Als derselbe Song gilt deshalb: gleiche Nummer, gleiche
// Ursprungsnummer (linked_from, für private Apps seit Februar 2026 gestrichen), gleiche ISRC oder gleicher Titel vom selben Künstler.
// „alt“ sind andere Nummern, die wir für diesen Song schon kennen.
export const sameSong = (item, song) => {
  if (!item || !song) return false;
  const known = [song.id, ...(song.alt ?? [])], code = codeOf(item);
  if (item.uri === song.uri || known.includes(item.id) || known.includes(item.linked_from?.id) || (code && code === song.isrc)) return true;
  if (!sameTitle(item.name, song.title) || splitTitle(item.name).kind !== splitTitle(song.title).kind) return false;
  const names = (item.artists ?? []).map((a) => a.name).filter(Boolean);
  return !names.length || names.some((a) => song.artists.some((b) => sameArtist(a, b)));
};
// Fast sicher derselbe: selber Künstler und auf drei Sekunden gleich lang. Gilt nur direkt nach unserem eigenen Startbefehl.
export const akin = (item, song) => !!item && Math.abs((item.duration_ms || 0) - (song.durationMs || 0)) <= 3000 && (item.artists ?? []).some((a) => song.artists.some((b) => sameArtist(a.name, b)));

// Hinweis „J _ _ _ _   B _ _ _ _“: je Wort der erste Buchstabe, für jeden weiteren ein leeres Feld (null).
// Satzzeichen wie in „Don’t“ oder „Mr.“ bleiben stehen.
export const clue = (s) => String(s ?? '').normalize('NFC').trim().split(/\s+/).filter(Boolean).map((word) => {
  let first = true;
  return [...word].map((c) => { if (!/[\p{L}\p{N}]/u.test(c)) return c; if (first) { first = false; return c.toLocaleUpperCase('de'); } return null; });
});
export const clueText = (s) => clue(s).map((w) => w.map((c) => c ?? '_').join(' ')).join('   ');

export const dedupeKey = (t) => {
  const { base, kind } = splitTitle(t.title);
  return `${artistWords(t.artists[0] ?? '').join('')}|${norm(stripParens(base)) || norm(base)}|${kind}`;
};
