// Zeichnet die App-Symbole aus denselben Formen wie die App.   node tests/icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const art = (s, pad) => `<style>body{margin:0;background:#0f2022}svg{display:block}</style><svg width="${s}" height="${s}" viewBox="0 0 100 100"><defs><radialGradient id="g" cx=".5" cy="1.05" r="1"><stop offset="0" stop-color="#1f4543"/><stop offset=".75" stop-color="#0d1a1c"/></radialGradient></defs><rect width="100" height="100" fill="url(#g)"/><g transform="translate(50 50) scale(${pad}) translate(-50 -50)"><circle cx="50" cy="50" r="38" fill="#0a1213"/>${[35, 31.500, 28, 24.500, 21].map((r) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="#2a4144" stroke-width=".7"/>`).join('')}<circle cx="50" cy="50" r="16.500" fill="#f0cb87"/><circle cx="50" cy="50" r="2.300" fill="#0a1213"/><rect x="48.300" y="6" width="3.400" height="21" rx="1.700" fill="#f1f1e9"/></g></svg>`;
const b = await chromium.launch();
for (const [name, s, pad] of [['icon-180', 180, 1.06], ['icon-192', 192, 1.06], ['icon-512', 512, 1.06], ['icon-512-maskable', 512, 0.86]]) {
  const p = await b.newPage({ viewport: { width: s, height: s } });
  await p.setContent(art(s, pad)); await p.screenshot({ path: new URL(`../icons/${name}.png`, import.meta.url).pathname }); await p.close();
}
await b.close();
