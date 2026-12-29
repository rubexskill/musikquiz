// Jahresrad als Radio-Skala. Es ist eine echte Scroll-Leiste mit Einrasten: So übernimmt iOS
// Schwung und Dämpfung selbst, und nichts ruckelt.
import { h, tick } from './ui.js';

const STEP = 22; // Pixel je Jahr, muss zu --step in app.css passen

export const dial = ({ from, to, value, onInput, label = 'Jahr' }) => {
  let year = value, shown = null, touched = false, led = false, frame = 0;
  const strip = h('div', { class: 'dial-strip' });
  for (let y = from; y <= to; y++) {
    const kind = y % 10 === 0 ? 'ten' : y % 5 === 0 ? 'five' : '';
    strip.append(h('i', { class: kind, 'data-y': y % 10 === 0 ? y : null }));
  }
  const rail = h('div', { class: 'dial-rail', tabindex: '0', role: 'slider', 'aria-label': label, 'aria-valuemin': from, 'aria-valuemax': to }, strip);
  const el = h('div', { class: 'dial' }, rail, h('b', { class: 'needle', 'aria-hidden': 'true' }));
  const clamp = (y) => Math.max(from, Math.min(to, y));
  const show = () => {
    if (year === shown) return;
    if (touched && shown !== null) tick();
    shown = year; rail.setAttribute('aria-valuenow', year); onInput(year, touched);
  };
  const go = (y, smooth) => { year = clamp(y); rail.scrollTo({ left: (year - from) * STEP, behavior: smooth ? 'smooth' : 'instant' }); if (!smooth) show(); };
  const touch = () => { led = false; if (!touched) { touched = true; onInput(year, true); } };
  rail.addEventListener('scroll', () => {
    frame ||= requestAnimationFrame(() => { frame = 0; if (!touched || led) return; year = clamp(from + Math.round(rail.scrollLeft / STEP)); show(); });
  }, { passive: true });
  for (const ev of ['touchstart', 'wheel']) rail.addEventListener(ev, touch, { passive: true });

  // Maus: ziehen. Kurzes Antippen springt zum getroffenen Jahr.
  let drag = null;
  rail.addEventListener('pointerdown', (e) => { touch(); drag = { x: e.clientX, left: rail.scrollLeft, moved: false, mouse: e.pointerType === 'mouse' }; if (drag.mouse) { rail.setPointerCapture(e.pointerId); rail.classList.add('drag'); } });
  rail.addEventListener('pointermove', (e) => { if (!drag) return; if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true; if (drag.mouse) rail.scrollLeft = drag.left - (e.clientX - drag.x); });
  const end = (e) => {
    if (!drag) return; const d = drag; drag = null; rail.classList.remove('drag');
    if (e.type === 'pointercancel') return;
    if (!d.moved) { const r = rail.getBoundingClientRect(); go(year + Math.round((e.clientX - r.left - r.width / 2) / STEP), true); }
    else if (d.mouse) go(Math.round(rail.scrollLeft / STEP) + from, true);
  };
  rail.addEventListener('pointerup', end); rail.addEventListener('pointercancel', end);
  rail.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (d) { e.preventDefault(); touch(); go(year + d); }
  });
  // Nach Drehen des Geräts steht die Skala wieder auf demselben Jahr.
  const ro = new ResizeObserver(() => { rail.scrollLeft = (year - from) * STEP; }); ro.observe(rail);
  return { el, span: { from, to }, set: (y, isTouched = false) => { led = false; touched = isTouched; shown = null; go(y); onInput(year, touched); },
    // Ein anderes Gerät dreht am Rad (Party-Modus): Das Jahr gilt sofort, die Skala gleitet hinterher.
    lead: (y) => { touched = led = true; year = shown = clamp(y); rail.setAttribute('aria-valuenow', year); rail.scrollTo({ left: (year - from) * STEP, behavior: 'smooth' }); onInput(year, true); },
    get value() { return touched ? year : null; }, stop: () => ro.disconnect() };
};
