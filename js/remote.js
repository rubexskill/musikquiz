// „Ein Handy als Fernbedienung“: dieselben Bausteine wie auf dem iPad, nur dass jeder Tipp als Wunsch dorthin geht.
import { button, h, icon, iconButton, put, tick, toast } from './ui.js';
import { bulb, clueRow, decadeBars, fact, facts, flame, hintChip, knewFixed, knewSwitch } from './bits.js';
import { playerBar } from './bar.js';
import { dial } from './dial.js';
import { card, decadeClass } from './card.js';
import { cardLine } from './line.js';

const cov = (s) => (s.img ? h('img', { src: s.img, alt: '', width: 640, height: 640, decoding: 'async', class: 'cov' }) : h('span', { class: 'nocover cov' }, icon('notes', 26)));

export const remote = (api) => {
  let s = null, key = null, mode = '', wheel = null, wheelOf = '', mine = 0, waitT = 0, over = null, line = null;
  const now = () => s?.play ?? {};
  const count = h('span', { class: 'count' }), share = h('small', { class: 'pct' }), streak = h('span', { class: 'streak' }), status = h('p', { class: 'status', role: 'status' });
  const vinyl = h('span', { class: 'vinyl' }, h('i', { class: 'shine' }), h('i', { class: 'label' }));
  const record = h('button', { type: 'button', class: 'face front', 'aria-label': 'Musik anhalten oder weiterspielen', onclick: () => toggle() }, vinyl), big = h('div', { class: 'face behind' });
  const stage = h('div', { class: 'stage' }, h('div', { class: 'disc' }, h('div', { class: 'flip' }, record, big)), status);
  // Die Leiste reagiert sofort, das iPad bestätigt gleich darauf.
  const toggle = () => { const p = now(); if (p.dur == null) return; tick(); api.place(api.where()); p.on = !p.on; bar.setOn(p.on); el.classList.toggle('playing', p.on); api.do('toggle', p.on); };
  const seek = (ms) => { const d = now().dur || 0, at = Math.max(0, Math.min(d ? d - 1500 : ms, ms)); api.place(at); bar.paint(); api.do('seek', Math.round(at)); };
  const bar = playerBar({ where: api.where, dur: () => now().dur || 0, toggle, seek, jump: (d) => { tick(); seek(api.where() + d); }, skip: () => { tick(); if (s.phase === 'play') toast('Übersprungen'); api.do('skip', s.key); } });
  const hints = h('div', { class: 'hints', role: 'group', 'aria-label': 'Hinweise' }), clues = h('div', { class: 'clues' }), number = h('div', { class: 'number', 'aria-hidden': 'true' }), pick = h('div', { class: 'pick' }), question = h('div', { class: 'question' });
  const open = button('Aufdecken', () => { api.do('reveal', { k: s.key, y: wheel?.value ?? null }); busy(); }, 'main'), ask = h('section', { class: 'panel ask' }, hints, clues, pick, question, open), answer = h('section', { class: 'panel answer' });
  const mid = iconButton('chart', 'Zwischenstand', () => { api.do('interim'); busy(); });
  const el = h('div', { class: 'play remote' }, h('header', { class: 'bar' }, mid, h('div', { class: 'counts' }, count, share), streak), stage, bar.el, h('div', { class: 'panels' }, ask, answer));
  // Nach einem Tipp kurz sperren, bis das iPad geantwortet hat. Kommt nichts, geht der Knopf wieder.
  const busy = () => { tick(); el.classList.add('sent'); clearTimeout(waitT); waitT = setTimeout(() => el.classList.remove('sent'), 2500); };

  const setWheel = () => {
    const d = s.dial, k = d ? `${d.from}-${d.to}` : ''; if (k !== wheelOf) {
      wheelOf = k; wheel?.stop(); wheel = null; put(pick);
      if (d) { wheel = dial({ from: d.from, to: d.to, value: d.mid, onInput: (y, touched) => { number.textContent = y; number.classList.toggle('faint', !touched); if (touched && !quiet) { mine = Date.now(); api.guess(y); } } }); put(pick, number, wheel.el); }
    }
  };
  let quiet = false; const turn = (f) => { quiet = true; f(); quiet = false; };
  const paintAnswer = () => {
    const x = s.song; if (!x) return; const years = s.mode !== 'title';
    el.classList.remove(...[...el.classList].filter((c) => /^d\d{4}$/.test(c))); el.classList.add(decadeClass(x.year));
    put(big, card({ title: x.title, artists: x.artists }, x.year, { kind: years ? 'year' : 'title' }));
    const love = h('button', { type: 'button', class: `heart ${x.liked ? 'on' : ''}`, 'aria-pressed': x.liked, 'aria-label': x.liked ? 'Aus „Music“ entfernen' : 'In „Music“ merken', onclick: () => { tick(); love.classList.add('pop'); love.classList.toggle('on'); api.do('heart', s.key); setTimeout(() => love.classList.remove('pop'), 300); } }, icon('heart', 28));
    put(answer, years && h('div', { class: `verdict ${x.exact ? 'exact' : ''}` }, h('b', {}, x.verdict), x.tip && h('span', {}, x.tip)),
      h('div', { class: 'song' }, cov(x), h('div', { class: 'names' }, h('h1', { class: x.title.length > 34 ? 'long' : '' }, x.title), h('p', {}, x.artists.join(', ')), x.home && h('div', { class: 'from' }, icon('notes', 17), h('span', {}, x.home))), love),
      s.knows && h('div', { class: `knows ${s.knows.length === 1 ? 'one' : ''}` }, s.knows.map(([w, on]) => (s.how === 'choice' ? knewFixed(w, on) : knewSwitch(w, on, (v) => api.do('knew', { k: s.key, w, v }))))),
      button(s.last ? 'Zum Rückblick' : 'Weiter', () => { api.do('next', s.key); busy(); }, 'main'));
  };
  const paintAsk = () => {
    put(hints, bulb(), (s.hints ?? []).map((x) => hintChip(x.text, x.open, (e) => { if (x.open) return; tick(); e.currentTarget.classList.add('load'); api.do('hint', { k: s.key, w: x.key }); })));
    put(clues, (s.clues ?? []).map(clueRow));
    const q = s.question; put(question, q && h('h2', {}, q.text, q.sub && h('small', {}, q.sub)), q?.options && h('div', { class: `options ${q.said != null ? 'done' : ''}` }, q.options.map((o) => h('button', { type: 'button', class: `option ${q.said != null && o === q.right ? 'right' : o === q.said ? 'wrong' : ''}`, onclick: () => { if (q.said == null) { tick(); api.do('choice', { k: s.key, w: q.what, o }); } } }, o))));
    question.hidden = !q; open.hidden = !!q?.options;
  };

  // ---- Zwischenstand und Rückblick ----
  const closeOver = () => { over?.remove(); over = null; line?.stop(); line = null; };
  const paintOver = () => {
    const r = s.recap, text = JSON.stringify([s.phase, r]); if (over?.text === text) return; closeOver(); const end = s.phase === 'recap';
    line = r.cards?.length ? cardLine({ max: 220, peek: true }) : null;
    over = h('div', { class: 'recap g-over screen fade' }, h('header', { class: 'bar' }, end ? h('span') : iconButton('back', 'Zurück', () => api.do('back')), h('h1', {}, end ? 'Rückblick' : 'Zwischenstand', h('small', {}, r.name)), h('span')),
      h('div', { class: 'scroll wide' }, facts(fact([icon('flame', 36), String(r.longest)], r.streak, 'hot'), r.values.map(([a, b]) => fact(a, b))), line?.el, h('section', {}, h('h2', {}, 'Eure Jahrzehnte'), decadeBars(r.bars, 'Wie viele Songs aus jedem Jahrzehnt')),
        h('div', { class: 'stack' }, button(end ? 'Noch eine Runde' : 'Weiterspielen', () => { api.do(end ? 'again' : 'back'); tick(); }, 'main'))));
    over.text = text; el.append(over); line?.set(r.cards.map((c) => ({ id: c[0], year: c[3], song: { title: c[1], artists: c[2] } })));
  };

  const update = (next) => {
    const was = s; s = next; const fresh = s.key !== key; key = s.key; clearTimeout(waitT); el.classList.remove('sent');
    if (s.mode && s.mode !== mode) { mode = s.mode; el.classList.toggle('m-title', mode === 'title'); el.classList.toggle('m-year', mode !== 'title'); }
    if (s.recap) paintOver(); else closeOver();
    if (s.phase === 'wait') { el.classList.add('waiting'); count.textContent = share.textContent = ''; put(big); stage.dataset.note = s.note ?? 'Gleich geht es los …'; return; }
    el.classList.remove('waiting'); delete stage.dataset.note; if (s.recap) return;
    count.textContent = s.count; share.textContent = s.pct; put(streak, flame(s.streak.n, s.streak.cls));
    bar.setOn(s.play.on); bar.paint(); el.classList.toggle('playing', s.play.on); el.classList.toggle('blocked', !!s.alert);
    status.textContent = s.alert ? `Bitte aufs iPad schauen: ${s.alert}` : s.said; status.classList.toggle('odd', !!s.alert);
    const reveal = s.phase === 'reveal'; el.classList.toggle('open', reveal); ask.inert = reveal; answer.inert = !reveal; big.setAttribute('aria-hidden', !reveal);
    if (reveal) { const text = JSON.stringify([s.song, s.knows, s.last]); if (answer.text !== text) { answer.text = text; paintAnswer(); } return; }
    answer.text = ''; setWheel();
    if (wheel && (fresh || was?.phase !== 'play')) turn(() => wheel.set(s.dial.guess ?? s.dial.mid, s.dial.guess != null));
    else if (wheel && s.dial.guess != null && s.dial.guess !== wheel.value && Date.now() - mine > 900) turn(() => wheel.lead(s.dial.guess));
    const text = JSON.stringify([s.hints, s.clues, s.question]); if (ask.text !== text) { ask.text = text; paintAsk(); }
  };
  const clock = setInterval(() => { if (s?.play?.on && !bar.dragging) bar.paint(); }, 400);
  return { el, update, stop: () => { clearInterval(clock); clearTimeout(waitT); wheel?.stop(); closeOver(); } };
};
