// Der Spielbildschirm: hören, Jahr einstellen, aufdecken.
import { h, btn, iconBtn, icon, cover, sheet, closeSheet, toast } from './ui.js';
import { S, years, saveRound, setById, fillQueue, markPlayed, storeHistory, dialRange, scoreOf, doneCount, startRound, saveSet, poolOf } from './state.js';
import { theme, colors, confetti, tick, awake, calm } from './fx.js';
import { Dial } from './dial.js';
import { yearPoints, diffText, summary } from './game.js';
import { decadeOf, decadeLabel, norm, niceTitle } from './text.js';
import { explain } from './errors.js';
import * as player from './player.js';

let ui = null;        // Elemente des aktuellen Bildschirms
let nav = null;       // { go, login }
let audio = { state: 'idle' }; // idle | loading | playing | paused
let timer = 0, watch = 0, job = 0;
let waking = null;    // offener Startversuch, während „Spotify wecken“ gezeigt wird

const round = () => S.round;
const cur = () => S.round?.cur;
const track = () => S.tracks.get(cur()?.key);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const setNav = (n) => { nav = n; };

// ---- Runde steuern ----
export async function begin(set, len) {
  startRound(set, len);
  await next();
}

export async function next() {
  const r = round(); const set = setById(r?.setId); if (!set) return nav.go('home');
  if (r.cur) {
    const c = r.cur;
    if (c.phase === 'reveal') {
      const t = scoreOf(r); c.pts = t.rows[t.rows.length - 1].total;
      storeHistory(set, c); r.songs.push(strip(c));
    }
    r.cur = null; saveRound();
  }
  if (r.len && doneCount(r) >= r.len) return finish();
  const my = ++job;
  nav.go('play');
  setAudio('loading', 'Nächster Song …');
  for (let tries = 0; tries < 12; tries++) {
    if (!fillQueue()) { const none = !poolOf(set).length; sheetNoSongs(none); return; }
    const key = r.queue.shift(); const t = S.tracks.get(key);
    // Jahr muss vor dem Spielen geprüft sein, aber nie länger als 7 Sekunden warten
    await years.ready(t, 7000);
    if (my !== job || round() !== r) return;
    const y = years.yearFor(t);
    if (!y || (set.from && y < set.from) || (set.to && y > set.to)) { saveRound(); continue; }
    const range = dialRange(set);
    const len = t.dur || 200000;
    r.cur = {
      key, phase: 'guess', at: Date.now(), hints: {}, guess: Math.max(range.min, Math.min(range.max, r.lastGuess || Math.round((range.min + range.max) / 2))),
      from: S.settings.start === 'random' ? Math.round(len * (0.12 + Math.random() * 0.5)) : 0,
    };
    markPlayed(set, key);
    fillQueue(2);
    if (r.fresh === key) { r.fresh = null; toast('Alle Songs waren dran. Der Pool wird neu gemischt.'); }
    saveRound();
    nav.go('play');
    return start(r.cur.from);
  }
  sheetNoSongs(false);
}
const strip = (c) => ({ key: c.key, at: c.at, guess: c.guess, year: c.year, artist: !!c.artist, title: !!c.title, hints: c.hints, skipped: !!c.skipped });

function sheetNoSongs(empty) {
  setAudio('idle');
  sheet({
    title: empty ? 'Keine Songs im Pool' : 'Kein passender Song',
    body: h('p', 'Im gewählten Zeitraum ist gerade nichts zu finden. Erweitere den Zeitraum oder füge eine Playlist hinzu.'),
    actions: [btn('cta', 'Set bearbeiten', () => { closeSheet(); nav.go('set', S.round.setId); }), btn('ghostbtn', 'Zum Start', () => { closeSheet(); nav.go('home'); })],
    onclose: () => nav.go('home'),
  });
}

export function finish() {
  const r = round(); if (!r) return nav.go('home');
  const set = setById(r.setId);
  if (r.cur) {
    if (r.cur.phase === 'reveal') { const t = scoreOf(r); r.cur.pts = t.rows[t.rows.length - 1].total; storeHistory(set, r.cur); r.songs.push(strip(r.cur)); }
    r.cur = null;
  }
  stopTimers(); awake(false); job++;
  player.repeat('off'); player.pause().catch(() => {});
  setAudio('idle');
  const sum = summary(r.songs);
  if (!sum.played) { S.round = null; saveRound(); return nav.go('home'); }
  const k = String(r.len); const before = set.best[k] || 0;
  sum.record = sum.score > before; sum.before = before;
  if (sum.record) { set.best[k] = sum.score; saveSet(set); }
  S.round = null; saveRound();
  nav.go('result', { sum, set, len: r.len, songs: r.songs });
}

