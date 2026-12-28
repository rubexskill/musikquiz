// Reine Textlogik: Titel vergleichen, Versionen erkennen, Links lesen.

const VERSION_WORDS = {
  live: /\blive\b|\bunplugged\b|\bin concert\b|\bkonzert\b/i,
  remix: /\bremix(ed)?\b|\brmx\b|\bmash-?up\b|\bbootleg\b|\bre-?work(ed)?\b/i,
  rerecord: /\bre-?record(ed|ing)?\b|\bneuaufnahme\b|\bneu aufgenommen\b|\btaylor['’]?s version\b|\bnew recording\b/i,
  cover: /\bcover\b|\bkaraoke\b|\btribute\b|\bmade famous\b|\bin the style of\b/i,
  alt: /\bacoustic\b|\bakustik\b|\bdemo\b|\binstrumental\b|\ba ?cappella\b|\borchestral\b|\bsession\b|\bsped up\b|\bslowed\b/i,
};
const HARMLESS = /\bre-?master(ed)?\b|\bremastert\b|\bmono\b|\bstereo\b|\bsingle\b|\balbum\b|\bradio\b|\bedit\b|\boriginal\b|\bversion\b|\bmix\b|\bfeat\b|\bft\b|\bfeaturing\b|\bwith\b|\bmit\b|\bfrom\b|\baus\b|\bdeluxe\b|\bbonus\b|\bexplicit\b|\bsoundtrack\b|\banniversary\b|\bedition\b|\b(19|20)\d\d\b/i;

export function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[’'`´]/g, '')
    .replace(/&|\+/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

// Zerlegt „Titel (Zusatz) - 2011 Remaster“ in Kern und Zusätze.
export function splitTitle(title) {
  let core = String(title || '').trim();
  const extras = [];
  // " - Zusatz" am Ende, nur wenn es nach einer Versionsangabe klingt
  for (;;) {
    const m = core.match(/^(.+?)\s+[-–—]\s+([^-–—]+(?:-[^-–—\s][^-–—]*)*)$/);
    if (!m) break;
    const isVersion = HARMLESS.test(m[2]) || Object.values(VERSION_WORDS).some((r) => r.test(m[2]));
    if (!isVersion) break;
    extras.push(m[2]);
    core = m[1].trim();
  }
  // Klammern, die nicht am Anfang stehen
  core = core.replace(/(?<=\S)\s*[([{]([^)\]}]*)[)\]}]/g, (_, x) => { extras.push(x); return ' '; });
  core = core.replace(/\s+(feat\.?|ft\.?|featuring)\s+.*$/i, (x) => { extras.push(x); return ''; });
  core = core.trim().replace(/\s+/g, ' ');
  return { core: core || String(title || '').trim(), extras };
}

export function versionKind(title, extraText = '') {
  const text = splitTitle(title).extras.join(' | ') + ' | ' + (extraText || '');
  for (const [kind, re] of Object.entries(VERSION_WORDS)) if (re.test(text)) return kind;
  return null;
}

// Für die Anzeige: „- Remastered 2011“, „- Mono“ und Ähnliches weglassen, Gäste und Live-Hinweise behalten.
export function niceTitle(title) {
  const cut = (x) => /\bre-?master(ed)?\b|\bremastert\b|^(mono|stereo)\b|^(single|album|radio|original)\b.*\b(version|edit|mix)\b/i.test(x) && !Object.values(VERSION_WORDS).some((r) => r.test(x));
  return String(title || '')
    .replace(/\s*[([]([^)\]]*)[)\]]/g, (all, x) => (cut(x.trim()) ? '' : all))
    .replace(/\s+[-–—]\s+([^–—]+)$/, (all, x) => (cut(x.trim()) ? '' : all))
    .trim() || String(title || '');
}

export const hasRemasterHint = (title) => /\bre-?master(ed)?\b|\bremastert\b/i.test(splitTitle(title).extras.join(' '));

// Schlüssel für „derselbe Song“: Remaster und Original fallen zusammen,
// Live- und Remix-Versionen bleiben eigene Songs.
export function songKey(title, artist) {
  const kind = versionKind(title);
  return norm(splitTitle(title).core) + '|' + norm(artist) + (kind ? '|' + kind : '');
}

export function isrcYear(isrc, now = new Date().getFullYear()) {
  const m = /^[A-Z]{2}[A-Z0-9]{3}(\d\d)\d{5}$/i.exec(String(isrc || '').replace(/[-\s]/g, ''));
  if (!m) return null;
  const yy = Number(m[1]);
  const y = yy <= (now % 100) + 1 ? 2000 + yy : 1900 + yy;
  return y >= 1986 ? y : null; // ISRC gibt es erst seit 1986
}

// Alte Aufnahmen tragen oft nachträglich das Aufnahmejahr im Code (SEAYD7601020 -> 1976).
export function isrcRecorded(isrc) {
  const yy = Number(/^[A-Z]{2}[A-Z0-9]{3}([4-8]\d)\d{5}$/i.exec(String(isrc || '').replace(/[-\s]/g, ''))?.[1]);
  return yy >= 40 && yy <= 85 ? 1900 + yy : null;
}

export const cleanIsrc = (s) => {
  const v = String(s || '').replace(/[-\s]/g, '').toUpperCase();
  return /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(v) ? v : null;
};

export const yearOf = (date) => {
  const m = /^(\d{4})/.exec(String(date || ''));
  const y = m ? Number(m[1]) : 0;
  return y >= 1860 && y <= 2100 ? y : null;
};

export const decadeOf = (year) => Math.floor(year / 10) * 10;
export const decadeLabel = (d) => (d >= 2000 ? `${d}er` : `${String(d).slice(2)}er`);

// Liest beliebig viele Playlist-Links aus eingefügtem Text.
export function parsePlaylistLinks(text) {
  const ids = [];
  const problems = [];
  const src = String(text || '');
  for (const m of src.matchAll(/(?:playlist[/:])([A-Za-z0-9]{22})/g)) if (!ids.includes(m[1])) ids.push(m[1]);
  if (/spotify\.link\/|spoti\.fi\//i.test(src)) problems.push('short');
  if (/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|track|artist|episode|show)\//i.test(src)) problems.push('notplaylist');
  if (!ids.length && !problems.length) {
    const raw = src.trim();
    if (/^[A-Za-z0-9]{22}$/.test(raw)) ids.push(raw);
    else problems.push(raw ? 'unknown' : 'empty');
  }
  return { ids, problems };
}
