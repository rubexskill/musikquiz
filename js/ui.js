// Kleine Bausteine für die Oberfläche. Text kommt immer als Textknoten hinein, nie als HTML.
import { hapticButton } from './fx.js';

const SVG = 'http://www.w3.org/2000/svg';

export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && !['list', 'form', 'type'].includes(k) && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) { for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k); }

const ICONS = {
  close: 'M5 5l14 14M19 5L5 19', back: 'M15 4l-8 8 8 8', replay: 'M4 5v5h5M4.6 10A8 8 0 1 1 4 13', later: 'M4 6l7 6-7 6zM13 6l7 6-7 6z',
  skip: 'M5 5l10 7-10 7zM19 5v14', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1 1.3 1 2.2h5.200c0-.9.300-1.600 1-2.200A6 6 0 0 0 12 3z', check: 'M4 12.500l5.500 5.500L20 7',
  play: 'M7 4l13 8-13 8z', pause: 'M7 5v14M17 5v14', plus: 'M12 4v16M4 12h16', minus: 'M4 12h16', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', reload: 'M20 5v5h-5M19.400 10A8 8 0 1 0 20 13',
  sets: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  next: 'M9 4l8 8-8 8', ban: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6 6l12 12', out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', flame: 'M12 3c1 4 5 5.500 5 10.500A5 5 0 0 1 12 19a5 5 0 0 1-5-5.500C7 11 8.500 10 9 8c1.500.800 2 2 2 3 1.200-2 1.500-5 1-8z',
};
export function icon(name, size = 24) {
  const s = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: 'ic' })) s.setAttribute(k, v);
  const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}

export function btn(sel, label, onclick, props = {}) {
  const b = h(`button.${sel}`, { type: 'button', onclick, ...props }, label);
  return hapticButton(b);
}
export const iconBtn = (name, label, onclick, cls = '') => btn(`round${cls ? '.' + cls : ''}`, icon(name), onclick, { 'aria-label': label });

export function cover(src, cls = 'cover', alt = '') {
  const box = h(`div.${cls}`);
  if (src) box.append(h('img', { src, alt, decoding: 'async', draggable: 'false', onerror: (e) => e.target.remove() }));
  return box;
}

// Auswahl nebeneinander
export function segment(options, value, onpick, label) {
  const row = h('div.seg', { role: 'radiogroup', 'aria-label': label });
  const paint = (v) => [...row.children].forEach((c, i) => c.setAttribute('aria-checked', String(options[i][0] === v)));
  for (const [v, text] of options) row.append(btn('segbtn', text, () => { paint(v); onpick(v); }, { role: 'radio' }));
  paint(value);
  return row;
}

let toastTimer = 0;
export function toast(text, action) {
  const box = document.getElementById('toast');
  box.replaceChildren(h('span', text), action ? btn('toastbtn', action[0], () => { box.classList.remove('on'); action[1](); }) : '');
  box.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('on'), action ? 9000 : 3200);
}

// Von unten eingeblendetes Blatt. Immer schließbar, es sei denn, der Aufrufer setzt lock.
let current = null;
export function sheet({ title, body = [], actions = [], onclose, cls = '' }) {
  closeSheet();
  const box = h(`div.sheet${cls ? '.' + cls : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div.sheethead', h('h2', title), iconBtn('close', 'Schließen', () => closeSheet(true))),
    h('div.sheetbody', body), actions.length ? h('div.sheetacts', actions) : '');
  const wrap = h('div.sheetwrap', { onclick: (e) => { if (e.target === wrap) closeSheet(true); } }, box);
  document.getElementById('app').append(wrap);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('on')));
  current = { wrap, onclose };
  return box;
}
export function closeSheet(byUser = false) {
  if (!current) return;
  const { wrap, onclose } = current; current = null;
  wrap.classList.remove('on'); wrap.classList.add('off'); wrap.inert = true; wrap.setAttribute('aria-hidden', 'true');
  setTimeout(() => wrap.remove(), 260);
  if (byUser) onclose?.();
}
export const sheetOpen = () => !!current;

export const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export const plural = (n, one, many) => `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`;

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Kopiert'); } catch { toast('Kopieren ging nicht. Bitte lange drücken und markieren.'); }
}

// ---- Tastatur: Die App nimmt immer genau den sichtbaren Platz ein ----
export function watchKeyboard() {
  const vv = window.visualViewport;
  const app = document.getElementById('app');
  if (!vv) return;
  const typing = () => document.activeElement?.matches?.('input:not(.hap):not([type=range]):not([type=checkbox]), textarea');
  const fit = () => {
    const kb = innerHeight - vv.height;
    if (typing() && kb > 60) {
      app.style.height = `${vv.height}px`; app.style.transform = `translateY(${vv.offsetTop}px)`; app.classList.add('kb');
      const el = document.activeElement;
      requestAnimationFrame(() => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    } else {
      app.style.height = ''; app.style.transform = ''; app.classList.remove('kb');
    }
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
  document.addEventListener('focusin', () => setTimeout(fit, 60));
  document.addEventListener('focusout', () => setTimeout(() => { fit(); if (!typing()) window.scrollTo(0, 0); }, 80));
}