// ---- Abspielen ----
function setAudio(state, text) {
  audio = { ...audio, state, text };
  document.documentElement.dataset.audio = state;
  if (!ui) return;
  ui.status.textContent = text || (state === 'paused' ? 'Antippen zum Weiterhören' : '');
  ui.disc.setAttribute('aria-label', state === 'playing' ? 'Pause' : 'Abspielen');
}
const position = () => {
  const p = cur()?.play; if (!p) return cur()?.from || 0;
  const t = p.pos + (p.stopped ? 0 : Date.now() - p.at);
  return track()?.dur ? t % track().dur : t;
};

// used = schon verbrauchte Timer-Zeit, wenn nur eine Pause endet
async function start(pos, spent = 0) {
  const c = cur(); const t = track(); if (!c || !t) return;
  const my = ++job;
  waking = null; stopTimers(); setAudio('loading', 'Song startet …');
  try {
    await player.play(t.uri, pos);
    if (my !== job) return;
    c.play = { at: Date.now(), pos, used: spent, limit: c.phase === 'guess' ? S.settings.timer * 1000 : 0 };
    saveRound(); setAudio('playing'); startTimer(); awake(true);
    watch = setTimeout(() => verify(my), 1500);
  } catch (e) { if (my === job) trouble(e, pos); }
}

// Spotify meldet manchmal Erfolg, obwohl die App auf dem iPhone schläft.
async function verify(my, second) {
  if (my !== job || document.visibilityState !== 'visible') return;
  try {
    const s = await player.check();
    if (my !== job || audio.state !== 'playing') return;
    if (!s.playing) {
      if (!second) { watch = setTimeout(() => verify(my, true), 1800); return; }
      player.forgetDevice(); trouble({ kind: 'nodevice' }, cur()?.play?.pos || 0); return;
    }
    if (cur()?.play && Math.abs(s.pos - position()) > 1200) sync(s.pos);
    if (s.repeat !== 'track') player.repeat('track');
  } catch { /* Prüfen ist nur ein Extra. Der Song läuft vermutlich. */ }
}

// Spielzeit an die echte Position angleichen, ohne die Timer-Zeit zu verlieren
function sync(pos) { const p = cur().play; p.used = used(); p.at = Date.now(); p.pos = pos; saveRound(); }

function trouble(e, pos) {
  stopTimers(); if (cur()?.play) halt();
  setAudio('paused', 'Antippen zum Weiterhören');
  const x = explain(e);
  if (x.kind === 'nodevice') return wakeSheet(pos);
  const again = btn('cta', 'Nochmal versuchen', () => { closeSheet(); start(pos); });
  sheet({
    title: x.title, body: h('p', x.text),
    actions: [
      x.action === 'login' ? btn('cta', 'Neu verbinden', () => nav.login()) : x.action === 'settings' ? btn('cta', 'Einstellungen', () => { closeSheet(); nav.go('settings'); }) : again,
      btn('ghostbtn', 'Song überspringen', () => { closeSheet(); skip(); }),
    ],
  });
}

function wakeSheet(pos, failed) {
  waking = { pos };
  const state = h('p.wakestate', { role: 'status' }, failed ? 'Noch kein Gerät gefunden. Starte in Spotify kurz irgendeinen Song und komm dann zurück.' : 'Wir machen automatisch weiter, sobald du zurück bist.');
  sheet({
    title: 'Spotify kurz öffnen, dann zurück', cls: 'wake',
    body: [
      h('ol.steps', h('li', 'Auf „Spotify öffnen“ tippen.'), h('li', 'Zwei Sekunden warten.'), h('li', 'Hierher zurückkommen.')),
      h('p.muted', 'Augen zu beim Hinschauen: Unten in Spotify steht der letzte Song.'), state,
    ],
    actions: [
      h('a.cta', { href: 'spotify://', role: 'button' }, 'Spotify öffnen'),
      btn('ghostbtn', 'Ich bin zurück', () => wakeUp()),
    ],
    onclose: () => { waking = null; },
  });
}

