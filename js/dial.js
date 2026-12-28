// Das Jahresrad: der Rand einer riesigen Schallplatte. Ziehen, schnippen, einrasten.
import { decadeOf } from './text.js';
import { colors, tick, calm } from './fx.js';

const STEP = 21; // Pixel pro Jahr am Rand

export class Dial {
  constructor(area, canvas, { min, max, value, onchange }) {
    Object.assign(this, { area, canvas, min, max, onchange });
    this.pos = this.value = Math.round(Math.max(min, Math.min(max, value)));
    this.target = null; this.v = 0; this.raf = 0; this.drag = null; this.only = null;
    this.g = canvas.getContext('2d');
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    const on = (t, f) => area.addEventListener(t, f);
    on('pointerdown', (e) => this.down(e)); on('pointermove', (e) => this.move(e));
    on('pointerup', (e) => this.up(e)); on('pointercancel', (e) => this.up(e));
    on('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
      if (d) { e.preventDefault(); this.go(this.value + d); }
    });
    this.label();
  }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.dead = true; }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width) return;
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight;
    this.dpr = Math.min(3, devicePixelRatio || 1);
    this.canvas.width = this.w * this.dpr; this.canvas.height = this.h * this.dpr;
    this.draw();
  }

  down(e) {
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button)) return;
    try { this.area.setPointerCapture(e.pointerId); } catch { /* egal */ }
    this.drag = { x: e.clientX, x0: e.clientX, pos: this.pos, t: performance.now(), log: [] };
    this.target = null; this.v = 0;
    this.area.classList.add('grab');
  }
  move(e) {
    if (!this.drag) return;
    const now = performance.now();
    this.drag.log.push([now, e.clientX]);
    while (this.drag.log.length > 2 && now - this.drag.log[0][0] > 90) this.drag.log.shift();
    let p = this.drag.pos - (e.clientX - this.drag.x0) / STEP;
    // weicher Widerstand am Ende
    if (p < this.min) p = this.min - Math.min(2.2, (this.min - p) * 0.28);
    if (p > this.max) p = this.max + Math.min(2.2, (p - this.max) * 0.28);
    this.pos = p; this.update(); this.need();
  }
  up(e) {
    const d = this.drag; if (!d) return;
    this.drag = null; this.area.classList.remove('grab');
    const now = performance.now();
    const moved = Math.abs(e.clientX - d.x0);
    if (moved < 7 && now - d.t < 350) { // Tippen auf einen Strich springt dorthin
      const r = this.canvas.getBoundingClientRect();
      if (e.clientY >= r.top) this.go(Math.round(this.pos + (e.clientX - r.left - this.w / 2) / STEP)); else this.go(Math.round(this.pos));
      return;
    }
    const log = d.log.filter(([t]) => now - t < 110);
    let v = 0;
    if (log.length > 1) { const [a, b] = [log[0], log[log.length - 1]]; v = -(b[1] - a[1]) / Math.max(8, b[0] - a[0]) / STEP; } // Jahre pro ms
    this.go(this.pos + Math.max(-34, Math.min(34, v * 330)));
  }

  go(year) {
    this.target = Math.round(Math.max(this.min, Math.min(this.max, year)));
    if (calm()) { this.pos = this.target; this.target = null; this.update(); this.draw(); return; }
    this.need();
  }
  set(year) { this.pos = Math.max(this.min, Math.min(this.max, year)); this.target = null; this.update(true); this.draw(); }

  need() { if (!this.raf && !this.dead) { this.t = performance.now(); this.raf = requestAnimationFrame((n) => this.frame(n)); } }
  frame(now) {
    this.raf = 0;
    const dt = Math.min(40, now - this.t); this.t = now;
    if (this.target != null) {
      // ausrollen und weich in die Rille einrasten
      const left = this.target - this.pos;
      this.pos += left * (1 - Math.exp(-dt / 105));
      if (Math.abs(this.target - this.pos) < 0.012) { this.pos = this.target; this.target = null; }
      this.update();
    }
    this.draw();
    if (this.target != null) { this.raf = requestAnimationFrame((n) => this.frame(n)); }
  }
  update(silent) {
    const v = Math.max(this.min, Math.min(this.max, Math.round(this.pos)));
    if (v === this.value) return;
    this.value = v;
    if (!silent) tick();
    this.label(); this.onchange?.(v);
  }
  label() {
    for (const [k, v] of [['aria-valuemin', this.min], ['aria-valuemax', this.max], ['aria-valuenow', this.value]]) this.area.setAttribute(k, v);
  }

  draw() {
    const { g, w, h, dpr } = this; if (!w) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const R = Math.max(420, w * 1.25), cx = w / 2, cy = R + 9, a1 = STEP / R;
    // Rillen der Platte
    g.lineWidth = 1;
    for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(255,255,255,${0.13 - i * 0.012})`; g.beginPath(); g.arc(cx, cy, R - 62 - i * 7, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); g.stroke(); }
    const span = Math.ceil(w / 2 / STEP) + 1;
    g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let y = Math.max(this.min, Math.round(this.pos) - span); y <= Math.min(this.max, Math.round(this.pos) + span); y++) {
      const off = y - this.pos, a = off * a1, near = Math.max(0, 1 - Math.abs(off));
      const big = y % 10 === 0, mid = y % 5 === 0;
      const fade = Math.max(0.12, 1 - (Math.abs(off) * STEP / (w / 2)) ** 2 * 0.85) * (this.only != null && decadeOf(y) !== this.only ? 0.22 : 1);
      g.save(); g.translate(cx + R * Math.sin(a), cy - R * Math.cos(a)); g.rotate(a);
      g.globalAlpha = fade; g.strokeStyle = near > 0.5 ? '#fff' : colors(decadeOf(y))[0];
      g.lineWidth = 3.5 + near * 4; const len = (big ? 34 : mid ? 26 : 17) + near * 12;
      g.beginPath(); g.moveTo(0, 4); g.lineTo(0, len); g.stroke();
      if (mid) { g.fillStyle = '#fff'; g.font = `${big ? 800 : 600} ${big ? 17 : 14}px Archivo, sans-serif`; g.fillText(String(y), 0, big ? 56 : 52); }
      g.restore();
    }
    g.globalAlpha = 1;
  }
}
