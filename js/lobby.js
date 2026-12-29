// Vor einer Runde mit Handys: Spielart wählen, QR-Code zeigen, warten, bis jemand da ist.
import { S, roundName, saveRound, setPref } from './state.js';
import { button, h, icon, iconButton, put, segmented, sheet, tick } from './ui.js';
import { back, go, screen } from './nav.js';
import { firstHint, startRound } from './play.js';
import { closeParty, howTo, newParty, phones, qrTile, useStage, watchPhones } from './party.js';

const KINDS = [['remote', 'Ein Handy für alle', 'Ihr beratet euch. Ein Handy steuert alles.']];
// running: Die Runde läuft schon und bekommt jetzt Handys dazu.
export const partySheet = (running = null, before = () => {}) => sheet('Mit Handys spielen', (close) => {
  const box = h('div', { class: 'party-pick' });
  const paint = () => {
    const kind = 'remote';
    put(box, h('div', { class: 'modes one', role: 'radiogroup', 'aria-label': 'Wer hat ein Handy?' }, KINDS.map(([k, title, text]) => h('button', { type: 'button', class: 'mode', role: 'radio', 'aria-checked': k === kind, onclick: () => { setPref('party', k); tick(); paint(); } }, h('b', {}, title), h('span', {}, text)))),
      h('p', { class: 'dimtext' }, 'Die Handys brauchen kein Spotify und keine App, nur die Kamera. Die Musik läuft über dieses Gerät. Am Beamer seht ihr alles wie hier, nur größer.'),
      button('QR-Code zeigen', () => {
        const party = newParty(kind); close(); before();
        if (running) { running.party = party; saveRound(); go('lobby', { game: true }); } else firstHint(() => go('lobby', { party }));
      }, 'main'));
  };
  paint(); return box;
}, { cls: 'party-sheet' });

// arg.party: noch keine Runde, nur der Code. arg.game: Es gibt schon eine, danach geht es dort weiter.
screen('lobby', (arg) => {
  const round = arg?.game ? S.round : arg?.party ? { party: arg.party } : null; if (!round?.party || round.done) { queueMicrotask(() => go('home', null, { replace: true })); return null; }
  const { party } = round, list = h('div', { class: 'lobby-who', role: 'status' }); let on1 = false;
  const go1 = () => { if (on1) return; on1 = true; if (arg.game) back(); else startRound(party, { replace: true }); setTimeout(() => { on1 = false; }, 800); };
  const start = button(arg.game ? 'Weiterspielen' : 'Runde starten', go1, 'main');
  const off = useStage(round, { view: () => ({ phase: 'lobby', button: arg.game ? 'Weiterspielen' : 'Runde starten' }), act: (what) => { if (what === 'start') go1(); } });
  const paint = () => {
    const n = phones().length; start.disabled = !n;
    put(list, h('p', { class: `qr-state ${n ? 'ok' : ''}` }, n ? [icon('check', 26), n === 1 ? 'Ein Handy ist verbunden' : `${n} Handys sind verbunden`] : 'Wartet auf euer Handy …'));
  };
  const offPhones = watchPhones(paint); paint();
  const el = h('div', { class: 'page lobby' }, h('header', { class: 'bar' }, iconButton('back', 'Zurück', () => { if (!arg.game) closeParty(); back(); }), h('h1', {}, 'Handy verbinden', arg.game && h('small', {}, roundName(round))), h('span')),
    h('div', { class: 'lobby-in' }, qrTile(party.code), h('div', { class: 'lobby-side' }, howTo(party.code), list, start)));
  el.leave = () => { off(); offPhones(); };
  return el;
});
