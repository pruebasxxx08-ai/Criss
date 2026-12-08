// Render a few chosen moments to PNG (and optionally a contact sheet) for review.
// usage: node tools/preview.js <outDir> t1 t2 t3 ...   (times in seconds; "a:b:step" ranges allowed)
const fs = require('fs');
const path = require('path');
const { open } = require('./browser.js');

(async () => {
  const [outDir, ...specs] = process.argv.slice(2);
  const times = [];
  for (const s of specs) {
    if (s.includes(':')) { const [a, b, st] = s.split(':').map(Number); for (let t = a; t <= b + 1e-9; t += st) times.push(+t.toFixed(3)); }
    else times.push(+s);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const t0 = Date.now();
  const { page, close } = await open({ query: { msaa: process.env.MSAA ?? 4 } });
  console.log('boot+warm', ((Date.now() - t0) / 1000).toFixed(1), 's');
  for (const t of times) {
    const a = Date.now();
    await page.evaluate((tt) => { window.renderAt(tt); window.sync(); }, t);
    const b = Date.now();
    const url = await page.evaluate(() => window.png());
    fs.writeFileSync(path.join(outDir, `t${t.toFixed(3).padStart(7, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`t=${t.toFixed(3)} render ${b - a} ms, png ${Date.now() - b} ms`);
  }
  await close();
})().catch((e) => { console.error(e); process.exit(1); });
