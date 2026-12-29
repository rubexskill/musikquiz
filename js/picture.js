// Der Rückblick als Bild: alle Karten der Runde an mehreren Schnüren, fertig zum Speichern oder Teilen.
import { COLORS, colorOf } from './card.js';
import { splitTitle } from './text.js';

const INK = '#0d0f0e', W = 2048;
const lines = (g, text, max, rows) => {
  const words = text.split(/\s+/), out = ['']; for (const w of words) { const t = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (g.measureText(t).width <= max || !out.at(-1)) out[out.length - 1] = t; else out.push(w); }
  return out.length <= rows && out.every((l) => g.measureText(l).width <= max) ? out : null;
};
const write = (g, text, style, size, min, max, rows, x, y, top = false) => {
  let l; for (; ; size -= 1) { g.font = `${style} ${size}px Jost, sans-serif`; l = lines(g, text, max, rows); if (l || size <= min) break; }
  if (!l) { let t = text; while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1); l = [`${t}…`]; }
  const step = size * 1.14; l.forEach((t, i) => g.fillText(t, x, y + (top ? i : i - (l.length - 1) / 2) * step));
};
const drawCard = (g, item, x, y, s, turn, kind) => {
  const [a, b] = COLORS[colorOf(item.year)], q = s / 100;
  g.save(); g.translate(x, y); g.rotate(turn); g.translate(-s / 2, 9 * q);
  g.shadowColor = '#000a'; g.shadowBlur = 9 * q; g.shadowOffsetY = 4 * q;
  const f = g.createLinearGradient(s * 0.3, 0, s * 0.7, s); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.beginPath(); g.roundRect(0, 0, s, s, 8 * q); g.fill();
  g.shadowColor = 'transparent'; g.strokeStyle = '#ffffff26'; g.lineWidth = 0.5 * q; for (const r of [33.5, 39.5, 45.5]) { g.beginPath(); g.arc(s / 2, s / 2, r * q, 0, 7); g.stroke(); }
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  write(g, item.song.artists.slice(0, 2).join(', '), '700', Math.round(9 * q), 5 * q, 87 * q, 2, s / 2, 16 * q);
  if (kind === 'title') write(g, splitTitle(item.song.title).base, '800', Math.round(17 * q), 7 * q, 87 * q, 4, s / 2, 58 * q);
  else {
  g.font = `800 ${36.5 * q}px Jost, sans-serif`; g.letterSpacing = `${-1.8 * q}px`; g.fillText(String(item.year), s / 2 - 0.9 * q, 51.5 * q); g.letterSpacing = '0px';
  write(g, splitTitle(item.song.title).base, 'italic 500', Math.round(8.6 * q), 5 * q, 87 * q, 2, s / 2, 85 * q);
  }
  g.fillStyle = '#d9b877'; g.beginPath(); g.roundRect(s / 2 - 2.6 * q, -13 * q, 5.2 * q, 17 * q, 1.6 * q); g.fill(); g.fillStyle = '#0003'; g.fillRect(s / 2 - 2.6 * q, -5.4 * q, 5.2 * q, 1.4 * q);
  g.restore();
};

