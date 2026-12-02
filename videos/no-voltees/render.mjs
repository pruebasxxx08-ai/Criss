// Renderiza el video cuadro por cuadro en Chromium sin ventana y lo codifica con ffmpeg.
// Uso: node render.mjs [salida.mp4] [--frames 0,24,48 --png carpeta] [--from s --to s]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const types = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/src/index.html';
  const f = path.join(root, p);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
page.on('console', (m) => { if (m.type() === 'error') console.error('page:', m.text()); });
page.on('pageerror', (e) => console.error('pageerror:', e.message));
await page.goto(`http://localhost:${port}/`);
await page.waitForFunction(() => window.ready);
await page.evaluate(() => window.ready);
const fps = await page.evaluate(() => window.FPS), dur = await page.evaluate(() => window.DURATION);

const frames = opt('--frames');
if (frames) {
  const dir = opt('--png') || path.join(root, 'out', 'test'); fs.mkdirSync(dir, { recursive: true });
  for (const f of frames.split(',').map(Number)) {
    const url = await page.evaluate((f) => window.renderFrame(f), f);
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(5, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  }
} else {
  const outFile = args[0] && !args[0].startsWith('--') ? args[0] : path.join(root, 'out', 'video.mp4');
  const from = Math.round((+opt('--from') || 0) * fps), to = Math.round((+opt('--to') || dur) * fps);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = from; f < to; f++) {
    const url = await page.evaluate((f) => window.renderFrame(f), f);
    if (!ff.stdin.write(Buffer.from(url.split(',')[1], 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 120 === 0) console.log(`frame ${f}/${to} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  console.log('listo:', outFile);
}
await browser.close(); server.close();
