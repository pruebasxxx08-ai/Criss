// Kling, Cardboard y Picsart de mentira. Revisan cada petición con las reglas públicas de los de verdad y apuntan todo.
const lista = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
const PROMPT = { name: 'prompt', required: true, maxPromptTokens: 16000 }, FORMATOS = ['16:9', '9:16', '1:1', '21:9'];
const RES = (def, v) => ({ name: 'resolution', required: false, default: def, allowedValues: v }), DUR = (a, b, def = '10') => ({ name: 'duration', required: false, default: def, allowedValues: lista(a, b) }), CUANTOS = { name: 'imageCount', required: false, default: '1', allowedValues: lista(1, 4) };
const AUDIO = { name: 'enable_audio', required: false, default: 'true', allowedValues: ['true', 'false'] };
export const MODELOS = {
  text_to_image: [{ model: 'kling-image-v3_0', alias: 'Image 3.0', description: 'Imagen general', arguments: [PROMPT, { name: 'kolors_version', required: false, default: '3.0', allowedValues: ['3.0'] }, { name: 'img_resolution', required: false, default: '2k', allowedValues: ['1k', '2k', '4k'] }, { name: 'aspect_ratio', required: false, default: '3:4', allowedValues: ['1:1', '3:4', '4:3', ...FORMATOS.slice(0, 2)] }, { name: 'imageCount', required: false, default: '1', allowedValues: lista(1, 9) }], inputs: [] }],
  image_to_image: [{ model: 'kling-image-o3', alias: 'Image O3', description: 'Imagen con referencias', arguments: [PROMPT, { name: 'img_resolution', required: false, default: '2k', allowedValues: ['1k', '2k'] }, { name: 'aspect_ratio', required: false, default: 'auto', allowedValues: ['auto', ...FORMATOS] }, { name: 'imageCount', required: false, default: '1', allowedValues: lista(1, 9) }], inputs: lista(1, 10).map((n) => ({ name: `image_${n}`, required: n === '1', allowedInputTypes: ['URL'] })), combinedItemCap: { maxItems: 10, arguments: ['elements'], inputPrefixes: ['image_'] } }],
  text_to_video: [{ model: 'kling-video-v4_0', alias: 'Video 4.0', arguments: [PROMPT, DUR(3, 30), RES('720p', ['720p', '1080p']), { name: 'aspect_ratio', required: false, default: 'auto', allowedValues: ['auto', ...FORMATOS] }, CUANTOS], inputs: [] }],
  image_to_video: [
    { model: 'kling-video-v4_0', alias: 'Video 4.0', description: 'Recomendado', arguments: [PROMPT, DUR(3, 30), RES('720p', ['720p', '1080p']), { name: 'aspect_ratio', required: false, allowedValues: FORMATOS }, CUANTOS], inputs: [{ name: 'first_image', required: false }, { name: 'tail_image', required: false }, ...lista(1, 10).map((n) => ({ name: `keyframe_${n}`, required: false }))], combinedItemCap: { maxItems: 10, arguments: [], inputPrefixes: ['first_image', 'tail_image', 'keyframe_'] } },
    { model: 'kling-video-v4_0_flash', alias: 'Video 4.0 Flash', arguments: [PROMPT, DUR(3, 20), RES('720p', ['720p']), { name: 'aspect_ratio', required: false, allowedValues: FORMATOS }, CUANTOS], inputs: [{ name: 'first_image', required: true }] },
    { model: 'kling-video-v4_5_preview', alias: 'Video 4.5 Preview', arguments: [PROMPT, DUR(3, 45), RES('1080p', ['480p', '1080p']), AUDIO], inputs: [{ name: 'first_image', required: true }, { name: 'tail_image', required: false }] },
  ],
  omni_ref_video: [{ model: 'kling-video-v4_0', alias: 'Omni 4.0', arguments: [PROMPT, DUR(3, 30), RES('720p', ['720p', '1080p']), AUDIO], inputs: lista(1, 10).map((n) => ({ name: `image_${n}`, required: false })) }],
};
const GENERA = ['text_to_image', 'image_to_image', 'text_to_video', 'image_to_video', 'omni_ref_video'];
const texto = (t) => ({ content: [{ type: 'text', text: typeof t === 'string' ? t : JSON.stringify(t) }] });
const mal = (t) => ({ isError: true, ...texto(t) });
/** Ancho y alto de un JPEG. */
export function medidas(b) { for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } return null; }

