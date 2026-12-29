// Farbtafel aller Jahrzehnte.   node tests/farbtafel.cjs [ziel.png]
const { webkit } = require('playwright');
(async () => {
  const b = await webkit.launch(process.env.WEBKIT ? { executablePath: process.env.WEBKIT } : {}), p = await b.newPage({ viewport: { width: 1240, height: 860 }, deviceScaleFactor: +(process.env.SCALE ?? 1) });
  await p.goto('http://127.0.0.1:4173/musikquiz/');
  await p.evaluate(async () => {
    const { card } = await import('/musikquiz/js/card.js'), { h } = await import('/musikquiz/js/ui.js');
    const L = [['Jailhouse Rock', 'Elvis Presley', 1957], ['Good Vibrations', 'The Beach Boys', 1966], ['Bohemian Rhapsody', 'Queen', 1975], ['99 Luftballons', 'Nena', 1983], ['Smells Like Teen Spirit', 'Nirvana', 1991], ['Haus am See', 'Peter Fox', 2008], ['Atemlos durch die Nacht', 'Helene Fischer', 2013], ['Blinding Lights', 'The Weeknd', 2020]];
    const X = [['(I’ve Had) The Time of My Life', 'Bill Medley, Jennifer Warnes', 1987], ['Supercalifragilisticexpialidocious', 'Earth, Wind & Fire', 1964], ['Ü', 'U2', 1999]];
    const box = h('div', { class: 'tafel' }, L.map(([t, a, y]) => h('div', {}, card({ title: t, artists: [a] }, y))), X.map(([t, a, y]) => h('div', { class: 's' }, card({ title: t, artists: a.split(', J').map((x, i) => (i ? `J${x}` : x)) }, y))), X.map(([t, a, y]) => h('div', { class: 's' }, card({ title: t, artists: [a] }, y, { kind: 'title' }))));
    const st = new CSSStyleSheet(); st.replaceSync('.tafel{position:absolute;inset:0;display:grid;grid-template-columns:repeat(24,1fr);gap:26px;padding:40px;align-content:center;background:#0c1719;z-index:9}.tafel>div{grid-column:span 6}.tafel>.s{grid-column:span 4}'); document.adoptedStyleSheets = [st];
    document.body.append(box); await document.fonts.ready;
  });
  await p.waitForTimeout(500); await p.screenshot({ path: process.argv[2] ?? 'farbtafel.png' }); await b.close();
})();
