// Puerta única a lo que ofrece claude.ai: Claude, conectores, guardado, archivos y descargas.
// Todo puede faltar (por ejemplo, si abres la página suelta); la app sigue funcionando con lo que haya.

export interface OpSample { signal?: AbortSignal; images?: Blob[]; modelTier?: 'quick' | 'default' | 'complex'; cache?: boolean; webSearch?: boolean; onText?: (e: { text: string; delta: string }) => void }
export interface RespSample { text: string; truncated?: boolean; sources?: { title?: string; url?: string }[] }
export interface Sample { (entrada: string | { role: string; content: string }[], op?: OpSample): Promise<RespSample>; limits?: () => Promise<{ maxPromptBytes?: number; images?: { maxCount: number; maxInputBytes: number; mediaTypes: string[] }; webSearch?: unknown }> }
export interface ResultadoTool { content?: { type: string; text?: string; data?: string; mimeType?: string }[]; structuredContent?: unknown; payload?: unknown; isError?: boolean }
export interface ServidorMcp { server: string; authStatus?: 'connected' | 'needs_reauth' | 'unknown'; tools: { name: string; description?: string }[] }
export interface Mcp { callTool(s: string, t: string, i: unknown, o?: { cache?: boolean; signal?: AbortSignal }): Promise<ResultadoTool>; listTools(): Promise<{ servers: ServidorMcp[] }>; describeTool?(s: string, t: string): Promise<{ inputSchema?: unknown }> }
export interface Snap { exists: boolean; id?: string; data(): Record<string, unknown> | undefined; metadata?: { fromCache?: boolean } }
export interface DocDb { get(): Promise<Snap>; set(d: unknown): Promise<unknown>; delete(): Promise<unknown> }
export interface Db { doc(r: string): DocDb; collection(r: string): { get(): Promise<{ docs: Snap[]; metadata?: { fromCache?: boolean } }> } }
export interface Assets { upload(b: Blob, o?: { type?: string }): Promise<{ id: string; url: string; sizeBytes: number }>; list(): Promise<{ assets: { id: string; sizeBytes: number }[]; usage: { files: number; bytes: number; maxFiles: number; maxBytes: number } }>; delete(id: string): Promise<unknown> }
export interface Descargas { save(o: { filename: string; data: Blob }): Promise<unknown> }
interface Mapa { sample: Sample; mcp: Mcp; db: Db; assets: Assets; downloads: Descargas }
interface Claude { use(n: string): Promise<unknown>; hot?: { snapshot(f: () => unknown): void; ready?(f: (d: unknown) => void): void; data?: unknown } }

export const claude = (): Claude | null => (globalThis as { claude?: Claude }).claude ?? null;
const pedidos = new Map<string, Promise<unknown>>();
/** Pide una capacidad. Devuelve null si no existe aquí; nunca lanza. */
export function usar<K extends keyof Mapa>(n: K): Promise<Mapa[K] | null> {
  let p = pedidos.get(n);
  if (!p) { p = (async () => { try { return (await claude()?.use(n)) ?? null; } catch { return null; } })(); pedidos.set(n, p); }
  return p as Promise<Mapa[K] | null>;
}
export const olvidarPedidos = (): void => pedidos.clear();

