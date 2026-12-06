const { chromium } = require('playwright');
(async () => {
for (const args of [[], ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']]) {
  const browser = await chromium.launch({ args });
  const page = await browser.newPage();
  const info = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return 'no webgl2';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      maxSamples: gl.getParameter(gl.MAX_SAMPLES),
      exts: gl.getSupportedExtensions().filter(e=>/float|color_buffer/i.test(e)),
    };
  });
  console.log(JSON.stringify(args), JSON.stringify(info));
  await browser.close();
}
})();
