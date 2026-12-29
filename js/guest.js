// Die Seite für die Handys im Party-Modus (mit.html). Braucht kein Spotify, keine Anmeldung und keine App.
// Sie zeigt, was das iPad meldet, und schickt ihm Tipps und Wünsche. Gemerkt wird nur der Spitzname, und nur auf diesem Handy.
import { button, fillScreen, h, lockZoom, put, toast, watchKeyboard } from './ui.js';
import { cleanCode, link } from './link.js';
import { each } from './each.js';
import { remote } from './remote.js';

const KEEP = 'music-gast', app = document.getElementById('app');
const read = () => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch { return {}; } };
const me = { id: Math.random().toString(36).slice(2, 10), name: '', ...read() };
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(me)); } catch { /* Privatmodus */ } }; keep();

const show = (el) => { app.firstElementChild?.stop?.(); el.classList.add('screen', 'fade'); app.replaceChildren(el); return el; };
const page = (title, ...kids) => h('div', { class: 'g-page' }, h('div', { class: 'g-in' }, h('h1', { class: 'g-brand' }, 'Music'), h('h2', {}, title), kids));

// ---- Verbindung: Wünsche kommen sicher an, auch wenn eine Nachricht verloren geht ----
const connect = (code, onChange) => {
  let v = 0, no = 0, known = false, last = 0, queue = [], gone = false, tip = null, tipT = 0;
  const api = { state: null, pos: 0, posAt: 0, me, on: new Map(), save: () => keep(), get quiet() { return last ? Date.now() - last : Infinity; }, get up() { return L.up; } };
  const hi = () => L.send({ t: 'hi', n: queue.length ? queue[0].n - 1 : no });
  const acked = (a = {}) => { const n = a[me.id]; if (n == null) return hi(); if (!known) { known = true; if (!queue.length) no = n; } queue = queue.filter((q) => q.n > n); };
  const place = (p) => { api.pos = p; api.posAt = Date.now(); };
  const L = link({ code, role: 'g', me: me.id, onChange: () => { if (L?.up) hi(); onChange(); }, onMessage: (m, from) => {
    if (from !== 'pad') return; last = Date.now();
    if (m.t === 's') { acked(m.a); if (m.v <= v) return; v = m.v; place(m.p); api.state = m.s; onChange(true); }
    else if (m.t === 'b') { acked(m.a); if (m.v > v) L.send({ t: 'sync' }); else if (Math.abs(api.where() - m.p) > 900) { place(m.p); } onChange(); }
    else if (m.t === 'say') toast(m.text); else api.on.get(m.t)?.(m);
  } });
  api.where = () => { const d = api.state?.play?.dur || 0, p = api.pos + (api.state?.play?.on ? Date.now() - api.posAt : 0); return d ? Math.min(p, d) : p; };
  api.place = place;
  api.do = (a, x) => { if (tip) sendTip(); const m = { t: 'do', n: ++no, a, x }; queue.push(m); L.send(m); };
  api.ask = (m) => L.send(m);
  // Das Jahr am Rad geht laufend mit, höchstens achtmal je Sekunde. Es zählt immer nur das letzte.
  const sendTip = () => { clearTimeout(tipT); tipT = 0; if (tip) L.send({ t: 'y', y: tip }); tip = null; };
  api.guess = (y) => { tip = { y, k: api.state?.key }; if (!tipT) tipT = setTimeout(sendTip, 120); };
  const work = setInterval(() => { if (gone) return; if (!known) hi(); else queue.slice(0, 5).forEach((q) => L.send(q)); onChange(); }, 1500);
  const alive = setInterval(() => { if (document.visibilityState === 'visible' && known) L.send({ t: 'ok' }); }, 9000);
  const seen = () => { if (document.visibilityState === 'visible') hi(); else L.send({ t: 'zz' }); };
  document.addEventListener('visibilitychange', seen); addEventListener('pagehide', () => L.send({ t: 'zz' }));
  api.stop = () => { gone = true; clearInterval(work); clearInterval(alive); document.removeEventListener('visibilitychange', seen); L.close(); };
  return api;
};

