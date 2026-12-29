// Vor einer Runde mit Handys: Spielart wählen, QR-Code zeigen, warten, bis jemand da ist.
import { S, pref, roundName, saveRound, setPref } from './state.js';
import { button, h, icon, iconButton, put, segmented, sheet, tick } from './ui.js';
import { back, go, screen } from './nav.js';
import { firstHint, startRound } from './play.js';
import { nameTags } from './crowd.js';
import { closeParty, crew, howTo, newParty, phones, qrTile, refresh, useStage, watchPhones } from './party.js';

const KINDS = [['remote', 'Ein Handy für alle', 'Ihr beratet euch. Ein Handy steuert alles.'], ['all', 'Jeder mit eigenem Handy', 'Jeder tippt das Jahr für sich.']];
const HOW = { true: 'Genau getroffen gibt 10 Punkte, jedes Jahr daneben einen weniger. Am Ende gibt es eine Rangliste.', false: 'Keine Punkte. Nach jedem Song seht ihr nur kurz, wer am nächsten dran war.' };
// running: Die Runde läuft schon und bekommt jetzt Handys dazu.
export const partySheet = (running = null, before = () => {}) => sheet('Mit Handys spielen', (close) => {
  const box = h('div', { class: 'party-pick' }), kinds = running?.mode === 'title' ? KINDS.slice(0, 1) : KINDS;
  const paint = () => {
    const kind = kinds.length > 1 ? pref('party') : 'remote', many = kind === 'all';
    put(box, h('div', { class: 'modes one', role: 'radiogroup', 'aria-label': 'Wer hat ein Handy?' }, kinds.map(([k, title, text]) => h('button', { type: 'button', class: 'mode', role: 'radio', 'aria-checked': k === kind, onclick: () => { setPref('party', k); tick(); paint(); } }, h('b', {}, title), h('span', {}, text)))),
      many && h('div', { class: 'field' }, segmented([[true, 'Gegen Freunde'], [false, 'Locker']], pref('score'), (v) => { setPref('score', v); how.textContent = HOW[v]; }, 'Mit Punkten?'), how),
      h('p', { class: 'dimtext' }, 'Die Handys brauchen kein Spotify und keine App, nur die Kamera. Die Musik läuft über dieses Gerät.'),
      button('QR-Code zeigen', () => {
        const party = newParty(kind, many ? { score: pref('score'), players: [] } : {}); close(); before();
        if (running) { running.party = party; saveRound(); go('lobby', { game: true }); } else firstHint(() => go('lobby', { party }));
      }, 'main'));
  };
  const how = h('p', { class: 'dimtext' }, HOW[pref('score')]); paint(); return box;
}, { cls: 'party-sheet' });

// arg.party: noch keine Runde, nur der Code. arg.game: Es gibt schon eine, danach geht es dort weiter.
screen('lobby', (arg) => {
  const round = arg?.game ? S.round : arg?.party ? { party: arg.party } : null; if (!round?.party || round.done) { queueMicrotask(() => go('home', null, { replace: true })); return null; }
  const { party } = round, many = party.kind === 'all', list = h('div', { class: 'lobby-who', role: 'status' }); let on1 = false;
  const go1 = () => { if (on1) return; on1 = true; if (arg.game) back(); else startRound(party, { replace: true }); setTimeout(() => { on1 = false; }, 800); };
  const start = button(arg.game ? 'Weiterspielen' : 'Runde starten', go1, 'main');
  const off = useStage(round, { view: () => ({ phase: 'lobby', ...(many ? { who: crew() } : { button: arg.game ? 'Weiterspielen' : 'Runde starten' }) }), act: (what) => { if (what === 'start' && !many) go1(); }, peers: () => paint() });
  const paint = () => {
    const l = many ? crew() : null, n = l ? l.filter((p) => p.here).length : phones().length; start.disabled = !n;
    if (l?.length) return put(list, h('p', { class: 'qr-state ok' }, icon('check', 26), l.length === 1 ? 'Eine Person ist dabei' : `${l.length} sind dabei`), nameTags(l, { onOut: (p) => { party.players = party.players.filter((x) => x.id !== p.id); paint(); refresh(); } }));
    put(list, h('p', { class: `qr-state ${n ? 'ok' : ''}` }, n ? [icon('check', 26), n === 1 ? 'Ein Handy ist verbunden' : `${n} Handys sind verbunden`] : many ? 'Wartet auf die Handys …' : 'Wartet auf euer Handy …'));
  };
  const offPhones = watchPhones(paint); paint();
  const el = h('div', { class: 'page lobby' }, h('header', { class: 'bar' }, iconButton('back', 'Zurück', () => { if (!arg.game) closeParty(); back(); }), h('h1', {}, many ? 'Mitspielen' : 'Handy verbinden', arg.game && h('small', {}, roundName(round))), h('span')),
    h('div', { class: 'lobby-in' }, qrTile(party.code), h('div', { class: 'lobby-side' }, howTo(party.code), list, start)));
  el.leave = () => { off(); offPhones(); };
  return el;
});
