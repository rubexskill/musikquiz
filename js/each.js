// „Jeder mit eigenem Handy“, Seite auf dem Handy: nur das Jahresrad und die Schnur mit den bisherigen Songs. Nach dem Aufdecken die Karte.
import { button, h, put, tick } from './ui.js';
import { dial } from './dial.js';
import { card, decadeClass } from './card.js';
import { cardLine } from './line.js';
import { calm, confetti } from './fx.js';
import { andList, diffOf, pointsOf, stamp, verdict } from './game.js';

const years = (d) => `${d} ${d === 1 ? 'Jahr' : 'Jahre'}`;
export const each = (api) => {
  let s = null, key = null, phase = '', wheel = null, wheelOf = '', list = [], asked = 0, sent = 0, land = 0, text = '';
  // Der eigene Tipp steht nur auf diesem Handy, bis aufgedeckt wird. Er übersteht auch ein Neuladen der Seite.
  const mine = () => (api.me.tip?.k === key ? api.me.tip : null), note = (tip) => { api.me.tip = tip; api.save(); };
  const count = h('span', { class: 'count' }), name = h('span', { class: 'g-name' }), pts = h('span', { class: 'g-pts' });
  const line = cardLine({ max: 190 }), big = h('div', { class: 'g-card' }), number = h('div', { class: 'number', 'aria-hidden': 'true' }), pick = h('div', { class: 'pick' }), wait = h('p', { class: 'g-wait', role: 'status' });
  const done = button('Fertig', () => { const y = wheel.value; if (y == null) return; tick(); note({ k: key, y, ok: true }); api.do('tip', { k: key, y }); paintTip(); }, 'main');
  const again = button('Tipp ändern', () => { tick(); note({ ...mine(), ok: false }); api.do('untip', { k: key }); paintTip(); }, 'quiet');
  const ask = h('section', { class: 'panel ask' }, pick, wait, done, again), answer = h('section', { class: 'panel answer' });
  const el = h('div', { class: 'play each m-year' }, h('header', { class: 'bar' }, name, count, pts), line.el, h('div', { class: 'stage' }, big), h('div', { class: 'panels' }, ask, answer));

  const others = () => { const l = (s.who ?? []).filter((p) => p.here && !p.ok && p.id !== api.me.id).map((p) => p.name); return !l.length ? '' : l.length > 3 ? `Es fehlen noch ${l.length}.` : `${andList(l)} ${l.length > 1 ? 'fehlen' : 'fehlt'} noch.`; };
  const paintTip = () => { const t = mine(), ok = !!t?.ok; el.classList.toggle('locked', ok); if (wheel) wheel.el.inert = ok; done.hidden = ok; again.hidden = !ok; done.disabled = !wheel || wheel.value == null; wait.textContent = ok ? `Getippt. ${others() || 'Gleich wird aufgedeckt.'}` : ''; };
  const setWheel = () => {
    const d = s.dial, k = `${d.from}-${d.to}`; if (k === wheelOf) return; wheelOf = k; wheel?.stop();
    wheel = dial({ from: d.from, to: d.to, value: d.mid, onInput: (y, touched) => { number.textContent = y; number.classList.toggle('faint', !touched); if (!touched || mine()?.y === y) return; note({ k: key, y, ok: false }); api.guess(y); if (done.disabled) done.disabled = false; } }); put(pick, number, wheel.el);
  };
  const paintAnswer = (fresh) => {
    const x = s.song, y = mine()?.y ?? s.got?.[api.me.id] ?? null, d = diffOf(y, x.year), best = s.best?.includes(api.me.id), said = (s.who ?? []).find((p) => p.id === api.me.id)?.ok || sent === key;
    put(big, card({ title: x.title, artists: x.artists }, x.year)); el.classList.remove(...[...el.classList].filter((c) => /^d\d{4}$/.test(c))); el.classList.add(decadeClass(x.year));
    // „Locker“: Nur wer am nächsten dran war, erfährt es hier. Alle anderen sehen in Ruhe das Ergebnis.
    const head = s.score ? (d == null ? 'Ohne Tipp' : verdict(d)) : best ? 'Du warst am nächsten!' : y == null ? 'Aufgedeckt' : `Dein Tipp: ${y}`, sub = s.score ? (y == null ? '' : `Dein Tipp: ${y}`) : best ? (d === 0 ? 'Genau das Jahr!' : `${years(d)} daneben`) : '';
    put(answer, h('div', { class: `verdict ${(s.score ? d === 0 : best) ? 'exact' : ''}` }, h('b', {}, head), sub && h('span', {}, sub)), s.score && h('p', { class: 'g-plus' }, h('b', {}, `+${pointsOf(d)}`), pointsOf(d) === 1 ? ' Punkt' : ' Punkte'),
      said ? h('p', { class: 'g-wait', role: 'status' }, others() || 'Gleich geht es weiter.') : button(s.last ? 'Fertig' : 'Weiter', () => { tick(); sent = key; api.do('next', key); paintAnswer(false); }, 'main'));
    if (fresh && d === 0) setTimeout(() => { if (el.isConnected) { tick(); confetti(big, [getComputedStyle(el).getPropertyValue('--dec'), 'var(--lamp)', '#fff']); } }, calm() ? 0 : 450);
  };
  const paintEnd = () => {
    const t = new Map((s.table ?? []).map((r) => [r[0], r])), me = t.get(api.me.id), rows = (s.who ?? []).filter((p) => t.has(p.id)).sort((a, b) => t.get(a.id)[2] - t.get(b.id)[2] || t.get(b.id)[1] - t.get(a.id)[1]), end = s.phase === 'recap';
    put(big, s.score && me ? h('div', { class: 'g-end' }, h('h2', {}, end ? (me[2] === 1 && me[1] ? 'Gewonnen!' : `Platz ${me[2]}`) : 'Zwischenstand'), h('ol', { class: 'ranks' }, rows.map((p) => { const [, n, place] = t.get(p.id); return h('li', { class: p.id === api.me.id ? 'me' : '' }, h('span', { class: 'place' }, `${place}.`), h('div', {}, h('b', {}, p.name)), h('strong', {}, String(n))); }))) : h('div', { class: 'g-end' }, h('h2', {}, end ? 'Das war’s!' : 'Zwischenstand'), h('p', { class: 'dimtext' }, end ? 'Schön, dass du dabei warst.' : 'Steht gerade am Beamer.')));
    big.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
    put(answer, h('p', { class: 'g-wait' }, end ? 'Noch eine Runde? Bleib einfach auf dieser Seite.' : 'Gleich geht es weiter.'));
  };

  // ---- Schnur ----
  const items = () => list.map(([id, title, artists, year]) => ({ id, year, song: { title, artists } }));
  const fetchCards = () => { if (s && s.h !== stamp(list) && Date.now() - asked > 1300) { asked = Date.now(); api.ask({ t: 'cards' }); } };
  api.on.set('cards', (m) => { if (!Array.isArray(m.list) || stamp(m.list) !== m.h || m.h === stamp(list)) return; list = m.list; clearTimeout(land); land = 0; line.set(items(), s?.phase === 'reveal' ? s.song?.id : undefined); });

  const update = (next) => {
    s = next; const fresh = s.key !== key, was = phase; if (s.key) key = s.key; phase = s.phase; if (fresh) { sent = 0; text = ''; }
    const me = (s.who ?? []).find((p) => p.id === api.me.id), rank = s.table?.find((r) => r[0] === api.me.id);
    name.textContent = me?.name ?? ''; count.textContent = s.count ?? ''; put(pts, rank && [h('b', {}, String(rank[1])), h('small', {}, rank[1] === 1 ? 'Punkt' : 'Punkte')]);
    const open = phase === 'reveal', end = phase === 'recap' || phase === 'interim'; el.classList.toggle('open', open || end); el.classList.toggle('over', end); el.classList.toggle('waiting', phase === 'wait'); ask.inert = open || end; answer.inert = !ask.inert;
    if (open) {
      const c = [s.song.id, s.song.title, s.song.artists, s.song.year], live = was === 'play' && !fresh;
      // Die Karte steht erst groß in der Mitte, dann fliegt eine zweite an die Schnur. Nach dem Neuladen hängt sie gleich dort.
      if (!list.some((x) => x[0] === c[0])) { const all = [...list, c]; if (stamp(all) === s.h) { list = all; clearTimeout(land); if (live && !calm()) land = setTimeout(() => { land = 0; const r = big.firstElementChild?.getBoundingClientRect(); line.add(items(), c[0], r?.width ? r : null); }, 1300); else line.set(items(), c[0]); } }
      const t = JSON.stringify([s.song, s.best, s.got, s.who, s.last]); if (t !== text) { const first = !text; text = t; paintAnswer(first && live); }
    } else if (end) { if (land) { clearTimeout(land); land = 0; line.set(items()); } paintEnd(); }
    else if (phase === 'play') {
      setWheel(); if (fresh || was !== 'play') { if (land) { clearTimeout(land); land = 0; line.set(items()); } line.calmDown(); const t = mine(); wheel.set(t?.y ?? s.dial.mid, !!t); }
      paintTip();
    }
    fetchCards();
  };
  const work = setInterval(fetchCards, 1500);
  return { el, update, stop: () => { clearInterval(work); clearTimeout(land); api.on.delete('cards'); wheel?.stop(); line.stop(); } };
};
