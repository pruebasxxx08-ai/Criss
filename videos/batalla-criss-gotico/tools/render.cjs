// Driver de render: sirve el proyecto por HTTP, abre Chromium headless y captura frames.
// Uso:
//   node tools/render.cjs --program test --times 0,0.5,1 --out out/test   (PNGs)
//   node tools/render.cjs --program film --from 0 --to 28.5 --fps 60 --video out/film.mkv
//   opciones: --w 1080 --h 656 --ss 1.5 --opts '{"mode":"turn"}'
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) { const k = a.slice(2); const v = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; args[k] = v; }
}
const root = path.resolve(__dirname, '..');
const W = +(args.w || 1080), H = +(args.h || 1920);
const program = args.program || 'test';
const extra = args.opts ? JSON.parse(args.opts) : {};

const mime = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.map': 'application/json', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const fp = path.join(root, p);
  if (!fp.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
    res.end(data);
  });
});

function writePNG(file, b64) {
  // RGBA crudo (origen abajo-izquierda) -> PNG vía ffmpeg (rápido y sin dependencias)
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', 'vflip', '-frames:v', '1', file]);
    ff.on('close', c => (c === 0 ? resolve() : reject(new Error('ffmpeg ' + c))));
    ff.stdin.end(Buffer.from(b64, 'base64'));
  });
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=8192'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('console', m => { const t = m.text(); if (!/GPU stall|WebGL: too many/.test(t)) console.log('[page]', t); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForFunction(() => window.APP);
  const t0 = Date.now();
  const info = await page.evaluate(o => window.APP.init(o), { program, outW: W, outH: H, ss: +(args.ss || 1.0), ...extra });
  console.log('init', info, (Date.now() - t0) + 'ms');
  console.log('info', JSON.stringify(await page.evaluate(() => window.APP.info())));

  if (args.pre) await page.evaluate((c) => { (0, eval)(c); }, String(args.pre));
  if (args.pick) {
    const [pt, px, py] = String(args.pick).split(',').map(Number);
    console.log('pick', JSON.stringify(await page.evaluate(([a, b, c]) => window.APP.pick(a, b, c), [pt, px, py])));
  }
  if (args.debug) {
    for (const t of String(args.debug).split(',').map(Number)) console.log('debug', JSON.stringify(await page.evaluate(tt => window.APP.debug(tt), t)));
  }
  if (args.times) {
    const out = args.out || 'out/frame';
    fs.mkdirSync(path.dirname(path.resolve(root, out)), { recursive: true });
    const times = String(args.times).split(',').map(Number);
    for (const t of times) {
      const s = Date.now();
      const b64 = await page.evaluate(tt => window.APP.frameAndGrab(tt), t);
      const ms = Date.now() - s;
      const f = path.resolve(root, `${out}_${t.toFixed(3)}.png`);
      await writePNG(f, b64);
      console.log('frame', t, ms + 'ms', f);
    }
  } else if (args.video) {
    const fps = +(args.fps || 60);
    const from = +(args.from || 0), to = +(args.to || 1);
    const f0 = Math.round(from * fps), f1 = Math.round(to * fps);
    const outFile = path.resolve(root, args.video);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    const codec = args.codec || 'ffv1';
    const enc = codec === 'ffv1'
      ? ['-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgr0']
      : ['-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p'];
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-', '-vf', 'vflip', ...enc, outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
    const tStart = Date.now();
    for (let f = f0; f < f1; f++) {
      const t = f / fps;
      const b64 = await page.evaluate(tt => window.APP.frameAndGrab(tt), t);
      const buf = Buffer.from(b64, 'base64');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - f0) % 30 === 0) {
        const el = (Date.now() - tStart) / 1000; const done = f - f0 + 1; const rate = el / done;
        console.log(`frame ${f} t=${t.toFixed(3)} ${(rate * 1000).toFixed(0)}ms/f ETA ${((f1 - f - 1) * rate / 60).toFixed(1)}min`);
      }
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log('video done', outFile, ((Date.now() - tStart) / 1000).toFixed(1) + 's');
  }
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