export interface Fallo { codigo: string; texto: string; /** Tiene sentido ofrecer «Reintentar». */ repetir: boolean }
const DE_CLAUDE: Record<string, [string, boolean]> = {
  cancelled: ['Lo detuviste.', true], not_granted: ['Claude necesita tu permiso para escribir aquí. Acepta el aviso cuando salga y prueba otra vez.', true],
  sampling_disabled: ['Claude está apagado para esta página en tu cuenta. Puedes seguir con el guion automático de la app.', false], not_declared: ['Claude no está activado en esta página.', false], capability_disabled: ['Claude no está disponible en esta vista. Abre la app desde claude.ai con tu sesión iniciada.', false], capability_removed: ['Claude no está disponible en esta vista.', false],
  prompt_too_large: ['La petición es demasiado larga. Acorta las descripciones.', false], rate_limited: ['Has llegado al límite de uso de Claude por ahora. Espera un poco y vuelve a intentarlo.', true], session_expired: ['Tu sesión de claude.ai caducó. Recarga la página e inicia sesión.', false],
  image_rejected: ['Claude no pudo abrir esa imagen. Prueba con otra en JPG o PNG.', false], images_unavailable: ['Claude no puede mirar imágenes en esta vista.', false], refused: ['Claude no quiso escribir esto. Cambia la petición y prueba de nuevo.', true],
  empty_completion: ['Claude respondió en blanco. Prueba otra vez.', true], invalid_json: ['La respuesta llegó mal escrita. Prueba otra vez.', true], upstream_error: ['Claude no contestó a tiempo. Prueba otra vez.', true], queue_overflow: ['Hay demasiadas peticiones a la vez. Espera a que termine una.', true],
};
const DE_CONECTOR: Record<string, [string, boolean]> = {
  cancelled: ['Lo detuviste.', true], needs_reauth: ['Tu sesión de {s} caducó. Vuelve a conectarlo en Claude: Personalizar → Conectores.', true], server_not_connected: ['{s} no está conectado a tu cuenta de Claude.', true], selection_required: ['Tienes varias cuentas de {s}. Elige una cuando Claude te pregunte.', true],
  server_not_found: ['No encuentro {s} entre tus conectores.', true], server_unavailable: ['{s} no responde ahora mismo.', true], not_in_manifest: ['Apagaste {s} para esta página. Actívalo en los permisos de la app.', true], blocked_by_policy: ['{s} no está disponible aquí.', false], self_only: ['{s} solo funciona para quien creó esta app.', false],
  approval_required: ['Falta tu permiso para usar {s}. Pulsa otra vez y acepta el aviso.', true], cancelled_by_user: ['Lo detuviste.', true], response_too_large: ['La respuesta de {s} pesa demasiado.', false], rate_limited: ['{s} pide ir más despacio. Espera un minuto.', true], upstream_error: ['{s} no contestó a tiempo.', true],
  not_granted: ['Falta tu permiso para usar conectores en esta página.', true], consent_required: ['Falta tu permiso para usar {s}.', true], capability_disabled: ['Los conectores no están disponibles en esta vista. Abre la app desde claude.ai con tu sesión iniciada.', false], capability_removed: ['Los conectores no están disponibles en esta vista.', false], user_changed: ['Cambiaste de cuenta. Recarga la página.', false], bad_request: ['{s} no entendió la petición.', false],
};
const DE_ARCHIVO: Record<string, [string, boolean]> = {
  too_large: ['El archivo pesa demasiado (máximo 32 MB).', false], unsupported_type: ['Ese tipo de archivo no se puede guardar aquí.', false], quota_or_state: ['El almacén de la app está lleno. Borra videos o peleas antiguas.', false], rate_limited: ['Demasiados archivos a la vez. Espera un momento.', true], upstream_auth: ['Recarga la página e inicia sesión para guardar.', false], store_unavailable: ['El almacén no responde. Prueba otra vez.', true],
  upstream_error: ['El almacén no contestó. Prueba otra vez.', true], invalid_request: ['Ese archivo está vacío o dañado.', false], not_granted: ['Falta tu permiso para guardar archivos en esta página.', true], capability_disabled: ['Aquí no se pueden guardar archivos. Abre la app desde claude.ai con tu sesión iniciada.', false], capability_removed: ['Aquí no se pueden guardar archivos.', false],
};
const DE_DESCARGA: Record<string, [string, boolean]> = {
  declined: ['Cancelaste la descarga.', true], rate_limited: ['Ya hay una descarga esperando tu respuesta. Espera un momento y prueba otra vez.', true], too_large: ['El archivo pesa demasiado para descargarlo aquí. Prueba a 720p.', false], extension_not_enabled: ['Ese formato no se puede descargar aquí.', false], rejected_extension: ['Ese formato no se puede descargar aquí.', false],
  host_unavailable: ['Esta versión de la app de Claude no puede guardar archivos. Abre la página en el navegador del teléfono o en la computadora.', true], unavailable: ['La descarga no está disponible en esta vista.', true], not_granted: ['Falta tu permiso para descargar.', true], capability_disabled: ['La descarga no está disponible en esta vista.', false], capability_removed: ['La descarga no está disponible en esta vista.', false],
};
/** Lo que contesta la base de datos donde viven las peleas. `true`: se arregla solo si se espera. */
const DE_GUARDADO: Record<string, [string, boolean]> = {
  unavailable: ['El guardado no contesta ahora mismo. Lo vuelvo a intentar solo.', true], resource_exhausted: ['Hubo demasiados cambios seguidos. Lo guardo en un momento.', true], quota_exceeded: ['El espacio de la app está lleno. Borra peleas antiguas para seguir guardando.', false], invalid_argument: ['Esta pelea no se pudo guardar tal como está. Prueba a quitar planos o dibujos a mano.', false],
  revoked: ['La página perdió la conexión con tu cuenta. Recárgala para seguir guardando.', false], not_granted: ['Falta tu permiso para guardar en esta página.', false], capability_disabled: ['El guardado no está disponible en esta vista. Abre la app desde claude.ai con tu sesión iniciada.', false], capability_removed: ['El guardado no está disponible en esta vista.', false],
};
export type De = 'claude' | 'conector' | 'archivo' | 'descarga' | 'guardado';
const TABLAS: Record<De, Record<string, [string, boolean]>> = { claude: DE_CLAUDE, conector: DE_CONECTOR, archivo: DE_ARCHIVO, descarga: DE_DESCARGA, guardado: DE_GUARDADO };
/** Traduce cualquier error a una frase clara en español. */
export function fallo(e: unknown, de: De = 'claude', servicio = 'el conector'): Fallo {
  const x = (e ?? {}) as { code?: string; message?: string; result?: ResultadoTool; propio?: boolean }, codigo = String(x.code ?? '');
  if (x.propio && x.message) return { codigo, texto: x.message, repetir: codigo !== 'too_large' };
  if (codigo === 'tool_error' || codigo === 'held_export') {
    const m = x.result?.content?.map((c) => c.text ?? '').join(' ').trim() || x.message || '';
    return { codigo, texto: m ? `${servicio} respondió: ${m.slice(0, 300)}` : `${servicio} dio un error sin explicación.`, repetir: true };
  }
  const t = TABLAS[de][codigo];
  if (t) return { codigo, texto: t[0].replace('{s}', servicio), repetir: t[1] };
  return { codigo, texto: x.message ? `Algo falló: ${String(x.message).slice(0, 220)}` : 'Algo falló. Prueba otra vez.', repetir: true };
}
/** Error con un mensaje ya escrito para la persona. */
export const errorPropio = (mensaje: string, code = 'propio'): Error => Object.assign(new Error(mensaje), { code, propio: true });
