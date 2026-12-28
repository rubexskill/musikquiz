// Erzeugt die App-Symbole (node tests/icons.mjs). Nur nötig, wenn sich das Logo ändert.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const art = (pad) => `<body style="margin:0"><div style="width:512px;height:512px;position:relative;overflow:hidden;background:#0b0709">
<div style="position:absolute;inset:-60%;background:conic-gradient(from 200deg,#ff3fae,#ff8a1f,#fff24a,#3dff8e,#52f1ff,#b84bff,#ff3fae)"></div>
<div style="position:absolute;inset:0;background:repeating-radial-gradient(circle at 50% 50%,#0b0709 0 11px,#0b070900 13px 20px,#0b0709 22px 23px)"></div>
<div style="position:absolute;inset:${pad}px;border-radius:50%;background:repeating-radial-gradient(circle,#0b0709 0 5px,#2a1a20 7px 9px)"></div>
<div style="position:absolute;inset:${pad + (512 - 2 * pad) * 0.27}px;border-radius:50%;background:linear-gradient(140deg,#fff24a,#ff3fae 75%)"></div>
<div style="position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px;border-radius:50%;background:#0b0709"></div>
<div style="position:absolute;left:50%;top:0;width:26px;height:${pad + (512 - 2 * pad) * 0.3}px;margin-left:-13px;background:#fff;border-radius:0 0 13px 13px"></div></div>`;
const b = await chromium.launch();
for (const [name, size, pad] of [['icon-180', 180, 74], ['icon-192', 192, 74], ['icon-512', 512, 74], ['icon-512-maskable', 512, 110]]) {
  const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  await p.setContent(art(pad));
  const big = (await p.screenshot()).toString('base64');
  const q = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await q.setContent(`<body style="margin:0"><img style="width:${size}px;height:${size}px;display:block" src="data:image/png;base64,${big}">`);
  await q.waitForTimeout(100);
  await q.screenshot({ path: new URL(`../icons/${name}.png`, import.meta.url).pathname });
}
await b.close();
