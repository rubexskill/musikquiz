// Die Runde: hören, raten, aufdecken, einordnen, Rückblick. Zwei Modi: „Jahr raten“ und „Titel & Künstler“.
import { countDecades, decadeName, decadeOf, draw } from './pool.js';
import { asks, choices, crowded, diffOf, isOver, keeps, newRound, position, ranking, recap, stamp, verdict } from './game.js';
import { stopwatch, span, one } from './stats.js';
import { S, addRound, aim, bestOf, candidates, checkYears, comesFrom, dropRound, evenOf, findSong, freeStreak, homesNow, isJobOf, job, lastYear, logRound, markPlayed, on, openHits, originOf, pref, progressOf, roundName, saveRound, selFrom, selName, setPref, setStreak, sources, songsOf, startOver, streakOf, yearNow, yearOf } from './state.js';
import { button, confirmSheet, errorCard, h, icon, iconButton, put, sheet, tick, toast, withLimit } from './ui.js';
import { back, cameFrom, go, here, screen } from './nav.js';
import { AppError } from './errors.js';
import { calm, confetti } from './fx.js';
import { db } from './store.js';
import { dial } from './dial.js';
import { clueText, splitTitle } from './text.js';
import { WHAT, bulb, clueOf, clueRow, decadeBars, fact, facts, flame, hintChip, knewFixed, knewSwitch } from './bits.js';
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
import { crowd, rankList } from './crowd.js';
import { partySheet } from './lobby.js';
import { closeParty, crew, inviteSheet, isHere, openParty, phoneButton, refresh, reply, tell, useStage } from './party.js';
import { packId } from './hits.js';
import { local } from './store.js';

const LAND = (c) => { try { return new Intl.DisplayNames(['de'], { type: 'region' }).of(c); } catch { return c; } };
const capital = (s) => s.replace(/(^|[\s-])\p{L}/gu, (m) => m.toLocaleUpperCase('de'));

