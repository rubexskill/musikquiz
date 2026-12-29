// „Jeder mit eigenem Handy“ auf dem iPad: Wer ist dabei, wer hat getippt, wer ist schon weiter, wie steht es.
import { confirmSheet, h, icon, put } from './ui.js';
import { andList, closest, diffOf, pointsOf, ranking } from './game.js';
import { crew, players } from './party.js';

const mark = () => icon('check', 20);
// Namen als kleine Schilder. ok: hat getippt oder ist weiter. Antippen nimmt jemanden aus der Runde.
export const nameTags = (list, { onOut } = {}) => h('ul', { class: 'tags' }, list.map((p) => h('li', {}, h('button', { type: 'button', class: `tag ${p.ok ? 'ok' : ''} ${p.here ? '' : 'off'}`, 'aria-label': `${p.name}${p.ok ? ': fertig' : p.here ? '' : ': nicht verbunden'}`, onclick: () => onOut && confirmSheet(`${p.name} aus der Runde nehmen?`, 'Das Handy kann danach wieder mitmachen, fängt aber bei null an.', 'Herausnehmen', () => onOut(p)) }, h('span', {}, p.name), p.ok && mark()))));

// Alles, was die Spielrunde (play.js) für diese Spielart braucht.
export const crowd = (round, { yearNow, items, save, onReveal, onNext, refresh }) => {
  const { party } = round, tipBox = h('div', { class: 'crowd' }), outBox = h('div', { class: 'crowd out' }); let soon = 0, plan = '';
  const c = () => round.cur ?? {}, open = () => round.phase === 'reveal';
  const tips = () => Object.fromEntries(Object.entries(c().tips ?? {}).map(([id, t]) => [id, t.y]));
  const done = (id) => (open() ? !!c().next?.[id] : !!c().tips?.[id]?.ok);
  const list = () => crew(done);
  const table = () => ranking(players(), items());
  const out = (p) => { party.players = players().filter((x) => x.id !== p.id); save(); paint(); check(); };
  // Alle fertig? Dann geht es nach einem kurzen Moment von selbst weiter. Nach einem Neustart erst warten, bis sich die Handys wieder gemeldet haben.
  const check = () => {
    const l = list().filter((p) => p.here), all = l.length > 0 && l.every((p) => p.ok) && round.cur, key = all ? `${round.cur.no}${round.phase}` : '';
    if (key === plan) return; clearTimeout(soon); plan = key;
    if (key) soon = setTimeout(() => { if (plan !== key) return; plan = ''; if (open()) onNext(); else onReveal(); }, 700);
  };
  const paint = () => {
    const l = list(), here = l.filter((p) => p.here), root = tipBox.closest('.play') ?? outBox.closest('.play'); root?.classList.toggle('full', l.length > 4); root?.classList.toggle('crammed', l.length > 8); const n = here.filter((p) => p.ok).length;
    if (!open()) put(tipBox, h('h2', {}, l.length ? 'Tippt auf euren Handys' : 'Noch ist niemand dabei'), nameTags(l, { onOut: out }), h('p', { class: 'crowd-n', role: 'status' }, l.length ? `${n} von ${here.length} ${n === 1 ? 'hat' : 'haben'} getippt` : 'Oben links auf das Handy tippen, dann erscheint der QR-Code.'));
    else {
      const year = yearNow(), t = tips(), sum = party.score && new Map(table().map((r) => [r.id, r]));
      const rows = party.score ? [...l].sort((a, b) => (diffOf(t[a.id], year) ?? 999) - (diffOf(t[b.id], year) ?? 999)) : l;
      put(outBox, party.score ? h('ul', { class: `scores ${rows.length > 4 ? 'halves' : ''}` }, rows.map((p) => { const d = diffOf(t[p.id], year); return h('li', { class: `${p.ok ? 'ok' : ''} ${p.here ? '' : 'off'}` }, h('b', {}, p.name), h('span', { class: 'tip' }, t[p.id] ?? '–'), h('span', { class: `plus ${d === 0 ? 'exact' : ''}` }, `+${pointsOf(d)}`), h('span', { class: 'sum' }, String(sum.get(p.id)?.pts ?? 0)), h('span', { class: 'did' }, p.ok && mark())); }))
        : nameTags(l), h('p', { class: 'crowd-n', role: 'status' }, n < here.length ? `${n} von ${here.length} ${n === 1 ? 'ist' : 'sind'} weiter` : ''));
    }
    refresh();
  };
  const head = () => { const w = closest(tips(), yearNow()), who = andList(players().filter((p) => w.ids.includes(p.id)).map((p) => p.name)); return who ? { text: w.diff === 0 ? `Genau! ${who}` : `${who} ${w.ids.length > 1 ? 'waren' : 'war'} am nächsten dran`, exact: w.diff === 0, sub: w.diff ? `${w.diff} ${w.diff === 1 ? 'Jahr' : 'Jahre'} daneben` : '' } : { text: 'Niemand hat getippt', exact: false, sub: '' }; };
  return {
    tipBox, outBox, paint, check, head, table,
    act: (what, x, p) => {
      const cur = round.cur; if (!cur || !players().some((q) => q.id === p.id)) return; const mine = (x?.k ?? x) === cur.no, y = Number.isInteger(x?.y) && x.y > 1800 && x.y < 2200 ? x.y : null;
      if (!mine) return;
      if (what === 'guess' && !open() && y && !cur.tips?.[p.id]?.ok) { (cur.tips ??= {})[p.id] = { y, ok: false }; save(); return; }
      if (what === 'tip' && !open() && y) (cur.tips ??= {})[p.id] = { y, ok: true };
      else if (what === 'untip' && !open() && cur.tips?.[p.id]) cur.tips[p.id].ok = false;
      else if (what === 'next' && open()) (cur.next ??= {})[p.id] = true;
      else return;
      save(); paint(); check();
    },
    // Was die Handys sehen. Die Tipps der anderen gehen erst beim Aufdecken hinaus, und nur bei „Gegen Freunde“.
    view: () => ({ score: party.score, who: list(), ...(open() && { best: closest(tips(), yearNow()).ids, ...(party.score && { got: tips() }) }), ...(party.score && { table: table().map((r) => [r.id, r.pts, r.place]) }) }),
    stop: () => clearTimeout(soon),
  };
};
// Rangliste für Rückblick und Zwischenstand
export const rankList = (rows) => h('ol', { class: 'ranks' }, rows.map((r) => h('li', { class: r.place === 1 && r.pts ? 'first' : '' }, h('span', { class: 'place' }, `${r.place}.`), h('div', {}, h('b', {}, r.name), h('small', {}, r.n ? `${r.exact ? `${r.exact}-mal genau, ` : ''}im Schnitt ${r.avg.toLocaleString('de-DE', { maximumFractionDigits: 1 })} daneben` : 'ohne Tipp')), h('strong', {}, String(r.pts), h('small', {}, r.pts === 1 ? 'Punkt' : 'Punkte')))));
