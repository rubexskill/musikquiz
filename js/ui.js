// Kleine Helfer für die Oberfläche: Elemente bauen, Blätter öffnen, Meldungen, Tastatur.
import { explain } from './errors.js';

const real = (kids) => kids.flat(Infinity).filter((x) => x != null && x !== false);
export const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v != null && k.startsWith('aria-')) { el.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k in el && !['list', 'type', 'switch'].includes(k) && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...real(kids));
  return el;
};
// Inhalt austauschen. „false“ und „null“ fallen weg, statt als Text zu erscheinen.
export const put = (el, ...kids) => el.replaceChildren(...real(kids));

const P = {
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', next: 'M9 5l7 7-7 7',
  again: 'M4.5 12a7.5 7.5 0 1 0 2.6-5.7M4.5 4.5v4h4', later: 'M5 6l7 6-7 6zM13 6l7 6-7 6z', skip: 'M6 6l9 6-9 6zM18 6v12',
  play: 'M8 5.5l11 6.5-11 6.5z', pause: 'M8.5 6v12M15.5 6v12', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5',
  clock: 'M12 7v5l3.5 2M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', bulb: 'M9.5 17.5h5M10.5 20.5h3M8.8 14.6a5.6 5.6 0 1 1 6.4 0c-.5.4-.7.9-.7 1.4v1.5h-5V16c0-.5-.2-1-.7-1.4z',
  rew: 'M12 4.6a7.9 7.9 0 1 1-7.5 5.4M12.6 1.8L9.4 4.7l3.2 2.9', fwd: 'M12 4.6a7.9 7.9 0 1 0 7.5 5.4M11.4 1.8l3.2 2.9-3.2 2.9',
  heart: 'M12 20.2C7 16.4 3.8 13.3 3.8 9.4A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8.2 1.8c0 3.9-3.2 7-8.2 10.8z', dots: 'M5.5 12h.01M12 12h.01M18.5 12h.01', image: 'M12 15V4M8 7.5L12 3.5l4 4M5 13v6h14v-6', notes: 'M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  chart: 'M5 20v-6M12 20V4.5M19 20V10', phone: 'M8.5 3.5h7a1.7 1.7 0 0 1 1.7 1.7v13.6a1.7 1.7 0 0 1-1.7 1.7h-7a1.7 1.7 0 0 1-1.7-1.7V5.2a1.7 1.7 0 0 1 1.7-1.7zM11 17.4h2',
  out: 'M9 5h10v10M19 5L6 18', search: 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5', pen: 'M5 19l1-4L16 5l3 3L9 18z',
};
const FILLED = ['later', 'skip', 'play'];
export const icon = (name, size = 24) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'icon');
  const p = document.createElementNS(s.namespaceURI, 'path');
  if (name === 'flame') { p.setAttribute('d', 'M12.8 2c.4 3.3-1.2 5-2.9 6.9-.6-.8-.8-1.6-.8-2.5C6.7 8.5 5 11.5 5 14.7a7 7 0 0 0 14 0c0-4.2-3.2-5.9-4.2-8.6C14.3 4.7 13.9 3.2 12.8 2zM12.1 20a3 3 0 0 1-3-3.1c0-1.8 1.5-2.7 2.5-4.3.3 1.4 1 1.9 1.8 2.6.9.8 1.7 1.5 1.7 2.8A3 3 0 0 1 12.1 20z'); p.setAttribute('fill-rule', 'evenodd'); p.setAttribute('fill', 'currentColor'); }
  else {
    p.setAttribute('d', P[name]); p.setAttribute('fill', FILLED.includes(name) ? 'currentColor' : 'none');
    p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', name === 'dots' ? '3.2' : '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  }
  s.append(p); return s;
};

export const button = (label, onclick, cls = '', extra = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick, ...extra }, label);
export const iconButton = (name, label, onclick, cls = '') => h('button', { type: 'button', class: `ib ${cls}`, 'aria-label': label, onclick }, icon(name));
export const segmented = (options, value, onChange, label) => {
  const el = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const paint = (v) => [...el.children].forEach((b, i) => { const on = options[i][0] === v; b.setAttribute('aria-checked', on); if (on) el.style.setProperty('--i', i); });
  el.style.setProperty('--n', options.length);
  el.append(...options.map(([v, text]) => h('button', { type: 'button', role: 'radio', onclick: () => { paint(v); tick(); onChange(v); } }, text)));
  paint(value);
  return el;
};

