// Die Runde: hören, raten, aufdecken, einordnen, Rückblick. Zwei Modi: „Jahr raten“ und „Titel & Künstler“.
import { countDecades, decadeName, decadeOf, draw } from './pool.js';
import { asks, choices, diffOf, isOver, keeps, newRound, position, recap, verdict } from './game.js';
import { stopwatch, span, one } from './stats.js';
import { S, addRound, aim, bestOf, candidates, checkYears, comesFrom, dropRound, evenOf, findSong, freeStreak, homesNow, isJobOf, job, lastYear, logRound, markPlayed, on, openHits, originOf, pref, progressOf, roundName, saveRound, selFrom, selName, setPref, setStreak, sources, songsOf, startOver, streakOf, yearNow, yearOf } from './state.js';
import { button, confirmSheet, errorCard, h, icon, iconButton, put, sheet, tick, toast, withLimit } from './ui.js';
import { back, cameFrom, go, here, screen } from './nav.js';
import { AppError } from './errors.js';
import { calm, confetti } from './fx.js';
import { db } from './store.js';
import { dial } from './dial.js';
import { clue, clueText, splitTitle } from './text.js';
import { login, signedIn } from './spotify.js';
import { createDeck } from './deck.js';
import { card, decadeClass } from './card.js';
import { cardLine } from './line.js';
import { cover, fromLine, songSheet, yearSheet } from './detail.js';
import { heart, loadHearts } from './heart.js';
import { lyricsView } from './lyrics.js';
import { drawPicture, savePicture } from './picture.js';
import * as player from './player.js';
import { findHits, hunt } from './hunt.js';
import { packId } from './hits.js';
import { local } from './store.js';

const LAND = (c) => { try { return new Intl.DisplayNames(['de'], { type: 'region' }).of(c); } catch { return c; } };
const capital = (s) => s.replace(/(^|[\s-])\p{L}/gu, (m) => m.toLocaleUpperCase('de'));
const WHAT = { title: 'Titel', artist: 'Künstler' };
export const flame = (n, cls = '') => h('span', { class: `flame ${n ? '' : 'cold'} ${cls}`, 'aria-label': `Serie: ${n}` }, icon('flame', 22), h('b', {}, String(n)));

// ---- Einstieg ----
export const startRound = () => {
  const mode = pref('mode'), sel = { ...S.sel, name: selName() };
  const begin = () => {
    if (!addRound(newRound({ mode, ask: pref('ask'), how: pref('how'), sel, size: pref('size'), streak: streakOf(mode) }))) return toast('Der Speicher ist voll. Beendet oder löscht zuerst eine offene Runde.');
    go('play');
  };
  if (pref('hintSeen')) return begin();
  sheet('Bevor es losgeht', (close) => [
    h('ol', { class: 'steps' },
      h('li', {}, 'Spotify öffnen und irgendeinen Song kurz antippen. Wer über AirPlay hört, wählt dort den Lautsprecher.'),
      h('li', {}, 'Hierher zurückkommen. Die Musik läuft dann über Spotify.'),
      h('li', {}, h('b', {}, 'Nicht in Spotify schauen:'), ' Dort steht der Titel. Auch Sperrbildschirm und Kontrollzentrum verraten ihn.')),
    h('div', { class: 'stack' }, h('a', { class: 'btn quiet', href: 'spotify:' }, 'Spotify öffnen'), button('Verstanden, los', () => { setPref('hintSeen', true); close(); begin(); })),
  ]);
};

// Aufwärmen: Beim ersten Mal muss der Browser Schriftgrößen, Karte, Jahresrad und Leiste erst berechnen. Das hakte in der ersten
// Runde. Darum wird alles einmal unsichtbar auf der Startseite gezeichnet, solange dort nichts passiert.
let warmed = false;
export const warmUp = async () => {
  if (warmed || here() !== 'home') return; warmed = true;
  await document.fonts?.ready; if (here() !== 'home') { warmed = false; return; }
  const song = { id: 'warm', title: 'Ein Lied Äöü (Live)', artists: ['Künstler & Freunde'], img: '', k: '' };
  const wheel = dial({ from: 1950, to: new Date().getFullYear(), value: 1985, onInput: () => {} }), deck = createDeck({}), line = cardLine();
  const face = (kind) => h('div', { class: 'stage' }, h('div', { class: 'disc' }, h('div', { class: 'flip' }, h('div', { class: 'face front' }, h('span', { class: 'vinyl' }, h('i', { class: 'shine' }), h('i', { class: 'label' }))), h('div', { class: 'face behind' }, card(song, 1985, { kind })))));
  const shell = (cls, ...kids) => h('div', { class: `screen play ${cls}` }, h('header', { class: 'bar' }, iconButton('close', ''), h('span', { class: 'count' }, '1234567890 von 10'), flame(3)), kids);
  const ask = h('section', { class: 'panel ask' }, h('div', { class: 'hints' }, ['Jahrzehnt', 'Künstler', 'Titel', 'Herkunft'].map((x) => h('button', { class: 'chip' }, x))), h('div', { class: 'pick' }, h('div', { class: 'number' }, '1234567890'), wheel.el), button('Aufdecken', null, 'main'));
  const answer = h('section', { class: 'panel answer' }, h('div', { class: 'verdict' }, h('b', {}, 'Genau! 12 Jahre daneben'), h('span', {}, 'Euer Tipp: 1234567890')), h('div', { class: 'song' }, h('div', { class: 'names' }, h('h1', {}, song.title), h('p', {}, song.artists[0])), h('button', { class: 'heart' }, icon('heart', 26))),
    h('div', { class: 'links' }, h('button', { class: 'fix' }, icon('pen', 18), 'Jahr ändern')), h('div', { class: 'knows' }, ['Künstler', 'Titel'].map((x) => h('label', { class: 'knew' }, h('span', {}, x), h('b', {}, 'nicht gewusst')))), button('Weiter', null, 'main'));
  const box = h('div', { class: 'warm', 'aria-hidden': 'true', inert: true }, shell('m-year', face('year'), deck.el, h('div', { class: 'panels' }, ask)), shell('m-year open', line.el, face('year'), h('div', { class: 'panels' }, answer)));
  document.body.append(box); addEventListener('bildschirm', () => box.remove(), { once: true }); // geht es schon los, ist sofort Schluss damit
  wheel.set(1985); line.set([{ id: 'w1', song, year: 1965 }, { id: 'w2', song, year: 1995 }]);
  const frame = () => new Promise((ok) => { requestAnimationFrame(ok); setTimeout(ok, 300); });
  for (let i = 0; i < 3 && box.isConnected; i++) await frame();
  box.remove(); wheel.stop(); deck.end(); line.stop();
};