// ---- Einstieg ----
// party: Die Runde läuft mit Handys, siehe party.js.
export const startRound = (party = null, { replace = false } = {}) => {
  const mode = party?.kind === 'all' ? 'year' : pref('mode'), sel = { ...S.sel, name: selName() };
  const begin = () => {
    if (!addRound({ ...newRound({ mode, ask: pref('ask'), how: pref('how'), sel, size: pref('size'), streak: streakOf(mode) }), ...(party && { party }) })) return toast('Der Speicher ist voll. Beendet oder löscht zuerst eine offene Runde.');
    go('play', null, { replace });
  };
  firstHint(begin);
};
// Einmal vor der allerersten Runde.
export const firstHint = (then) => {
  if (pref('hintSeen')) return then();
  sheet('Bevor es losgeht', (close) => [
    h('ol', { class: 'steps' },
      h('li', {}, 'Spotify öffnen und irgendeinen Song kurz antippen. Wer über AirPlay hört, wählt dort den Lautsprecher.'),
      h('li', {}, 'Hierher zurückkommen. Die Musik läuft dann über Spotify.'),
      h('li', {}, h('b', {}, 'Nicht in Spotify schauen:'), ' Dort steht der Titel. Auch Sperrbildschirm und Kontrollzentrum verraten ihn.')),
    h('div', { class: 'stack' }, h('a', { class: 'btn quiet', href: 'spotify:' }, 'Spotify öffnen'), button('Verstanden, los', () => { setPref('hintSeen', true); close(); then(); })),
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
const itemOf = (c, song) => ({ k: c.k, id: c.id, guess: c.guess, year: yearOf(song).year, artist: c.artist, title: c.title, from: c.from, ...(c.in && { in: c.in }), ...(c.tips && { tips: Object.fromEntries(Object.entries(c.tips).map(([id, x]) => [id, x.y])) }) });
// Tippt jeder auf seinem Handy, bleibt eure gemeinsame Serie, wie sie ist.
const streakWith = (round, item) => (crowded(round) ? round.streak ?? 0 : keeps(item) ? (round.streak ?? 0) + 1 : 0);
const openSong = (round) => (round.phase === 'reveal' && round.cur ? findSong(round.cur.k, round.cur.id) : null);
// Die Runde bis jetzt, für den Zwischenstand. Ein schon aufgedeckter Song gehört dazu, ein noch geratener nie. Die Runde selbst bleibt unberührt.
const soFar = (round) => { const song = openSong(round); if (!song) return round; const item = itemOf(round.cur, song); return { ...round, items: [...round.items, item], longest: Math.max(round.longest, streakWith(round, item)) }; };
export const played = (round) => round.items.some((i) => !i.skipped) || round.phase === 'reveal';
// Runde beenden: auf dem Spielbildschirm und auf der Startseite. Danach gibt es kein Weiterspielen, deshalb wird einmal gefragt.
export const askEnd = () => confirmSheet('Runde beenden?', 'Danach seht ihr den endgültigen Rückblick. Weiterspielen geht dann nicht mehr. Nur kurz nachsehen könnt ihr mit „Zwischenstand“.', 'Beenden und zurückblicken', () => {
  const round = S.round, c = round?.cur, song = round && openSong(round); if (!round || round.done) return;
  if (song) {
    const item = itemOf(c, song), n = streakWith(round, item); setStreak(round, n); round.longest = Math.max(round.longest, n); round.items.push(item);
    db.get('history', c.log).then((e) => e && db.put('history', { ...e, year: item.year, ...(!crowded(round) && { knows: Object.fromEntries(asks(round).map((w) => [w, !!c[w]])) }) })).catch(() => {});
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
  const years = round.mode !== 'title', wanted = asks(round), choose = !years && round.how === 'choice', sings = years && pref('yearLyrics'), many = crowded(round); // many: Jeder tippt auf seinem eigenen Handy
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
  const team = many && crowd(round, { yearNow: () => yearOf(song).year, items: () => cards().map((x) => ({ tips: x.item === round.cur ? Object.fromEntries(Object.entries(round.cur.tips ?? {}).map(([id, v]) => [id, v.y])) : x.item.tips, year: x.year })), save: () => saveSoon(), onReveal: () => reveal(), onNext: () => next(), refresh: () => refresh() });
  const ask = h('section', { class: 'panel ask' }, hints, clues, many ? team.tipBox : years ? h('div', { class: 'pick' }, number, wheel.el) : question, !choose && button('Aufdecken', () => reveal(), 'main'));
  const answer = h('section', { class: 'panel answer' });
  const deck = createDeck({ isMain: true, save: () => { saveSoon(); refresh(true); }, onSkip: () => onward(), onFail: (e) => fail(e), onHeard: () => { misses = 0; }, onState: (on1, text, fresh) => {
    el.classList.toggle('playing', on1); said = text; say(); lyrics?.follow();
    const c = round.cur;
    if (c && round.phase === 'play' && pref('timer')) {
      if (!on1 && text === 'Pause' && c.until) { c.left = Math.max(1000, c.until - Date.now()); c.until = 0; }
      else if (on1 && (fresh || (!text && !c.until && c.left))) { c.until = Date.now() + (c.left ?? pref('timer') * 1000); c.left = null; saveSoon(); }
    }
    arm();
  } });
  const line = years ? cardLine({ onTap: (it) => openCard(it), onLost: () => settle(false), snug: sings, ...(round.party && { max: 290 }) }) : null;
  // Bei „Jahr raten“ stehen die Lyrics unter der Schnur, auf dem iPad an der Stelle der Platte. Gibt es keinen Text, bleibt dort
  // die Platte, und die Zeile darunter sagt es leise.
  const QUIET = { load: 'Lyrics werden geladen …', none: 'Keine Lyrics gefunden', instrumental: 'Instrumental, hier singt niemand' };
  let said = '', quiet = ''; const say = () => { status.textContent = said || (el.classList.contains('hung') ? quiet : ''); refresh(); };
  const lyrics = !years || sings ? lyricsView({ where: () => deck.where(), isPlaying: () => deck.playing, seek: (ms) => { deck.seekTo(ms); if (!deck.playing) deck.toggle(); },
    onKind: (kind) => { if (!sings) return; quiet = QUIET[kind] ?? ''; el.classList.toggle('words', !!kind && !QUIET[kind]); say(); } }) : null;
  openParty(round); const party = round.party, phones = party && phoneButton(() => inviteSheet(round, { onStop: () => { round.party = null; closeParty(); saveRound(); goOn = deck.playing; go('play', null, { replace: true }); } }));
  // „beam“: Im Party-Modus schauen alle aus der Entfernung zu. Gleiche Gestaltung, nur größer.
  const el = h('div', { class: `play ${years ? 'm-year' : 'm-title'} ${choose ? 'choose' : ''} ${sings ? 'sing' : ''} ${party ? `beam by-${party.kind}` : ''}` },
    h('header', { class: 'bar' }, h('div', { class: 'lead' }, iconButton('close', 'Runde verlassen', () => leaveSheet()), phones), h('div', { class: 'counts' }, count, share), streak),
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
  const hideNotice = () => { asleep = cut = false; notice.hidden = true; notice.replaceChildren(); el.classList.remove('blocked'); refresh(); };
  const showNotice = (...kids) => { put(notice, kids); notice.hidden = false; el.classList.add('blocked'); refresh(); };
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
    round.cur = { no: Date.now(), k: song.k, id: song.id, in: homesNow(song), span: [sel.from, sel.to], guess: null, hints: {}, artist: false, title: false, from: at, pos: at, t: Date.now(), until: 0 };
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
      ...(c.in && { in: c.in }), ...(sure && !many && { knows: Object.fromEntries(wanted.map((w) => [w, !!c[w]])) }) });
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
    round.phase = 'reveal'; if (years && !many) round.cur.guess = wheel.value; round.cur.until = 0; round.cur.left = null;
    clearTimeout(timer); ring.hidden = true; hideNotice(); remember(false, choose); saveRound(); glide(paint);
    if (years && (many ? team.head().exact : diffOf(round.cur.guess, yearOf(song).year) === 0)) setTimeout(() => { if (round.phase === 'reveal') { tick(); confetti(stage, [getComputedStyle(el).getPropertyValue('--dec'), 'var(--lamp)', '#fff']); } }, calm() ? 0 : 480);
    // Erst in Ruhe lesen, dann ordnet sich die Karte ein.
    if (years && !calm()) { const c = round.cur; ready1 = setTimeout(() => { if (round.cur === c && round.phase === 'reveal') prepare(); }, 1000); }
    hang = setTimeout(() => settle(true), calm() ? 0 : years ? 1900 : 1500);
  };
  const onward = () => (round.phase === 'reveal' ? next() : skip());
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
  const interim = () => { goOn = deck.playing; go('interim', { game: true }); };
  const leaveSheet = () => sheet(roundName(round), (close) => h('div', { class: 'stack' },
    button('Weiterspielen', close), h('div', { class: 'twin' }, button('Auswahl anpassen', () => { close(); goOn = deck.playing; go('library', 'round'); }, 'quiet'), button('Zwischenstand', () => { close(); interim(); }, 'quiet'), !party && button([icon('phone', 22), 'Mit Handys spielen'], () => { close(); partySheet(round, () => { goOn = deck.playing; }); }, 'quiet wide')), button('Pause machen, Stand bleibt', () => { close(); if (deck.playing) deck.stop().catch(() => {}); go('home', null, { replace: true }); }, 'quiet'),
    played(round) ? button('Runde beenden', () => { close(); askEnd(); }, 'quiet')
      : button('Runde abbrechen', () => { close(); player.finish(); dropRound(round); go('home', null, { replace: true }); }, 'quiet')));

  // ---- Zeichnen ----
  let flames = { n: 0, cls: '' };
  const paintStreak = () => {
    if (many) return refresh();
    const c = round.cur, before = round.streak ?? 0;
    const ok = round.phase === 'reveal' && c && keeps({ ...c, year: yearOf(song).year });
    // Noch nicht gerettet? Dann bleibt die Zahl stehen, aber die Flamme ist aus, bis ihr „gewusst“ tippt oder weitergeht.
    flames = { n: ok ? before + 1 : before, cls: ok ? 'up' : round.phase === 'reveal' ? 'cold' : '' }; put(streak, flame(flames.n, flames.cls)); refresh();
  };
  // Solange die Jahre im Hintergrund laden, meldet sich jede Sekunde etwas Neues. Die Knöpfe werden nur neu gebaut, wenn es
  // diesen Song betrifft: Sonst geht ein Tipp verloren, der genau in den Moment fällt.
  let hinted = ''; const hintKey = () => { const y = yearOf(song); return `${song.k}|${y.known}|${y.mbid ?? ''}`; };
  // Welche Hinweise es zu diesem Song gibt. „line“: steht groß in einer eigenen Zeile statt im Knopf.
  const hintsNow = () => {
    const y = yearOf(song), title = splitTitle(song.title).base, artist = song.artists[0], letters = (w) => !choose && wanted.includes(w);
    return [{ key: 'decade', text: 'Jahrzehnt', get: async () => { if (!y.known) await withLimit(yearNow(song), 9000, new AppError('timeout')).catch(() => {}); return decadeName(decadeOf(yearOf(song).year)); } },
      letters('artist') && { key: 'artist', text: WHAT.artist, get: () => clueText(artist), line: artist }, letters('title') && { key: 'title', text: WHAT.title, get: () => clueText(title), line: title },
      y.mbid && { key: 'origin', text: 'Herkunft', get: () => withLimit(originOf(song), 12000, new AppError('timeout')).then((o) => [o?.genres?.[0] && capital(o.genres[0]), o?.country && LAND(o.country)].filter(Boolean).join(', ')) }].filter(Boolean);
  };
  const openHint = async (key) => {
    const c = round.cur, x = song && round.phase === 'play' && hintsNow().find((i) => i.key === key); if (!x || c.hints[key]) return;
    let v; try { v = await x.get(); } catch { v = null; }
    c.hints[key] = v || 'unbekannt'; saveRound(); tick();
    if (round.cur === c && round.phase === 'play') paintHints();
  };
  const paintHints = () => {
    const c = round.cur, all = hintsNow(); hinted = hintKey();
    put(hints, bulb(), all.map((x) => !(x.line && c.hints[x.key]) && hintChip(x.text, c.hints[x.key], (e) => { if (c.hints[x.key]) return; e.currentTarget.classList.add('load'); openHint(x.key); })));
    put(clues, all.map((x) => x.line && c.hints[x.key] && clueRow(clueOf(x.key, x.line)))); refresh();
  };
  const rightOf = (w) => (w === 'title' ? splitTitle(song.title).base : song.artists[0]);
  let asked = null; // welche der beiden Fragen gerade zu sehen ist
  const askText = (w) => ({ title: 'Wie heißt der Song?', artist: 'Von wem ist das?' }[w] ?? 'Wie heißt der Song, und von wem ist er?');
  const paintQuestion = () => {
    const c = round.cur;
    if (!choose) return put(question, h('h2', {}, askText(wanted.length > 1 ? 'both' : wanted[0])));
    const open = wanted.find((w) => c.said[w] == null); if (!open) return; asked = open; refresh();
    put(question, h('h2', {}, askText(open), wanted.length > 1 && h('small', {}, `${wanted.indexOf(open) + 1} von 2`)), h('div', { class: 'options' }, c.options[open].map((o) => h('button', { type: 'button', class: 'option', onclick: () => answerWith(open, o) }, o))));
  };
  const answerWith = (w, o) => {
    const c = round.cur; if (!choose || w !== asked || c?.said[w] != null || round.phase !== 'play' || !c.options[w].includes(o)) return;
    const right = rightOf(w); c.said[w] = o; c[w] = o === right; saveRound(); tick(); refresh();
    const box = question.querySelector('.options'); box.classList.add('done'); c.options[w].forEach((x, i) => { if (x === right) box.children[i].classList.add('right'); else if (x === o) box.children[i].classList.add('wrong'); });
    setTimeout(() => { if (round.cur !== c || round.phase !== 'play') return; if (wanted.some((x) => c.said[x] == null)) paintQuestion(); else reveal(); }, o === right ? 650 : 1150);
  };
  const switches = {};
  const knew = (key) => (switches[key] = choose ? knewFixed(key, round.cur[key]) : knewSwitch(key, round.cur[key], (v) => { round.cur[key] = v; saveRound(); paintStreak(); }));
  let shortly = 0;
  const paintAnswer = () => {
    const c = round.cur, y = yearOf(song), { base, extra } = splitTitle(song.title);
    el.classList.remove(...[...el.classList].filter((x) => /^d\d{4}$/.test(x))); el.classList.add(decadeClass(y.year));
    put(big, card(song, y.year, { kind: years ? 'year' : 'title' }));
    const fix = () => yearSheet(song, () => { if (el.classList.contains('hung')) line.update(cards(), song.id); else if (el.classList.contains('rest')) prepare(); line.guess(c.guess != null && c.guess !== yearOf(song).year ? { guess: c.guess, id: song.id } : null); paintAnswer(); paintStreak(); });
    const d = diffOf(c.guess, y.year);
    if (many) {
      // „Locker“: Wer am nächsten dran war, steht nur kurz da. Danach bleibt an der Stelle das Jahr.
      const w = team.head(), brief = !round.party.score, line1 = h('div', { class: `verdict team ${w.exact ? 'exact' : ''}` }, h('b', {}, w.text), w.sub && h('span', {}, w.sub)), year = () => { line1.className = 'verdict team fade'; put(line1, h('b', {}, String(yearOf(song).year))); };
      clearTimeout(shortly); if (brief) { const left = (c.told ??= Date.now()) + 8000 - Date.now(); if (left <= 0) year(); else shortly = setTimeout(year, left); }
      team.paint();
      return put(answer, line1, h('div', { class: 'song' }, cover(song), h('div', { class: 'names' }, h('h1', { class: base.length > 34 ? 'long' : '' }, base), h('p', {}, song.artists.join(', ')), extra && h('small', {}, extra), fromLine(comesFrom(c, homes))), heart(song)), team.outBox, button(isLast() ? 'Zum Rückblick' : 'Weiter', () => next(), 'main'));
    }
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
    else { if (many) team.paint(); else if (years) wheel.set(c.guess ?? middle, c.guess != null); else paintQuestion(); paintHints(); if (!el.isConnected) put(answer); else setTimeout(() => { if (round.phase === 'play') put(answer); }, 400); }
    paintStreak();
  };

  // ---- Party-Modus: was die Handys sehen und was sie auslösen dürfen. Titel und Künstler gehen erst beim Aufdecken hinaus. ----
  const view = () => (many ? teamView() : soloView());
  // Karten an der Schnur, wie sie auch auf den Handys hängen. Der laufende Song ist erst nach dem Aufdecken dabei.
  const hung = () => cards().slice(-120).map((x) => [x.song.id, splitTitle(x.song.title).base, x.song.artists.slice(0, 2), x.year]);
  let sentAt = 0; const sendCards = () => { if (Date.now() - sentAt < 500) return; sentAt = Date.now(); const list = hung(); reply({ t: 'cards', h: stamp(list), list }); };
  const teamView = () => {
    const c = round.cur, note = notice.hidden ? '' : notice.querySelector('strong')?.textContent ?? '', base = { ...team.view(), h: stamp(hung()), count: count.textContent }; if (!c || !song) return { ...base, phase: 'wait', note: note || 'Gleich geht es weiter …' };
    const open = round.phase === 'reveal', [id, title, artists, year] = open ? hung().at(-1) : [];
    return { ...base, phase: round.phase, key: c.no ??= Date.now(), last: isLast(), dial: { ...wheel.span, mid: middle }, ...(open && { song: { id, title, artists, year, img: song.img } }) };
  };
  const soloView = () => {
    const c = round.cur, alert = notice.hidden ? '' : notice.querySelector('strong')?.textContent ?? ''; if (!c || !song) return { phase: 'wait', note: alert || 'Gleich geht es weiter …' };
    const open = round.phase === 'reveal', all = open ? [] : hintsNow(), y = yearOf(song), d = diffOf(c.guess, y.year);
    return { phase: round.phase, key: c.no ??= Date.now(), mode: round.mode, how: round.how, count: count.textContent, pct: share.textContent, streak: flames, said, alert, last: isLast(), play: { on: deck.playing, dur: song.durationMs || 0 },
      ...(years && wheel && { dial: { ...wheel.span, mid: middle, guess: c.guess } }),
      ...(!open && { hints: all.filter((x) => !(x.line && c.hints[x.key])).map((x) => ({ key: x.key, text: x.text, open: c.hints[x.key] })), clues: all.filter((x) => x.line && c.hints[x.key]).map((x) => clueOf(x.key, x.line)) }),
      ...(!open && !years && { question: { what: asked, text: askText(choose ? asked : wanted.length > 1 ? 'both' : wanted[0]), ...(choose && asked && { sub: wanted.length > 1 ? `${wanted.indexOf(asked) + 1} von 2` : '', options: c.options[asked], said: c.said[asked] ?? null, ...(c.said[asked] != null && { right: rightOf(asked) }) }) } }),
      ...(open && { song: { title: splitTitle(song.title).base, artists: song.artists, year: y.year, img: song.img, home: answer.querySelector('.from span')?.textContent ?? '', liked: !!answer.querySelector('.heart.on'), verdict: verdict(d), exact: d === 0, tip: c.guess != null && d !== 0 ? `Euer Tipp: ${c.guess}` : '' }, knows: wanted.slice().reverse().map((w) => [w, !!c[w]]) }) };
  };
  const lead = (y) => { if (years && round.phase === 'play' && Number.isInteger(y) && y >= wheel.span.from && y <= wheel.span.to && y !== wheel.value) wheel.lead(y); };
  const act = (what, x, p) => {
    if (many) return song && el.isConnected && team.act(what, x, p);
    const c = round.cur; if (!c || !song || !el.isConnected) return; const mine = (x?.k ?? x) === c.no, open = round.phase === 'reveal';
    if (what === 'guess') { if (mine) lead(x.y); }
    else if (what === 'toggle') { if (deck.playing !== x) deck.toggle(); }
    else if (what === 'seek') { if (Number.isFinite(x)) deck.seekTo(x); }
    else if (what === 'interim') interim();
    else if (!mine) return; // galt noch dem Song davor
    else if (what === 'reveal') { if (!open && !choose) { lead(x.y); reveal(); } }
    else if (what === 'skip') onward();
    else if (what === 'next') next();
    else if (what === 'hint') openHint(x.w);
    else if (what === 'choice') answerWith(x.w, x.o);
    else if (what === 'knew') { if (open && !choose && wanted.includes(x.w)) { c[x.w] = !!x.v; switches[x.w]?.set(!!x.v); saveRound(); paintStreak(); } }
    else if (what === 'heart' && open) { answer.querySelector('.heart')?.click(); setTimeout(() => { refresh(); if (document.querySelector('#layer .sheet')) tell('Bitte kurz auf das iPad schauen.'); }, 500); }
  };
  const offStage = party ? useStage(round, { view, act, where: () => Math.round(deck.where()), ...(many && { cards: sendCards, peers: () => { saveSoon(); team.paint(); team.check(); } }) }) : () => {};
  const offHearts = party ? on('hearts', () => setTimeout(refresh, 0)) : () => {};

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
  else { deck.load(song, round.cur); paint(); checkThis(); if (round.phase === 'reveal') queueMicrotask(() => settle(false)); queueMicrotask(goOn && ['library', 'interim', 'lobby', 'play'].includes(cameFrom()) ? () => start(deck.where()) : awake); }
  goOn = false; refresh(); if (many) team.check();
  keepScreenOn();
  el.leave = () => {
    const playing = deck.playing, c = round.cur; if (c?.until && round.phase === 'play') { c.left = Math.max(1000, c.until - Date.now()); c.until = 0; } // das Zeitlimit wartet mit
    document.removeEventListener('visibilitychange', awake); removeEventListener('pageshow', awake);
    offStage(); offHearts(); clearTimeout(shortly); team && team.stop(); phones?.stop(); watch.tick(); clearInterval(beat); document.removeEventListener('pointerdown', alive, true); clearTimeout(timer); clearTimeout(scout); asleep = false; clearTimeout(saving); clearTimeout(hang); clearTimeout(ready1); clearTimeout(settling); clearTimeout(counting); local.del('inplay'); removeEventListener('online', online); offYears(); waiting?.(); wheel && wheel.stop(); line?.stop(); lyrics?.stop(); deck.end(); document.querySelectorAll('.confetti').forEach((x) => x.remove()); wake?.release?.().catch(() => {});
    if (S.round === round) { round.seen = Date.now(); saveRound(); if (round.items.length || round.phase === 'reveal') logRound(round); }
    // Auch beim Zurückwischen: Musik anhalten und Spotify so hinterlassen, wie es war.
    if (!round.done && S.round === round) (playing ? player.finish : player.release)().catch(() => {});
  };
  return el;
});

// ---- Rückblick ----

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
  // Jeder mit eigenem Handy: Rangliste statt eurer Serie. „Locker“ bleibt ohne Vergleich.
  const many = crowded(round), ranks = many && round.party.score ? ranking(round.party.players ?? [], all.map((x) => ({ tips: x.item.tips, year: x.year }))) : null;
  const values = many ? [time, songs, [String(all.reduce((n, x) => n + Object.values(x.item.tips ?? {}).filter((y) => y === x.year).length, 0)), 'Genau getroffen']] : years
    ? [time, songs, [r.rated ? `${r.near} von ${r.rated}` : '–', 'Jahr auf ±2 getroffen'], [String(r.exact), 'Genau getroffen'], [r.avg == null ? '–' : one(r.avg), r.avg != null && one(r.avg) === '1' ? 'Jahr daneben im Schnitt' : 'Jahre daneben im Schnitt']]
    : [time, songs, ...wanted.map((w) => [of(r[w]), `${WHAT[w]} ${word}`]), ...(wanted.length > 1 ? [[of(r.both), `Beides ${word}`]] : [])];
  const streak = record ? 'Längste Serie, euer Bestwert' : 'Längste Serie';
  const bars = Array.from({ length: 8 }, (_, i) => 1950 + i * 10).map((d) => ({ d, value: (counts[d] ?? 0) / most, text: counts[d] ? String(counts[d]) : '', say: counts[d] === 1 ? '1 Song' : `${counts[d] ?? 0} Songs` }));

  // Das Bild wird vorab gemalt, damit das Teilen-Menü direkt beim Antippen aufgehen darf.
  let blob = null; const when = new Date(mid ? Date.now() : round.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  const save = button([icon('image', 22), 'Als Bild sichern'], async () => { try { blob ??= await withLimit(picture, 10000, new AppError('timeout')); await savePicture(blob, mid ? 'music-zwischenstand.png' : 'music-runde.png'); } catch { toast('Das Bild ließ sich nicht erstellen.'); } }, 'quiet');
  const guessLine = (name, x) => x && { name, item: x, text: resultOf(x.item, x.year) };
  const again = (e, replace = false) => { const { mode, ask, how, size, party } = round; selFrom(round.sel); done(); Object.entries({ mode, ask, how }).forEach(([k, v]) => v && setPref(k, v)); if (size) setPref('size', [10, 20].includes(size) ? size : pref('size')); if (party?.players?.some((p) => isHere(p.id))) party.players = party.players.filter((p) => isHere(p.id)); startRound(party, { replace }); }, resume = () => (mid.game ? back() : go('play', null, { replace: true }));
  const picture = all.length ? new Promise((ok) => setTimeout(ok, 500)).then(() => drawPicture(sorted, { ...(mid && { title: 'Zwischenstand' }), sub: `${when}  ·  ${years ? 'Jahr raten' : 'Titel & Künstler'}`, kind: years ? 'year' : 'title', values: ranks ? ranks.slice(0, 5).map((x) => [String(x.pts), x.name]) : many ? values : [[String(r.longest), streak], ...values], guesses: [guessLine('Beste Schätzung', best), guessLine('Am weitesten daneben', far)].filter(Boolean), bars })).then((b) => (blob = b)) : null; picture?.catch(() => {});

  const guessCard = (name, x) => x && h('section', { class: 'far' }, h('h2', {}, name), h('button', { type: 'button', class: 'row', onclick: () => open(x) }, card(x.song, x.year, { tag: 'span' }), h('div', {}, h('b', {}, splitTitle(x.song.title).base), h('span', {}, x.song.artists[0]), h('small', {}, resultOf(x.item, x.year)))));
  const el = h('div', { class: 'recap' },
    h('header', { class: 'bar' }, mid ? iconButton('back', 'Zurück', back) : h('span'), h('h1', {}, mid ? 'Zwischenstand' : 'Rückblick', h('small', {}, roundName(round))), h('span')),
    h('div', { class: 'scroll wide' },
      mid && h('p', { class: 'mid-note' }, all.length ? 'Euer Stand bis jetzt. Die Runde läuft weiter.' : 'Noch ist kein Song aufgedeckt. Danach steht hier euer Stand.'),
      (!mid || r.songs > 0) && facts(!many && fact([icon('flame', 36), String(r.longest)], streak, 'hot'), values.map(([a, b]) => fact(a, b))),
      ranks?.length > 0 && h('section', { class: 'ranking' }, h('h2', {}, mid ? 'So steht es' : ranks[0].pts && ranks[1]?.place !== 1 ? `${ranks[0].name} gewinnt!` : 'Rangliste'), rankList(ranks)),
      line?.el,
      !years && h('div', { class: 'grid' }, sorted.map((it) => h('button', { type: 'button', class: 'cell', 'aria-label': `${it.song.title}, ${it.song.artists[0]}`, onclick: () => open(it) }, card(it.song, it.year, { kind: 'title', tag: 'span' }), h('small', {}, wanted.some((w) => it.item[w]) ? (wanted.length > 1 && !wanted.every((w) => it.item[w]) ? `${WHAT[wanted.find((w) => it.item[w])]} ${word}` : word) : `nicht ${word}`)))),
      all.length > 0 && h('div', { class: 'after' }, (best || far) && h('div', { class: 'guesses' }, guessCard('Beste Schätzung', best), guessCard('Am weitesten daneben', far)),
        h('section', {}, h('h2', {}, 'Eure Jahrzehnte'), decadeBars(bars, 'Wie viele Songs aus jedem Jahrzehnt'))),
      skipped.length > 0 && h('section', {}, h('h2', {}, 'Übersprungen'), h('ul', { class: 'list' }, skipped.map((s) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => songSheet(s) }, card(s, yearOf(s).year, { tag: 'span' }), h('div', {}, h('b', {}, splitTitle(s.title).base), h('span', {}, s.artists[0]))))))),
      h('div', { class: 'recap-end' }, all.length > 0 && save, mid ? button('Weiterspielen', resume, 'main') : button('Noch eine Runde', again, 'main'), button('Zur Startseite', () => { goOn = false; if (!mid) done(); go('home', null, { replace: true }); }, 'quiet'))));
  const recapView = { name: roundName(round), longest: r.longest, streak, values, bars, cards: years ? sorted.slice(-60).map((x) => [x.id, splitTitle(x.song.title).base, x.song.artists.slice(0, 2), x.year]) : [] };
  const hung = many ? all.slice(-120).map((x) => [x.song.id, splitTitle(x.song.title).base, x.song.artists.slice(0, 2), x.year]) : [], phase = mid ? 'interim' : 'recap';
  const off = round.party ? useStage(round, { view: () => (many ? { phase, score: round.party.score, who: crew(), table: ranks?.map((x) => [x.id, x.pts, x.place]), h: stamp(hung) } : { phase, recap: recapView }), cards: () => reply({ t: 'cards', h: stamp(hung), list: hung }), act: (what) => { if (!el.isConnected) return; if (what === 'back' && mid) resume(); else if (what === 'again' && !mid && !many) again(null, true); } }) : () => {};
  el.leave = () => { off(); line?.stop(); };
  return el;
};
