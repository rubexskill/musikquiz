// Die Runde: hören, raten, aufdecken, Rückblick.
import { decadeName, decadeOf, draw } from './pool.js';
import { diffOf, isOver, keeps, newRound, position, recap, verdict } from './game.js';
import { S, candidates, checkYears, currentSet, findSong, job, markPlayed, on, originOf, pref, saveRound, setPref, yearOf } from './state.js';
import { button, errorCard, h, icon, iconButton, sheet, tick, toast, withLimit } from './ui.js';
import { back, go, here, screen } from './nav.js';
import { AppError } from './errors.js';
import { calm, confetti } from './fx.js';
import { db } from './store.js';
import { dial } from './dial.js';
import { initial, splitTitle } from './text.js';
import { login, signedIn } from './spotify.js';
import * as player from './player.js';
import { yearSheet } from './lists.js';

const LAND = (c) => { try { return new Intl.DisplayNames(['de'], { type: 'region' }).of(c); } catch { return c; } };
const capital = (s) => s.replace(/(^|[\s-])\p{L}/gu, (m) => m.toLocaleUpperCase('de'));
export const decadeClass = (y) => `d${Math.max(1950, Math.min(2020, decadeOf(y)))}`;

export const flame = (n, cls = '') => h('span', { class: `flame ${n ? '' : 'cold'} ${cls}`, 'aria-label': `Serie: ${n}` }, icon('flame', 22), h('b', {}, String(n)));

// ---- Einstieg ----
export const startRound = (unchecked = false) => {
  const set = currentSet();
  const begin = () => { saveRound({ ...newRound(set.id, pref('size'), pref('streak')), unchecked }); go('play'); };
  if (pref('hintSeen')) return begin();
  sheet('Bevor es losgeht', (close) => [
    h('ol', { class: 'steps' },
      h('li', {}, 'Spotify öffnen und irgendeinen Song kurz antippen.'),
      h('li', {}, 'Hierher zurückkommen. Die Musik läuft dann über Spotify.'),
      h('li', {}, h('b', {}, 'Nicht in Spotify schauen:'), ' Dort steht der Titel. Auch Sperrbildschirm, Kontrollzentrum und Dynamic Island verraten ihn.')),
    h('div', { class: 'stack' }, h('a', { class: 'btn quiet', href: 'spotify:' }, 'Spotify öffnen'), button('Verstanden, los', () => { setPref('hintSeen', true); close(); begin(); })),
  ]);
};