// items: [{ song, year }] in der Reihenfolge der Schnur. values: [[groß, darunter]]. guesses: beste und schlechteste Schätzung. bars: Songs je Jahrzehnt.
export const drawPicture = async (items, { title = 'Unsere Runde', sub = '', kind = 'year', values = [], guesses = [], bars = [] } = {}) => {
  await Promise.all(['700 40px Jost', '800 40px Jost', '500 40px Jost', 'italic 500 40px Jost', '400 40px Jost'].map((f) => document.fonts.load(f, 'Aä1±').catch(() => {})));
  const n = items.length, cols = Math.max(Math.min(n, 3), Math.min(8, Math.ceil(Math.sqrt(n * 1.7)))), rows = Math.ceil(n / cols);
  const pad = 110, gap = 44, s = Math.min(420, (W - 2 * pad - (cols - 1) * gap) / cols), rowH = s * 1.09 + 118, head = 620, foot = 470, H = Math.round(head + rows * rowH + foot + 110);
  const c = document.createElement('canvas'); const z = Math.min(1, Math.sqrt(16e6 / (W * H))); c.width = Math.floor(W * z); c.height = Math.floor(H * z); const g = c.getContext('2d'), TEXT = '#f1f1e9', DIM = '#a3b5b1';
  g.scale(z, z); // Safari malt höchstens 16,7 Millionen Bildpunkte: Bei sehr langen Runden wird das Bild kleiner statt leer
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c1719'); bg.addColorStop(1, '#17312f'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = TEXT; g.textBaseline = 'alphabetic'; g.font = '400 104px Jost, sans-serif'; g.letterSpacing = '-3px'; g.fillText(title, pad, 178); g.letterSpacing = '0px';
  g.fillStyle = DIM; g.font = '400 42px Jost, sans-serif'; g.fillText(sub, pad + 4, 246);
  // Die Werte in einer Reihe, gleich breit
  const each = (W - 2 * pad) / values.length; g.textAlign = 'center'; g.textBaseline = 'middle';
  values.forEach(([big, small], i) => { const x = pad + each * (i + 0.5); g.fillStyle = i ? TEXT : '#f0cb87'; write(g, big, '400', 78, 40, each - 24, 1, x, 370); g.fillStyle = DIM; write(g, small, '400', 34, 26, each - 34, 3, x, 446, true); });
  for (let r = 0; r < rows; r++) {
    const row = items.slice(r * cols, (r + 1) * cols), y0 = head + r * rowH, dip = 34, at = (x) => y0 + dip * 4 * (x / W) * (1 - x / W);
    g.strokeStyle = '#d9c79f'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= W; x += 32) g[x ? 'lineTo' : 'moveTo'](x, at(x)); g.stroke();
    const all = row.length * (s + gap) - gap; row.forEach((it, i) => { const x = (W - all) / 2 + i * (s + gap) + s / 2; drawCard(g, it, x, at(x), s, (((i * 7 + r * 3) % 5) - 2) * 0.007, kind); });
  }
  // Unten: links die beste und die schlechteste Schätzung, rechts die Jahrzehnte
  const y = head + rows * rowH, half = (W - 2 * pad - 100) / 2, headline = (t, x) => { g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = DIM; g.font = '400 36px Jost, sans-serif'; g.fillText(t, x, y + 40); };
  guesses.forEach(({ name, item, text }, i) => {
    const top = y + 40 + i * 205; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = DIM; g.font = '400 36px Jost, sans-serif'; g.fillText(name, pad, top);
    const tile = 116, [a, b] = COLORS[colorOf(item.year)], f = g.createLinearGradient(pad, top + 30, pad, top + 30 + tile); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.beginPath(); g.roundRect(pad, top + 34, tile, tile, 14); g.fill();
    g.fillStyle = INK; g.textAlign = 'center'; g.font = '800 38px Jost, sans-serif'; g.fillText(String(item.year), pad + tile / 2, top + 36 + tile / 2);
    g.textAlign = 'left'; g.fillStyle = TEXT; write(g, `${splitTitle(item.song.title).base} – ${item.song.artists[0]}`, '500', 40, 32, half - tile - 30, 1, pad + tile + 30, top + 70); g.fillStyle = DIM; write(g, text, '400', 36, 28, half - tile - 30, 1, pad + tile + 30, top + 118);
  });
  const x0 = guesses.length ? pad + half + 100 : pad + half / 2 + 50, w = half / bars.length; headline('Eure Jahrzehnte', x0);
  bars.forEach((x, i) => {
    const cx = x0 + w * (i + 0.5), base = y + 345, tall = x.value ? Math.max(8, x.value * 190) : 4; const [a, b] = COLORS[x.d]; const f = g.createLinearGradient(0, base - tall, 0, base); f.addColorStop(0, a); f.addColorStop(1, b);
    g.globalAlpha = x.value ? 1 : 0.3; g.fillStyle = f; g.beginPath(); g.roundRect(cx - w * 0.4, base - tall, w * 0.8, tall, x.value ? [10, 10, 3, 3] : 2); g.fill(); g.globalAlpha = 1;
    g.textAlign = 'center'; g.fillStyle = TEXT; g.font = '500 34px Jost, sans-serif'; if (x.text) g.fillText(x.text, cx, base - tall - 28); g.fillStyle = DIM; g.font = '400 32px Jost, sans-serif'; g.fillText(String(x.d % 100).padStart(2, '0'), cx, base + 34);
  });
  g.fillStyle = '#7d918d'; g.font = '400 32px Jost, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('Music  ·  Songdaten von Spotify', W / 2, H - 46);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Bild'))), 'image/png'));
};

// Auf iPad und iPhone öffnet sich das Teilen-Menü mit „Bild sichern“, sonst wird das Bild heruntergeladen.
export const savePicture = async (blob, name) => {
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
};