async function wakeUp() {
  if (!waking || waking.busy) return;
  const w = waking; w.busy = true; const my = ++job;
  const state = document.querySelector('.wakestate');
  if (state) state.textContent = 'Suche dein iPhone …';
  player.forgetDevice();
  for (const ms of [250, 1500, 2500]) {
    await wait(ms);
    if (waking !== w || my !== job) return;
    try {
      if (player.chooseDevice(await player.devices(), null)) { closeSheet(); return start(w.pos); }
    } catch (e) { if (e.kind !== 'nodevice') { waking = null; return trouble(e, w.pos); } }
  }
  if (waking === w) wakeSheet(w.pos, true);
}

async function command(fn) {
  try { await fn(); return true; } catch (e) { trouble(e, position()); return false; }
}

// Zeit und Stelle festhalten
function halt() { const c = cur(); c.play = { ...c.play, used: used(), pos: position(), stopped: true }; saveRound(); }

async function toggle() {
  if (audio.state === 'loading') return;
  const c = cur(); if (!c) return;
  if (audio.state === 'playing') {
    halt(); stopTimers(); setAudio('paused');
    await command(player.pause);
  } else if (!c.play) start(c.from);
  else start(position(), c.play.limit && used() < c.play.limit ? used() : 0);
}
async function replay() { const c = cur(); if (c) await start(c.from); }
async function later() {
  const c = cur(); if (!c) return;
  const dur = track()?.dur || 0;
  let p = position() + 30000;
  if (dur && p > dur - 20000) p = Math.round(dur * 0.08);
  c.from = Math.round(p); // „Nochmal“ springt danach an diese Stelle
  await start(p);
}

export async function skip() {
  const r = round(); const set = setById(r?.setId); const c = cur(); if (!c || !set) return;
  c.skipped = true; c.year = years.yearFor(track()); storeHistory(set, c); r.songs.push(strip(c)); r.cur = null; saveRound();
  await next();
}

// ---- Timer (nach Uhrzeit, damit er auch nach App-Wechsel stimmt) ----
const used = () => { const p = cur()?.play; return p ? (p.used || 0) + (p.stopped ? 0 : Date.now() - p.at) : 0; };
function startTimer() {
  const limit = cur()?.play?.limit;
  ui?.ring.classList.toggle('on', !!limit);
  if (!limit) return;
  const step = () => {
    const c = cur(); if (!c?.play || c.phase !== 'guess' || c.play.stopped) return;
    const left = Math.max(0, limit - used());
    if (ui) { ui.ringBar.style.strokeDashoffset = String(1 - left / limit); ui.secs.textContent = `${Math.ceil(left / 1000)}`; }
    if (left <= 0) {
      halt(); setAudio('paused', 'Zeit ist um');
      command(player.pause); return;
    }
    timer = setTimeout(step, Math.min(250, left));
  };
  step();
}
function stopTimers() { clearTimeout(timer); clearTimeout(watch); }

// ---- App-Wechsel ----
export async function onVisible() {
  if (waking) return wakeUp();
  const c = cur(); if (!c?.play || !ui) return;
  stopTimers(); startTimer();
  if (audio.state !== 'playing') return;
  try {
    const my = job; const s = await player.check();
    if (my !== job || audio.state !== 'playing') return;
    if (!s.playing) { c.play.pos = s.pos || position(); c.play.stopped = true; saveRound(); stopTimers(); setAudio('paused'); }
    else if (s.uri && s.uri !== track()?.uri && norm(s.title) !== norm(track()?.title)) { c.play.stopped = true; saveRound(); stopTimers(); setAudio('paused', 'In Spotify läuft etwas anderes'); }
    else sync(s.pos);
  } catch (e) { if (e.kind === 'auth') trouble(e, position()); }
}