// ---- Spielbildschirm ----
screen('play', () => {
  const round = S.round;
  const set = S.sets.find((s) => s.id === round?.setId);
  if (!round || !set) { queueMicrotask(() => go('home', null, { replace: true })); return null; }
  if (!round.cur && (round.done || isOver(round))) { queueMicrotask(() => go('recap', null, { replace: true })); return null; }
  checkYears(set);

  let song = round.cur ? findSong(round.cur.k, round.cur.id) : null;
  let playing = false, busy = false, asleep = false, timer = 0, lastCheck = 0, wake = null;
  const now = new Date().getFullYear();
  const from = Math.min(1950, decadeOf(set.from)), lo = set.from > 1950 ? set.from : from, hi = Math.min(now, set.to);
  const middle = Math.round((Math.max(lo, 1960) + hi) / 2);

  // Bausteine
  const count = h('span', { class: 'count' }), streak = h('span', { class: 'streak' });
  const status = h('p', { class: 'status', role: 'status' });
  const ring = h('span', { class: 'ring', hidden: true });
  const vinyl = h('span', { class: 'vinyl' }, h('i', { class: 'shine' }), h('i', { class: 'label' }));
  const record = h('button', { type: 'button', class: 'face front', 'aria-label': 'Pause', onclick: () => toggle() }, vinyl, ring, h('span', { class: 'paused' }, icon('play', 40)));
  const label = h('div', { class: 'face behind' });
  const flip = h('div', { class: 'flip' }, record, label);
  const stage = h('div', { class: 'stage' }, h('div', { class: 'disc' }, flip), status);
  const notice = h('div', { class: 'notice', hidden: true });
  const tool = (name, text, fn) => h('button', { type: 'button', class: 'tool', onclick: fn }, icon(name, 26), h('span', {}, text));
  const tools = h('div', { class: 'tools' }, tool('again', 'Nochmal hören', () => start(round.cur.from)), tool('later', 'Später im Song', () => later()), tool('skip', 'Überspringen', () => skip()));
  const hints = h('div', { class: 'hints', role: 'group', 'aria-label': 'Hinweise' });
  const number = h('div', { class: 'number', 'aria-hidden': 'true' });
  const wheel = dial({ from: lo, to: hi, value: middle, onInput: (y, touched) => {
    number.textContent = y; number.classList.toggle('faint', !touched);
    if (touched && round.cur && round.phase === 'play' && round.cur.guess !== y) { round.cur.guess = y; saveSoon(); }
  } });
  const ask = h('section', { class: 'panel ask' }, tools, hints, h('div', { class: 'pick' }, number, wheel.el), button('Aufdecken', () => reveal(), 'main'));
  const answer = h('section', { class: 'panel answer' });
  const el = h('div', { class: 'play' },
    h('header', { class: 'bar' }, iconButton('close', 'Runde verlassen', () => leaveSheet()), count, streak),
    stage, notice, h('div', { class: 'panels' }, ask, answer));

  let saving = 0;
  const saveSoon = () => { clearTimeout(saving); saving = setTimeout(() => saveRound(), 120); };

  // ---- Musik ----
  const setPlaying = (on, text = '') => {
    playing = on; el.classList.toggle('playing', on); status.textContent = text;
    record.setAttribute('aria-label', on ? 'Pause' : 'Weiterhören');
  };
  const where = () => { const c = round.cur; return c.pos + (playing ? Date.now() - c.t : 0); };
  const arm = () => {
    clearTimeout(timer); ring.hidden = true;
    const left = (round.cur?.until ?? 0) - Date.now();
    if (!playing || !round.cur?.until || round.phase !== 'play') return;
    if (left <= 0) return timeUp();
    timer = setTimeout(timeUp, left);
    ring.hidden = false; ring.getAnimations?.({ subtree: true }).forEach((a) => a.cancel());
    ring.animate([{ '--p': `${left / (pref('timer') * 10)}%` }, { '--p': '0%' }], { duration: left, fill: 'forwards', easing: `steps(${Math.max(1, Math.round(left / 1000))})` });
  };
  const timeUp = async () => {
    const c = round.cur; if (!c?.until) return;
    c.pos = where(); c.t = Date.now(); c.until = 0; saveRound();
    setPlaying(false, 'Zeit ist um'); ring.hidden = true;
    await player.pause().catch(() => {});
  };
  const start = async (ms) => {
    const c = round.cur, s = song; if (!c || !s) return;
    hideNotice(); setPlaying(true, 'Startet …'); busy = true;
    Object.assign(c, { pos: ms, t: Date.now(), until: 0 }); saveRound();
    try {
      await withLimit(player.play(s, ms), 25000, new AppError('timeout'));
      if (round.cur !== c || here() !== 'play') return;
      Object.assign(c, { until: pref('timer') ? Date.now() + pref('timer') * 1000 : 0 }); saveRound();
      if (playing) { status.textContent = ''; arm(); }
    } catch (e) {
      if (round.cur !== c || here() !== 'play') return;
      setPlaying(false); fail(e);
    } finally { busy = false; }
  };
  const later = () => {
    const c = round.cur, len = song.durationMs || 180000;
    let to = where() + 30000;
    if (to > len - 15000) to = len * 0.08; // am Ende vorne weitermachen
    start(Math.max(0, to));
  };
  const toggle = async () => {
    const c = round.cur; if (!c || busy) return;
    if (playing) {
      c.pos = where(); c.t = Date.now(); clearTimeout(timer); ring.hidden = true; if (c.until) { c.left = c.until - Date.now(); c.until = 0; } saveRound();
      setPlaying(false, 'Pause'); await player.pause().catch(fail);
    } else start(c.pos);
  };

  // ---- Meldungen ----
  const hideNotice = () => { asleep = false; notice.hidden = true; notice.replaceChildren(); el.classList.remove('blocked'); };
  const showNotice = (...kids) => { notice.replaceChildren(...kids); notice.hidden = false; el.classList.add('blocked'); };
  const fail = (e) => {
    if (e.code === 'device') return sleepy();
    showNotice(errorCard(e, { retry: () => start(round.cur?.pos ?? 0), login: () => login(), settings: () => go('settings'), skip: () => skip() }));
  };
  const sleepy = () => { showNotice(h('div', { class: 'errcard', role: 'alert' },
    h('strong', {}, 'Spotify kurz öffnen, dann zurück'),
    h('p', {}, 'Tippt dort kurz einen Song an, damit Spotify wach wird. Danach geht es hier von selbst weiter.'),
    h('div', { class: 'pair' }, h('a', { class: 'btn small', href: 'spotify:' }, 'Spotify öffnen'), button('Nochmal versuchen', () => start(round.cur.pos), 'small quiet')))); asleep = true; };

  // ---- Ablauf ----
  const nextSong = () => {
    round.cur = null; song = null;
    const c = candidates(set, { unchecked: round.unchecked });
    let pool = c.fresh;
    if (!pool.length && c.open && !round.unchecked) return waitForYears();
    if (!pool.length && !c.fits.length) return nothing();
    if (!pool.length) {
      const last = new Set(set.played.slice(-Math.min(5, c.fits.length - 1)));
      set.played = [...last]; pool = c.fits.filter((e) => !last.has(e.k));
      toast('Alle Songs waren dran. Ab jetzt wird neu gemischt.');
    }
    const pick = draw(pool, { balance: set.balance / 100, recent: round.items.slice(-3).map((i) => decadeOf(i.year)) });
    markPlayed(set, pick.k);
    song = pick.song;
    const len = song.durationMs || 180000;
    const at = pref('start') === 'random' ? Math.round(len * (0.15 + Math.random() * 0.45)) : 0;
    round.cur = { k: song.k, id: song.id, guess: null, hints: {}, artist: false, title: false, from: at, pos: at, t: Date.now(), until: 0 };
    round.phase = 'play'; saveRound(); paint(); start(at);
  };
  let waiting = null;
  const waitForYears = () => {
    round.cur = null; saveRound(); setPlaying(false); el.classList.add('waiting');
    const bar = h('progress', { max: 1, value: 0 }), text = h('p', {}, 'Die ersten Erscheinungsjahre werden geprüft. Das dauert nur ein paar Sekunden.');
    const draw1 = () => {
      const c = candidates(set);
      if (c.fresh.length) { waiting?.(); waiting = null; el.classList.remove('waiting'); hideNotice(); return nextSong(); }
      if (!c.open) { waiting?.(); waiting = null; el.classList.remove('waiting'); return nextSong(); }
      bar.max = job.total || 1; bar.value = job.done;
      if (job.status === 'waiting') text.textContent = 'MusicBrainz ist gerade nicht erreichbar. Es wird weiter versucht. Ihr könnt auch sofort mit den Jahren von Spotify spielen.';
    };
    const slow = setTimeout(() => { if (waiting) text.textContent = 'MusicBrainz ist gerade langsam. Wartet kurz oder spielt mit den Jahren von Spotify.'; }, 12000);
    const off = on('years', draw1); waiting = () => { off(); clearTimeout(slow); };
    showNotice(h('div', { class: 'errcard' }, h('strong', {}, 'Einen Moment'), text, bar, h('div', { class: 'pair' },
      button('Mit Spotify-Jahren spielen', () => { waiting?.(); waiting = null; round.unchecked = true; el.classList.remove('waiting'); hideNotice(); nextSong(); }, 'small quiet'),
      button('Zurück', () => back(), 'small quiet'))));
    count.textContent = '';
    draw1();
  };
  const nothing = () => showNotice(h('div', { class: 'errcard' }, h('strong', {}, 'Kein Song passt'), h('p', {}, `Im Zeitraum ${set.from}–${set.to} gibt es in „${set.name}“ keine Songs.`), button('Set anpassen', () => go('set', set.id), 'small')));

  const remember = (skipped) => {
    const c = round.cur;
    db.put('history', { at: c.log ??= Date.now(), k: c.k, id: c.id, title: song.title, artists: song.artists, img: song.img, url: song.url, year: yearOf(song).year, guess: skipped ? null : c.guess, skipped, set: set.name });
  };
  const skip = () => {
    if (!song) return;
    toast(`Übersprungen: ${splitTitle(song.title).base} – ${song.artists[0]}`);
    remember(true);
    round.items.push({ k: song.k, id: song.id, year: yearOf(song).year, skipped: true });
    nextSong();
  };
  const reveal = () => {
    if (!song || round.phase !== 'play') return;
    round.phase = 'reveal'; round.cur.guess = wheel.value; round.cur.until = 0;
    clearTimeout(timer); ring.hidden = true; hideNotice(); saveRound(); remember(false); paint();
    if (diffOf(round.cur.guess, yearOf(song).year) === 0) setTimeout(() => { if (round.phase === 'reveal') { tick(); confetti(stage, ['var(--dec)', 'var(--lamp)', '#fff']); } }, calm() ? 0 : 480);
  };
  const next = () => {
    const c = round.cur; if (!c || round.phase !== 'reveal') return;
    const item = { k: c.k, id: c.id, guess: c.guess, year: yearOf(song).year, artist: c.artist, title: c.title };
    const n = keeps(item) ? pref('streak') + 1 : 0;
    setPref('streak', n); if (n > pref('best')) setPref('best', n);
    round.longest = Math.max(round.longest, n); round.items.push(item); round.cur = null;
    if (isOver(round)) return finish();
    nextSong();
  };
  const finish = () => { round.cur = null; round.done = true; saveRound(); player.finish(); go('recap', null, { replace: true }); };
  const leaveSheet = () => sheet('Runde', (close) => h('div', { class: 'stack' },
    button('Weiterspielen', close), button('Pause machen, Stand bleibt', () => { close(); player.pause().catch(() => {}); go('home', null, { replace: true }); }, 'quiet'),
    round.items.some((i) => !i.skipped) || round.phase === 'reveal'
      ? button('Runde beenden und zurückblicken', () => { close(); if (round.phase === 'reveal') { round.size = position(round); next(); } else finish(); }, 'quiet')
      : button('Runde abbrechen', () => { close(); player.finish(); saveRound(null); go('home', null, { replace: true }); }, 'quiet')));

  // ---- Zeichnen ----
  const paintStreak = () => {
    const c = round.cur, before = pref('streak');
    const ok = round.phase === 'reveal' && c && keeps({ ...c, year: yearOf(song).year });
    // Noch nicht gerettet? Dann bleibt die Zahl stehen, aber die Flamme ist aus, bis ihr „gewusst“ tippt oder weitergeht.
    streak.replaceChildren(flame(ok ? before + 1 : before, ok ? 'up' : round.phase === 'reveal' ? 'cold' : ''));
  };
  const paintHints = () => {
    const c = round.cur, y = yearOf(song), chip = (key, text, get) => {
      const open = c.hints[key];
      return h('button', { type: 'button', class: `chip ${open ? 'open' : ''} ${open?.length > 8 ? 'wide' : ''}`, 'aria-label': open ? `${text}: ${open}` : `Hinweis: ${text}`, onclick: async (e) => {
        if (c.hints[key]) return;
        const b = e.currentTarget; b.classList.add('load');
        let v; try { v = await get(); } catch { v = null; }
        c.hints[key] = v || 'unbekannt'; saveRound(); tick();
        if (round.cur === c && round.phase === 'play') paintHints();
      } }, h('span', {}, text), open && h('b', {}, open));
    };
    hints.replaceChildren(h('span', { class: 'bulb', 'aria-hidden': 'true' }, icon('bulb', 20)),
      chip('decade', 'Jahrzehnt', () => decadeName(decadeOf(yearOf(song).year))),
      chip('artist', 'Künstler', () => `${initial(song.artists[0], true)} …`), chip('title', 'Titel', () => `${initial(splitTitle(song.title).base)} …`),
      y.mbid && chip('origin', 'Herkunft', () => withLimit(originOf(song), 12000, new AppError('timeout')).then((o) => [o?.genres?.[0] && capital(o.genres[0]), o?.country && LAND(o.country)].filter(Boolean).join(', '))));
  };
  const knew = (key, what) => {
    const c = round.cur;
    // Ein echter Schalter liegt unsichtbar über dem Knopf: So gibt iOS beim Antippen spürbares Feedback.
    const text = h('b', {}), box = h('input', { type: 'checkbox', switch: true, role: 'switch', 'aria-label': `${what} gewusst`, onchange: () => { c[key] = box.checked; saveRound(); mark(); paintStreak(); } });
    const el1 = h('label', { class: 'knew' }, h('span', {}, what), text, box);
    const mark = () => { el1.classList.toggle('yes', c[key]); text.textContent = c[key] ? 'gewusst' : 'nicht gewusst'; };
    box.checked = c[key]; mark();
    return el1;
  };
  const paintAnswer = () => {
    const c = round.cur, y = yearOf(song), d = diffOf(c.guess, y.year), { base, extra } = splitTitle(song.title);
    el.classList.remove(...[...el.classList].filter((x) => /^d\d{4}$/.test(x))); el.classList.add(decadeClass(y.year));
    label.replaceChildren(
      h('div', { class: 'year' }, String(y.year)), h('div', { class: `verdict ${d === 0 ? 'exact' : ''}` }, verdict(d)),
      h('div', { class: 'tip' }, c.guess != null && d !== 0 ? `Euer Tipp: ${c.guess}` : ' '));
    const fix = () => yearSheet(song, () => { paintAnswer(); paintStreak(); });
    const note = y.flag === 'unsicher' ? h('button', { type: 'button', class: 'fix warn', onclick: fix }, icon('pen', 18), 'Jahr unsicher, stimmt es?')
      : h('button', { type: 'button', class: 'fix', onclick: fix }, icon('pen', 18), y.flag === 'abweichend' ? `Spotify zeigt ${song.shownYear}` : 'Jahr ändern');
    answer.replaceChildren(
      h('div', { class: 'song' }, song.img ? h('img', { src: song.img, alt: '', width: 640, height: 640, decoding: 'async' }) : h('span', { class: 'nocover' }, icon('flame', 0)),
        h('div', { class: 'names' }, h('h1', { class: base.length > 34 ? 'long' : '' }, base), h('p', {}, song.artists.join(', ')), extra && h('small', {}, extra))),
      h('div', { class: 'links' }, note, h('a', { class: 'fix', href: song.url, target: '_blank', rel: 'noopener' }, 'In Spotify', icon('out', 16))),
      h('div', { class: 'knows' }, knew('artist', 'Künstler'), knew('title', 'Titel')),
      button(isLast() ? 'Zum Rückblick' : 'Weiter', () => next(), 'main'));
  };
  const isLast = () => round.size > 0 && round.items.filter((i) => !i.skipped).length + 1 >= round.size;
  const paint = () => {
    const c = round.cur, open = round.phase === 'reveal';
    count.textContent = round.size ? `${position(round)} von ${round.size}` : `Song ${position(round)}`;
    el.classList.toggle('open', open);
    ask.inert = open; answer.inert = !open; record.inert = open; label.setAttribute('aria-hidden', !open);
    if (open) { status.textContent = ''; paintAnswer(); }
    else { wheel.set(c.guess ?? middle, c.guess != null); paintHints(); if (!el.isConnected) answer.replaceChildren(); else setTimeout(() => { if (round.phase === 'play') answer.replaceChildren(); }, 400); }
    paintStreak();
  };

  // ---- Zurück aus einer anderen App ----
  let looking = false;
  const awake = async () => {
    if (document.visibilityState !== 'visible') return;
    keepScreenOn();
    const c = round.cur; if (!c || busy) return;
    if (asleep) {
      // Spotify braucht nach dem Öffnen einen Moment, bis es sich meldet: ein paar Mal leise nachsehen.
      if (looking) return; looking = true;
      for (let i = 0; i < 6 && asleep && here() === 'play' && document.visibilityState === 'visible'; i++) {
        if (await player.ready()) { looking = false; if (asleep && round.cur === c) start(c.pos); return; }
        await new Promise((r) => setTimeout(r, 1200));
      }
      looking = false; return;
    }
    if (c.until && Date.now() >= c.until) return timeUp();
    if (round.phase !== 'play' || Date.now() - lastCheck < 4000 || !signedIn()) return;
    lastCheck = Date.now();
    const s = await player.state().catch(() => undefined);
    if (s === undefined || round.cur !== c || busy) return;
    if (!s?.is_playing) { if (playing) { c.pos = s?.progress_ms ?? where(); c.t = Date.now(); saveRound(); setPlaying(false, 'Pause'); } }
    else if (s.item && s.item.id !== c.id && s.item.name !== song.title) setPlaying(false, 'In Spotify läuft gerade etwas anderes');
    else { c.pos = s.progress_ms ?? where(); c.t = Date.now(); saveRound(); if (!playing) setPlaying(true); arm(); }
  };
  const keepScreenOn = async () => { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* Stromsparmodus */ } };
  document.addEventListener('visibilitychange', awake); addEventListener('pageshow', awake);
  const offYears = on('years', () => { if (round.cur && song && round.phase === 'play' && !ask.querySelector('.chip.load')) paintHints(); });

  if (!round.cur || !song) queueMicrotask(nextSong);
  else { paint(); setPlaying(false); queueMicrotask(awake); }
  keepScreenOn();
  el.leave = () => {
    document.removeEventListener('visibilitychange', awake); removeEventListener('pageshow', awake);
    clearTimeout(timer); clearTimeout(saving); offYears(); waiting?.(); wheel.stop(); wake?.release?.().catch(() => {});
    if (S.round === round) saveRound();
  };
  return el;
});

