// Kleine Bausteine, die mehrere Bildschirme teilen, auch das Handy im Party-Modus. Hier wird nichts gespeichert und nichts entschieden.
import { h, icon } from './ui.js';
import { decadeClass } from './card.js';
import { decadeName } from './pool.js';
import { clue, clueText } from './text.js';

export const WHAT = { title: 'Titel', artist: 'Künstler' };
export const flame = (n, cls = '') => h('span', { class: `flame ${n ? '' : 'cold'} ${cls}`, 'aria-label': `Serie: ${n}` }, icon('flame', 22), h('b', {}, String(n)));
export const fact = (big, text, cls = '') => h('div', { class: `fact ${cls}` }, h('b', {}, big), h('span', {}, text));
export const facts = (...list) => { const l = list.flat().filter(Boolean); return h('div', { class: `facts n${l.length}`, vars: { '--n': l.length } }, l); };
// Balken je Jahrzehnt. list: [{ d, value (0 bis 1), text }]
export const decadeBars = (list, label) => h('div', { class: 'bars told', role: 'group', 'aria-label': label }, list.map((x) => h('div', { class: `bar-d ${decadeClass(x.d)} ${x.text ? '' : 'off'}`, vars: { '--h': x.value }, role: 'img', 'aria-label': `${decadeName(x.d)}: ${x.say ?? (x.text || 'nichts')}` }, h('b', {}, x.text), h('i'), h('span', {}, String(x.d % 100).padStart(2, '0')))));

// Hinweis mit Anfangsbuchstaben und Wortlängen, groß in einer eigenen Zeile. Lange Titel brechen zwischen den Wörtern um.
export const clueOf = (key, value) => ({ key, words: clue(value), text: clueText(value), size: value.length > 48 ? 'huge' : value.length > 26 ? 'long' : '' });
export const clueRow = ({ key, words, text, size }) => h('div', { vars: { '--w': Math.max(...words.map((w) => w.length)) }, class: `clue ${size}`, role: 'text', 'aria-label': `${WHAT[key]}: ${text}` }, h('span', { class: 'clue-name' }, WHAT[key]),
  h('span', { class: 'clue-words', 'aria-hidden': 'true' }, words.map((w) => h('span', { class: 'clue-word' }, w.map((x) => (x === null ? h('i') : /[\p{L}\p{N}]/u.test(x) ? h('i', {}, x) : h('u', {}, x)))))));
// Knopf für einen Hinweis. open: was dahintersteht, sobald er angetippt wurde.
export const hintChip = (text, open, onclick) => h('button', { type: 'button', class: `chip ${open ? 'open' : ''}`, 'aria-label': open ? `${text}: ${open}` : `Hinweis: ${text}`, onclick }, h('span', {}, text), open && h('b', {}, open));
export const bulb = () => h('span', { class: 'bulb', 'aria-hidden': 'true' }, icon('bulb', 20));
// „gewusst“ oder „nicht gewusst“. Ein echter Schalter liegt unsichtbar über dem Knopf: So gibt iOS beim Antippen spürbares Feedback.
export const knewSwitch = (key, on, onChange) => {
  const text = h('b', {}), box = h('input', { type: 'checkbox', switch: true, role: 'switch', 'aria-label': `${WHAT[key]} gewusst`, onchange: () => { mark(); onChange(box.checked); } });
  const el = h('label', { class: 'knew' }, h('span', {}, WHAT[key]), text, box), mark = () => { el.classList.toggle('yes', box.checked); text.textContent = box.checked ? 'gewusst' : 'nicht gewusst'; };
  box.checked = on; mark(); el.set = (v) => { if (box.checked !== v) { box.checked = v; mark(); } }; return el;
};
export const knewFixed = (key, ok) => h('div', { class: `knew fixed ${ok ? 'yes' : ''}` }, h('span', {}, WHAT[key]), h('b', {}, ok ? 'richtig' : 'falsch'));