// Karten der Runde für die Schnur
const cardsOf = (round) => round.items.filter((i) => !i.skipped).map((i) => ({ id: i.id, item: i, song: findSong(i.k, i.id) })).filter((x) => x.song).map((x) => ({ ...x, year: yearOf(x.song).year }));
const resultOf = (i, year) => (i.guess == null ? '' : `${verdict(diffOf(i.guess, year))}${i.guess === year ? '' : `, Tipp ${i.guess}`}`);

// Aus dem aufgedeckten Song wird ein Eintrag der Runde. Hält er die Serie, zählt sie eins weiter.
const itemOf = (c, song) => ({ k: c.k, id: c.id, guess: c.guess, year: yearOf(song).year, artist: c.artist, title: c.title, from: c.from, ...(c.in && { in: c.in }) });
const streakWith = (round, item) => (keeps(item) ? (round.streak ?? 0) + 1 : 0);
const openSong = (round) => (round.phase === 'reveal' && round.cur ? findSong(round.cur.k, round.cur.id) : null);
// Die Runde bis jetzt, für den Zwischenstand. Ein schon aufgedeckter Song gehört dazu, ein noch geratener nie. Die Runde selbst bleibt unberührt.
const soFar = (round) => { const song = openSong(round); if (!song) return round; const item = itemOf(round.cur, song); return { ...round, items: [...round.items, item], longest: Math.max(round.longest, streakWith(round, item)) }; };
export const played = (round) => round.items.some((i) => !i.skipped) || round.phase === 'reveal';
// Runde beenden: auf dem Spielbildschirm und auf der Startseite. Danach gibt es kein Weiterspielen, deshalb wird einmal gefragt.
export const askEnd = () => confirmSheet('Runde beenden?', 'Danach seht ihr den endgültigen Rückblick. Weiterspielen geht dann nicht mehr. Nur kurz nachsehen könnt ihr mit „Zwischenstand“.', 'Beenden und zurückblicken', () => {
  const round = S.round, c = round?.cur, song = round && openSong(round); if (!round || round.done) return;
  if (song) {
    const item = itemOf(c, song), n = streakWith(round, item); setStreak(round, n); round.longest = Math.max(round.longest, n); round.items.push(item);
    db.get('history', c.log).then((e) => e && db.put('history', { ...e, year: item.year, knows: Object.fromEntries(asks(round).map((w) => [w, !!c[w]])) })).catch(() => {});
  }
  round.cur = null; round.done = true; freeStreak(round); saveRound(); logRound(round); if (here() === 'play') player.finish(); go('recap', null, { replace: true });
});