// ---- Rückblick ----
screen('recap', () => {
  const round = S.round;
  if (!round) { queueMicrotask(() => go('home', null, { replace: true })); return null; }
  const r = recap(round), song = (i) => findSong(i.k, i.id);
  const line = (big, text) => h('div', { class: 'fact' }, h('b', {}, big), h('span', {}, text));
  const far = r.far && song(r.far);
  const done = () => { saveRound(null); };
  return h('div', { class: 'page recap' },
    h('header', { class: 'bar' }, h('span'), h('span', { class: 'count' }, 'Rückblick'), h('span')),
    h('div', { class: 'scroll' },
      h('div', { class: 'facts' },
        h('div', { class: 'fact big' }, h('b', {}, icon('flame', 40), String(r.longest)), h('span', {}, r.longest === pref('best') && r.longest > 1 ? 'Längste Serie, euer Bestwert' : 'Längste Serie')),
        line(r.rated ? `${r.near} von ${r.rated}` : '–', 'Jahr fast richtig'), line(String(r.exact), 'Genau getroffen')),
      far && h('section', { class: 'far' }, h('h2', {}, 'Am weitesten daneben'), h('div', { class: 'row' }, far.img && h('img', { src: far.img, alt: '', loading: 'lazy' }), h('div', {}, h('b', {}, splitTitle(far.title).base), h('span', {}, far.artists[0])), h('div', { class: 'gap' }, h('b', {}, String(r.far.year)), h('span', {}, `Tipp ${r.far.guess}`)))),
      h('section', {}, h('h2', {}, r.songs === 1 ? '1 Song' : `${r.songs} Songs`), h('ul', { class: 'list' }, round.items.map((i) => { const s = song(i); return s && h('li', { class: i.skipped ? 'dim' : '' }, h('a', { href: s.url, target: '_blank', rel: 'noopener', class: 'row' }, h('b', { class: `yr ${decadeClass(i.year)}` }, String(i.year)), h('div', {}, h('b', {}, splitTitle(s.title).base), h('span', {}, s.artists[0])), h('span', { class: 'tail' }, i.skipped ? 'übersprungen' : diffOf(i.guess, i.year) === 0 ? 'Genau!' : i.guess ? `Tipp ${i.guess}` : ''))); })))),
    h('footer', { class: 'foot' }, button('Noch eine Runde', () => { done(); startRound(); }, 'main'), button('Zur Startseite', () => { done(); go('home', null, { replace: true }); }, 'quiet')));
});
