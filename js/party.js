// Party-Modus auf dem iPad: Einladung mit QR-Code, Verbindung zu den Handys, Stand verschicken, Tipps annehmen.
// Bestimmen darf immer nur das iPad. Die Handys schicken Wünsche und zeigen, was das iPad ihnen meldet.
import { button, h, icon, iconButton, put, sheet, tick, toast } from './ui.js';
import { here } from './nav.js';
import { cleanName, freeName } from './game.js';
import { link, newCode, showCode } from './link.js';
import { qrPath } from './qr.js';

const BEAT = 5000;   // so oft meldet sich das iPad
const GONE = 26000;  // so lange darf ein Handy schweigen, bis niemand mehr darauf wartet
let s = null;        // die laufende Verbindung: { code, round, link, peers, … }

export const guestUrl = (code) => new URL(`mit.html#${code}`, location.href.replace(/[?#].*$/, '')).href;
const shortUrl = () => new URL('mit', location.href.replace(/[?#].*$/, '')).href.replace(/^https?:\/\//, '');
export const newParty = (kind, extra = {}) => ({ kind, code: newCode(), ...extra });

// Wer sein Handy kurz weglegt, ist noch dabei. Erst nach einer Weile wartet niemand mehr darauf.
const awake = (p) => Date.now() - p.seen < (p.away ? 12000 : GONE);
export const phones = () => (s ? [...s.peers.values()].filter(awake) : []);
// Mitspieler bei „Jeder mit eigenem Handy“. Kurz nach einem Neustart gelten alle als da, bis sich zeigt, wer sich noch meldet.
export const players = () => s?.round.party?.players ?? [];
export const isHere = (id) => { const p = s?.peers.get(id); return p ? awake(p) : !!s && Date.now() - s.born < 14000; };
export const crew = (done = () => false) => players().map((p) => ({ id: p.id, name: p.name, here: isHere(p.id), ok: done(p.id) }));
const changed = () => { s?.watch.forEach((f) => f()); };

// ---- Stand verschicken ----
// Der Bildschirm, der gerade zu sehen ist, liefert mit view() den Stand und nimmt mit act() Wünsche an. Geschickt wird nur, wenn sich etwas ändert.
const IDLE = { view: () => ({ phase: 'pause' }), act: () => {} };
const send = (force) => {
  if (!s) return; clearTimeout(s.soon); s.soon = 0;
  const view = { ...s.stage.view(), kind: s.kind }, text = JSON.stringify(view); if (text === s.text && !force) return;
  s.text = text; s.v = Math.max(s.v + 1, Date.now()); s.link.send({ t: 's', v: s.v, a: s.acks, p: s.stage.where?.() ?? 0, s: view }); beatSoon();
};
export const refresh = (force = false) => { if (!s) return; s.force ||= force; if (!s.soon) s.soon = setTimeout(() => { const f = s?.force; if (s) s.force = false; send(f); }, 60); };
const beatSoon = () => { clearInterval(s.beat); s.beat = setInterval(() => { if (!s) return; const n = [...s.peers.values()].filter(awake).map((p) => p.id).concat(crew().map((p) => p.here)).join(); if (n !== s.n) { s.n = n; changed(); s.stage.peers?.(); refresh(); } if (s.peers.size) s.link.send({ t: 'b', v: s.v, a: s.acks, p: s.stage.where?.() ?? 0 }); }, BEAT); };
export const tell = (text) => s?.link.send({ t: 'say', text });
export const reply = (msg) => s?.link.send(msg);

// Jemand macht mit oder ändert den eigenen Namen.
const join = (p, name) => {
  const { party } = s.round, list = (party.players ??= []), old = list.find((x) => x.id === p.id), n = cleanName(name); if (party.kind !== 'all' || !n || (!old && list.length >= 24)) return;
  const free = freeName(n, list.filter((x) => x !== old).map((x) => x.name)); if (old) old.name = free; else { list.push({ id: p.id, name: free }); toast(`${free} ist dabei`); }
  changed(); s.stage.peers?.();
};

// ---- Nachrichten der Handys ----
const hear = (m, id) => {
  if (!s || typeof id !== 'string' || !m) return;
  let p = s.peers.get(id); const fresh = !p || !awake(p);
  if (!p) { p = { id, at: Date.now() }; s.peers.set(id, p); }
  p.seen = Date.now(); p.away = m.t === 'zz';
  if (m.t === 'hi') { if (s.acks[id] == null || m.n > s.acks[id]) s.acks[id] = +m.n || 0; refresh(true); }
  else if (m.t === 'sync') refresh(true);
  else if (m.t === 'cards') s.stage.cards?.();
  else if (m.t === 'y') s.stage.act('guess', m.y, p);
  else if (m.t === 'do') {
    if (s.acks[id] == null || m.n > s.acks[id] + 1) return refresh(true); // da fehlt etwas, das Handy schickt es gleich noch einmal
    if (m.n === s.acks[id] + 1) { s.acks[id] = m.n; if (m.a === 'join') join(p, m.x); else s.stage.act(m.a, m.x, p); }
    refresh(true);
  }
  if (fresh || p.away) { changed(); s.stage.peers?.(); refresh(); }
};

// ---- Anfang und Ende ----
export const openParty = (round) => {
  if (!round?.party) return closeParty();
  if (s?.code === round.party.code) { s.round = round; s.kind = round.party.kind; return; }
  closeParty();
  s = { code: round.party.code, kind: round.party.kind, round, peers: new Map(), acks: {}, v: 0, text: '', stage: IDLE, watch: new Set(), n: '', born: Date.now(), soon: 0, force: false, beat: 0 };
  s.link = link({ code: s.code, role: 'h', me: 'pad', onMessage: hear, onChange: () => { changed(); refresh(true); } });
  beatSoon();
};
export const closeParty = () => { if (!s) return; const x = s; x.stage = IDLE; send(true); clearInterval(x.beat); clearTimeout(x.soon); s = null; setTimeout(() => x.link.close(), 400); };
// Ein Bildschirm übernimmt. Rückgabe: abmelden.
export const useStage = (round, stage) => { openParty(round); if (!s) return () => {}; s.stage = { ...IDLE, ...stage }; refresh(true); return () => { if (s?.stage && s.stage.view === stage.view) { s.stage = IDLE; refresh(); } }; };
export const watchPhones = (f) => { s?.watch.add(f); const x = s; return () => x?.watch.delete(f); };
// Auf der Startseite und in anderen Ecken der App ist die Party vorbei, bis ihr die Runde wieder öffnet.
addEventListener('bildschirm', () => { if (s && !['play', 'interim', 'recap', 'library', 'lobby'].includes(here())) closeParty(); });

// ---- Einladung ----
const NS = 'http://www.w3.org/2000/svg';
export const qrTile = (code) => {
  const { n, d } = qrPath(guestUrl(code)), svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', `0 0 ${n} ${n}`); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR-Code für die Handys'); p.setAttribute('d', d); svg.append(p);
  return h('div', { class: 'qr' }, svg);
};
export const howTo = (code) => h('p', { class: 'qr-how' }, 'Kamera öffnen und auf den Code halten.', h('small', {}, 'Klappt das nicht? ', h('b', {}, shortUrl()), ' öffnen und ', h('b', {}, showCode(code)), ' eingeben.'));
const lineText = (n) => (s?.link.up ? (n ? '' : 'Wartet auf ein Handy …') : navigator.onLine === false ? 'Kein Internet' : 'Verbindung wird aufgebaut …');

// Blatt mit dem QR-Code. onLinked: Sobald ein (weiteres) Handy da ist, geht es von selbst zu.
export const inviteSheet = (round, { onStop, close: auto = true } = {}) => {
  openParty(round); const before = phones().length, state = h('p', { class: 'qr-state', role: 'status' }); let off = () => {};
  sheet('Handy verbinden', (close) => {
    const many = round.party.kind === 'all', paint = () => { const n = phones().length; put(state, n ? [icon('check', 20), n === 1 ? 'Ein Handy ist verbunden' : `${n} Handys sind verbunden`] : lineText(n)); state.classList.toggle('ok', n > 0); if (auto && !many && n > before) { off(); tick(); setTimeout(close, 700); toast('Handy verbunden'); } };
    off = watchPhones(paint); paint();
    return [h('div', { class: 'invite' }, qrTile(round.party.code), howTo(round.party.code), state), h('div', { class: 'stack' }, (before > 0 || round.party.kind === 'all') && button('Fertig', close, 'main'), onStop && button('Party-Modus beenden', () => { close(); onStop(); }, 'quiet'))];
  }, { cls: 'party-sheet', onClose: () => off() });
};
export const phoneButton = (onclick) => { const b = iconButton('phone', 'Handy verbinden', onclick, 'phones'), dot = h('i', { class: 'live' }); b.append(dot); const paint = () => { const n = phones().length; b.classList.toggle('on', n > 0); b.setAttribute('aria-label', n ? `Handys: ${n} verbunden` : 'Handy verbinden'); }, off = watchPhones(paint); paint(); b.stop = off; return b; };