// ---- Bildschirm ----
export function screen() {
  const r = round(); const c = cur();
  if (ui) leave();
  ui = {};
  const set = setById(r.setId);
  ui.score = h('b', '0');
  ui.streak = h('span.streak', { hidden: true });
  const bar = h('header.bar',
    iconBtn('close', 'Runde beenden', askQuit),
    h('div.count', h('b', `Song ${doneCount(r) + (c?.phase === 'reveal' ? 0 : 1)}`), r.len ? `von ${r.len}` : 'endlos'),
    h('div.score', ui.streak, ui.score, h('span', 'Punkte')));

  // Schallplatte
  ui.status = h('span.status', { role: 'status' });
  ui.secs = h('span.secs');
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ring.setAttribute('viewBox', '0 0 100 100'); ring.setAttribute('class', 'ring');
  ring.innerHTML = '<circle cx="50" cy="50" r="48.6" class="ringbg"/><circle cx="50" cy="50" r="48.6" pathLength="1" class="ringbar"/>';
  ui.ring = ring; ui.ringBar = ring.lastChild;
  ui.disc = btn('disc', [
    h('span.wave.w1'), h('span.wave.w2'), h('span.wave.w3'),
    h('span.vinyl', h('span.tint'), h('span.label', h('b', '?'))), h('span.sheen'), ring,
  ], toggle, { 'aria-label': 'Abspielen' });
  ui.stage = h('div.stage', h('div.discbox', ui.disc, h('div.under', ui.status, ui.secs)));

  const ctl = h('div.ctl',
    btn('tool', [icon('replay', 26), h('span', 'Nochmal hören')], replay),
    btn('tool', [icon('later', 26), h('span', 'Später im Song')], later),
    btn('tool', [icon('skip', 26), h('span', 'Überspringen')], () => skip()));
  ui.hintD = btn('hint', '', () => hint('decade'));
  ui.hintA = btn('hint', '', () => hint('initial'));
  const hints = h('div.hints', ui.hintD, ui.hintA);

  const range = dialRange(set);
  ui.year = h('div.year', String(c?.guess ?? ''));
  ui.canvas = h('canvas.dial');
  ui.decades = h('div.decades');
  for (let d = decadeOf(range.min); d <= range.max; d += 10) {
    const b = btn('dec', String(d).slice(2), () => {
      const same = decadeOf(ui.dial.value) === d; const off = same ? 0 : ui.dial.value % 10;
      ui.dial.go(Math.max(range.min, Math.min(range.max, d + (same ? 5 : off))));
    }, { 'aria-label': decadeLabel(d) });
    b.dataset.d = d; b.style.setProperty('--d', colors(d)[0]); ui.decades.append(b);
  }
  const area = h('div.yearbox', { role: 'slider', tabindex: 0, 'aria-label': 'Erscheinungsjahr' }, ui.year, ui.decades, ui.canvas);
  ui.cta = btn('cta', 'Aufdecken', reveal);
  ui.front = h('div.front', ui.stage, h('div.panel', ctl, hints, area));
  ui.back = h('div.back');
  const el = h('section.play', { 'data-phase': c?.phase || 'load' }, bar, h('div.mid', ui.front, ui.back), h('div.foot', ui.cta));
  ui.el = el;
  if (c) {
    ui.dial = new Dial(area, ui.canvas, {
      ...range, value: c.guess,
      onchange: (v) => { c.guess = v; round().lastGuess = v; ui.year.textContent = v; paintDecade(v); saveSoon(); },
    });
    paintDecade(c.guess); paintHints();
    if (c.phase === 'reveal') showCard(false);
  } else ui.cta.disabled = true;
  paintScore();
  setAudio(audio.state, audio.text);
  return el;
}
export function leave() { ui?.dial?.destroy(); ui = null; }

let saveId = 0;
function saveSoon() { clearTimeout(saveId); saveId = setTimeout(saveRound, 120); }
addEventListener('pagehide', () => saveRound());

function paintDecade(v) {
  const d = decadeOf(v); theme(d);
  for (const b of ui.decades.children) b.setAttribute('aria-pressed', String(Number(b.dataset.d) === d));
}
function paintScore(bump) {
  const t = scoreOf(round());
  ui.score.textContent = t.score;
  ui.streak.hidden = t.streak < 2;
  ui.streak.replaceChildren(icon('flame', 18), String(t.streak));
  if (bump) { ui.score.classList.remove('bump'); void ui.score.offsetWidth; ui.score.classList.add('bump'); }
}

function hint(kind) {
  const c = cur(); if (!c || c.hints[kind]) return;
  c.hints[kind] = true; saveRound(); paintHints();
  if (kind === 'decade') { const d = decadeOf(years.yearFor(track())); if (decadeOf(ui.dial.value) !== d) ui.dial.go(d + 5); }
}
function paintHints() {
  const c = cur(); const t = track(); const d = decadeOf(years.yearFor(t));
  const put = (b, used, done, open) => { b.classList.toggle('used', !!used); const hap = b.querySelector('.hap'); b.replaceChildren(...(used ? done : [icon('bulb', 20), h('span', open), h('i', '−1')])); if (hap && !used) b.append(hap); b.disabled = !!used; };
  put(ui.hintD, c.hints.decade, [h('b', decadeLabel(d)), h('span', 'Jahre')], 'Jahrzehnt');
  put(ui.hintA, c.hints.initial, [h('span', 'Künstler'), h('b', `${initial(t.artists[0])} …`)], 'Anfangsbuchstabe');
  ui.dial.only = c.hints.decade ? d : null;
  for (const b of ui.decades.children) b.classList.toggle('dim', !!c.hints.decade && Number(b.dataset.d) !== d);
  ui.dial.draw();
}
export const initial = (name) => (norm(name).replace(/^(the|die|der|das) (?=\S)/, '')[0] || '?').toUpperCase();

