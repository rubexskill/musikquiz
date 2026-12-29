// Wechsel zwischen den Bildschirmen. Nutzt den Browser-Verlauf, damit „Wischen zum Zurückgehen“ klappt.
import { closeSheets, oldToast } from './ui.js';
const screens = {};
let leave = null, current = null, before = null;
export const screen = (name, build) => { screens[name] = build; };
const render = (name, arg, dir) => {
  closeSheets(); oldToast(); leave?.(); leave = null; before = current; current = name;
  const el = screens[name](arg);
  if (!el) return;
  leave = el.leave ?? null;
  el.classList.add('screen', dir);
  // Doppeltipp: Der zweite Tipp darf nicht schon auf dem neuen Bildschirm landen.
  el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 320);
  document.getElementById('app').replaceChildren(el);
  dispatchEvent(new Event('bildschirm'));
};
export const go = (name, arg = null, { replace = false } = {}) => {
  const depth = (history.state?.depth ?? 0) + (replace ? 0 : 1);
  history[replace ? 'replaceState' : 'pushState']({ name, arg, depth }, '');
  render(name, arg, replace ? 'fade' : 'in');
};
export const back = () => (history.state?.depth ? history.back() : go('home', null, { replace: true }));
export const redraw = () => render(history.state?.name ?? 'home', history.state?.arg ?? null, 'still');
export const here = () => current;
export const cameFrom = () => before;
addEventListener('popstate', (e) => { if (e.state?.name) render(e.state.name, e.state.arg, 'out'); });