export class Conectores {
  constructor(sim, medios) {
    this.sim = sim; this.medios = medios; this.llamadas = []; this.envios = []; this.trabajos = new Map(); this.publico = new Map(); this.bajados = new Map(); this.proyectos = []; this.n = 0; this.creditos = sim.cfg.creditos ?? 3000; this.fallas = [];
    /** Cuántas consultas tarda un trabajo en terminar. */
    this.tarda = sim.cfg.tardaKling ?? 2; this.modelos = structuredClone(MODELOS); this.sesion = { 'Kling AI': 'connected', Cardboard: 'connected', 'Picsart Media Studio': 'connected' }; for (const s of sim.cfg.sinConector ?? []) delete this.sesion[s];
  }
  /** Prepara un fallo para la próxima llamada a esa herramienta. */
  falla(tool, f, veces = 1) { for (let i = 0; i < veces; i++) this.fallas.push({ tool, ...f }); }
  async atiende({ op, server, tool, input }) {
    if (op === 'lista') { const T = { 'Kling AI': ['who_am_i', 'query_membership_and_credits', ...GENERA, 'query_tasks'], Cardboard: ['list_projects', 'create_project', 'download_media', 'grab_frame', 'job_status'], 'Picsart Media Studio': ['picsart_upload_urls'] }; return { servers: Object.entries(this.sesion).map(([s, a]) => ({ server: s, authStatus: a, tools: T[s].map((name) => ({ name })) })) }; }
    this.llamadas.push({ server, tool, input }); await new Promise((r) => setTimeout(r, tool === 'grab_frame' ? 4 : 12));
    if (!this.sesion[server]) return { error: { code: 'server_not_connected' } }; if (this.sesion[server] === 'needs_reauth') return { error: { code: 'needs_reauth' } };
    const i = this.fallas.findIndex((f) => f.tool === tool); if (i >= 0) { const f = this.fallas.splice(i, 1)[0]; if (f.antes) f.antes(); if (f.code && f.code !== 'tool_error') { if (f.cobra) this.genera(tool, input); return { error: { code: f.code, ...(f.retryAfterMs ? { retryAfterMs: f.retryAfterMs } : {}) } }; } if (f.result) return this.sale(f.result); if (f.texto) return this.sale(mal(f.texto)); }
    return this.sale(server === 'Kling AI' ? this.kling(tool, input) : server === 'Cardboard' ? this.cardboard(tool, input) : this.picsart(tool, input));
  }
  sale(r) { return r.isError ? { error: { code: 'tool_error', message: r.content?.[0]?.text ?? 'tool_error', result: r } } : { result: r }; }

