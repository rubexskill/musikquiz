// Liest ein Bildschirmfoto (PNG, 8 Bit) und gibt einzelne Bildpunkte zurück, ohne Zusatzpaket.
const zlib = require('node:zlib');
module.exports = (file) => {
  let at = 8, w = 0, h = 0, n = 0; const parts = [];
  while (at < file.length) { const len = file.readUInt32BE(at), type = file.toString('latin1', at + 4, at + 8), d = file.subarray(at + 8, at + 8 + len); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); n = d[9] === 6 ? 4 : 3; } if (type === 'IDAT') parts.push(d); at += len + 12; }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * n, px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) for (let x = 0, f = raw[y * (row + 1)]; x < row; x++) {
    const a = x < n ? 0 : px[y * row + x - n], b = y ? px[(y - 1) * row + x] : 0, c = y && x >= n ? px[(y - 1) * row + x - n] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    px[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
  }
  return { w, h, at: (x, y) => [...px.subarray(y * row + x * n, y * row + x * n + 3)] };
};