// ---- Ablauf ----
const askCode = (note) => {
  const f = h('input', { type: 'text', 'aria-label': 'Code', placeholder: 'ABCD-2345', maxlength: '12', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', class: 'g-code' }), out = h('p', { class: 'dimtext' }, note ?? 'Er steht auf dem Beamer unter dem QR-Code.');
  const go = () => { const c = cleanCode(f.value); if (!c) { out.textContent = 'Der Code hat acht Zeichen, zum Beispiel ABCD-2345.'; return; } history.replaceState(null, '', `#${c}`); join(c); };
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  show(page('Code eingeben', f, out, button('Verbinden', go, 'main')));
};
const VIEWS = { remote, all: each };
// Kurz einen Namen eingeben. Er steht danach nur in dieser Runde auf dem Beamer und als Vorschlag auf diesem Handy.
const askName = (api, done) => {
  const f = h('input', { type: 'text', 'aria-label': 'Dein Name', placeholder: 'Dein Name', value: me.name, maxlength: '14', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go' });
  const go = () => { const n = f.value.trim(); if (!n) return f.focus(); me.name = n; keep(); f.blur(); api.do('join', n); ok.disabled = true; setTimeout(() => { ok.disabled = false; }, 3000); done?.(); }, ok = button('Mitspielen', go, 'main');
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  return page('Wie heißt du?', f, ok);
};
let api = null, wake = null;
const awake = async () => { if (document.visibilityState === 'visible') try { wake = await navigator.wakeLock?.request('screen'); } catch { /* Stromsparmodus */ } };
const join = (code) => {
  api?.stop(); const since = Date.now(); let view = null, kind = '', wait = null, rename = false; const names = document.createTextNode(''), here = h('div', { class: 'tags' });
  const text = h('p', { class: 'dimtext', role: 'status' }), again = button('Neu laden', () => location.reload(), 'quiet', { hidden: true }), other = button('Anderen Code eingeben', () => { api.stop(); askCode(); }, 'quiet', { hidden: true });
  const waiting = () => { if (wait) return; view?.stop?.(); view = null; kind = ''; text.textContent = ''; wait = show(page('Einen Moment', h('div', { class: 'g-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), text, h('div', { class: 'stack' }, again, other))); };
  const paint = (news) => {
    if (!api) return; const s = api.state, paused = !s || s.phase === 'pause';
    if (paused) {
      lostBar.classList.remove('on'); waiting(); const late = Date.now() - since > 12000 && !s;
      text.textContent = s ? 'Pause. Sobald die Runde auf dem iPad weitergeht, geht es auch hier weiter.' : navigator.onLine === false ? 'Dieses Handy hat gerade kein Internet.' : late ? 'Das iPad meldet sich nicht. Ist die Runde dort noch offen?' : 'Verbinde mit dem iPad …';
      again.hidden = other.hidden = !late; return;
    }
    const lost = !api.up ? 'Keine Verbindung, wird neu aufgebaut …' : api.quiet > 16000 ? 'Das iPad meldet sich gerade nicht …' : '';
    lostBar.textContent = lost; lostBar.classList.toggle('on', !!lost);
    if (s.kind === 'all') {
      const mine = s.who?.find((p) => p.id === me.id), as = (k, el) => { wait = null; view?.stop?.(); view = null; kind = k; show(el); };
      if (!mine || rename) { if (kind !== 'join') as('join', askName(api, () => { rename = false; })); return; }
      if (s.phase === 'lobby') { if (kind !== 'in') { as('in', page(names, h('p', { class: 'dimtext' }, 'Gleich geht es los. Schau auf den Beamer.'), here, button('Namen ändern', () => { rename = true; paint(true); }, 'small quiet'))); } names.data = `Du bist dabei, ${mine.name}`; put(here, s.who.map((p) => h('span', { class: `tag ${p.id === me.id ? 'ok' : ''} ${p.here ? '' : 'off'}` }, p.name))); return; }
    } else if (s.phase === 'lobby') { if (kind !== 'lobby') { wait = null; view?.stop?.(); view = null; kind = 'lobby'; show(page('Verbunden', h('p', { class: 'dimtext' }, 'Dieses Handy ist jetzt eure Fernbedienung.'), button(s.button, (e) => { e.currentTarget.disabled = true; api.do('start'); }, 'main'))); } return; }
    if (kind !== s.kind) { wait = null; view?.stop?.(); kind = s.kind; view = (VIEWS[kind] ?? remote)(api); show(view.el); news = true; }
    if (news) view.update(s);
  };
  api = connect(code, (news) => paint(news)); paint(); awake();
};
const lostBar = h('div', { class: 'g-lost', role: 'status' }); document.body.append(lostBar);

document.addEventListener('visibilitychange', awake);
watchKeyboard(); lockZoom(); fillScreen();
const start = () => { const c = cleanCode(decodeURIComponent(location.hash.slice(1))); if (c) join(c); else askCode(location.hash.length > 1 ? 'Dieser Link ist unvollständig. Bitte scannt den QR-Code noch einmal oder gebt den Code ein.' : undefined); };
addEventListener('hashchange', start); start();