// ---- Spielbildschirm ----
let goOn = false; // lief die Musik, als ihr „Auswahl anpassen“ oder „Zwischenstand“ getippt habt? Dann geht sie danach von selbst weiter.
screen('play', () => {
  aim(false); const round = S.round, sel = round?.sel;
  if (!round || !sel || (!songsOf(sel).length && !openHits(sel).length)) {
    // Die Playlists dieser Runde wurden entfernt: Die Runde bleibt, und ihr wählt eine andere aus.
    const lost = round && !round.done && sel; if (lost) toast('Die Playlist dieser Runde gibt es nicht mehr. Wählt eine andere.');
    queueMicrotask(() => go(round?.done ? 'recap' : lost ? 'library' : 'home', lost ? 'round' : null, { replace: true })); return null;
  }
  if (!round.cur && (round.done || isOver(round))) { queueMicrotask(() => go('recap', null, { replace: true })); return null; }
  const years = round.mode !== 'title', wanted = asks(round), choose = !years && round.how === 'choice', sings = years && pref('yearLyrics');
  checkYears(sel); loadHearts(); findHits(); round.seen = Date.now(); local.set('inplay', round.at);

  let song = round.cur ? findSong(round.cur.k, round.cur.id) : null;
  let asleep = false, looking = false, scout = 0, misses = 0, timer = 0, lastCheck = 0, wake = null, hang = 0, ready1 = 0, settling = 0, since = 0;
  const now = new Date().getFullYear(), homes = [...sel.lists, ...(sel.hits ?? []).map(packId)]; let counting = 0;
  const watch = stopwatch((ms) => { round.ms = (round.ms ?? 0) + ms; });
  const alive = () => watch.touch(), beat = setInterval(() => { watch.tick(); saveSoon(); }, 10000); document.addEventListener('pointerdown', alive, true);

  // Bausteine
  const count = h('span', { class: 'count' }), share = h('small', { class: 'pct' }), streak = h('span', { class: 'streak' });
  const status = h('p', { class: 'status', role: 'status' }), ring = h('span', { class: 'ring', hidden: true });
  const vinyl = h('span', { class: 'vinyl' }, h('i', { class: 'shine' }), h('i', { class: 'label' }));
  const record = h('button', { type: 'button', class: 'face front', 'aria-label': 'Musik anhalten oder weiterspielen', onclick: () => deck.toggle() }, vinyl, ring);
  const big = h('div', { class: 'face behind' });
  const disc = h('div', { class: 'disc' }, h('div', { class: 'flip' }, record, big));
  const stage = h('div', { class: 'stage' }, disc, status);
  const notice = h('div', { class: 'notice', hidden: true });
  const hints = h('div', { class: 'hints', role: 'group', 'aria-label': 'Hinweise' }), clues = h('div', { class: 'clues' });
  const number = h('div', { class: 'number', 'aria-hidden': 'true' });
  // Das Jahresrad zeigt den Zeitraum, aus dem der Song gezogen wurde. Ändert ihr ihn mitten in der Runde, gibt es beim nächsten Song ein neues.
  let wheel = null, middle = 0, wheelOf = '';
  const setWheel = () => {
    if (!years) return; const [a, b] = round.cur?.span ?? [sel.from, sel.to], key = `${a}-${b}`; if (key === wheelOf) return; wheelOf = key;
    const end = Math.min(now, lastYear({ to: b })), lo = a > 1950 ? a : Math.min(1950, decadeOf(a) || 1950), from = Math.max(1950, lo), old = wheel;
    middle = Math.round((Math.max(from, 1960) + end) / 2);
    wheel = dial({ from: lo < 1950 ? lo : from, to: end, value: middle, onInput: (y, touched) => {
      number.textContent = y; number.classList.toggle('faint', !touched);
      if (touched && round.cur && round.phase === 'play' && round.cur.guess !== y) { round.cur.guess = y; saveSoon(); }
    } });
    if (old) { old.stop(); old.el.replaceWith(wheel.el); }
  };
  setWheel();
  const question = h('div', { class: 'question' });
  const ask = h('section', { class: 'panel ask' }, hints, clues, years ? h('div', { class: 'pick' }, number, wheel.el) : question, !choose && button('Aufdecken', () => reveal(), 'main'));
  const answer = h('section', { class: 'panel answer' });
  const deck = createDeck({ isMain: true, save: () => saveSoon(), onSkip: () => (round.phase === 'reveal' ? next() : skip()), onFail: (e) => fail(e), onHeard: () => { misses = 0; }, onState: (on1, text, fresh) => {
    el.classList.toggle('playing', on1); said = text; say(); lyrics?.follow();
    const c = round.cur;
    if (c && round.phase === 'play' && pref('timer')) {
      if (!on1 && text === 'Pause' && c.until) { c.left = Math.max(1000, c.until - Date.now()); c.until = 0; }
      else if (on1 && (fresh || (!text && !c.until && c.left))) { c.until = Date.now() + (c.left ?? pref('timer') * 1000); c.left = null; saveSoon(); }
    }
    arm();
  } });
  const line = years ? cardLine({ onTap: (it) => openCard(it), onLost: () => settle(false), snug: sings }) : null;
  // Bei „Jahr raten“ stehen die Lyrics unter der Schnur, auf dem iPad an der Stelle der Platte. Gibt es keinen Text, bleibt dort
  // die Platte, und die Zeile darunter sagt es leise.
  const QUIET = { load: 'Lyrics werden geladen …', none: 'Keine Lyrics gefunden', instrumental: 'Instrumental, hier singt niemand' };
  let said = '', quiet = ''; const say = () => { status.textContent = said || (el.classList.contains('hung') ? quiet : ''); };
  const lyrics = !years || sings ? lyricsView({ where: () => deck.where(), isPlaying: () => deck.playing, seek: (ms) => { deck.seekTo(ms); if (!deck.playing) deck.toggle(); },
    onKind: (kind) => { if (!sings) return; quiet = QUIET[kind] ?? ''; el.classList.toggle('words', !!kind && !QUIET[kind]); say(); } }) : null;
  const el = h('div', { class: `play ${years ? 'm-year' : 'm-title'} ${choose ? 'choose' : ''} ${sings ? 'sing' : ''}` },
    h('header', { class: 'bar' }, iconButton('close', 'Runde verlassen', () => leaveSheet()), h('div', { class: 'counts' }, count, share), streak),
    line?.el, stage, lyrics?.el, deck.el, notice, h('div', { class: 'panels' }, ask, answer));

  let saving = 0;
  const saveSoon = () => { clearTimeout(saving); saving = setTimeout(() => { if (S.round === round) saveRound(); }, 120); };

  // ---- Zeitlimit ----
  function arm() {
    clearTimeout(timer); ring.hidden = true;
    const c = round.cur; if (!c?.until || round.phase !== 'play') return;
    if (!deck.playing) return;
    const left = c.until - Date.now(); if (left <= 0) return timeUp();
    timer = setTimeout(timeUp, left);
    ring.hidden = false; ring.getAnimations?.({ subtree: true }).forEach((a) => a.cancel());
    ring.animate([{ '--p': `${left / (pref('timer') * 10)}%` }, { '--p': '0%' }], { duration: left, fill: 'forwards', easing: `steps(${Math.max(1, Math.round(left / 1000))})` });
  }
  const timeUp = async () => {
    const c = round.cur; if (!c?.until) return;
    c.until = 0; c.left = null; await deck.stop('Zeit ist um').catch(() => {});
  };

  // ---- Meldungen ----
  let cut = false;
  const hideNotice = () => { asleep = cut = false; notice.hidden = true; notice.replaceChildren(); el.classList.remove('blocked'); };
  const showNotice = (...kids) => { put(notice, kids); notice.hidden = false; el.classList.add('blocked'); };
  const start = (ms) => { hideNotice(); return deck.begin(ms); };
  const fail = (e) => {
    if (e.code === 'song' && ++misses < 4) return pass();
    if (['device', 'gone', 'restricted'].includes(e.code) || (e.code === 'song' && !e.sure)) return sleepy(e.code === 'song' ? new AppError('device') : e);
    cut = e.code === 'offline';
    showNotice(errorCard(e, { retry: () => start(deck.where()), login: () => login(), settings: () => go('settings'), skip: () => skip() }));
  };
  // Kam die Meldung wegen fehlendem Internet, geht es weiter, sobald es zurück ist.
  const online = () => { if (cut && round.cur && !notice.hidden) start(deck.where()); else deck.check(); }; addEventListener('online', online);
  const sleepy = (e) => {
    const known = e.code !== 'device', card1 = errorCard(e, {}), text = known ? [...card1.querySelectorAll('strong, p')] : [h('strong', {}, 'Spotify kurz öffnen, dann zurück'), h('p', {}, 'Tippt dort kurz einen Song an, damit Spotify wach wird. Danach geht es hier von selbst weiter.')];
    showNotice(h('div', { class: 'errcard', role: 'alert' }, text, h('div', { class: 'pair' }, h('a', { class: 'btn small', href: 'spotify:' }, 'Spotify öffnen'),
      e.code === 'gone' ? button(`Auf ${player.thisDevice().replace('dieses', 'diesem')} spielen`, () => { player.forget(); start(deck.where()); }, 'small quiet') : button('Nochmal versuchen', () => start(deck.where()), 'small quiet'))));
    asleep = true; clearTimeout(scout);
    // Neben Spotify geöffnet (Split View) oder auf einem anderen Gerät gestartet: Dann wechselt niemand die App, also selbst nachsehen.
    if (e.none) { let n = 0; const look = async () => { if (!asleep || ++n > 24) return; if (!looking && document.visibilityState === 'visible' && await player.ready()) { if (asleep && round.cur) start(deck.where()); return; } scout = setTimeout(look, 2500); }; scout = setTimeout(look, 2500); }
  };

  // ---- Ablauf ----
  // Was in dieser Runde schon lief, kommt nicht wieder, auch wenn ihr die Playlists ändert. Dieselbe Aufnahme kann in einer anderen
  // Playlist anders heißen, deshalb zählen auch Nummer und ISRC. Erst wenn wirklich alles dran war, beginnt es von vorn.
  const options = () => {
    const c = candidates(sel, { unchecked: round.unchecked || !years, mode: round.mode }), seen = new Set(round.items.flatMap((i) => [i.k, i.id, S.tracks.get(i.id)?.isrc].filter(Boolean)));
    const unseen = (e) => ![e.k, e.song.id, e.song.isrc].some((x) => seen.has(x)), isNew = c.fits.some(unseen) ? unseen : () => true;
    return { ...c, isNew, coming: ['running', 'waiting'].includes(hunt.status) ? openHits(sel).length : 0, fresh: c.fresh.filter(isNew) };
  };
  const nextSong = () => {
    round.cur = null; song = null; clearTimeout(hang); clearTimeout(ready1); line?.calmDown(); lyrics?.clear();
    if (el.classList.contains('hung')) { el.classList.add('rest'); void disc.offsetWidth; } // sonst dreht sich die alte Karte sichtbar zurück
    el.classList.remove('hung', 'flown', 'rest', 'open'); deck.load(null);
    const c = options(); let pool = c.fresh;
    if (!pool.length && ((c.open && !round.unchecked && years) || c.coming)) return waitForSongs();
    if (!c.fits.length) return nothing();
    if (!pool.length) { const all = startOver(round.mode, c.fits), news = all.filter(c.isNew); pool = news.length ? news : all; toast(news.length ? 'Alle Songs waren schon einmal dran. Ab jetzt wird neu gemischt.' : 'Alle Songs dieser Runde waren dran. Ab jetzt wird neu gemischt.'); }
    const pick = draw(pool, { even: evenOf(sel) / 100, balance: sel.balance / 100, share: sources(sel).share, recent: round.items.slice(-3).map((i) => decadeOf(i.year)) });
    markPlayed(round.mode, pick.k);
    song = pick.song;
    const len = song.durationMs || 180000, at = pref('start') === 'random' ? Math.round(len * (0.15 + Math.random() * 0.45)) : 0;
    round.cur = { k: song.k, id: song.id, in: homesNow(song), span: [sel.from, sel.to], guess: null, hints: {}, artist: false, title: false, from: at, pos: at, t: Date.now(), until: 0 };
    if (choose) {
      const all = songsOf(sel).filter((s) => !S.excluded.has(s.k)).map((s) => ({ song: s, year: yearOf(s).year }));
      // Falsche Antworten kommen aus derselben Playlist wie der Song. Reicht das nicht, aus der ganzen Auswahl.
      const near = all.filter((o) => o.song.in?.some((x) => song.in?.includes(x)));
      round.cur.options = Object.fromEntries(wanted.map((w) => { const a = choices(song, pick.year, near, w); return [w, a.length === 4 ? a : choices(song, pick.year, all, w)]; }));
      round.cur.said = {};
    }
    since = Date.now(); round.phase = 'play'; watch.touch(); saveRound(); setWheel(); deck.load(song, round.cur); paint(); start(at); checkThis();
  };
  // Ohne Jahr geht es sofort los. Damit Farbe und Jahrzehnt trotzdem stimmen, wird dieser Song zuerst geprüft.
  const checkThis = () => {
    if (song.img) { const pre = new Image(); pre.src = song.img; pre.decode?.().catch(() => {}); } // Cover vorladen, damit es beim Aufdecken sofort da ist
    if (!years && !yearOf(song).known) yearNow(song).catch(() => {});
  };
  const recolor = () => { const now = decadeClass(yearOf(song).year); for (const e of [el, big.firstElementChild]) if (e && !e.classList.contains(now)) { e.classList.remove(...[...e.classList].filter((x) => /^d\d{4}$/.test(x))); e.classList.add(now); } };
  let waiting = null;
  const waitForSongs = () => {
    round.cur = null; saveRound(); el.classList.add('waiting');
    const YEARS = 'Die ersten Erscheinungsjahre werden geprüft. Das dauert nur ein paar Sekunden.', SEARCH = 'Die ersten Hits werden bei Spotify gesucht. Das dauert nur ein paar Sekunden.';
    let c = options(); const bar = h('progress', { max: 1, value: 0 }), text = h('p', {}, c.open ? YEARS : SEARCH), quick = button('Mit Spotify-Jahren spielen', () => { round.unchecked = true; finish1(); }, 'small quiet', { hidden: !c.open || !years });
    const finish1 = () => { waiting?.(); waiting = null; el.classList.remove('waiting'); hideNotice(); nextSong(); };
    const look = () => {
      c = options(); quick.hidden = !c.open || !years;
      if (c.fresh.length || (!(c.open && years) && !c.coming)) return finish1();
      bar.max = job.total || 1; bar.value = job.done; if (text.textContent === SEARCH && c.open) text.textContent = YEARS;
      if (hunt.status === 'waiting' && !c.open) text.textContent = 'Spotify antwortet gerade nicht. Es wird weiter versucht.';
      if (job.status === 'waiting') text.textContent = 'MusicBrainz ist gerade nicht erreichbar. Es wird weiter versucht. Ihr könnt auch sofort mit den Jahren von Spotify spielen.';
    };
    const slow = setTimeout(() => { if (waiting) text.textContent = c.open ? 'MusicBrainz ist gerade langsam. Wartet kurz oder spielt mit den Jahren von Spotify.' : 'Die Suche dauert gerade länger. Es geht von selbst los.'; }, 12000);
    const off = on('years', look), off2 = on('hits', look); waiting = () => { off(); off2(); clearTimeout(slow); };
    showNotice(h('div', { class: 'errcard' }, h('strong', {}, 'Einen Moment'), text, bar, h('div', { class: 'pair' },
      quick, button('Zurück', () => back(), 'small quiet'))));
    count.textContent = share.textContent = ''; look();
  };
  const nothing = () => { el.classList.add('waiting'); if (openHits(sel).length && (hunt.status === 'stopped' || !signedIn())) return showNotice(errorCard(hunt.error ?? { code: 'login' }, { retry: () => { el.classList.remove('waiting'); hideNotice(); hunt.status = 'idle'; findHits(); nextSong(); }, login: () => login(), settings: () => go('settings') })); showNotice(h('div', { class: 'errcard' }, h('strong', {}, 'Kein Song passt'), h('p', {}, !songsOf(sel).length ? `Von den Songs in „${sel.name}“ spielt Spotify hier gerade keinen ab.` : sel.from <= 1900 && years ? `Bei keinem Song in „${sel.name}“ ist das Jahr bekannt. Unter „Jahre prüfen“ könnt ihr es eintragen.` : `Im Zeitraum ${sel.from} bis ${lastYear(sel)} gibt es in „${sel.name}“ keine Songs.`), button('Auswahl anpassen', () => go('library', 'round'), 'small'))); };

  // Beim Aufdecken kommt der Song in den Verlauf. Ob ihr Titel und Künstler wusstet, steht erst bei „Weiter“ fest und wird dann ergänzt.
  const remember = (skipped, sure = false) => {
    const c = round.cur;
    db.put('history', { at: c.log ??= Date.now(), k: c.k, id: c.id, title: song.title, artists: song.artists, img: song.img, url: song.url, year: yearOf(song).year, guess: skipped ? null : c.guess, skipped, set: sel.name, mode: round.mode, r: round.at,
      ...(c.in && { in: c.in }), ...(sure && { knows: Object.fromEntries(wanted.map((w) => [w, !!c[w]])) }) });
  };
  const skip = () => {
    if (!song || Date.now() - since < 600) return;
    toast(`Übersprungen: ${splitTitle(song.title).base} – ${song.artists[0]}`);
    remember(true); round.items.push({ k: song.k, id: song.id, year: yearOf(song).year, skipped: true });
    nextSong();
  };
  // Spotify spielt diesen Song hier nicht: still weiter zum nächsten. Er zählt nicht und steht nicht im Rückblick.
  // Klappt es mehrmals hintereinander nicht, liegt es nicht an den Songs (siehe fail).
  const pass = () => {
    toast(`Nicht abspielbar${round.phase === 'play' ? ', übersprungen' : ''}: ${splitTitle(song.title).base} – ${song.artists[0]}`);
    if (round.phase === 'play') nextSong();
  };
  // Beim Aufdecken wird unten Platz frei. Karte und Leiste gleiten dann an ihren neuen Platz, statt zu springen.
  const glide = (change) => {
    const parts = [stage.querySelector('.disc'), deck.el], before = parts.map((x) => x.getBoundingClientRect()); change();
    if (calm()) return;
    parts.forEach((x, i) => {
      const a = before[i], b = x.getBoundingClientRect(), dy = a.top + a.height / 2 - b.top - b.height / 2, k = i || !b.width ? 1 : a.width / b.width;
      if (Math.abs(dy) > 1 || Math.abs(k - 1) > 0.01) x.animate([{ transform: `translateY(${dy}px) scale(${k})` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.35, .1, .2, 1)' });
    });
  };
  const reveal = () => {
    if (!song || round.phase !== 'play') return;
    round.phase = 'reveal'; if (years) round.cur.guess = wheel.value; round.cur.until = 0; round.cur.left = null;
    clearTimeout(timer); ring.hidden = true; hideNotice(); remember(false, choose); saveRound(); glide(paint);
    if (years && diffOf(round.cur.guess, yearOf(song).year) === 0) setTimeout(() => { if (round.phase === 'reveal') { tick(); confetti(stage, [getComputedStyle(el).getPropertyValue('--dec'), 'var(--lamp)', '#fff']); } }, calm() ? 0 : 480);
    // Erst in Ruhe lesen, dann ordnet sich die Karte ein.
    if (years && !calm()) { const c = round.cur; ready1 = setTimeout(() => { if (round.cur === c && round.phase === 'reveal') prepare(); }, 1000); }
    hang = setTimeout(() => settle(true), calm() ? 0 : years ? 1900 : 1500);
  };
  const cards = () => { const list = cardsOf(round); if (round.phase === 'reveal' && song) list.push({ id: song.id, item: round.cur, song, year: yearOf(song).year }); return list; };
  const prepare = () => { if (line.prepare(cards().at(-1), big.firstElementChild?.getBoundingClientRect())) el.classList.add('rest'); };
  // Die Karte verlässt die Mitte: an die Schnur (Jahr) oder zur Seite, damit die Lyrics Platz haben (Titel).
  const settle = (fly) => {
    clearTimeout(hang); clearTimeout(ready1); if (round.phase !== 'reveal' || !song) return;
    const box = big.firstElementChild?.getBoundingClientRect();
    if (years) {
      const c = round.cur, y = yearOf(song).year;
      line.guess(c.guess != null && c.guess !== y ? { guess: c.guess, id: song.id } : null);
      if (fly) line.add(cards(), song.id, box?.width ? box : null); else line.set(cards(), song.id);
    }
    el.classList.add('hung', 'rest'); if (!fly) el.classList.add('flown'); say();
  };
  const openCard = (it) => songSheet(it.song, { note: resultOf(it.item, it.year), home: comesFrom(it.item, homes), from: it.item.from ?? 0, onYear: () => { if (years) line.update(cards(), song?.id); if (round.phase === 'reveal') { paintAnswer(); paintStreak(); } } });
  const next = () => {
    const c = round.cur; if (!c || round.phase !== 'reveal') return;
    const item = itemOf(c, song), n = streakWith(round, item); remember(false, true);
    setStreak(round, n);
    round.longest = Math.max(round.longest, n); round.items.push(item); round.cur = null; round.seen = Date.now(); watch.touch(); logRound(round);
    if (isOver(round)) return finish();
    nextSong();
  };
  const finish = () => { round.cur = null; round.done = true; freeStreak(round); saveRound(); player.finish(); go('recap', null, { replace: true }); };
  const leaveSheet = () => sheet(roundName(round), (close) => h('div', { class: 'stack' },
    button('Weiterspielen', close), h('div', { class: 'twin' }, button('Auswahl anpassen', () => { close(); goOn = deck.playing; go('library', 'round'); }, 'quiet'), button('Zwischenstand', () => { close(); goOn = deck.playing; go('interim', { game: true }); }, 'quiet')), button('Pause machen, Stand bleibt', () => { close(); if (deck.playing) deck.stop().catch(() => {}); go('home', null, { replace: true }); }, 'quiet'),
    played(round) ? button('Runde beenden', () => { close(); askEnd(); }, 'quiet')
      : button('Runde abbrechen', () => { close(); player.finish(); dropRound(round); go('home', null, { replace: true }); }, 'quiet')));

  // ---- Zeichnen ----
  const paintStreak = () => {
    const c = round.cur, before = round.streak ?? 0;
    const ok = round.phase === 'reveal' && c && keeps({ ...c, year: yearOf(song).year });
    // Noch nicht gerettet? Dann bleibt die Zahl stehen, aber die Flamme ist aus, bis ihr „gewusst“ tippt oder weitergeht.
    put(streak, flame(ok ? before + 1 : before, ok ? 'up' : round.phase === 'reveal' ? 'cold' : ''));
  };
  // Solange die Jahre im Hintergrund laden, meldet sich jede Sekunde etwas Neues. Die Knöpfe werden nur neu gebaut, wenn es
  // diesen Song betrifft: Sonst geht ein Tipp verloren, der genau in den Moment fällt.
  let hinted = ''; const hintKey = () => { const y = yearOf(song); return `${song.k}|${y.known}|${y.mbid ?? ''}`; };
  const paintHints = () => {
    const c = round.cur, y = yearOf(song); hinted = hintKey();
    const chip = (key, text, get, show = true) => {
      const open = c.hints[key]; if (open && !show) return null;
      return h('button', { type: 'button', class: `chip ${open ? 'open' : ''}`, 'aria-label': open ? `${text}: ${open}` : `Hinweis: ${text}`, onclick: async (e) => {
        if (c.hints[key]) return;
        const b = e.currentTarget; b.classList.add('load');
        let v; try { v = await get(); } catch { v = null; }
        c.hints[key] = v || 'unbekannt'; saveRound(); tick();
        if (round.cur === c && round.phase === 'play') paintHints();
      } }, h('span', {}, text), open && h('b', {}, open));
    };
    // Anfangsbuchstaben und Wortlängen, groß in einer eigenen Zeile. Lange Titel brechen zwischen den Wörtern um.
    const slots = (key, value) => c.hints[key] && h('div', { vars: { '--w': Math.max(...clue(value).map((w) => w.length)) }, class: `clue ${value.length > 48 ? 'huge' : value.length > 26 ? 'long' : ''}`, role: 'text', 'aria-label': `${WHAT[key]}: ${clueText(value)}` }, h('span', { class: 'clue-name' }, WHAT[key]),
      h('span', { class: 'clue-words', 'aria-hidden': 'true' }, clue(value).map((w) => h('span', { class: 'clue-word' }, w.map((x) => (x === null ? h('i') : /[\p{L}\p{N}]/u.test(x) ? h('i', {}, x) : h('u', {}, x)))))));
    const title = splitTitle(song.title).base, artist = song.artists[0], letters = (w) => !choose && wanted.includes(w);
    put(hints, h('span', { class: 'bulb', 'aria-hidden': 'true' }, icon('bulb', 20)),
      chip('decade', 'Jahrzehnt', async () => { if (!y.known) await withLimit(yearNow(song), 9000, new AppError('timeout')).catch(() => {}); return decadeName(decadeOf(yearOf(song).year)); }),
      letters('artist') && chip('artist', 'Künstler', () => clueText(artist), false), letters('title') && chip('title', 'Titel', () => clueText(title), false),
      y.mbid && chip('origin', 'Herkunft', () => withLimit(originOf(song), 12000, new AppError('timeout')).then((o) => [o?.genres?.[0] && capital(o.genres[0]), o?.country && LAND(o.country)].filter(Boolean).join(', '))));
    put(clues, slots('artist', artist), slots('title', title));
  };
  const paintQuestion = () => {
    const c = round.cur;
    const text = { title: 'Wie heißt der Song?', artist: 'Von wem ist das?' };
    if (!choose) return put(question, h('h2', {}, wanted.length > 1 ? 'Wie heißt der Song, und von wem ist er?' : text[wanted[0]]));
    const open = wanted.find((w) => c.said[w] == null); if (!open) return;
    put(question, h('h2', {}, text[open], wanted.length > 1 && h('small', {}, `${wanted.indexOf(open) + 1} von 2`)), h('div', { class: 'options' }, c.options[open].map((o) => h('button', { type: 'button', class: 'option', onclick: (e) => {
      if (c.said[open] != null || round.phase !== 'play') return;
      const right = o === (open === 'title' ? splitTitle(song.title).base : song.artists[0]);
      c.said[open] = o; c[open] = right; saveRound(); tick();
      const box = e.currentTarget.parentElement; box.classList.add('done'); e.currentTarget.classList.add(right ? 'right' : 'wrong');
      if (!right) [...box.children][c.options[open].findIndex((x) => x === (open === 'title' ? splitTitle(song.title).base : song.artists[0]))]?.classList.add('right');
      setTimeout(() => { if (round.cur !== c || round.phase !== 'play') return; if (wanted.some((w) => c.said[w] == null)) paintQuestion(); else reveal(); }, right ? 650 : 1150);
    } }, o))));
  };
  const knew = (key) => {
    const c = round.cur, what = WHAT[key];
    if (choose) return h('div', { class: `knew fixed ${c[key] ? 'yes' : ''}` }, h('span', {}, what), h('b', {}, c[key] ? 'richtig' : 'falsch'));
    // Ein echter Schalter liegt unsichtbar über dem Knopf: So gibt iOS beim Antippen spürbares Feedback.
    const text = h('b', {}), box = h('input', { type: 'checkbox', switch: true, role: 'switch', 'aria-label': `${what} gewusst`, onchange: () => { c[key] = box.checked; saveRound(); mark(); paintStreak(); } });
    const el1 = h('label', { class: 'knew' }, h('span', {}, what), text, box);
    const mark = () => { el1.classList.toggle('yes', c[key]); text.textContent = c[key] ? 'gewusst' : 'nicht gewusst'; };
    box.checked = c[key]; mark();
    return el1;
  };
  const paintAnswer = () => {
    const c = round.cur, y = yearOf(song), { base, extra } = splitTitle(song.title);
    el.classList.remove(...[...el.classList].filter((x) => /^d\d{4}$/.test(x))); el.classList.add(decadeClass(y.year));
    put(big, card(song, y.year, { kind: years ? 'year' : 'title' }));
    const fix = () => yearSheet(song, () => { if (el.classList.contains('hung')) line.update(cards(), song.id); else if (el.classList.contains('rest')) prepare(); line.guess(c.guess != null && c.guess !== yearOf(song).year ? { guess: c.guess, id: song.id } : null); paintAnswer(); paintStreak(); });
    const d = diffOf(c.guess, y.year);
    put(answer,
      years && h('div', { class: `verdict ${d === 0 ? 'exact' : ''}` }, h('b', {}, verdict(d)), c.guess != null && d !== 0 && h('span', {}, h('span', { class: 'euer' }, 'Euer '), `Tipp: ${c.guess}`),
        sings && y.flag !== 'unsicher' && h('button', { type: 'button', class: 'pen', 'aria-label': 'Jahr ändern', onclick: fix }, icon('pen', 18))), // nur auf schmalen Bildschirmen zu sehen, dort fehlt die Zeile darunter
      h('div', { class: 'song' }, cover(song), h('div', { class: 'names' }, h('h1', { class: base.length > 34 ? 'long' : '' }, base), h('p', {}, song.artists.join(', ')), extra && h('small', {}, extra), fromLine(comesFrom(c, homes))), heart(song)),
      h('div', { class: 'links' }, years && (y.flag === 'unsicher' ? h('button', { type: 'button', class: 'fix warn', onclick: fix }, icon('pen', 18), 'Jahr unsicher, stimmt es?')
        : h('button', { type: 'button', class: 'fix', onclick: fix }, icon('pen', 18), y.flag === 'abweichend' ? `Spotify zeigt ${song.shownYear}` : 'Jahr ändern')), h('a', { class: 'fix', href: song.url, target: '_blank', rel: 'noopener' }, 'In Spotify', icon('out', 16))),
      h('div', { class: `knows ${wanted.length === 1 ? 'one' : ''}` }, wanted.slice().reverse().map((w) => knew(w))),
      button(isLast() ? 'Zum Rückblick' : 'Weiter', () => next(), 'main'));
  };
  const isLast = () => round.size > 0 && round.items.filter((i) => !i.skipped).length + 1 >= round.size;
  const paint = () => {
    const c = round.cur, open = round.phase === 'reveal';
    count.textContent = round.size ? `${position(round)} von ${round.size}` : `Song ${position(round)}`;
    clearTimeout(counting); const measure = () => { share.textContent = progressOf(round).text; }; if (open && el.isConnected) counting = setTimeout(measure, 900); else measure(); // erst rechnen, wenn die Karte steht
    el.classList.toggle('open', open);
    // „Aufdecken“ und „Weiter“ liegen an derselben Stelle: Ein Doppeltipp soll nur einmal zählen.
    const sides = () => { ask.inert = round.phase === 'reveal'; answer.inert = !ask.inert; };
    clearTimeout(settling); if (el.isConnected) { ask.inert = answer.inert = true; settling = setTimeout(sides, 380); } else sides();
    big.setAttribute('aria-hidden', !open);
    if (open) { paintAnswer(); lyrics?.load(song, el.isConnected && !calm() ? 740 : 0); }
    else { if (years) wheel.set(c.guess ?? middle, c.guess != null); else paintQuestion(); paintHints(); if (!el.isConnected) put(answer); else setTimeout(() => { if (round.phase === 'play') put(answer); }, 400); }
    paintStreak();
  };

  // ---- Zurück aus einer anderen App ----
  const awake = async () => {
    if (document.visibilityState !== 'visible') { watch.tick(); return saveRound(); }
    watch.touch();
    keepScreenOn();
    const c = round.cur; if (!c || deck.busy) return;
    deck.paint();
    if (asleep) {
      // Spotify braucht nach dem Öffnen einen Moment, bis es sich meldet: ein paar Mal leise nachsehen.
      if (looking) return; looking = true; const head = notice.querySelector('strong'), was = head?.textContent; if (head) head.textContent = 'Spotify wird gesucht …';
      for (let i = 0; i < 8 && asleep && here() === 'play' && document.visibilityState === 'visible'; i++) {
        if (await player.ready()) { looking = false; if (asleep && round.cur === c) start(deck.where()); return; }
        await new Promise((r) => setTimeout(r, 1200));
      }
      looking = false; if (head) head.textContent = was; return;
    }
    if (c.until && Date.now() >= c.until) return timeUp();
    lyrics?.follow(false);
    if (Date.now() - lastCheck < 3000 || !signedIn()) return;
    lastCheck = Date.now(); deck.check();
  };
  const keepScreenOn = async () => { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* Stromsparmodus */ } };
  document.addEventListener('visibilitychange', awake); addEventListener('pageshow', awake);
  const offYears = on('years', () => { if (!years && round.cur && song && round.phase === 'reveal') recolor(); if (round.cur && song && round.phase === 'play' && hinted !== hintKey() && !ask.querySelector('.chip.load, .chip:active')) paintHints(); });

  if (line) line.set(cards());
  if (!round.cur || !song) queueMicrotask(nextSong);
  else { deck.load(song, round.cur); paint(); checkThis(); if (round.phase === 'reveal') queueMicrotask(() => settle(false)); queueMicrotask(goOn && ['library', 'interim'].includes(cameFrom()) ? () => start(deck.where()) : awake); }
  goOn = false;
  keepScreenOn();
  el.leave = () => {
    const playing = deck.playing, c = round.cur; if (c?.until && round.phase === 'play') { c.left = Math.max(1000, c.until - Date.now()); c.until = 0; } // das Zeitlimit wartet mit
    document.removeEventListener('visibilitychange', awake); removeEventListener('pageshow', awake);
    watch.tick(); clearInterval(beat); document.removeEventListener('pointerdown', alive, true); clearTimeout(timer); clearTimeout(scout); asleep = false; clearTimeout(saving); clearTimeout(hang); clearTimeout(ready1); clearTimeout(settling); clearTimeout(counting); local.del('inplay'); removeEventListener('online', online); offYears(); waiting?.(); wheel && wheel.stop(); line?.stop(); lyrics?.stop(); deck.end(); document.querySelectorAll('.confetti').forEach((x) => x.remove()); wake?.release?.().catch(() => {});
    if (S.round === round) { round.seen = Date.now(); saveRound(); if (round.items.length || round.phase === 'reveal') logRound(round); }
    // Auch beim Zurückwischen: Musik anhalten und Spotify so hinterlassen, wie es war.
    if (!round.done && S.round === round) (playing ? player.finish : player.release)().catch(() => {});
  };
  return el;
});

// ---- Rückblick ----
export const fact = (big, text, cls = '') => h('div', { class: `fact ${cls}` }, h('b', {}, big), h('span', {}, text));
export const facts = (...list) => { const l = list.flat().filter(Boolean); return h('div', { class: `facts n${l.length}`, vars: { '--n': l.length } }, l); };
// Balken je Jahrzehnt. list: [{ d, value (0 bis 1), text }]
export const decadeBars = (list, label) => h('div', { class: 'bars told', role: 'group', 'aria-label': label }, list.map((x) => h('div', { class: `bar-d ${decadeClass(x.d)} ${x.text ? '' : 'off'}`, vars: { '--h': x.value }, role: 'img', 'aria-label': `${decadeName(x.d)}: ${x.say ?? (x.text || 'nichts')}` }, h('b', {}, x.text), h('i'), h('span', {}, String(x.d % 100).padStart(2, '0')))));

// Zwischenstand: derselbe Rückblick mitten in der Runde. Er ändert nichts an ihr.
screen('interim', (arg) => {
  if (!S.round || S.round.done) { queueMicrotask(() => go(S.round ? 'recap' : 'home', null, { replace: true })); return null; }
  return review(soFar(S.round), arg ?? {});
});
screen('recap', () => {
  aim(false); if (!S.round) { queueMicrotask(() => go('home', null, { replace: true })); return null; }
  return review(S.round);
});
// mid: nur beim Zwischenstand. mid.game: aus dem Spiel geöffnet, dann führt „Weiterspielen“ einfach zurück.
const review = (round, mid = null) => {
  const years = round.mode !== 'title', all = cardsOf(round), now = new Map(all.map((x) => [x.item, x.year])), wanted = asks(round);
  const r = recap({ ...round, items: round.items.map((i) => (now.has(i) ? { ...i, year: now.get(i) } : i)) }), skipped = round.items.filter((i) => i.skipped).map((i) => findSong(i.k, i.id)).filter(Boolean);
  const sorted = years ? [...all].sort((a, b) => a.year - b.year) : all, cardOf = (i) => i && all.find((x) => x.id === i.id && x.item.guess === i.guess);
  const best = cardOf(r.best), far = cardOf(r.far), counts = countDecades(all.map((x) => ({ year: Math.max(1950, x.year) }))), most = Math.max(1, ...Object.values(counts));
  const done = () => { saveRound(null); };
  const open = (it) => songSheet(it.song, { note: years ? resultOf(it.item, it.year) : '', home: comesFrom(it.item, [...(round.sel?.lists ?? []), ...(round.sel?.hits ?? []).map(packId)]), from: it.item.from ?? 0, onYear: () => go(here(), mid, { replace: true }) });
  const line = years && all.length ? cardLine({ onTap: open, max: 320, peek: true }) : null;
  if (line) line.set(sorted);

  // Die Werte stehen auf dem Bildschirm und auf dem Bild gleich: [groß, darunter]
  const word = round.how === 'choice' ? 'richtig' : 'gewusst', record = r.longest >= bestOf(round.mode) && r.longest > 1;
  const time = [span(round.ms ?? 0), round.about ? 'Spielzeit, geschätzt' : 'Spielzeit'], songs = [String(r.songs), r.songs === 1 ? 'Song' : 'Songs'], of = (n) => `${n} von ${r.songs}`;
  const values = years
    ? [time, songs, [r.rated ? `${r.near} von ${r.rated}` : '–', 'Jahr auf ±2 getroffen'], [String(r.exact), 'Genau getroffen'], [r.avg == null ? '–' : one(r.avg), r.avg != null && one(r.avg) === '1' ? 'Jahr daneben im Schnitt' : 'Jahre daneben im Schnitt']]
    : [time, songs, ...wanted.map((w) => [of(r[w]), `${WHAT[w]} ${word}`]), ...(wanted.length > 1 ? [[of(r.both), `Beides ${word}`]] : [])];
  const streak = record ? 'Längste Serie, euer Bestwert' : 'Längste Serie';
  const bars = Array.from({ length: 8 }, (_, i) => 1950 + i * 10).map((d) => ({ d, value: (counts[d] ?? 0) / most, text: counts[d] ? String(counts[d]) : '', say: counts[d] === 1 ? '1 Song' : `${counts[d] ?? 0} Songs` }));

  // Das Bild wird vorab gemalt, damit das Teilen-Menü direkt beim Antippen aufgehen darf.
  let blob = null; const when = new Date(mid ? Date.now() : round.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  const save = button([icon('image', 22), 'Als Bild sichern'], async () => { try { blob ??= await withLimit(picture, 10000, new AppError('timeout')); await savePicture(blob, mid ? 'music-zwischenstand.png' : 'music-runde.png'); } catch { toast('Das Bild ließ sich nicht erstellen.'); } }, 'quiet');
  const guessLine = (name, x) => x && { name, item: x, text: resultOf(x.item, x.year) };
  const picture = all.length ? new Promise((ok) => setTimeout(ok, 500)).then(() => drawPicture(sorted, { ...(mid && { title: 'Zwischenstand' }), sub: `${when}  ·  ${years ? 'Jahr raten' : 'Titel & Künstler'}`, kind: years ? 'year' : 'title', values: [[String(r.longest), streak], ...values], guesses: [guessLine('Beste Schätzung', best), guessLine('Am weitesten daneben', far)].filter(Boolean), bars })).then((b) => (blob = b)) : null; picture?.catch(() => {});

  const guessCard = (name, x) => x && h('section', { class: 'far' }, h('h2', {}, name), h('button', { type: 'button', class: 'row', onclick: () => open(x) }, card(x.song, x.year, { tag: 'span' }), h('div', {}, h('b', {}, splitTitle(x.song.title).base), h('span', {}, x.song.artists[0]), h('small', {}, resultOf(x.item, x.year)))));
  const el = h('div', { class: 'recap' },
    h('header', { class: 'bar' }, mid ? iconButton('back', 'Zurück', back) : h('span'), h('h1', {}, mid ? 'Zwischenstand' : 'Rückblick', h('small', {}, roundName(round))), h('span')),
    h('div', { class: 'scroll wide' },
      mid && h('p', { class: 'mid-note' }, all.length ? 'Euer Stand bis jetzt. Die Runde läuft weiter.' : 'Noch ist kein Song aufgedeckt. Danach steht hier euer Stand.'),
      (!mid || r.songs > 0) && facts(fact([icon('flame', 36), String(r.longest)], streak, 'hot'), values.map(([a, b]) => fact(a, b))),
      line?.el,
      !years && h('div', { class: 'grid' }, sorted.map((it) => h('button', { type: 'button', class: 'cell', 'aria-label': `${it.song.title}, ${it.song.artists[0]}`, onclick: () => open(it) }, card(it.song, it.year, { kind: 'title', tag: 'span' }), h('small', {}, wanted.some((w) => it.item[w]) ? (wanted.length > 1 && !wanted.every((w) => it.item[w]) ? `${WHAT[wanted.find((w) => it.item[w])]} ${word}` : word) : `nicht ${word}`)))),
      all.length > 0 && h('div', { class: 'after' }, (best || far) && h('div', { class: 'guesses' }, guessCard('Beste Schätzung', best), guessCard('Am weitesten daneben', far)),
        h('section', {}, h('h2', {}, 'Eure Jahrzehnte'), decadeBars(bars, 'Wie viele Songs aus jedem Jahrzehnt'))),
      skipped.length > 0 && h('section', {}, h('h2', {}, 'Übersprungen'), h('ul', { class: 'list' }, skipped.map((s) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => songSheet(s) }, card(s, yearOf(s).year, { tag: 'span' }), h('div', {}, h('b', {}, splitTitle(s.title).base), h('span', {}, s.artists[0]))))))),
      h('div', { class: 'recap-end' }, all.length > 0 && save, mid ? button('Weiterspielen', () => (mid.game ? back() : go('play', null, { replace: true })), 'main') : button('Noch eine Runde', () => { const { mode, ask, how, size } = round; selFrom(round.sel); done(); Object.entries({ mode, ask, how }).forEach(([k, v]) => v && setPref(k, v)); if (size) setPref('size', [10, 20].includes(size) ? size : pref('size')); startRound(); }, 'main'), button('Zur Startseite', () => { goOn = false; if (!mid) done(); go('home', null, { replace: true }); }, 'quiet'))));
  el.leave = () => line?.stop();
  return el;
};
