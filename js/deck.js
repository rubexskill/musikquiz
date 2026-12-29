// Die Player-Leiste und alles, was dahinter läuft: Abspielen, Pause, Spulen, Abgleich mit Spotify.
// Titel, Künstler und Cover kommen hier nirgends vor.
import { AppError } from './errors.js';
import { h, icon, put, tick, withLimit } from './ui.js';
import { learn, markOff } from './state.js';
import { akin, sameSong } from './text.js';
import { aboutTrack } from './spotify.js';
import * as player from './player.js';

const time = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const CHECK = 6000; // so oft wird die Zeit mit Spotify abgeglichen
const DOUBT = 6500; // so lange darf Spotify nach dem Start noch etwas anderes melden, bevor die App etwas unternimmt
const SLOW = 'Spotify braucht einen Moment …';
let main = null;    // die Leiste der laufenden Runde, damit ein anderer Song sie kurz unterbrechen darf

// c ist der gespeicherte Stand { pos, t }: Position in Millisekunden zum Zeitpunkt t.
export const createDeck = ({ onState = () => {}, onFail, onSkip, onHeard = () => {}, save = () => {}, isMain = false }) => {
  let song = null, c = null, playing = false, busy = false, sent = 0, gap = CHECK, checkT = 0, seekT = 0, drag = null, lent = false, gone = false, moved = false;
  // proof: Nach dem Startbefehl ist noch offen, ob Spotify wirklich diesen Song spielt. foreign: In Spotify läuft etwas anderes.
  // twin: die Nummer, unter der Spotify ihn gerade spielt. told: Spotifys Auskunft zu diesem Song.
  let proof = null, foreign = false, twin = '', told = null;

  const now = h('span', { class: 'p-time' }, '0:00'), rest = h('span', { class: 'p-time end' }, '0:00');
  const fill = h('i', { class: 'p-fill' }), knob = h('b', { class: 'p-knob' });
  const track = h('div', { class: 'p-track', role: 'slider', tabindex: '0', 'aria-label': 'Stelle im Song', 'aria-valuemin': '0' }, h('span', { class: 'p-line' }, fill), knob);
  const key = (name, label, fn, cls = '', text) => h('button', { type: 'button', class: `p-key ${cls}`, 'aria-label': label, onclick: fn }, icon(name, 34), text && h('small', { 'aria-hidden': 'true' }, text));
  const main1 = key('play', 'Abspielen', () => toggle(), 'big');
  const el = h('div', { class: 'deck' }, h('div', { class: 'p-row' }, now, track, rest),
    h('div', { class: 'p-keys' }, key('rew', '15 Sekunden zurück', () => jump(-15000), '', '15'), main1, key('fwd', '15 Sekunden vor', () => jump(15000), '', '15'), onSkip && key('skip', 'Überspringen', () => onSkip(), 'skip')));

  const dur = () => song?.durationMs || 0;
  const where = () => {
    if (!c) return 0;
    const p = c.pos + (playing && !busy && !proof?.late ? Date.now() - c.t : 0); // solange Spotify noch startet, steht die Zeit
    return dur() ? (player.looping() ? p % dur() : Math.min(p, dur())) : p;
  };
  const paint = () => {
    const d = dur() || 1, p = drag?.at ?? where();
    now.textContent = time(p); rest.textContent = `−${time(d - p)}`;
    track.style.setProperty('--q', Math.min(1, p / d));
    track.setAttribute('aria-valuemax', Math.round(d / 1000)); track.setAttribute('aria-valuenow', Math.round(p / 1000)); track.setAttribute('aria-valuetext', `${time(p)} von ${time(d)}`);
  };
  const setPlaying = (on, text = '') => {
    playing = on; put(main1, icon(on ? 'pause' : 'play', 34)); main1.setAttribute('aria-label', on ? 'Pause' : 'Abspielen'); el.classList.toggle('on', on);
    onState(on, text); paint(); plan(on ? 1800 : 0);
  };
  const stand = (pos) => { c.pos = pos; c.t = Date.now(); save(); };

  // ---- Abgleich mit Spotify ----
  const plan = (ms = gap) => { clearTimeout(checkT); if (ms && (playing || foreign) && !gone) checkT = setTimeout(() => check(), ms); };
  const adopt = (s, lag = 0) => {
    if (Date.now() - sent < 1200) return;
    let ours = sameSong(s?.item, song) || (!!s?.is_playing && (!s.item || s.item.id === twin));
    if (proof && playing) {
      if (!ours && s?.is_playing && akin(s.item, song) && Math.abs((s.progress_ms ?? 0) - proof.from - (Date.now() - proof.t)) < 5000) { ours = true; twin = s.item.id; }
      const used = proof.left || Date.now() - proof.t > 20000 || (ours && !s.is_playing && (s.progress_ms ?? 0) > proof.from + 1500); // inzwischen hat jemand in Spotify getippt
      if (!(ours && s.is_playing) && !used) return doubt(s, ours);
      const late = proof.late; proof = null;
      if (ours && s.is_playing) { onHeard(); if (late) { stand((s.progress_ms ?? 0) + lag); onState(true, '', true); return paint(); } }
    }
    if (!s?.is_playing) { if (playing) { const end = dur() && where() > dur() - 2500; stand(end ? 0 : s?.progress_ms ?? where()); setPlaying(false, end ? 'Song zu Ende' : 'Pause'); } return; }
    // Wirklich etwas anderes: Musik und Anzeige bleiben, wie sie sind. Es wird weiter nachgesehen, falls unser Song zurückkommt.
    if (s.item && !ours) { if (foreign) return; stand(where()); foreign = true; return setPlaying(false, 'In Spotify läuft gerade etwas anderes'); }
    foreign = false; stand((s.progress_ms ?? where()) + lag);
    if (!playing) setPlaying(true); else { onState(true, ''); paint(); }
  };
  // Gestartet, aber Spotify meldet noch etwas anderes. Oft ist nur die Antwort alt. Manchmal führt Spotify den Song hier unter einer
  // anderen Nummer, und manchmal läuft er hier gar nicht: Danach fragen wir gezielt. Hilft auch ein zweiter Start nicht, geht es ohne ihn weiter.
  const doubt = (s, ours) => {
    const p = proof;
    if (!p.late) { stand(p.from); p.late = true; onState(true, SLOW); paint(); }
    if (!told) ask(p);
    if (Date.now() - p.t < DOUBT) return;
    if (!p.again) return begin(p.from, true);
    // Steht unser Song bereit und bleibt still, oder meldet sich gar kein Gerät, dann schläft Spotify. Sonst liegt es am Song.
    if (ours || !s?.item) { player.unsure(); giveUp('device'); } else giveUp('song');
  };
  const ask = async (p) => {
    const s = song; told = {}; const r = await aboutTrack(s.id).catch(() => null); if (!r || song !== s) return;
    told = r; if (r.off) markOff(s.id); else learn(s, r.id);
    if (proof === p && !busy && playing) { if (r.off) giveUp('song', true); else plan(100); }
  };
  const giveUp = (code, sure = false) => { const at = proof.from; proof = null; player.drop(); stand(at); setPlaying(false); onFail?.(new AppError(code, { sure })); };
  const check = async () => {
    if (!song || busy || lent || drag || document.visibilityState !== 'visible') return plan();
    const mine = song, order = sent, t0 = performance.now(); let lost = false;
    try {
      const s = await player.state();
      gap = CHECK;
      if (song === mine && sent === order && !busy && !lent && !drag) adopt(s, (performance.now() - t0) / 2);
    } catch { gap = Math.min(60000, gap * 2); lost = true; }
    plan(Date.now() - sent < 1300 ? 1500 : proof && !lost ? 1400 : gap); // direkt nach einem Befehl ist die Antwort noch alt: gleich nochmal fragen
  };

  // ---- Befehle ----
  const begin = async (ms, again = false) => {
    if (!song) return;
    const s = song, mine = busy = {}; clearTimeout(seekT); moved = false; proof = null; foreign = false;
    const slow = setTimeout(() => { if (busy === mine && playing) onState(true, SLOW); }, 3500);
    stand(ms); setPlaying(true, again ? SLOW : 'Startet …');
    try {
      const live = await withLimit(player.play(s, ms, { alt: again }), 25000, new AppError('timeout'));
      if (busy !== mine || gone) return;
      busy = false; sent = Date.now();
      if (!playing) return;
      // Weiß Spotify schon, wo der Song steht, gilt das. Sonst springt die Zeit beim Starten zurück.
      if (!moved) stand(live?.is_playing ? live.progress_ms ?? ms : ms);
      if (live?.is_playing) onHeard(); else proof = { from: c.pos, t: Date.now(), again, late: again, left: false };
      if (again && proof) onState(true, SLOW); else onState(true, '', true);
      if (moved) seekTo(where());
    } catch (e) {
      if (busy !== mine || gone) return;
      busy = false; player.drop(); setPlaying(false); onFail?.(e);
    } finally { clearTimeout(slow); if (song === s) plan(1800); }
  };
  const stop = async (text = 'Pause') => {
    if (!song) return;
    stand(where()); busy = false; proof = null; foreign = false; clearTimeout(seekT); sent = Date.now(); setPlaying(false, text);
    await player.pause();
  };
  const toggle = () => { if (!song) return; tick(); if (playing) stop().catch((e) => onFail?.(e)); else begin(c.pos); };
  const seekTo = (ms) => {
    if (!song) return;
    stand(Math.max(0, Math.min(dur() ? dur() - 1500 : ms, ms))); sent = Date.now(); if (proof) proof.from = c.pos; paint();
    if (busy) { moved = true; return; } // wird nachgeholt, sobald der Song wirklich läuft
    onState(playing, ''); if (!playing) return;
    // Mehrmals schnell tippen: Nur die letzte Stelle geht an Spotify.
    clearTimeout(seekT); const s = song;
    seekT = setTimeout(async () => {
      sent = Date.now();
      try { await player.seek(where()); sent = Date.now(); plan(1500); } catch (e) { if (song !== s || !playing) return; if (['device', 'restricted'].includes(e.code)) begin(where()); else { setPlaying(false); onFail?.(e); } }
    }, 220);
  };
  const jump = (d) => { tick(); seekTo(where() + d); };

  // ---- Ziehen: überall auf der Leiste, kurzes Antippen springt dorthin ----
  const share = (x) => { const r = track.getBoundingClientRect(); return (x - r.left) / r.width; };
  track.addEventListener('pointerdown', (e) => {
    if (!song || !dur()) return;
    track.setPointerCapture(e.pointerId); drag = { x: e.clientX, from: where(), at: where(), moved: false }; el.classList.add('drag'); paint();
  });
  track.addEventListener('pointermove', (e) => {
    if (!drag) return; const w = track.getBoundingClientRect().width;
    if (Math.abs(e.clientX - drag.x) > 4) drag.moved = true;
    if (drag.moved) { drag.at = Math.max(0, Math.min(dur() - 1500, drag.from + ((e.clientX - drag.x) / w) * dur())); paint(); }
  });
  const drop = (e) => {
    if (!drag) return; const d = drag; drag = null; el.classList.remove('drag');
    if (e.type === 'pointercancel') return paint();
    seekTo(d.moved ? d.at : share(e.clientX) * dur());
  };
  track.addEventListener('pointerup', drop); track.addEventListener('pointercancel', drop);
  track.addEventListener('keydown', (e) => { const d = { ArrowLeft: -5000, ArrowRight: 5000, ArrowDown: -5000, ArrowUp: 5000 }[e.key]; if (d) { e.preventDefault(); seekTo(where() + d); } });

  const clock = setInterval(() => {
    if (!playing || drag) return;
    paint();
    // Ohne Wiederholung würde Spotify gleich von selbst etwas anderes spielen: kurz vorher anhalten.
    if (dur() && !player.looping() && !busy && Date.now() - sent > 3000 && where() > dur() - 900) { stand(0); sent = Date.now(); setPlaying(false, 'Song zu Ende'); player.pause().catch(() => {}); }
  }, 400);

  // Wer direkt nach dem Start zu Spotify wechselt, darf dort etwas anderes antippen, ohne dass die App dazwischenfunkt.
  const away = () => { if (proof && document.visibilityState !== 'visible') proof.left = true; }; document.addEventListener('visibilitychange', away);

  const deck = {
    el, where, begin, stop, seekTo, toggle, check, paint,
    get playing() { return playing; }, get busy() { return !!busy; },
    load: (s, state) => { song = s; c = state; busy = false; proof = null; foreign = false; twin = ''; told = null; clearTimeout(checkT); clearTimeout(seekT); playing = false; setPlaying(false); el.inert = !s; },
    // Ein anderer Song darf kurz dazwischen. Danach geht es an derselben Stelle weiter.
    lend: () => { if (lent) return; lent = { playing }; if (playing) { stand(where()); busy = false; setPlaying(false, 'Pause'); } busy = false; proof = null; foreign = false; },
    get lending() { return !!lent; },
    giveBack: (other) => { const l = lent; lent = false; if (gone || !song) return; if (l?.playing) begin(c.pos); else if (other) player.pause().catch(() => {}); },
    end: () => { gone = true; document.removeEventListener('visibilitychange', away); clearInterval(clock); clearTimeout(checkT); clearTimeout(seekT); if (main === deck) main = null; },
  };
  if (isMain) main = deck;
  return deck;
};
export const mainDeck = () => main;
