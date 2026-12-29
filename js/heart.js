// Das Herz: merkt einen Song in der eigenen Spotify-Playlist „Music“ und nimmt ihn beim zweiten Tipp wieder heraus.
import { S, emit, on } from './state.js';
import { db, local } from './store.js';
import { button, h, icon, sheet, tick, toast, withLimit } from './ui.js';
import { AppError, explain } from './errors.js';
import { addTo, allowed, createPlaylist, login, me, myPlaylists, removeFrom, signedIn, trackIds } from './spotify.js';

const NAME = 'Music', FRESH = 30 * 60000, MANY = 3000;
const keep = (x) => { S.hearts = x ? { id: 'hearts', ...x } : null; emit('hearts'); return x ? db.put('meta', S.hearts) : db.del('meta', 'hearts'); };
// Unter welcher Nummer liegt der Song in „Music“? Dieselbe Aufnahme kann dort eine andere Nummer haben als in der gespielten Playlist.
const found = (p, song) => [song.id, ...(song.alt ?? []), p?.codes?.[song.isrc]].find((id) => id && p?.ids.includes(id));
export const heartCount = () => S.hearts?.n ?? S.hearts?.ids?.length ?? 0;
export const liked = (song) => !!found(S.hearts, song);

// Die Playlist suchen: eigene, mit genau diesem Namen. Gibt null zurück, wenn es sie noch nicht gibt.
const locate = async () => {
  const [mine, id] = [await myPlaylists(), await me()];
  const own = mine.filter((p) => p.owner === id && p.name.trim().toLowerCase() === NAME.toLowerCase());
  return own.find((p) => p.name.trim() === NAME) ?? own[0] ?? null;
};
// Eine öffentliche Playlist braucht eine andere Erlaubnis als eine private. Wir fragen nur nach der passenden.
const scopeFor = (p) => (p?.isPublic ? 'playlist-modify-public' : 'playlist-modify-private');

let loading = null;
export const loadHearts = () => (loading ??= (async () => {
  if (!signedIn() || Date.now() - (S.hearts?.at ?? 0) < FRESH) return;
  const p = await locate();
  if (!p) return keep(null);
  await keep({ list: p.id, isPublic: !!p.isPublic, ...((p.total ?? 0) > MANY ? { ids: S.hearts?.ids ?? [], codes: S.hearts?.codes } : await trackIds(p.id)), n: p.total, at: Date.now() });
})().catch(() => {}).finally(() => { loading = null; }));

const askFirst = (song, scope) => sheet('Songs merken', (close) => [
  h('p', {}, `Das Herz legt Songs in eure Spotify-Playlist „${NAME}“. Gibt es sie noch nicht, legt die App sie an.`),
  h('p', { class: 'dimtext' }, 'Dafür braucht die App einmal eine zusätzliche Erlaubnis von Spotify: Playlists ändern. Sie ändert nur diese eine Playlist. Danach geht es hier an derselben Stelle weiter.'),
  h('div', { class: 'stack' }, button('Erlauben', () => { local.set('pendingHeart', { id: song.id, uri: song.uri }); close(); login([scope]); }, 'main'), button('Lieber nicht', close, 'quiet'))]);

const put = async (song, want) => {
  await loading;
  let p = S.hearts?.list ? S.hearts : null;
  if (!p) { const it = await locate(); if (it) { await keep({ list: it.id, isPublic: !!it.isPublic, ...((it.total ?? 0) > MANY ? { ids: [] } : await trackIds(it.id)), n: it.total, at: Date.now() }); p = S.hearts; } }
  const scope = scopeFor(p);
  if (!allowed(scope)) return 'ask';
  if (!p) { await keep({ list: await createPlaylist(NAME, 'Gemerkt beim Songs-Raten'), isPublic: false, ids: [], at: Date.now() }); p = S.hearts; }
  const there = found(p, song); if (want === !!there) return 'ok';
  try { await (want ? addTo(p.list, song.uri) : removeFrom(p.list, `spotify:track:${there}`)); }
  catch (e) {
    if (e.code === 'missing') { await keep(null); return put(song, want); } // Playlist wurde in Spotify gelöscht
    if (e.code === 'restricted') { const other = !p.isPublic; if (!allowed(scopeFor({ isPublic: other }))) { await keep({ ...p, isPublic: other }); return 'ask'; } }
    throw e;
  }
  await keep({ ...S.hearts, n: heartCount() + (want ? 1 : -1), ids: want ? [...S.hearts.ids, song.id] : S.hearts.ids.filter((x) => x !== there) });
  return 'ok';
};

let line = Promise.resolve();
const setHeart = (song, want) => withLimit(line = line.catch(() => {}).then(() => put(song, want)), 20000, new AppError('timeout'));

export const heart = (song, cls = '') => {
  let on1 = liked(song), waiting = false;
  const b = h('button', { type: 'button', class: `heart ${cls}`, onclick: async () => {
    if (waiting) return;
    waiting = true; on1 = !on1; tick(); draw(); b.classList.add('pop');
    try {
      const r = await setHeart(song, on1);
      if (r === 'ask') { on1 = false; askFirst(song, scopeFor(S.hearts)); } else toast(on1 ? `In „${NAME}“ gemerkt` : `Aus „${NAME}“ entfernt`);
    } catch (e) { on1 = !on1; toast(`${explain(e).title}. Nicht gespeichert.`); }
    waiting = false; draw(); setTimeout(() => b.classList.remove('pop'), 300);
  } }, icon('heart', 28));
  const draw = () => { b.classList.toggle('on', on1); b.setAttribute('aria-pressed', on1); b.setAttribute('aria-label', on1 ? `Aus „${NAME}“ entfernen` : `In „${NAME}“ merken`); };
  draw();
  const off = on('hearts', () => { if (!b.isConnected && b.dataset.seen) return off(); b.dataset.seen = '1'; if (!waiting) { on1 = liked(song); draw(); } });
  return b;
};

// Nach der Erlaubnis zurück in der App: den Song merken, bei dem gefragt wurde.
export const resumeHeart = async (ok) => {
  const song = local.get('pendingHeart'); if (!song) return false;
  local.del('pendingHeart');
  if (!ok) { toast('Ohne Erlaubnis kann das Herz nichts speichern.'); return true; }
  try { toast((await setHeart(song, true)) === 'ok' ? `In „${NAME}“ gemerkt` : 'Spotify hat die Erlaubnis nicht gegeben.'); } catch (e) { toast(`${explain(e).title}. Nicht gespeichert.`); }
  return true;
};
