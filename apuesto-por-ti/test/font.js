const { chromium } = require('playwright'); const serve = require('../tools/server.js'); const path = require('path');
(async () => {
  const { srv, port } = await serve(path.resolve(__dirname, '..'));
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('console', m => console.log('PAGE', m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${port}/test/font.html`); await p.waitForFunction('window.ready===true', null, { timeout: 20000 });
  console.log(await p.evaluate(() => window.out)); await b.close(); srv.close();
})();