// Haptik: iOS kennt keine Vibration im Web. Ein unsichtbarer Schalter tickt ersatzweise
// (iOS 17.4 bis 26.4; danach hat Apple das für per Code ausgelöste Schalter abgestellt).
let ghost;
export const tick = () => {
  if (navigator.vibrate) { try { navigator.vibrate(6); } catch { /* nicht erlaubt */ } return; }
  ghost ??= document.body.appendChild(h('label', { class: 'ghost', 'aria-hidden': 'true' }, h('input', { type: 'checkbox', switch: true, tabindex: '-1' })));
  ghost.click();
};

// ---- Meldung unten ----
let toastTimer, toastAt = 0;
export const toast = (text) => {
  const t = document.getElementById('toast');
  t.replaceChildren(h('span', {}, text)); t.classList.add('on'); toastAt = Date.now();
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
};
// Auf dem nächsten Bildschirm hat eine alte Meldung nichts mehr zu suchen. Eine ganz frische gehört zum Wechsel und bleibt.
export const oldToast = () => { if (Date.now() - toastAt > 500) document.getElementById('toast').classList.remove('on'); };

// ---- Blatt von unten ----
let closeSheet = null;
export const sheet = (title, content, { onClose, label, cls = '' } = {}) => {
  closeSheet?.();
  const layer = document.getElementById('layer');
  let done = false;
  const close = () => {
    if (done) return; done = true; closeSheet = null;
    wrap.classList.remove('on'); setTimeout(() => wrap.remove(), 260);
    document.removeEventListener('keydown', esc); onClose?.();
  };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const box = h('section', { class: `sheet ${cls}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title || label });
  const wrap = h('div', { class: 'scrim new', onclick: (e) => { if (e.target === wrap && !wrap.classList.contains('new')) close(); } }, box);
  box.append(h('header', {}, h('h2', {}, title), iconButton('close', 'Schließen', close)), h('div', { class: 'sheet-body' }, typeof content === 'function' ? content(close) : content));
  layer.append(wrap); document.addEventListener('keydown', esc);
  wrap.offsetHeight; wrap.classList.add('on'); setTimeout(() => wrap.classList.remove('new'), 300); // ein Doppeltipp schließt das Blatt nicht gleich wieder
  closeSheet = close;
  return close;
};
export const closeSheets = () => { closeViewer?.(); closeSheet?.(); };

// ---- Ein Bild im Vollbild, über allem anderen ----
let closeViewer = null;
export const viewer = (src, big, label) => {
  closeViewer?.();
  const from = document.activeElement, pic = h('img', { src, alt: label, width: 640, height: 640, draggable: 'false' }), born = Date.now();
  const close = () => {
    if (closeViewer !== close) return; closeViewer = null;
    // Beim Ausblenden fängt das Bild noch alle Tipps ab: Unter dem X liegt sonst „Runde verlassen“.
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); setTimeout(() => el.remove(), 380);
    document.removeEventListener('keydown', key, true); if (from?.isConnected) from.focus?.({ preventScroll: true });
  };
  const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } else if (e.key === 'Tab') e.preventDefault(); };
  const x = iconButton('close', 'Schließen', close);
  const el = h('div', { class: 'viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': label, onclick: (e) => { if (e.target === el && Date.now() - born > 400) close(); } }, pic, x);
  document.getElementById('layer').append(el); document.addEventListener('keydown', key, true);
  el.offsetHeight; el.classList.add('on'); x.focus({ preventScroll: true }); closeViewer = close;
  // Erst das kleine Bild, das schon da ist. Das scharfe kommt, sobald es geladen ist.
  if (big && big !== src) { const sharp = new Image(); sharp.src = big; sharp.decode().then(() => { pic.src = big; }, () => {}); }
};

export const confirmSheet = (title, text, yes, onYes, cls = '') => sheet(title, (close) => [h('p', {}, text), h('div', { class: 'stack' }, button(yes, () => { close(); onYes(); }, cls), button('Abbrechen', close, 'quiet'))]);

export const errorCard = (e, actions = {}) => {
  const x = explain(e), own = actions[x.action], act = own ?? actions.retry;
  return h('div', { class: 'errcard', role: 'alert' }, h('strong', {}, x.title), h('p', {}, x.text), act && x.label && button(own ? x.label : 'Nochmal versuchen', act, 'small'));
};

// Nichts darf hängen bleiben: Nach „ms“ meldet sich jede Ladeanzeige mit einem Ausweg.
export const withLimit = (promise, ms, error) => {
  let t;
  return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(error), ms); })]).finally(() => clearTimeout(t));
};

// ---- Kein Zoom: weder mit zwei Fingern noch per Doppeltipp, und die Seite selbst scrollt nie ----
export const lockZoom = () => {
  const no = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(ev, no, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || (e.scale ?? 1) !== 1) no(e); }, { passive: false });
  addEventListener('wheel', (e) => { if (e.ctrlKey) no(e); }, { passive: false });
  // Falls iPadOS doch einmal gezoomt hat (etwa über die Bedienungshilfen): auf Normalgröße zurückstellen.
  const meta = document.querySelector('meta[name=viewport]'), plain = meta?.content, vv = window.visualViewport;
  vv?.addEventListener('resize', () => { if (meta && vv.scale > 1.02) { meta.content = `${plain}, minimum-scale=1`; setTimeout(() => { meta.content = plain; }, 60); } });
  addEventListener('scroll', () => { if (!document.activeElement?.matches?.('input, textarea')) window.scrollTo(0, 0); });
};

// iPadOS meldet Home-Bildschirm-Apps manchmal eine Höhe, die um die Statusleiste zu kurz ist: unten bleibt ein
// Streifen, in dem nichts gezeichnet wird. Der Hintergrund reicht deshalb bis 100vh. Der Inhalt aber nicht:
// „--low“ hält ihn aus dem Streifen heraus, sonst wäre unten die Hälfte abgeschnitten.
export const fillScreen = () => {
  const probe = document.body.appendChild(h('i', { class: 'probe', 'aria-hidden': 'true' }));
  const fit = () => { const gap = probe.offsetHeight - window.innerHeight, short = navigator.standalone && gap > 0 && gap <= 80;
    document.body.style.height = short ? `${probe.offsetHeight}px` : ''; document.documentElement.style.setProperty('--low', `${short ? gap : 0}px`); };
  fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300));
};

// ---- Tastatur: Das aktive Feld bleibt immer sichtbar ----
export const watchKeyboard = () => {
  const vv = window.visualViewport; let lifted = null, hold = 0, later = 0;
  const field = () => (document.activeElement?.matches?.('input:not([type=range]):not([type=checkbox]), textarea') ? document.activeElement : null);
  const fit = () => {
    const kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
    const el = field();
    // Ein Tipp auf einen Knopf schließt die Tastatur. Die Seite rückt erst zurück, wenn er angekommen ist, sonst geht er daneben.
    clearTimeout(later); if (!el && Date.now() < hold) { later = setTimeout(fit, 120); return; }
    document.documentElement.style.setProperty('--kb', `${el && kb > 80 ? kb : 0}px`);
    // Bildschirme ohne eigenes Scrollen (Startseite mit Client ID) rücken so weit hoch, dass das Feld über der Tastatur steht.
    const page = el && !el.closest('.scroll, .sheet-body') ? el.closest('.screen') : null;
    if (lifted && lifted !== page) lifted.style.translate = '';
    lifted = page;
    if (!el) return;
    const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight, r = el.getBoundingClientRect();
    if (page) { const up = -parseFloat(page.style.translate.split(' ')[1] ?? 0); page.style.translate = `0px ${-Math.max(0, Math.round(r.bottom + up - bottom + 24))}px`; return; }
    if (r.bottom > bottom - 16 || r.top < (vv?.offsetTop ?? 0) + 60) {
      const box = el.closest('.scroll, .sheet-body');
      if (box) box.scrollTop += r.top - ((vv?.offsetTop ?? 0) + Math.min(140, (vv?.height ?? 600) * 0.3));
    }
  };
  vv?.addEventListener('resize', () => requestAnimationFrame(fit)); vv?.addEventListener('scroll', fit);
  document.addEventListener('pointerdown', () => { if (field()) hold = Date.now() + 350; }, true);
  document.addEventListener('focusin', () => { fit(); setTimeout(fit, 350); });
  document.addEventListener('focusout', () => setTimeout(() => { fit(); if (!field()) window.scrollTo(0, 0); }, 60));
};
