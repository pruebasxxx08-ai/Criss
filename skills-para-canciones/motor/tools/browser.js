// Shared Playwright launcher: headless Chromium with SwiftShader WebGL2, page loaded and warmed up.
const { chromium } = require('playwright');
const path = require('path');
const serve = require('./server.js');

const ROOT = path.resolve(__dirname, '..');
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox',
  '--js-flags=--max-old-space-size=4096', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'];

async function open(o = {}) {
  const { srv, port } = o.server || (await serve(ROOT));
  const browser = await chromium.launch({ args: ARGS });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || o.verbose) console.log('[page]', m.type(), m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  const q = new URLSearchParams(o.query || {}).toString();
  await page.goto(`http://127.0.0.1:${port}/index.html${q ? '?' + q : ''}`);
  await page.waitForFunction('window.ready === true || !!window.bootError', null, { timeout: 120000 });
  const err = await page.evaluate(() => window.bootError);
  if (err) throw new Error(err);
  if (o.warm !== false) await page.evaluate(() => window.warm());
  return { browser, page, srv, close: async () => { await browser.close(); if (!o.server) srv.close(); } };
}

module.exports = { open, ROOT, serve };