// ---- Aufdecken ----
function reveal() {
  const c = cur(); if (!c || c.phase !== 'guess') return;
  c.guess = ui.dial.value; c.phase = 'reveal'; c.year = years.yearFor(track()); c.artist = null; c.title = null;
  clearTimeout(timer);
  saveRound(); showCard(true);
  // Musik läuft zum Aufdecken weiter. Das hält auch Spotify auf dem iPhone wach.
  if (S.settings.keep && audio.state === 'paused' && c.play) start(position());
  else if (!S.settings.keep && audio.state === 'playing') toggle();
}

function showCard(animate) {
  const c = cur(); const t = track();
  const quick = !animate || calm();
  ui.el.dataset.phase = 'reveal'; ui.ring.classList.remove('on'); ui.secs.textContent = '';
  const year = h('div.bigyear', { 'aria-label': `Jahr ${c.year}` }, String(quick ? c.year : c.guess));
  const diff = h('div.diff'); const tip = h('div.tip');
  const sub = h('div.subrow');
  const pts = h('div.pts', { role: 'status' });
  const face = h('article.face.res',
    year, h('div.diffrow', diff, tip),
    h('div.song', cover(t.img, 'cover', ''), h('div.meta', h('h2', niceTitle(t.title)), h('p', t.artists.join(', ')), t.album ? h('small', t.album) : '')), sub);
  const card = h('div.card3d', h('div.face.ask', h('span', 'Euer Tipp'), h('b', String(c.guess))), face);
  const mini = btn('minidisc', [h('span.vinyl', h('span.tint'), h('span.label'))], toggle, { 'aria-label': 'Musik an oder aus' });
  const answer = (field, label) => {
    const no = btn('ans.no', 'Nicht gewusst', () => pick(false)), yes = btn('ans.yes', 'Gewusst', () => pick(true));
    const paint = () => { no.setAttribute('aria-pressed', String(c[field] === false)); yes.setAttribute('aria-pressed', String(c[field] === true)); };
    const pick = (v) => { c[field] = v; saveRound(); paint(); paintPoints(true); };
    paint();
    return h('div.ansrow', { role: 'group', 'aria-label': label }, h('span', label), no, yes);
  };
  const paintPoints = (bump) => {
    const all = scoreOf(round()); const p = all.rows[all.rows.length - 1];
    const bits = [['Jahr', p.year], ['Künstler', p.artist], ['Titel', p.title], ['Hilfe', -p.hints], ['Serie', p.bonus]].filter(([, n]) => n);
    pts.replaceChildren(...(bits.length ? bits.map(([l, n]) => h(`span${n < 0 ? '.minus' : ''}`, h('b', `${n > 0 ? '+' : '−'}${Math.abs(n)}`), l)) : [h('span', 'Noch keine Punkte')]));
    paintScore(bump);
  };
  const paintYear = () => {
    const info = years.info(c.key) || {}; const doubt = !info.manual && !(info.done && info.sure);
    year.textContent = c.year; year.setAttribute('aria-label', `Jahr ${c.year}`);
    face.style.setProperty('--k1', colors(decadeOf(c.year))[0]); face.style.setProperty('--k2', colors(decadeOf(c.year))[1]);
    diff.textContent = diffText(c.guess, c.year); tip.textContent = `Euer Tipp: ${c.guess}`;
    face.dataset.hit = yearPoints(c.guess, c.year);
    sub.replaceChildren(btn('fix', [info.manual ? 'Jahr korrigiert' : doubt ? 'Jahr unsicher, prüfen' : 'Jahr falsch?'], () => fixYear(t, apply)), mini);
    sub.firstChild.classList.toggle('warn', doubt);
    theme(decadeOf(c.year));
  };
  const apply = (y) => { c.year = y; saveRound(); paintYear(); paintPoints(true); };
  paintYear();
  ui.back.replaceChildren(h('div.cardbox', card), h('div.answers', answer('artist', 'Künstler'), answer('title', 'Titel'), pts));
  const last = round().len && doneCount(round()) >= round().len;
  const cta = btn('cta', last ? 'Zur Auswertung' : 'Nächster Song', () => next());
  ui.cta.replaceWith(cta); ui.cta = cta;
  // Schutz vor Doppeltipp: erst nach dem Aufdecken geht es weiter
  if (!quick) { cta.disabled = true; setTimeout(() => { cta.disabled = false; }, 1300); }
  if (quick) { card.classList.add('done'); paintPoints(); return; }

  // Inszenierung: Karte kommt hoch, dreht sich, das Jahr läuft vom Tipp zur Lösung
  theme(decadeOf(c.guess));
  year.textContent = c.guess; diff.textContent = ''; face.classList.add('counting');
  ui.back.classList.add('enter');
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('flip')));
  const T0 = performance.now() + 620; const D = c.guess === c.year ? 0 : 620; let shown = c.guess;
  const me = ui;
  const run = (now) => {
    if (ui !== me || cur() !== c) return;
    const k = D ? Math.min(1, Math.max(0, (now - T0) / D)) : now >= T0 ? 1 : 0;
    const y = Math.round(c.guess + (c.year - c.guess) * (1 - (1 - k) ** 3));
    if (y !== shown) { shown = y; year.textContent = y; tick(); }
    if (k < 1) return requestAnimationFrame(run);
    face.classList.remove('counting'); card.classList.add('done'); paintYear(); paintPoints(true);
    face.classList.add('pop');
    const d = Math.abs(c.guess - c.year);
    if (d === 0) { confetti(decadeOf(c.year), 170); tick(30); } else if (d <= 2) { confetti(decadeOf(c.year), 50); tick(20); }
  };
  requestAnimationFrame(run);
}

