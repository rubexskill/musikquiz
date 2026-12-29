// Die Player-Leiste als reiner Baustein: Fortschritt zum Spulen, 15 s vor und zurück, Pause, Überspringen. Was die Tipps auslösen, sagt
// der Aufrufer. So benutzen iPad (deck.js) und Handy im Party-Modus (guest.js) dieselbe Leiste. Titel und Cover kommen hier nirgends vor.
import { h, icon, put } from './ui.js';

const time = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// where() und dur(): Stelle und Länge in Millisekunden. ready(): Darf gerade gespult werden?
export const playerBar = ({ where, dur, ready = () => dur() > 0, toggle, jump, seek, skip }) => {
  let drag = null;
  const now = h('span', { class: 'p-time' }, '0:00'), rest = h('span', { class: 'p-time end' }, '0:00');
  const fill = h('i', { class: 'p-fill' }), knob = h('b', { class: 'p-knob' });
  const track = h('div', { class: 'p-track', role: 'slider', tabindex: '0', 'aria-label': 'Stelle im Song', 'aria-valuemin': '0' }, h('span', { class: 'p-line' }, fill), knob);
  const key = (name, label, fn, cls = '', text) => h('button', { type: 'button', class: `p-key ${cls}`, 'aria-label': label, onclick: fn }, icon(name, 34), text && h('small', { 'aria-hidden': 'true' }, text));
  const main = key('play', 'Abspielen', () => toggle(), 'big');
  const el = h('div', { class: 'deck' }, h('div', { class: 'p-row' }, now, track, rest),
    h('div', { class: 'p-keys' }, key('rew', '15 Sekunden zurück', () => jump(-15000), '', '15'), main, key('fwd', '15 Sekunden vor', () => jump(15000), '', '15'), skip && key('skip', 'Überspringen', () => skip(), 'skip')));
  const paint = () => {
    const d = dur() || 1, p = drag?.at ?? where();
    now.textContent = time(p); rest.textContent = `−${time(d - p)}`;
    track.style.setProperty('--q', Math.min(1, p / d));
    track.setAttribute('aria-valuemax', Math.round(d / 1000)); track.setAttribute('aria-valuenow', Math.round(p / 1000)); track.setAttribute('aria-valuetext', `${time(p)} von ${time(d)}`);
  };
  const setOn = (on) => { put(main, icon(on ? 'pause' : 'play', 34)); main.setAttribute('aria-label', on ? 'Pause' : 'Abspielen'); el.classList.toggle('on', on); };

  // ---- Ziehen: überall auf der Leiste, kurzes Antippen springt dorthin ----
  const share = (x) => { const r = track.getBoundingClientRect(); return (x - r.left) / r.width; };
  track.addEventListener('pointerdown', (e) => {
    if (!ready()) return;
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
    seek(d.moved ? d.at : share(e.clientX) * dur());
  };
  track.addEventListener('pointerup', drop); track.addEventListener('pointercancel', drop);
  track.addEventListener('keydown', (e) => { const d = { ArrowLeft: -5000, ArrowRight: 5000, ArrowDown: -5000, ArrowUp: 5000 }[e.key]; if (d) { e.preventDefault(); seek(where() + d); } });
  return { el, paint, setOn, get dragging() { return !!drag; } };
};
