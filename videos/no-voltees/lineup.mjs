// Foto de personajes: node lineup.mjs salida.png "melisa,rana" [ancho alto columnas giro]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.dirname(new URL(import.meta.url).pathname);
const [out, names, w = 1024, h = 1024, cols = 5, ry = 0.35] = process.argv.slice(2);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png' };
const server = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/src/lineup.html'; const f = path.join(root, u);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); }); }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on('pageerror', (e) => console.error('pageerror:', e.message)); page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto(`http://localhost:${server.address().port}/?n=${names}&w=${w}&h=${h}&cols=${cols}&ry=${ry}&back=${process.env.BACK || ""}&z=${process.env.Z || 1}&ly=${process.env.LY || ""}`);
await page.waitForFunction(() => window.shot, null, { timeout: 60000 });
fs.writeFileSync(out, Buffer.from((await page.evaluate(() => window.shot)).split(',')[1], 'base64'));
await browser.close(); server.close();