// Jahr korrigieren: Vorschläge antippen oder schrittweise ändern
export function fixYear(t, done) {
  const info = years.info(t.key) || { candidates: [] };
  let y = years.yearFor(t) || 1990;
  const num = h('b.stepnum', String(y));
  const step = (d) => { y = Math.max(1900, Math.min(new Date().getFullYear(), y + d)); num.textContent = y; tick(); };
  const save = async (v) => { closeSheet(); await years.setManual(t, v).catch(() => toast('Speichern hat nicht geklappt.')); done?.(v); toast(`${v} gespeichert`); };
  sheet({
    title: 'Welches Jahr stimmt?', cls: 'yearfix',
    body: [
      h('p.songline', h('b', niceTitle(t.title)), ` ${t.artists.join(', ')}`),
      info.why ? h('p.muted', info.why) : '',
      h('div.chips', (info.candidates || []).map((c) => btn('chip', [h('b', String(c.year)), h('small', c.src.map((s) => ({ ISRC: 'MusicBrainz', Suche: 'MusicBrainz' }[s] || s)).filter((x, i, a) => a.indexOf(x) === i).join(' + '))], () => save(c.year)))),
      h('div.stepper', iconBtn('minus', 'Ein Jahr früher', () => step(-1)), num, iconBtn('plus', 'Ein Jahr später', () => step(1))),
    ],
    actions: [btn('cta', 'Dieses Jahr speichern', () => save(y))],
  });
}

function askQuit() {
  const r = round();
  sheet({
    title: 'Pause?', body: h('p', 'Die Runde ist gespeichert. Ihr könnt jederzeit genau hier weitermachen.'),
    actions: [
      btn('cta', 'Weiterspielen', () => closeSheet()),
      btn('ghostbtn', 'Später weiterspielen', () => { closeSheet(); if (audio.state === 'playing') toggle(); awake(false); nav.go('home'); }),
      doneCount(r) ? btn('ghostbtn', 'Runde beenden und auswerten', () => { closeSheet(); finish(); }) : btn('ghostbtn', 'Runde abbrechen', () => { closeSheet(); player.pause().catch(() => {}); stopTimers(); job++; S.round = null; saveRound(); nav.go('home'); }),
    ],
  });
}

// Nach Neustart der App: genau an derselben Stelle weiter
export async function resume() {
  const r = round(); if (!r) return nav.go('home');
  if (!r.cur) return next();
  const c = r.cur;
  if (c.play) { if (!c.play.stopped) audio = { state: 'playing' }; else audio = { state: 'paused' }; } else audio = { state: 'paused', text: 'Antippen zum Abspielen' };
  nav.go('play');
  if (audio.state === 'playing') { awake(true); await onVisible(); }
}
