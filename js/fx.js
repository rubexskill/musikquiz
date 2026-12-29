// Kleines Konfetti, nur bei „Genau!“. Bewegt nur transform und opacity, räumt sich selbst weg.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const confetti = (host, colors) => {
  if (calm() || !host.animate) return;
  // Eigene Ebene über allem: Die fliegende Karte liegt sonst davor.
  const box = document.createElement('div'), at = host.getBoundingClientRect(); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  Object.assign(box.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
  const runs = Array.from({ length: 26 }, (_, i) => {
    const p = document.createElement('i'), a = (i / 26) * Math.PI * 2 + Math.random() * 0.3, r = 110 + Math.random() * 90;
    p.style.background = colors[i % colors.length]; box.append(p);
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8 - 40, spin = (Math.random() - 0.5) * 540;
    return [p, [{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: `translate(${x}px,${y}px) rotate(${spin * 0.6}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${x * 1.12}px,${y + 130}px) rotate(${spin}deg)`, opacity: 0 }], 1300 + Math.random() * 400];
  });
  document.body.append(box);
  Promise.allSettled(runs.map(([p, k, duration]) => p.animate(k, { duration, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).finished)).then(() => box.remove());
};
