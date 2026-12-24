// Recorre la app entera en Chromium con un claude.ai simulado. Uso: npm run test:e2e [parte del nombre] [-- -v]
// Necesita dist/ (npm run build), ffmpeg y Playwright con su Chromium.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { abrirSim } from './servidor.mjs';
import { prepararMedios } from './medios.mjs';

const aqui = dirname(fileURLToPath(import.meta.url)), raiz = join(aqui, '../..'), dist = process.env.DIST ?? join(raiz, 'dist'), req = createRequire(import.meta.url);
const pw = (() => { for (const d of ['playwright', '/opt/node-tools/node_modules/playwright']) try { return req(d); } catch { /* siguiente */ } throw new Error('Falta Playwright.'); })();
const args = process.argv.slice(2), filtro = args.filter((x) => !x.startsWith('-')), hablar = args.includes('-v'), salida = process.env.SALIDA ?? join(aqui, '.capturas'); mkdirSync(salida, { recursive: true });
const codigo = readFileSync(join(aqui, 'plataforma.js'), 'utf8'), medios = prepararMedios(), casos = [];
/** Declara una prueba. `op`: ancho, alto, tema, y lo que simula claude.ai. */
const caso = (nombre, op, fn) => casos.push({ nombre, op, fn });
const igual = (a, b, que) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${que}: salió ${x?.slice(0, 300)} y tocaba ${y?.slice(0, 300)}`); };
const cierto = (v, que) => { if (!v) throw new Error(que); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
/** Espera hasta que algo sea verdad. */
const hasta = async (f, que, ms = 11000) => { const t = Date.now(); let e; while (Date.now() - t < ms) { try { const v = await f(); if (v) return v; } catch (x) { e = x; } await dormir(60); } throw new Error(`No llegó: ${typeof que === 'function' ? await que() : que}${e ? ` (${e.message.split('\n')[0]})` : ''}`); };

async function correr(nav, { nombre, op, fn }) {
  const { ancho = 1280, alto = 860, tema = 'light', tolera = [], ...cfg } = op, t0 = Date.now(), { sim, url, cerrar } = await abrirSim(cfg, medios, dist), errores = [];
  const movil = ancho < 700, ctx = await nav.newContext({ viewport: { width: ancho, height: alto }, colorScheme: tema, hasTouch: movil, isMobile: movil, deviceScaleFactor: 1, locale: 'es-MX', ...(op.quieto ? { reducedMotion: 'reduce' } : {}) }), pagina = async (hot) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); await p.addInitScript({ content: `window.__SIM__=${JSON.stringify({ prisa: 6, ...cfg, ...(hot === undefined ? {} : { hot }) })};\n${codigo}` });
    p.on('pageerror', (e) => errores.push(`error: ${e.message} ${(e.stack ?? '').split('\n').slice(1, 3).join(' ')}`)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errores.push(`consola: ${m.text()} ${m.location().url?.split('/').pop() ?? ''}`); }); return p;
  };
  const p = await pagina(); let mal = null;
  const h = {
    p, sim, con: sim.con, url, ctx, pagina, medios, movil,
    ir: async (hash = '') => { await p.goto(url + hash); await p.waitForSelector('main'); },
    /** Escribe los dos nombres y arma la pelea. */
    armar: async (a = 'Nira Solano', b = 'Dargo Peñalver') => { await p.fill('#nombre-A', a); await p.fill('#nombre-B', b); await p.click('#armar'); await p.waitForSelector('.linea'); },
    listo: async (ms) => hasta(async () => !(await p.locator('.obra').count()) && (await p.locator('.plano').count()) > 3, 'el guion terminado', ms),
    estacion: async (n) => { await p.locator('.linea ol button').nth(n).evaluate((b) => b.click()); await p.waitForTimeout(120); },
    avisos: () => p.evaluate(() => window.__avisos),
    guardado: async () => { await hasta(async () => /^Guardado/.test((await p.locator('.guardado').first().textContent())?.trim() ?? ''), async () => `guardado (${await p.locator('.guardado').first().textContent()})`); return sim.peleas(); },
    foto: async (n) => p.screenshot({ path: join(salida, `${n}.png`) }),
    /** La página no puede moverse de lado, y los botones tienen que tener nombre. */
    sana: async (donde) => {
      const r = await p.evaluate(() => { const v = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, ids = [...document.querySelectorAll('[id]')].map((e) => e.id); return { lado: document.documentElement.scrollWidth - innerWidth, sin: [...document.querySelectorAll('button,a[href],input,select,textarea')].filter(v).filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.getAttribute('aria-labelledby') || e.title)).map((e) => e.outerHTML.slice(0, 140)), rep: ids.filter((x, i) => ids.indexOf(x) !== i) }; });
      cierto(r.lado <= 0, `${donde}: la página se sale ${r.lado}px de ancho`); igual(r.sin, [], `${donde}: controles sin nombre`); igual(r.rep, [], `${donde}: identificadores repetidos`);
    },
  };
  let t; try { await Promise.race([fn(h), new Promise((_, no) => { t = setTimeout(() => no(new Error('tardó demasiado')), op.limite ?? 90_000); })]); } catch (e) { mal = e; await h.foto(`FALLO-${nombre.replace(/\W+/g, '-')}`).catch(() => undefined); } finally { clearTimeout(t); }
  const raro = [...errores, ...sim.notas.map((n) => `${n.tipo}: ${n.texto}`)].filter((x) => !tolera.some((r) => r.test(x))); await ctx.close(); cerrar();
  const bien = !mal && !raro.length; console.log(`${bien ? '  bien ' : ' FALLA '} ${nombre}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`); if (mal) console.log(`         ${mal.message.split('\n').slice(0, hablar ? 30 : 6).join('\n         ')}${hablar ? '\n' + mal.stack : ''}`); for (const x of [...new Set(raro)].slice(0, 8)) console.log(`         · ${x.slice(0, 420)}`); return bien;
}
{
  const lugar = process.env.CASOS ?? join(aqui, 'casos'); for (const f of readdirSync(lugar).filter((x) => x.endsWith('.mjs')).sort()) (await import(pathToFileURL(join(lugar, f)).href)).default({ caso, igual, cierto, hasta, dormir });
  const l = casos.filter((c) => !filtro.length || filtro.some((f) => c.nombre.toLowerCase().includes(f.toLowerCase()))), nav = await pw.chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] }); let i = 0, mal = 0; const t0 = Date.now();
  // Las pesadas (crear videos) van solas al final para que no se estorben.
  const suaves = l.filter((c) => !c.op.pesada), duras = l.filter((c) => c.op.pesada), cola = async (q) => { while (q.length) if (!(await correr(nav, q.shift()))) mal++; i++; };
  const q = [...suaves]; await Promise.all(Array.from({ length: Number(process.env.A_LA_VEZ ?? 4) }, () => cola(q))); await cola([...duras]); await nav.close();
  console.log(`\n${l.length - mal} de ${l.length} pruebas bien en ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(mal ? 1 : 0);
}
