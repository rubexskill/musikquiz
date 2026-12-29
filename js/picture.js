// Der Rückblick als Bild: alle Karten der Runde an mehreren Schnüren, fertig zum Speichern oder Teilen.
import { COLORS, colorOf } from './card.js';
import { splitTitle } from './text.js';

const INK = '#0d0f0e', W = 2048;
const lines = (g, text, max, rows) => {
  const words = text.split(/\s+/), out = ['']; for (const w of words) { const t = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (g.measureText(t).width <= max || !out.at(-1)) out[out.length - 1] = t; else out.push(w); }
  return out.length <= rows && out.every((l) => g.measureText(l).width <= max) ? out : null;
};
const write = (g, text, style, size, min, max, rows, x, y) => {
  let l; for (; ; size -= 1) { g.font = `${style} ${size}px Jost, sans-serif`; l = lines(g, text, max, rows); if (l || size <= min) break; }
  if (!l) { let t = text; while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1); l = [`${t}…`]; }
  const step = size * 1.14; l.forEach((t, i) => g.fillText(t, x, y + (i - (l.length - 1) / 2) * step));
};
const drawCard = (g, item, x, y, s, turn) => {
  const [a, b] = COLORS[colorOf(item.year)], q = s / 100;
  g.save(); g.translate(x, y); g.rotate(turn); g.translate(-s / 2, 9 * q);
  g.shadowColor = '#000a'; g.shadowBlur = 9 * q; g.shadowOffsetY = 4 * q;
  const f = g.createLinearGradient(s * 0.3, 0, s * 0.7, s); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.beginPath(); g.roundRect(0, 0, s, s, 8 * q); g.fill();
  g.shadowColor = 'transparent'; g.strokeStyle = '#ffffff26'; g.lineWidth = 0.5 * q; for (const r of [33.5, 39.5, 45.5]) { g.beginPath(); g.arc(s / 2, s / 2, r * q, 0, 7); g.stroke(); }
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  write(g, item.song.artists.slice(0, 2).join(', '), '700', Math.round(9 * q), 5 * q, 87 * q, 2, s / 2, 16 * q);
  g.font = `800 ${36.5 * q}px Jost, sans-serif`; g.letterSpacing = `${-1.8 * q}px`; g.fillText(String(item.year), s / 2 - 0.9 * q, 51.5 * q); g.letterSpacing = '0px';
  write(g, splitTitle(item.song.title).base, 'italic 500', Math.round(8.6 * q), 5 * q, 87 * q, 2, s / 2, 85 * q);
  g.fillStyle = '#d9b877'; g.beginPath(); g.roundRect(s / 2 - 2.6 * q, -13 * q, 5.2 * q, 17 * q, 1.6 * q); g.fill(); g.fillStyle = '#0003'; g.fillRect(s / 2 - 2.6 * q, -5.4 * q, 5.2 * q, 1.4 * q);
  g.restore();
};

// items: [{ song, year }] in der Reihenfolge der Schnur
export const drawPicture = async (items, { title = 'Unsere Runde', facts = [] } = {}) => {
  await Promise.all(['700 40px Jost', '800 40px Jost', 'italic 500 40px Jost', '400 40px Jost'].map((f) => document.fonts.load(f, 'Aä1').catch(() => {})));
  const n = items.length, cols = Math.max(Math.min(n, 3), Math.min(8, Math.ceil(Math.sqrt(n * 1.7)))), rows = Math.ceil(n / cols);
  const pad = 110, gap = 44, s = Math.min(420, (W - 2 * pad - (cols - 1) * gap) / cols), rowH = s * 1.09 + 118, head = 330, H = Math.round(head + rows * rowH + 130);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c1719'); bg.addColorStop(1, '#17312f'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f1f1e9'; g.textBaseline = 'alphabetic'; g.font = '400 104px Jost, sans-serif'; g.letterSpacing = '-3px'; g.fillText(title, pad, 178); g.letterSpacing = '0px';
  g.fillStyle = '#a3b5b1'; g.font = '400 42px Jost, sans-serif'; g.fillText(facts.join('   ·   '), pad + 4, 246);
  for (let r = 0; r < rows; r++) {
    const row = items.slice(r * cols, (r + 1) * cols), y0 = head + r * rowH, dip = 34, at = (x) => y0 + dip * 4 * (x / W) * (1 - x / W);
    g.strokeStyle = '#d9c79f'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= W; x += 32) g[x ? 'lineTo' : 'moveTo'](x, at(x)); g.stroke();
    const all = row.length * (s + gap) - gap; row.forEach((it, i) => { const x = (W - all) / 2 + i * (s + gap) + s / 2; drawCard(g, it, x, at(x), s, (((i * 7 + r * 3) % 5) - 2) * 0.007); });
  }
  g.fillStyle = '#7d918d'; g.font = '400 32px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('Jahrgang  ·  Songdaten von Spotify', W / 2, H - 46);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Bild'))), 'image/png'));
};

// Auf iPad und iPhone öffnet sich das Teilen-Menü mit „Bild sichern“, sonst wird das Bild heruntergeladen.
export const savePicture = async (blob, name) => {
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
};
