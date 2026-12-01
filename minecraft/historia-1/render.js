// Renderiza los cuadros con Chromium (three.js) y los manda a ffmpeg.
// node render.js short|largo [--preview 0,120,500] [--from N --to M]
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { chromium } = require(process.env.PW || 'playwright');

const HERE = __dirname;
const fmt = process.argv[2] || 'short';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const SIZE = fmt === 'short' ? [1080, 1920] : [1920, 1080];
const FPS = 30;

const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/engine/index.html';
  if (p.startsWith('/engine/') || p === '/story.json' || p.startsWith('/skins/') || p.startsWith('/build/')) {} else p = '/engine' + p;
  const f = path.join(HERE, p);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: SIZE[0], height: SIZE[1] } });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/`);
  await page.waitForFunction(() => window.setup);
  const POSTER = arg('--poster');
  if (POSTER) { SIZE[0] = 1000; SIZE[1] = 1200; await page.setViewportSize({ width: 1000, height: 1200 }); }
  const info = await page.evaluate(o => window.setup(o), { format: fmt, width: SIZE[0], height: SIZE[1], fps: FPS, aa: true, alpha: !!POSTER });
  if (POSTER) {
    const shots = JSON.parse(POSTER);
    fs.mkdirSync(path.join(HERE, 'build', 'portada'), { recursive: true });
    for (const [name, id, o] of shots) {
      await page.evaluate(([i, oo]) => window.renderPoster(i, oo), [id, o]);
      const png = Buffer.from((await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1], 'base64');
      fs.writeFileSync(path.join(HERE, 'build', 'portada', name + '.png'), png);
    }
    await browser.close(); server.close(); return;
  }
  console.log(fmt, info);
  const grab = async () => Buffer.from((await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.93))).split(',')[1], 'base64');

  if (arg('--prof')) {
    for (const f of [300, 900]) {
      let t = Date.now(); for (let k = 0; k < 5; k++) await page.evaluate(i => window.renderFrame(i), f + k); const r = (Date.now() - t) / 5;
      t = Date.now(); for (let k = 0; k < 5; k++) await page.evaluate(() => window.__R && 0); 
      t = Date.now(); for (let k = 0; k < 5; k++) await grab(); const g = (Date.now() - t) / 5;
      console.log('frame', f, 'render ms', r, 'grab ms', g);
    }
    await browser.close(); server.close(); return;
  }
  const prev = arg('--preview');
  if (prev) {
    fs.mkdirSync(path.join(HERE, 'build', 'preview'), { recursive: true });
    const frames = prev.split(',').map(Number);
    for (const f of frames) {
      // calienta la animación unos cuadros antes para que el suavizado quede bien
      for (let k = Math.max(0, f - 20); k < f; k += 2) await page.evaluate(i => window.renderFrame(i), k);
      await page.evaluate(i => window.renderFrame(i), f);
      fs.writeFileSync(path.join(HERE, 'build', 'preview', `${fmt}_${f}.jpg`), await grab());
    }
    await browser.close(); server.close(); return;
  }
  const from = Number(arg('--from') || 0), to = Number(arg('--to') || info.frames);
  const out = path.join(HERE, 'build', `${fmt}_video${arg('--part') ? '_' + arg('--part') : ''}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = from; i < to; i++) {
    await page.evaluate(k => window.renderFrame(k), i);
    const buf = await grab();
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`${fmt} cuadro ${i}/${to}  ${((Date.now() - t0) / 1000 / Math.max(1, i - from + 1)).toFixed(3)} s/cuadro`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  await browser.close(); server.close(); console.log('listo', out);
})();
