// Liefert die App wie GitHub Pages unter /musikquiz/ aus.   node tests/server.mjs [port]
// VERSION=2 oder VERSION=2.7 (mit Baunummer) tut so, als wäre schon eine neuere Version veröffentlicht (für den Update-Test).
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(new URL('..', import.meta.url).pathname), port = +(process.argv[2] ?? 4173);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
http.createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith('/musikquiz/')) return r.writeHead(404).end();
  const f = path.join(root, p.slice(10).replace(/\/$/, '/index.html'));
  try { if (!f.startsWith(root)) throw 0; let b = await fs.readFile(f); if (process.env.VERSION && f.endsWith('version.js')) b = `self.APP_VERSION = ${process.env.VERSION.split('.')[0]}; self.APP_BUILD = ${process.env.VERSION.split('.')[1] ?? 0};`; r.writeHead(200, { 'Content-Type': types[path.extname(f)] ?? 'text/plain', 'Cache-Control': 'no-cache' }).end(b); } catch { r.writeHead(404).end('404'); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/musikquiz/`));
