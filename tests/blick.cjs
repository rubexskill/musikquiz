// Sucht Knöpfe und Texte, die sich überdecken, aus dem Bild ragen, zu klein oder abgeschnitten sind.
const problems = (page) => page.evaluate(() => {
  const css = getComputedStyle(document.documentElement), px = (n) => parseFloat(css.getPropertyValue(n)) || 0, safe = { t: px('--sat'), b: px('--sab'), l: px('--sal'), r: px('--sar') }, out = [];
  const sheet = document.querySelector('.scrim.on .sheet'), root = sheet ?? document.getElementById('app'), W = innerWidth, H = innerHeight;
  const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('[inert], [hidden]');
  const name = (e) => `<${e.tagName.toLowerCase()} ${(e.className?.baseVal ?? e.className) || ''}> ${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30)}`;
  if (document.scrollingElement.scrollWidth > W || document.scrollingElement.scrollHeight > H + 1) out.push('Seite lässt sich verschieben');
  const fill = document.body.getBoundingClientRect(); if (fill.top > 0 || fill.bottom < H || fill.left > 0 || fill.right < W) out.push(`Hintergrund füllt nicht: ${JSON.stringify(fill)}`);
  const mids = document.querySelector('.home .hero')?.getBoundingClientRect(); if (mids && W < H && Math.abs(mids.left + mids.width / 2 - W / 2) > 2) out.push('Startseite ist nicht mittig');
  const parts = [...root.querySelectorAll('button, a, input:not([role=switch]), textarea, h1, h2, p, .count, .flame, .number, .dial-rail, .chip, .version, .knew, .clue, .verdict b, .p-row, .ly-foot, .fact b, .fact span, .chart-say, .edge-d b, .axis, .from, .scores li, .scores b, .crowd-n, .ranks li, .g-wait, .g-plus, .g-name, .g-pts')].filter(seen).filter((e) => !e.closest('.front, .deko, .behind') && !(e.matches('.peg') || e.closest('.peg, .cell'))), clip = (e) => { // nur der sichtbare Teil zählt, wenn eine Liste scrollt
    let { left, top, right, bottom } = e.getBoundingClientRect(); for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); top = Math.max(top, q.top); bottom = Math.min(bottom, q.bottom); }
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }, box = new Map(parts.map((e) => [e, clip(e)]));
  for (const [e, r] of box) {
    if (!r.width || !r.height) continue; const scrolls = e.closest('.scroll, .sheet-body, .cta, .ly-scroll');
    if (r.left < safe.l - 1 && !e.matches('.dial-rail') || r.right > W - safe.r + 1 && !e.matches('.dial-rail')) out.push(`ragt seitlich hinaus: ${name(e)} ${Math.round(r.left)}–${Math.round(r.right)}`);
    if (!scrolls || scrolls.scrollHeight <= scrolls.clientHeight + 1) { if (r.top < safe.t - 1) out.push(`unter der Insel: ${name(e)}`); if (r.bottom > H - Math.min(safe.b, 21) + 1) out.push(`unter dem Home-Balken: ${name(e)} ${Math.round(r.bottom)}`); }
    const f = e.getBoundingClientRect(); if (e.matches('button:not(.col1), a, .knew') && /* über die Balken im Diagramm lässt sich mit dem Finger fahren */ (f.height < 37 || f.width < 37)) out.push(`zu klein zum Tippen: ${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (e.matches('button, .chip, .count, .number, .clue, .clue-words') && e.scrollWidth > e.clientWidth + 1) out.push(`Text abgeschnitten: ${name(e)}`);
  }
  const L = [...box].filter(([e, r]) => r.width && r.height && !e.closest('.notice') && !document.querySelector('.notice:not([hidden])'));
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const [a, x] = L[i], [b, y] = L[j]; if (a.contains(b) || b.contains(a) || a.closest('.two') && b.closest('.two') || (a.closest('.bar') !== null) !== (b.closest('.bar') !== null) && (a.closest('.scroll') || b.closest('.scroll')) || a.closest('.find') && b.closest('.find')) continue; const foot = [a, b].some((e) => e.closest('.ly-foot')) && [a, b].some((e) => e.matches('.ly-line')); // unten blendet der Text aus, dort beginnt schon die Fußzeile
    const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 2 && h > (foot ? 14 : 3)) out.push(`überdeckt sich: ${name(a)} / ${name(b)} (${Math.round(w)}×${Math.round(h)})`);
  }
  for (let t, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); (t = w.nextNode());) if (/^(false|null|undefined|NaN|\[object.*)$/.test(t.data.trim())) out.push(`Programmtext sichtbar: ${t.data}`);
  const disc = document.querySelector('.disc')?.getBoundingClientRect(); if (disc && !document.querySelector('.play.hung') && getComputedStyle(document.querySelector('.front')).opacity !== '0' && (disc.top < safe.t || disc.left < safe.l - 1 || disc.width < 80)) out.push(`Platte: ${JSON.stringify(disc)}`);
  // Karten: Text bleibt in der Karte und ist nicht abgeschnitten.
  for (const c of root.querySelectorAll('.card')) if (seen(c) && c.offsetWidth > 60) for (const t of c.querySelectorAll('.c-artist, .c-year, .c-title, .c-song')) { const lines = t.scrollHeight - t.clientHeight, over = t.scrollWidth - t.clientWidth; if (lines > t.clientHeight * 0.4 || over > 2) out.push(`Karte abgeschnitten: ${t.className} ${t.textContent.slice(0, 40)}`); }
  return out;
});
module.exports = { problems };
