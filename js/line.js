// Die Schnur: aufgedeckte Karten hängen nach Jahr sortiert wie an einer Wäscheleine.
// Kleine Physik: Karten weichen federnd aus, pendeln an ihrer Klammer, und die Schnur schwingt nach.
// Bewegt wird nur „transform“, und gerechnet wird nur, solange sich etwas bewegt.
import { h, tick } from './ui.js';
import { card } from './card.js';
import { calm } from './fx.js';

const NS = 'http://www.w3.org/2000/svg', HANG = 7, EDGE = 24;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const svgEl = (tag, cls) => { const e = document.createElementNS(NS, tag); e.setAttribute('class', cls); return e; };

// items: [{ id, song, year }]
export const cardLine = ({ onTap, onLost, max = 210, all: fitAll = false, peek = false, snug = false, top: TOP = 34 } = {}) => {
  const strip = h('div', { class: 'rope-strip' }), box = h('div', { class: 'rope-scroll' }, strip);
  const svg = svgEl('svg', 'rope-cord'), cord = svgEl('path', 'cord'), span = svgEl('path', 'span'); svg.append(cord, span); svg.setAttribute('aria-hidden', 'true');
  const tip = h('span', { class: 'rope-tip', hidden: true });
  const el = h('section', { class: 'rope', 'aria-label': 'Karten nach Jahr' }, svg, box);
  // Die Breite zum Scrollen gibt ein eigener, leerer Streifen vor. Würde sich „strip“ selbst ändern, müsste der Browser alle Karten
  // neu zeichnen, und zwar genau beim Abflug.
  const room = h('i', { class: 'rope-wide' });
  strip.append(tip, room);

  let nodes = [], W = 0, H = 0, s = 0, gap = 0, wide = 0, scroll = 0, run = 0, last = 0, still = 0, flight = null, glide = null, mark = null, eye = null, gone = false, lastScroll = 0, lastV = 0;
  // Schwingungen der Schnur: drei Grundformen, dazu der Durchhang, der mit den Karten zunimmt.
  const waves = [[1, 1.5], [2, 2.4], [3, 3.5]].map(([n, hz]) => ({ n, w: hz * 2 * Math.PI, q: 0, v: 0 })), sag = { q: 8, v: 0, to: 8 };

  const height = (sx) => { const u = clamp(sx / (W || 1), 0, 1); return TOP + sag.q * 4 * u * (1 - u) + waves.reduce((y, m) => y + m.q * Math.sin(m.n * Math.PI * u), 0); };

  const low = () => H < (snug ? 200 : 130); // wenig Höhe: Die Schnur hängt flacher, dafür bleiben die Karten groß. „snug“: Darunter stehen Lyrics.
  const measure = () => {
    if (peek) el.style.height = ''; W = el.clientWidth; H = el.clientHeight; el.classList.toggle('tiny', H < TOP + 76); if (!W || !H) return false;
    s = Math.floor(clamp(H - TOP - HANG - (fitAll ? (H < 130 ? 22 : 58) : low() ? 16 : 30), 52, max)); // auf der Startseite bleibt unter den Karten Luft bis zum Namen
    if (fitAll) { const each = Math.floor((W - 2 * EDGE) / (nodes.length * 1.13)); s = Math.min(s, each >= 72 ? each : Math.floor(W / 3.44)); } // alle auf einen Blick, sonst drei ganze Karten
    if (snug) s = Math.min(s, Math.floor(W * 0.72)); // schmale Spalte neben den Lyrics: Die Nachbarn bleiben zu sehen
    // Im Rückblick passen alle hin, oder die letzte Karte ist angeschnitten: So sieht man, dass es weitergeht.
    if (peek && nodes.length) { const room = W - EDGE, each = Math.floor((room - EDGE) / (nodes.length * 1.13)); if (each >= 140) s = Math.min(s, each); else if (nodes.length * s * 1.13 > room) s = Math.max(52, Math.floor(room / ((Math.ceil(room / (s * 1.13) - 0.5) + 0.5) * 1.13))); }
    if (peek && nodes.length) { H = Math.min(H, TOP + HANG + s + 34); el.style.height = `${H}px`; }
    gap = Math.round(s * 0.13);
    el.style.setProperty('--s', `${s}px`); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    return true;
  };
  const arrange = (snap) => {
    if (!s && !measure()) return;
    const n = nodes.length, all = n * (s + gap) - gap;
    wide = Math.max(W, all + 2 * EDGE); room.style.width = `${wide}px`;
    const start = (wide - all) / 2;
    nodes.forEach((c, i) => { c.to = start + i * (s + gap) + s / 2; if (snap || c.x == null) { c.x = c.to; c.v = 0; } });
    sag.to = (8 + Math.min(n, 9) * 1.8) * (low() ? 0.5 : 1); if (snap) { sag.q = sag.to; sag.v = 0; }
    placeTip(); wake();
  };
  // Wo euer Tipp auf der Schnur liegt: zwischen den Nachbarn nach Jahr.
  let tipX = 0;
  const placeTip = () => {
    if (!mark || !nodes.length) { tip.hidden = true; span.setAttribute('d', ''); return; }
    const hit = nodes.find((c) => c.item.year === mark.guess && c.item.id !== mark.id), i = nodes.filter((c) => c.item.year < mark.guess).length, half = (s + gap) / 2;
    tipX = hit ? hit.to : i < nodes.length ? nodes[i].to - half : nodes[nodes.length - 1].to + half;
    tipX = clamp(tipX, 52, wide - 52); tip.textContent = `Tipp ${mark.guess}`; tip.hidden = false;
  };

  const draw = () => {
    if (!W) return;
    for (const c of nodes) {
      const sx = c.x - scroll, off = sx < -s || sx > W + s;
      if (off !== c.off) { c.off = off; c.el.style.visibility = off ? 'hidden' : ''; }
      if (!off || c.x !== c.px) c.el.style.transform = `translate3d(${(c.x - s / 2).toFixed(2)}px,${height(sx).toFixed(2)}px,0) rotate(${c.a.toFixed(4)}rad)`;
      c.px = c.x;
    }
    let d = ''; for (let i = 0; i <= 28; i++) { const x = (i / 28) * W; d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${height(x).toFixed(2)}`; }
    cord.setAttribute('d', d);
    if (mark && !tip.hidden) {
      // Liegt der Tipp außerhalb des Bildes, bleibt das Schild am Rand stehen, statt abgeschnitten zu sein. Weiter als bis zur neuen Karte wandert es nie.
      const goal = nodes.find((c) => c.item.id === mark.id), gx = goal ? goal.to : tipX, at = clamp(tipX, Math.min(scroll + 52, Math.max(gx, 52)), Math.max(scroll + W - 52, Math.min(gx, wide - 52)));
      tip.style.transform = `translate3d(${at.toFixed(1)}px,${(height(at - scroll) - 31).toFixed(2)}px,0) translateX(-50%)`;
      if (goal && !goal.away) { const a = tipX - scroll, b = goal.x - scroll; let p = ''; for (let i = 0; i <= 14; i++) { const x = a + ((b - a) * i) / 14; p += `${i ? 'L' : 'M'}${x.toFixed(1)} ${height(x).toFixed(2)}`; } span.setAttribute('d', p); } else span.setAttribute('d', '');
    }
  };

  const step = (dt) => {
    let moving = false;
    for (const c of nodes) {
      const acc = 130 * (c.to - c.x) - 19 * c.v; c.v += acc * dt; c.x += c.v * dt;
      const swing = -46 * (c.a - c.rest) - 2.1 * c.va - clamp(acc, -4000, 4000) * 0.0042; c.va += swing * dt; c.a = clamp(c.a + c.va * dt, -0.32, 0.32);
      if (Math.abs(c.to - c.x) > 0.3 || Math.abs(c.v) > 3 || Math.abs(c.va) > 0.012 || Math.abs(c.a - c.rest) > 0.002) moving = true;
    }
    for (const m of waves) { m.v += (-m.w * m.w * m.q - 2.3 * m.v) * dt; m.q += m.v * dt; if (Math.abs(m.q) > 0.12 || Math.abs(m.v) > 1.5) moving = true; }
    sag.v += (60 * (sag.to - sag.q) - 12 * sag.v) * dt; sag.q += sag.v * dt; if (Math.abs(sag.to - sag.q) > 0.1) moving = true;
    return moving;
  };
  const loop = (t) => {
    const dt = Math.min(0.034, (t - last) / 1000 || 0.016); last = t;
    if (glide) { const p = Math.min(1, (t - (glide.t0 ??= t)) / 700); scroll = glide.from + (glide.to - glide.from) * ease(p); box.scrollLeft = scroll; if (p === 1) glide = null; }
    else {
      const now = box.scrollLeft, v = (now - lastScroll) / dt; // Beim Wischen pendeln die Karten leicht mit.
      if (Math.abs(v - lastV) > 40) for (const c of nodes) if (!c.off) c.va += clamp((v - lastV) * 0.00028, -0.35, 0.35);
      lastV = v; scroll = now;
    }
    lastScroll = scroll;
    let moving = false; for (let i = 0; i < 4; i++) moving = step(dt / 4) || moving;
    draw();
    if (flight) { flight(t); moving = true; }
    still = moving || glide ? 0 : still + 1;
    run = still < 6 ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => { still = 0; if (!run) { last = performance.now(); run = requestAnimationFrame(loop); } };
  box.addEventListener('scroll', wake, { passive: true });
  for (const ev of ['touchstart', 'wheel', 'pointerdown']) box.addEventListener(ev, () => { glide = null; }, { passive: true });

  const make = (item) => {
    // Jede Karte hängt ein klein wenig anders, aber immer gleich.
    const seed = [...item.id].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 997, 7) / 997, rest = (seed - 0.5) * 0.045;
    const c = { item, x: null, v: 0, a: rest, va: 0, rest, to: 0, away: false, off: null };
    c.el = h('button', { type: 'button', class: 'peg', 'aria-label': item.card ? null : `${item.year}: ${item.song.title}, ${item.song.artists[0]}`, onclick: () => (onTap ? onTap(c.item) : nudge(c)) }, h('i', { class: 'pin' }), item.card ?? card(item.song, item.year, { tag: 'span' }));
    return c;
  };
  const nudge = (c) => { c.va += 1.3; const u = clamp((c.x - scroll) / W, 0.05, 0.95); waves.forEach((m) => { m.v += Math.sin(m.n * Math.PI * u) * 34; }); tick(); wake(); };
  const sort = () => { nodes.sort((a, b) => a.item.year - b.item.year || a.item.n - b.item.n); 
    // Nur umhängen, was nicht schon richtig hängt: Sonst baut der Browser alle Karten neu auf und der Flug ruckelt.
    let next = null; for (let i = nodes.length - 1; i >= 0; i--) { const e = nodes[i].el; if (e.parentNode !== strip || e.nextElementSibling !== next) strip.insertBefore(e, next); next = e; }
  };
  const center = (c, smooth) => { const to = clamp(c.to - W / 2, 0, Math.max(0, wide - W)); if (smooth && !calm()) glide = { from: box.scrollLeft, to }; else { glide = null; box.scrollLeft = scroll = to; } };

  // Vor dem Flug: Die fliegende Karte liegt schon genau über der Karte in der Mitte, die neue Karte hängt unsichtbar an der
  // Schnur. Beim Abflug muss der Browser dann nichts Neues mehr zeichnen, nur noch bewegen.
  const FAINT = '.001'; // wird gezeichnet, ändert aber kein einziges Pixel
  let kit = null;
  const veil = (e, on) => { e.style.opacity = on ? FAINT : ''; e.style.pointerEvents = on ? 'none' : ''; };
  const flyer = (item, size) => { const f = h('div', { class: 'fly', 'aria-hidden': 'true' }, card(item.song, item.year)); f.style.width = `${size}px`; return f; };
  const unprepare = (lost) => { if (!kit) return; const k = kit; kit = null; k.fly.remove(); if (!nodes.includes(k.c)) k.c.el.remove(); if (lost) onLost?.(); };
  const prepare = (item, from) => {
    unprepare(); if (calm() || !from?.width || (!s && !measure())) return false;
    const c = make(item), fly = flyer(item, from.width); veil(c.el, true); fly.style.transform = `translate3d(${from.left}px,${from.top}px,0)`;
    strip.insertBefore(c.el, nodes.find((x) => x.item.year > item.year)?.el ?? null); document.body.append(fly); kit = { c, fly, size: from.width }; return true;
  };

  const set = (items) => {
    flight?.(Infinity);
    const spare = kit?.c, fits = spare && items.some((x) => x.id === spare.item.id && x.year === spare.item.year); if (spare && !fits) unprepare();
    const old = new Map(nodes.map((c) => [c.item.id, c])); if (fits && !old.has(spare.item.id)) { veil(spare.el, false); old.set(spare.item.id, spare); }
    nodes = items.map((item, n) => { const c = old.get(item.id); old.delete(item.id); const it = { ...item, n }; if (!c || c.item.year !== item.year) { const f = make(it); if (c) { f.x = c.x; f.v = c.v; c.el.remove(); } return f; } c.item = it; return c; });
    old.forEach((c) => c.el.remove()); sort(); el.classList.toggle('empty', !nodes.length);
  };

  // Die neue Karte fliegt von „from“ (Rechteck auf dem Bildschirm) in ihre Lücke.
  const add = (items, id, from) => new Promise((done) => {
    const first = !nodes.length; eye = id;
    set(items); if (!s) measure(); arrange(first);
    const c = nodes.find((x) => x.item.id === id); if (!c || !s) return done();
    c.x = c.to; c.v = 0; center(c, true); c.el.classList.add('new');
    const land = () => {
      c.away = false; veil(c.el, false); tick();
      const u = clamp((c.x - scroll) / W, 0.05, 0.95); waves.forEach((m) => { m.v += Math.sin(m.n * Math.PI * u) * (m.n === 1 ? 105 : 60); });
      for (const x of nodes) { const d = (x.x - c.x) / (s + gap); if (x === c) x.va += 1.1; else x.va += Math.sign(d) * 1.5 * Math.exp(-Math.abs(d) * 0.55); }
      wake(); done();
    };
    if (!from || calm()) { unprepare(); if (calm()) arrange(true); return land(); }
    c.away = true; veil(c.el, true);
    const size = from.width, ready = kit && kit.c === c && Math.abs(kit.size - size) < 0.5 ? kit.fly : null, fly = ready ?? flyer(c.item, size);
    if (ready) kit = null; else { unprepare(); document.body.append(fly); }
    const sx = from.left + size / 2, sy = from.top + size / 2; const host = el.getBoundingClientRect(); let t0 = null;
    flight = (t) => {
      const p = t === Infinity ? 1 : Math.min(1, (t - (t0 ??= t)) / 880), e = ease(p), arc = Math.sin(Math.PI * p);
      const tx = host.left + c.x - scroll, ty = host.top + height(c.x - scroll) + HANG + s / 2, k = 1 + (s / size - 1) * e;
      fly.style.transform = `translate3d(${(sx + (tx - sx) * e - size / 2).toFixed(2)}px,${(sy + (ty - sy) * e - arc * 26 - size / 2).toFixed(2)}px,0) scale(${k.toFixed(4)}) rotate(${(-0.07 * arc).toFixed(4)}rad)`;
      if (p === 1) { flight = null; land(); draw(); fly.remove(); }
    };
    flight(performance.now()); wake();
  });

  const refit = () => { if (gone || !measure()) return; unprepare(true); flight?.(Infinity); arrange(true); const n = nodes.find((c) => c.item.id === eye); if (n) center(n, false); draw(); };
  const ro = new ResizeObserver(() => requestAnimationFrame(refit)); ro.observe(el);
  // Sobald der Bildschirm steht, gleich richtig zeichnen: Sonst liegen im ersten Bild alle Karten übereinander links außen.
  const placed = () => { if (!gone && !el.isConnected) return; removeEventListener('bildschirm', placed); if (!s) refit(); };
  addEventListener('bildschirm', placed);
  return {
    el, add, prepare, unprepare,
    set: (items, focus) => { set(items); eye = focus ?? null; const c = focus && nodes.find((x) => x.item.id === focus); c?.el.classList.add('new'); if (measure()) { arrange(true); if (c) center(c, false); } },
    // Jahr korrigiert: Die Karte wandert an ihren neuen Platz.
    update: (items, focus) => { set(items); eye = focus ?? null; const c = nodes.find((x) => x.item.id === focus); arrange(calm()); if (c) { c.el.classList.add('new'); center(c, true); } },
    guess: (m) => { mark = m; placeTip(); wake(); },
    calmDown: () => { unprepare(); flight?.(Infinity); mark = null; placeTip(); nodes.forEach((c) => c.el.classList.remove('new')); wake(); },
    get size() { return s; },
    stop: () => { gone = true; ro.disconnect(); removeEventListener('bildschirm', placed); cancelAnimationFrame(run); run = 1; unprepare(); flight?.(Infinity); flight = null; },
  };
};
