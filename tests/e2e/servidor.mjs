// Sirve dist/ con las mismas restricciones que la página real y guarda todo lo que la app hace.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { responder } from './claude.mjs';
import { Conectores } from './conectores.mjs';

const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; form-action 'none'; base-uri 'none'";
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const cuerpo = async (q) => { const l = []; for await (const c of q) l.push(c); return Buffer.concat(l); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

export class Sim {
  constructor(cfg, medios) {
    this.cfg = cfg; this.docs = new Map(); this.archivos = new Map(); this.descargas = []; this.pedidos = []; this.notas = []; this.n = 0; this.escribiendo = new Map(); this.escrituras = 0;
    this.fallas = { db: [], sube: [], sample: [] }; this.con = new Conectores(this, medios);
  }
  mal(tipo, texto) { this.notas.push({ tipo, texto }); }
  toca(de, op) { const i = this.fallas[de].findIndex((f) => !f.op || f.op === op); if (i < 0) return null; const f = this.fallas[de][i]; if (--f.veces <= 0) this.fallas[de].splice(i, 1); return f; }
  async db({ op, ruta, datos }) {
    const f = this.toca('db', op); if (f) { await dormir(5); return { error: { code: f.code } }; }
    if (op === 'coleccion') { await dormir(8); return { docs: [...this.docs].filter(([k]) => k.startsWith(ruta + '/') && k.split('/').length === ruta.split('/').length + 1).sort(([a], [b]) => (a < b ? -1 : 1)).map(([ruta, datos]) => ({ ruta, datos })) }; }
    if (op === 'get') { await dormir(6); return { ruta, datos: this.docs.get(ruta) ?? null }; }
    this.escrituras++; const n = (this.escribiendo.get(ruta) ?? 0) + 1; this.escribiendo.set(ruta, n); if (n > 1) this.mal('db', `dos escrituras a la vez en ${ruta}`);
    try {
      await dormir(this.cfg.lentoDb ?? 15); if (op === 'delete') { this.docs.delete(ruta); return {}; } if (op === 'update' && !this.docs.has(ruta)) return { error: { code: 'invalid_argument' } };
      const d = op === 'update' ? { ...this.docs.get(ruta), ...datos } : datos; if (Buffer.byteLength(JSON.stringify(d)) > 262144) { this.mal('db', `documento de más de 256 KiB en ${ruta}`); return { error: { code: 'invalid_argument', message: 'too big' } }; }
      this.docs.set(ruta, d); return {};
    } finally { this.escribiendo.set(ruta, this.escribiendo.get(ruta) - 1); }
  }
  async sample(x) { const f = this.toca('sample'); this.pedidos.push({ ...x, falla: f?.code ?? null }); await dormir(this.cfg.lentoClaude ?? 20); if (f?.code) return { error: { code: f.code } }; const r = responder(x.entrada, this); return { ritmo: this.cfg.ritmo, ...r, ...(f?.texto !== undefined ? { text: typeof f.texto === 'function' ? f.texto(r.text) : f.texto } : {}), ...(f?.luego ? { luego: f.luego } : {}) }; }
  archivo({ op, id }) { if (op === 'lista') { const l = [...this.archivos].map(([id, a]) => ({ id, url: `/_blob/${id}`, contentType: a.tipo, sizeBytes: a.datos.length, createdAt: 0 })); return { assets: l, usage: { files: l.length, bytes: l.reduce((s, a) => s + a.sizeBytes, 0), maxFiles: 1000, maxBytes: 2e9 } }; } return { deleted: this.archivos.delete(id) }; }
  /** Las peleas guardadas, ya abiertas y con sus dibujos a mano. */
  peleas() {
    const abre = (d) => JSON.parse(d.json || inflateRawSync(Buffer.from(d.z, 'base64')).toString());
    return [...this.docs].filter(([k]) => k.startsWith('peleas/')).map(([k, d]) => { const p = abre(d), t = this.docs.get(k.replace('peleas/', 'trazos/')); if (t) { const x = abre(t); for (const q of p.planos) q.trazos = x[q.id] ?? {}; } return p; });
  }
}

export async function abrirSim(cfg, medios, dist) {
  const sim = new Sim(cfg, medios);
  const srv = createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), json = (o) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
    try {
      if (u.pathname.startsWith('/__sim/')) {
        const que = u.pathname.slice(7), b = await cuerpo(q);
        if (que === 'sube') { const f = sim.toca('sube'); if (f) return json({ error: { code: f.code } }); const id = `a${String(++sim.n).padStart(31, '0')}`; sim.archivos.set(id, { tipo: q.headers['content-type'], datos: b }); return json({ id, url: `/_blob/${id}`, sizeBytes: b.length, contentType: q.headers['content-type'] }); }
        if (que === 'descarga') { sim.descargas.push({ nombre: u.searchParams.get('n'), toque: u.searchParams.get('toque') === '1', tipo: u.searchParams.get('t'), datos: b }); return json({}); }
        const x = JSON.parse(b.toString() || '{}'); if (que === 'nota') { sim.mal(x.tipo, x.texto); return json({}); }
        if (que === 'db') return json(await sim.db(x)); if (que === 'sample') return json(await sim.sample(x)); if (que === 'archivos') return json(sim.archivo(x)); if (que === 'mcp') return json(await sim.con.atiende(x));
      }
      if (u.pathname.startsWith('/_blob/')) {
        const a = sim.archivos.get(u.pathname.slice(7)); if (!a) { r.writeHead(404); return r.end(); } const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? '');
        if (m) { const i = +m[1], z = m[2] ? +m[2] : a.datos.length - 1; r.writeHead(206, { 'content-type': a.tipo, 'accept-ranges': 'bytes', 'content-range': `bytes ${i}-${z}/${a.datos.length}`, 'content-length': z - i + 1 }); return r.end(a.datos.subarray(i, z + 1)); }
        r.writeHead(200, { 'content-type': a.tipo, 'accept-ranges': 'bytes', 'content-length': a.datos.length }); return r.end(a.datos);
      }
      const f = join(dist, normalize(u.pathname === '/' ? '/index.html' : u.pathname)); if (!f.startsWith(dist)) throw new Error('fuera'); const d = await readFile(f); r.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream', 'content-security-policy': CSP, 'cache-control': 'no-store' }); r.end(d);
    } catch (e) { if (u.pathname.startsWith('/__sim/')) sim.mal('servidor', e.stack); r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  return { sim, url: `http://127.0.0.1:${srv.address().port}/index.html`, cerrar: () => { srv.closeAllConnections(); srv.close(); } };
}
