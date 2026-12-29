// QR-Code selbst gemacht: Text (Bytes), Fehlerkorrektur M, Größe 1 bis 6 (bis 106 Zeichen). Reicht für den Link zur Runde.
const SIZES = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [32, 18, 2], [43, 24, 2], [27, 16, 4]]; // je Block: Daten, Korrektur; Anzahl Blöcke
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
const fix = (data, n) => { // Reed-Solomon
  let g = [1]; for (let i = 0; i < n; i++) { const q = Array(g.length + 1).fill(0); g.forEach((c, j) => { q[j] ^= c; q[j + 1] ^= mul(c, EXP[i]); }); g = q; }
  const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); }
  return r.slice(data.length);
};
const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

export const qr = (text) => {
  const raw = [...new TextEncoder().encode(text)], v = SIZES.findIndex((s) => s && s[0] * s[2] >= raw.length + 2); if (v < 0) throw new Error('Text zu lang für den QR-Code');
  const [per, ec, blocks] = SIZES[v], room = per * blocks, n = 17 + 4 * v;
  let bits = '0100' + raw.length.toString(2).padStart(8, '0') + raw.map((b) => b.toString(2).padStart(8, '0')).join(''); bits += '0'.repeat(Math.min(4, room * 8 - bits.length)); bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2)); for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * per, (i + 1) * per)), codes = parts.map((p) => fix(p, ec)), all = [];
  for (let i = 0; i < per; i++) parts.forEach((p) => all.push(p[i])); for (let i = 0; i < ec; i++) codes.forEach((p) => all.push(p[i]));
  const stream = all.map((b) => b.toString(2).padStart(8, '0')).join('');

  // Feste Muster: drei Ecken, Taktlinien, Ausrichtung. „set“ merkt sich, wo nichts anderes hin darf.
  const grid = Array.from({ length: n }, () => Array(n).fill(null)), put = (r, c, on) => { if (r >= 0 && c >= 0 && r < n && c < n) grid[r][c] = on ? 1 : 0; };
  for (const [y, x] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const d = Math.max(Math.abs(r - 3), Math.abs(c - 3)); put(y + r, x + c, d < 4 && d !== 2); }
  if (v > 1) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) put(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < n - 8; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }
  const form = (g, m) => { // Fehlerstufe M (00) und Maske, doppelt abgelegt
    let d = m << 10; for (let i = 14; i > 9; i--) if (d & (1 << i)) d ^= 0x537 << (i - 10); const f = ((m << 10) | d) ^ 0x5412, bit = (i) => (f >> i) & 1;
    for (let i = 0; i < 15; i++) { const a = i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, b = i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i; g[a][8] = bit(i); g[8][b] = bit(i); } g[n - 8][8] = 1;
  };
  form(grid, 0); const fixed = grid.map((r) => r.map((x) => x !== null));
  let k = 0; for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const x of [c, c - 1]) if (!fixed[r][x]) grid[r][x] = +(stream[k++] ?? 0); } }

  // Die Maske mit dem ruhigsten Bild lässt sich am leichtesten lesen.
  const score = (g) => {
    let s = 0, dark = 0; const rows = [...g, ...g[0].map((_, c) => g.map((r) => r[c]))];
    for (const r of rows) { const t = r.join(''); for (const m of t.match(/0{5,}|1{5,}/g) ?? []) s += m.length - 2; for (let i = 0; i + 11 <= n; i++) if (['10111010000', '00001011101'].includes(t.slice(i, i + 11))) s += 40; }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { dark += g[r][c]; if (r && c && g[r][c] === g[r - 1][c] && g[r][c] === g[r][c - 1] && g[r][c] === g[r - 1][c - 1]) s += 3; }
    return s + Math.floor(Math.abs((dark / n / n) * 20 - 10)) * 10;
  };
  let best = null; MASKS.forEach((mask, m) => { const g = grid.map((r, y) => r.map((x, c) => (fixed[y][c] ? x : x ^ (mask(y, c) === 0 ? 1 : 0)))); form(g, m); const s = score(g); if (!best || s < best.s) best = { s, g }; });
  return best.g;
};
// Als Zeichnung: dunkle Felder auf hellem Grund, mit dem nötigen Rand.
export const qrPath = (text) => { const g = qr(text), n = g.length + 8; let d = ''; g.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x]) { let w = 1; while (r[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } }); return { n, d }; };
