// Farben, Haptik, Konfetti, Bildschirm wach halten.
import { local } from './store.js';

const PALETTE = {
  1940: ['#e6dcff', '#9fb4ff'], 1950: ['#ffc2a8', '#ff6f9f'], 1960: ['#fff24a', '#ffb300'], 1970: ['#ffab1f', '#ff3f2e'],
  1980: ['#ff3fae', '#b84bff'], 1990: ['#3dff8e', '#00cfc0'], 2000: ['#52f1ff', '#3f94ff'], 2010: ['#b79bff', '#ff86d3'], 2020: ['#dcff3e', '#4dff9a'],
};
export function colors(decade) {
  return PALETTE[decade] || (decade < 1940 ? PALETTE[1940] : PALETTE[1950 + (((decade - 1950) / 10) % 8) * 10]) || PALETTE[1980];
}

let layer = 0, shown = null;
export function theme(decade) {
  if (decade === shown) return;
  shown = decade;
  const [a, b] = colors(decade);
  const [n1] = colors(decade - 10), [n2] = colors(decade + 10);
  const root = document.documentElement.style;
  root.setProperty('--c1', a); root.setProperty('--c2', b);
  const lights = document.querySelectorAll('#bg .light');
  if (lights.length < 2) return;
  layer = 1 - layer;
  lights[layer].style.backgroundImage = `conic-gradient(${a}, ${n1} 18%, ${b} 34%, ${a} 52%, ${n2} 68%, ${b} 84%, ${a})`;
  lights[layer].classList.add('on');
  lights[1 - layer].classList.remove('on');
}

// ---- Haptik ----
// iOS kennt keine Vibration im Web. Der einzige Weg ist der native Schalter:
// bis iOS 26.4 auch per Skript, danach nur noch, wenn der Finger ihn direkt trifft.
const hasSwitch = 'switch' in HTMLInputElement.prototype;
let ghost = null, lastTick = 0;
export function tick(ms = 8) {
  const now = performance.now();
  if (now - lastTick < 34 || local.get('settings')?.haptics === false) return;
  lastTick = now;
  if (navigator.vibrate) { navigator.vibrate(ms); return; }
  if (!hasSwitch) return;
  if (!ghost) {
    ghost = document.createElement('label');
    ghost.className = 'ghost'; ghost.setAttribute('aria-hidden', 'true');
    const i = document.createElement('input');
    i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1;
    ghost.append(i); document.body.append(ghost);
  }
  ghost.click();
}
// Unsichtbarer Schalter über einem Knopf: der Fingertipp selbst löst das Ticken aus.
export function hapticButton(btn) {
  if (hasSwitch && !navigator.vibrate) {
    const i = document.createElement('input');
    i.type = 'checkbox'; i.setAttribute('switch', ''); i.className = 'hap'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true');
    btn.append(i);
  } else btn.addEventListener('click', () => tick(12));
  return btn;
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Konfetti: kleine Schallplatten und Streifen ----
let raf = 0;
export function stopConfetti() {
  cancelAnimationFrame(raf); const cv = document.getElementById('fx');
  if (cv.dataset.on) { cv.width = 1; delete cv.dataset.on; }
}
export function confetti(decade, amount = 130) {
  if (calm()) return;
  const cv = document.getElementById('fx');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d');
  const cols = [...colors(decade), ...colors(decade + 10), '#ffffff'];
  const bits = Array.from({ length: amount }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return {
      x: W / 2 - side * W * 0.55, y: H * 0.62, vx: side * (180 + Math.random() * 520), vy: -(420 + Math.random() * 760),
      r: 5 + Math.random() * 8, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 14, c: cols[i % cols.length], disc: i % 4 === 0, w: Math.random() * 6.3,
    };
  });
  cancelAnimationFrame(raf);
  let last = performance.now(), t = 0;
  cv.dataset.on = '1';
  const frame = (now) => {
    const dt = Math.min(0.034, (now - last) / 1000); last = now; t += dt;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.globalAlpha = Math.max(0, Math.min(1, (2.6 - t) / 0.6));
    for (const b of bits) {
      b.vy += 1150 * dt; b.vx *= 1 - 1.1 * dt; if (b.vy > 330) b.vy = 330;
      b.x += b.vx * dt + Math.sin(t * 5 + b.w) * 0.9; b.y += b.vy * dt; b.a += b.va * dt;
      if (b.y > H + 20) continue;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(t * 6 + b.w) * 0.8 + 0.2); g.fillStyle = b.c;
      if (b.disc) { g.beginPath(); g.arc(0, 0, b.r, 0, 7); g.arc(0, 0, b.r * 0.32, 0, 7, true); g.fill(); } else g.fillRect(-b.r * 0.4, -b.r, b.r * 0.8, b.r * 2);
      g.restore();
    }
    if (t < 2.6) raf = requestAnimationFrame(frame); else { g.clearRect(0, 0, W, H); delete cv.dataset.on; }
  };
  raf = requestAnimationFrame(frame);
}

// ---- Bildschirm wach halten ----
let lock = null, want = false;
export async function awake(on) {
  want = on;
  if (!on) { lock?.release?.().catch(() => {}); lock = null; return; }
  if (lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (want && document.visibilityState === 'visible') awake(true); });
