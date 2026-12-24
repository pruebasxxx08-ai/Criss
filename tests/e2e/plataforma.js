// Se inyecta en la página antes de que cargue la app: hace de claude.ai.
// La memoria vive en el servidor de la prueba, así sobrevive a las recargas y la prueba puede mirarla.
(() => {
  const C = window.__SIM__ ?? {}, F = window.fetch.bind(window), ST = window.setTimeout.bind(window);
  const espera = (ms) => new Promise((r) => ST(r, ms));
  const error = (code, message = code, x = {}) => Object.assign(new Error(message), { code, ...x });
  const hondo = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(hondo); } return o; };
  const nota = (tipo, texto) => { void F('/__sim/nota', { method: 'POST', body: JSON.stringify({ tipo, texto: String(texto).slice(0, 600) }) }).catch(() => undefined); };
  const pide = async (ruta, cuerpo) => { const r = await F('/__sim/' + ruta, { method: 'POST', body: JSON.stringify(cuerpo) }), j = await r.json(); if (j.error) throw error(j.error.code, j.error.message, { ...(j.error.result ? { result: j.error.result } : {}), ...(j.error.retryAfterMs ? { retryAfterMs: j.error.retryAfterMs } : {}) }); return j; };

  // Los tiempos largos pasan más deprisa: probar no es esperar.
  if (C.prisa > 1) window.setTimeout = (f, ms = 0, ...a) => ST(f, ms >= 700 ? ms / C.prisa : ms, ...a);
  window.addEventListener('securitypolicyviolation', (e) => nota('csp', `${e.violatedDirective} ${e.blockedURI}`));
  window.addEventListener('unhandledrejection', (e) => nota('promesa', `${e.reason?.code ?? ''} ${e.reason?.message ?? e.reason} ${(e.reason?.stack ?? '').split('\n').slice(1, 4).join(' ')}`));
  window.__avisos = []; const mira = () => new MutationObserver(() => { for (const a of document.querySelectorAll('.avisos .aviso')) { const t = a.textContent.trim(); if (window.__avisos.at(-1) !== t && !a.__visto) { a.__visto = 1; window.__avisos.push(t); } } }).observe(document, { childList: true, subtree: true }); mira();
  if (C.sinNavegador) { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('bloqueado'); } }); Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } }); }
  for (const k of ['alert', 'confirm', 'prompt', 'print', 'open']) window[k] = () => { nota('prohibido', `window.${k}`); return null; };
  if (C.sola) return; // página suelta, sin claude.ai

  // ---------- Claude ----------
  const sample = async (entrada, op = {}) => {
    if (typeof entrada !== 'string' && !Array.isArray(entrada)) throw error('bad_request'); const t = typeof entrada === 'string' ? entrada : JSON.stringify(entrada);
    if (new TextEncoder().encode(t).length > 262144) throw error('prompt_too_large');
    for (const k of Object.keys(op)) if (!['onText', 'signal', 'images', 'modelTier', 'cache', 'webSearch'].includes(k)) nota('contrato', `sample: opción desconocida ${k}`);
    const l = await sample.limits(); if (op.webSearch && !l.webSearch) throw error('capability_disabled'); if (op.images?.length) { if (!l.images) throw error('images_unavailable'); if (op.images.length > l.images.maxCount) throw error('bad_request', 'too many images'); for (const b of op.images) if (!l.images.mediaTypes.includes(b.type) || b.size > l.images.maxInputBytes) throw error('image_rejected', `${b.type} ${b.size}`); }
    const para = new Promise((_, no) => { if (op.signal?.aborted) no(error('cancelled')); op.signal?.addEventListener('abort', () => no(error('cancelled')), { once: true }); }); para.catch(() => undefined);
    const r = await Promise.race([para, pide('sample', { entrada: t, op: { modelTier: op.modelTier, webSearch: !!op.webSearch, imagenes: (op.images ?? []).map((b) => ({ tipo: b.type, bytes: b.size })) } })]);
    if (op.onText) { const n = Math.max(40, Math.ceil(r.text.length / 24)); for (let i = n; i < r.text.length + n; i += n) { await Promise.race([para, espera(r.ritmo ?? 6)]); const s = r.text.slice(0, i); op.onText({ text: s, delta: r.text.slice(i - n, i) }); } }
    if (op.signal?.aborted) throw error('cancelled'); if (r.luego) throw error(r.luego);
    return hondo({ text: r.text, truncated: !!r.truncated, modelTierApplied: true, ...(r.sources ? { sources: r.sources } : {}) });
  };
  sample.limits = async () => ({ maxPromptBytes: 262144, ...(C.sinOjos ? {} : { images: { maxCount: 8, maxInputBytes: 5 * 1024 * 1024, mediaTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] } }), ...(C.sinWeb ? {} : { webSearch: { maxUses: 5 } }) });

  // ---------- base de datos ----------
  const partes = (r, par) => { const s = String(r).split('/'); if (s.some((x) => !/^[A-Za-z0-9_\-.~:@+]{1,200}$/.test(x)) || s.length % 2 !== (par ? 0 : 1)) throw new TypeError(`ruta no válida: ${r}`); return s.join('/'); };
  const plano = (o, n = 0) => { if (n > 32) throw error('invalid_argument', 'demasiado hondo'); if (o === undefined || typeof o === 'function') throw error('invalid_argument', 'valor sin definir'); if (o && typeof o === 'object') { if (!Array.isArray(o) && Object.getPrototypeOf(o) !== Object.prototype) throw error('invalid_argument', 'no es un objeto simple'); Object.values(o).forEach((x) => plano(x, n + 1)); } };
  const foto = (d) => Object.freeze({ id: d.ruta.split('/').pop(), path: d.ruta, exists: !!d.datos, data: () => (d.datos ? hondo(d.datos) : undefined), metadata: { fromCache: !!d.vieja, hasPendingWrites: false } });
  const db = Object.freeze({
    doc: (r) => { const ruta = partes(r, true); return Object.freeze({ get: async () => foto(await pide('db', { op: 'get', ruta })), set: async (d) => { plano(d); if (!d || typeof d !== 'object' || Array.isArray(d)) throw error('invalid_argument'); await pide('db', { op: 'set', ruta, datos: d }); }, update: async (d) => { plano(d); await pide('db', { op: 'update', ruta, datos: d }); }, delete: async () => { await pide('db', { op: 'delete', ruta }); } }); },
    collection: (r) => { const ruta = partes(r, false); return Object.freeze({ get: async () => { const l = (await pide('db', { op: 'coleccion', ruta })).docs.map(foto); return { docs: l, size: l.length, empty: !l.length, docChanges: () => [], metadata: { fromCache: false } }; } }); },
  });

  // ---------- archivos ----------
  const TIPOS = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml', 'video/mp4', 'video/webm', 'application/pdf', 'text/csv', 'text/markdown', 'application/json', 'text/plain', 'text/css', 'text/javascript'];
  const assets = Object.freeze({
    upload: async (b, o = {}) => {
      const tipo = o.type || b.type; if (!(b instanceof Blob) || !b.size) throw error('invalid_request'); if (b.size > 32 * 1024 * 1024) throw error('too_large'); if (!TIPOS.includes(tipo)) throw error('unsupported_type', tipo);
      const r = await F('/__sim/sube', { method: 'POST', headers: { 'content-type': tipo }, body: b }), j = await r.json(); if (j.error) throw error(j.error.code, j.error.message); return hondo(j);
    },
    list: async () => pide('archivos', { op: 'lista' }), delete: async (id) => pide('archivos', { op: 'borra', id }),
  });

  // ---------- conectores ----------
  const mcp = Object.freeze({
    listTools: async () => pide('mcp', { op: 'lista' }),
    callTool: async (server, tool, input, o = {}) => {
      if (o.signal?.aborted) throw error('cancelled'); const t = JSON.stringify(input ?? {}); if (t.length > 1024 * 1024) throw error('bad_request', 'más de 1 MiB'); for (const k of Object.keys(o)) if (!['cache', 'signal', 'timeoutMs'].includes(k)) nota('contrato', `callTool: opción desconocida ${k}`);
      if (/image|video|motion/.test(tool) && /kling/i.test(server) && !navigator.userActivation?.hasBeenActive) nota('contrato', `${tool} sin que la persona haya tocado nada`);
      return (await pide('mcp', { op: 'llama', server, tool, input })).result;
    },
    describeTool: async () => ({}),
  });

  // ---------- descargas ----------
  const EXT = /\.(gif|png|jpe?g|webp|mp4|webm|txt|json|md|csv|html|svg|pdf|zip|mp3|m4a)$/i; let abierta = false;
  const downloads = Object.freeze({
    save: async ({ filename, data }) => {
      if (abierta) throw error('rate_limited'); if (!EXT.test(filename ?? '')) throw error('rejected_extension', filename); if (!(data instanceof Blob) && typeof data !== 'string') throw error('bad_request');
      abierta = true; try { if (C.descarga) throw error(C.descarga); await F(`/__sim/descarga?n=${encodeURIComponent(filename)}&toque=${navigator.userActivation?.isActive ? 1 : 0}&t=${encodeURIComponent(data.type ?? '')}`, { method: 'POST', body: data }); return { status: 'saved' }; } finally { abierta = false; }
    },
  });

  const caps = { sample, db, assets, mcp, downloads }, ya = {};
  const use = (n) => (ya[n] ??= (async () => { const t = C.tarda?.[n]; if (t) await espera(t); if ((C.sin ?? []).includes(n)) return null; return caps[n] ?? null; })());
  let foto1 = null; const hot = { snapshot: (f) => { foto1 = f; }, ready: (f) => { ST(() => f(C.hot), 0); }, data: C.hot };
  window.__fotoHot = () => JSON.parse(JSON.stringify(foto1?.() ?? null));
  Object.defineProperty(window, 'claude', { value: Object.freeze({ use, hot }), configurable: false });
})();
