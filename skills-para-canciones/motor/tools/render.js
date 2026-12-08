// Full render: headless Chromium draws every frame (pure function of time), ffmpeg encodes.
// usage: node tools/render.js [--workers 3] [--from 0] [--to <duración de data/timeline.json>] [--fps 30] [--crf 16] [--out out/video.mp4]
// Each worker renders a contiguous chunk into its own H.264 file; chunks are joined losslessly and muxed with the audio.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { open, ROOT } = require('./browser.js');

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FPS = +arg('fps', 30);
// default length = the fragment length written by prepare_audio.py in data/timeline.json
const TL_PATH = path.join(ROOT, 'data/timeline.json');
const DUR = fs.existsSync(TL_PATH) ? JSON.parse(fs.readFileSync(TL_PATH, 'utf8')).duration : 45;
const FROM = +arg('from', 0), TO = +arg('to', DUR);
const WORKERS = +arg('workers', 3);
const CRF = arg('crf', '16');
const OUT = path.resolve(ROOT, arg('out', 'out/video.mp4'));
const AUDIO = path.resolve(ROOT, arg('audio', 'out/audio.wav'));
const W = 1080, H = 1920;
// upload-size copy: <= 10 Mbps and ~60 MB at most (Android TikTok upload limit is ~72 MB); 0 = skip it
const SOCIAL_KBPS = +arg('social-kbps', Math.min(10000, Math.floor((60 * 8192) / (TO - FROM) - 200)));

function ffmpeg(args, opts = {}) {
  const p = spawn('ffmpeg', args, { stdio: [opts.stdin ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
  let err = '';
  p.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
  p.done = new Promise((res, rej) => p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg failed: ' + err)))));
  return p;
}

async function renderChunk(k, f0, f1, tmp) {
  const file = path.join(tmp, `chunk_${String(k).padStart(2, '0')}.mp4`);
  const enc = ffmpeg(['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-x264-params', 'keyint=60:min-keyint=30', file], { stdin: true });
  const { page, close } = await open({ query: { msaa: process.env.MSAA ?? 4 } });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const b64 = await page.evaluate(async (t) => { window.renderAt(t); return await window.grab(); }, f / FPS);
    const buf = Buffer.from(b64, 'base64');
    if (buf.length !== W * H * 4) throw new Error(`frame ${f}: got ${buf.length} bytes`);
    if (!enc.stdin.write(buf)) await new Promise((r) => enc.stdin.once('drain', r));
    const n = f - f0 + 1;
    if (n % 30 === 0 || f === f1 - 1) {
      const el = (Date.now() - t0) / 1000;
      console.log(`[w${k}] ${n}/${f1 - f0} frames  ${(el / n).toFixed(2)} s/frame  eta ${((f1 - f - 1) * el / n / 60).toFixed(1)} min`);
    }
  }
  enc.stdin.end();
  await close();
  await enc.done;
  return file;
}

(async () => {
  const N0 = Math.round(FROM * FPS), N1 = Math.round(TO * FPS);
  const tmp = path.join(path.dirname(OUT), '.chunks');
  fs.mkdirSync(tmp, { recursive: true });
  const per = Math.ceil((N1 - N0) / WORKERS);
  const jobs = [];
  for (let k = 0; k < WORKERS; k++) {
    const a = N0 + k * per, b = Math.min(N1, a + per);
    if (a < b) jobs.push(renderChunk(k, a, b, tmp));
  }
  const t0 = Date.now();
  const files = await Promise.all(jobs);
  const list = path.join(tmp, 'list.txt');
  fs.writeFileSync(list, files.map((f) => `file '${f}'`).join('\n') + '\n');
  const hasAudio = fs.existsSync(AUDIO);
  const args = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list];
  if (hasAudio) args.push('-ss', String(FROM), '-t', String(TO - FROM), '-i', AUDIO);
  args.push('-map', '0:v');
  if (hasAudio) args.push('-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  args.push('-c:v', 'copy', '-movflags', '+faststart', '-shortest', OUT);
  await ffmpeg(args).done;
  for (const f of files) fs.unlinkSync(f);
  fs.unlinkSync(list);
  if (SOCIAL_KBPS > 0) {
    // two-pass constrained copy for uploading from a phone (~55 MB for 45 s)
    const soc = OUT.replace(/\.mp4$/, '_tiktok.mp4');
    const log = path.join(tmp, 'x264pass');
    const base = ['-y', '-loglevel', 'error', '-i', OUT, '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${SOCIAL_KBPS}k`,
      '-maxrate', `${Math.round(SOCIAL_KBPS * 1.6)}k`, '-bufsize', `${SOCIAL_KBPS * 2}k`, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-passlogfile', log];
    await ffmpeg([...base, '-pass', '1', '-an', '-f', 'mp4', '/dev/null']).done;
    await ffmpeg([...base, '-pass', '2', '-c:a', 'copy', '-movflags', '+faststart', soc]).done;
    for (const f of fs.readdirSync(tmp)) if (f.startsWith('x264pass')) fs.unlinkSync(path.join(tmp, f));
    console.log(`upload copy: ${soc}`);
  }
  console.log(`done: ${OUT}  (${((Date.now() - t0) / 60000).toFixed(1)} min${hasAudio ? '' : ', no audio found at ' + AUDIO})`);
})().catch((e) => { console.error(e); process.exit(1); });