  kling(tool, x) {
    if (tool === 'who_am_i') return texto({ user: { userId: 'u-de-prueba' }, availableModels: this.modelos, authMode: 'oauth', mcpVersion: '1.3.3' });
    if (tool === 'query_membership_and_credits') return texto({ userId: 'u-de-prueba', membershipType: 'SVIP', availableRemainCredits: this.creditos });
    if (tool === 'query_tasks') {
      const t = this.trabajos.get(x?.generationId); if (!t) return mal('Generation not found. Please verify the generationId.'); t.veces++; const listo = t.veces > (t.tarda ?? this.tarda), base = { generationId: x.generationId, createTime: t.creado, finishTime: listo ? Date.now() : 0 };
      if (!listo) return texto({ ...base, status: t.veces === 1 ? 'submitted' : 'processing', works: [] }); if (t.muere) return texto({ ...base, status: 'FAILED', works: [], ...(typeof t.muere === 'string' ? { errorMessage: t.muere } : {}) });
      return texto({ ...base, status: t.n % 2 ? 'COMPLETED' : 'succeed', works: t.obras });
    }
    return this.genera(tool, x);
  }
  genera(tool, x) {
    const p = [], m = this.modelos[tool]?.find((q) => q.model === x?.model); for (const k of Object.keys(x ?? {})) if (!['model', 'arguments', 'inputs', 'taskTraceId'].includes(k)) p.push(`Unknown field ${k}`);
    if (!m) p.push(`Model ${x?.model} is not available for ${tool}`);
    else {
      const ya = new Set(), arg = {};
      for (const a of x.arguments ?? []) { const d = m.arguments.find((q) => q.name === a.name); if (!d) p.push(`Unknown argument ${a.name}`); else if (ya.has(a.name)) p.push(`Repeated argument ${a.name}`); else if (typeof a.value !== 'string') p.push(`Argument ${a.name} must be a string`); else if (d.allowedValues && !d.allowedValues.includes(a.value)) p.push(`Invalid value "${a.value}" for ${a.name}`); ya.add(a.name); arg[a.name] = a.value; }
      for (const d of m.arguments) if (d.required && !ya.has(d.name)) p.push(`Missing argument ${d.name}`); if (!String(arg.prompt ?? '').trim()) p.push('Empty prompt'); if (String(arg.prompt ?? '').length > 9000) p.push('Prompt too long');
      const en = new Set(); for (const i of x.inputs ?? []) { if (!m.inputs.some((q) => q.name === i.name)) p.push(`Unknown input ${i.name}`); if (en.has(i.name)) p.push(`Repeated input ${i.name}`); en.add(i.name); if (i.inputType !== 'URL' || !String(i.url).startsWith('https://')) p.push(`Input ${i.name} must be an https URL`); const f = this.publico.get(i.url); if (!f) p.push(`Cannot read ${i.url}`); else if (f.medidas) { const [w, h] = f.medidas; if (Math.min(w, h) < 300 || w / h < 0.4 || w / h > 2.5) p.push(`Image ${i.name} has a bad size ${w}x${h}`); } }
      for (const i of m.inputs) if (i.required && !en.has(i.name)) p.push(`Missing input ${i.name}`); if (m.combinedItemCap && en.size > m.combinedItemCap.maxItems) p.push('Too many inputs');
      if (!p.length) {
        const video = /video/.test(tool), n = ++this.n, id = `gen-${String(n).padStart(4, '0')}`, dur = +(arg.duration ?? m.arguments.find((a) => a.name === 'duration')?.default ?? 0), coste = video ? dur * (/1080/.test(arg.resolution) ? 12 : 8) : 6;
        if (this.creditos < coste) return mal('Insufficient credits balance.'); this.creditos -= coste; const foto = this.medios.fotos[n % this.medios.fotos.length], url = `https://cdn.kling.example/${id}.${video ? 'mp4' : 'png'}`, tapa = `https://cdn.kling.example/${id}-cover.jpg`;
        this.publico.set(url, video ? { cuadros: this.medios.cuadros, fps: this.medios.fps } : { datos: foto, medidas: medidas(foto) }); this.publico.set(tapa, { datos: foto, medidas: medidas(foto) });
        const t = { n, id, tool, veces: 0, creado: Date.now(), coste, obras: [{ status: 'COMPLETED', contentType: video ? 'video' : 'image', url: `${url}?wm=1`, urlWithoutWatermark: url, coverUrl: tapa, coverUrlWithoutWatermark: tapa }] }; this.trabajos.set(id, t); this.envios.push({ id, tool, model: x.model, arg, inputs: x.inputs ?? [], coste });
        return texto({ generationId: id, status: 'submitted', ...(this.sim.cfg.sinPrecio ? {} : { creditsConsumed: coste }), message: 'Generation submitted. Poll query_tasks with the generationId.' });
      }
    }
    this.sim.mal('kling', `${tool}: ${p.join('; ')}`); return mal(`Invalid parameters: ${p.join('; ')}`);
  }
  cardboard(tool, x) {
    if (!x?.context) this.sim.mal('cardboard', `${tool} sin context`);
    if (tool === 'list_projects') return texto({ projects: this.proyectos }); if (tool === 'create_project') { const p = { id: `p${this.proyectos.length + 1}`, name: x.name }; this.proyectos.push(p); return texto(p); }
    if (!this.proyectos.some((p) => p.id === x.project) && tool !== 'job_status') { this.sim.mal('cardboard', `proyecto desconocido ${x.project}`); return mal('Project not found'); }
    if (tool === 'download_media') { const f = this.publico.get(x.url); if (!f) return texto({ added: [], failures: [{ url: x.url, reason: 'HTTP 403' }] }); const id = `m${this.bajados.size + 1}`; this.bajados.set(id, f); return texto({ added: [{ id }], failures: [] }); }
    if (tool === 'grab_frame') { const f = this.bajados.get(x.media); if (!f) return mal('Media not found'); const b = f.cuadros ? f.cuadros[Math.min(f.cuadros.length - 1, Math.floor(x.at * f.fps))] : f.datos; return { content: [{ type: 'text', text: `Frame at ${x.at}s` }, { type: 'image', data: b.toString('base64'), mimeType: 'image/jpeg' }] }; }
    return mal('Unknown tool');
  }
  picsart(tool, x) {
    if (tool !== 'picsart_upload_urls') return mal('Unknown tool');
    return texto({ items: x.files.map((f, i) => { const m = /^data:image\/jpeg;base64,(.+)$/.exec(f.url); if (!m) { this.sim.mal('picsart', 'archivo no válido'); return { ok: false, error: 'bad file' }; } const b = Buffer.from(m[1], 'base64'), url = `https://temp.picsart.example/${++this.n}-${i}.jpg`; this.publico.set(url, { datos: b, medidas: medidas(b), boceto: true }); return { ok: true, url }; }) });
  }
}
