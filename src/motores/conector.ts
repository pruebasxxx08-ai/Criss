// Conectores de la cuenta: encuentra el servidor correcto y llama a sus herramientas.
import { type Mcp, type ResultadoTool, type ServidorMcp, errorPropio, usar } from '../nucleo/plataforma';

let mcp: Mcp | null = null; let buscando: Promise<Mcp | null> | null = null;
export const conectarMcp = (): Promise<Mcp | null> => (buscando ??= usar('mcp').then((m) => (mcp = m)));
export const reiniciarMcp = (): void => { mcp = null; buscando = null; };

export async function servidores(): Promise<ServidorMcp[]> {
  const m = mcp ?? (await conectarMcp()); if (!m) return [];
  return (await m.listTools()).servers ?? [];
}
/** El servidor cuyo nombre encaja y que está conectado. Si solo hay uno sin confirmar, también vale. */
export const elegir = (l: readonly ServidorMcp[], nombre: RegExp): ServidorMcp | null => {
  const c = l.filter((s) => nombre.test(s.server)); return c.find((s) => s.authStatus === 'connected') ?? c.find((s) => s.authStatus === 'unknown') ?? c[0] ?? null;
};
export async function llamar(server: string, tool: string, input: unknown, senal?: AbortSignal): Promise<ResultadoTool> {
  const m = mcp ?? (await conectarMcp()); if (!m) throw errorPropio('Los conectores no están disponibles en esta vista. Abre la app desde claude.ai con tu sesión iniciada.', 'capability_disabled');
  const r = await m.callTool(server, tool, input, senal ? { cache: false, signal: senal } : { cache: false });
  if (r?.isError) throw Object.assign(new Error('tool_error'), { code: 'tool_error', result: r });
  return r;
}
/** Datos de una respuesta, venga como objeto o como texto con JSON dentro. */
export function datos(r: ResultadoTool): Record<string, unknown> {
  for (const c of [r.structuredContent, r.payload]) if (c && typeof c === 'object' && !Array.isArray(c)) return c as Record<string, unknown>;
  for (const b of r.content ?? []) if (b.type === 'text' && b.text) { const t = b.text.trim(), i = t.indexOf('{'); if (i >= 0) try { return JSON.parse(t.slice(i, t.lastIndexOf('}') + 1)) as Record<string, unknown>; } catch { /* no era JSON */ } }
  return {};
}
export const textoDe = (r: ResultadoTool): string => (r.content ?? []).map((c) => c.text ?? '').join(' ').trim();
export const imagenDe = (r: ResultadoTool): { data: string; mime: string } | null => { const i = (r.content ?? []).find((c) => c.type === 'image' && c.data); return i ? { data: i.data!, mime: i.mimeType ?? 'image/jpeg' } : null; };
/** Un error seguro de «no llegó»: solo estos permiten asegurar que no se cobró nada. */
export const noSeEnvio = (e: unknown): boolean => ['needs_reauth', 'server_not_connected', 'selection_required', 'server_not_found', 'not_in_manifest', 'blocked_by_policy', 'self_only', 'approval_required', 'bad_request', 'not_granted', 'consent_required', 'capability_disabled', 'capability_removed', 'rate_limited', 'user_changed'].includes((e as { code?: string })?.code ?? '');
