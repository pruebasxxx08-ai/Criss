// Piezas pequeñas de la interfaz: botones, controles, diálogos y avisos.
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { avisos } from '../nucleo/estado';

const TRAZOS = {
  play: 'M7 4.5v15l12-7.5z', pausa: 'M8 5v14M16 5v14', antes: 'M15 5l-7 7 7 7', despues: 'M9 5l7 7-7 7', inicio: 'M6 5v14M19 5l-9 7 9 7z', fin: 'M18 5v14M5 5l9 7-9 7z',
  deshacer: 'M9 14L4 9l5-5M4 9h9a6 6 0 010 12h-3', rehacer: 'M15 14l5-5-5-5M20 9h-9a6 6 0 000 12h3', mas: 'M12 5v14M5 12h14', cerrar: 'M6 6l12 12M18 6L6 18', bien: 'M5 12.5l4.5 4.5L19 7', abajo: 'M5 9l7 7 7-7', arriba: 'M5 15l7-7 7 7',
  borrar: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', copiar: 'M9 9h11v11H9zM15 9V4H4v11h5', subir: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', bajar: 'M12 4v12M7 11l5 5 5-5M4 16v4h16v-4', lapiz: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  pelicula: 'M4 5h16v14H4zM8 5v14M16 5v14M4 10h4M4 14h4M16 10h4M16 14h4', imagen: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01', ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', enlace: 'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1',
  alerta: 'M12 4L2.5 20h19zM12 10v4M12 17h.01', reloj: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', rayo: 'M13 3L5 14h6l-1 7 8-11h-6z', libro: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11', persona: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c1-4 4-6 8-6s7 2 8 6', cruce: 'M4 4l16 16M20 4L4 20M4 16v4h4M16 20h4v-4',
  sonido: 'M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11', mudo: 'M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4', repetir: 'M4 12a7 7 0 0112-5l3 3M19 5v5h-5M20 12a7 7 0 01-12 5l-3-3M5 19v-5h5', ojo: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z', casa: 'M4 11l8-7 8 7M6 9.5V20h12V9.5', ampliar: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', puntos: 'M5 12h.01M12 12h.01M19 12h.01', goma: 'M8 20h12M5 15l9-9 5 5-8 8H8zM10 10l5 5', marca: 'M6 21V4h12l-3 4 3 4H6',
} as const;
export type NombreIcono = keyof typeof TRAZOS;
export const Icono = ({ n, t = 20 }: { n: NombreIcono; t?: number }) => <svg class="icono" width={t} height={t} viewBox="0 0 24 24" fill={n === 'play' ? 'currentColor' : 'none'} stroke="currentColor" stroke-width={n === 'puntos' ? 4 : 2.1} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={TRAZOS[n]} /></svg>;

type PropsBoton = Omit<JSX.IntrinsicElements['button'], 'icon'> & { tono?: 'principal' | 'normal' | 'suave' | 'peligro'; icono?: NombreIcono; solo?: string; ocupado?: boolean; chico?: boolean };
/** `solo` convierte el botón en un icono con ese nombre accesible. */
export function Boton({ tono = 'normal', icono, solo, ocupado, chico, children, class: c, ...r }: PropsBoton) {
  return <button type="button" {...r} class={`boton ${tono}${solo ? ' solo' : ''}${chico ? ' chico' : ''}${c ? ` ${c as string}` : ''}`} aria-label={solo ?? (r['aria-label'] as string | undefined)} title={solo ?? (r.title as string | undefined)} aria-busy={ocupado || undefined}>{ocupado ? <span class="giro" aria-hidden="true" /> : icono ? <Icono n={icono} t={chico ? 18 : 20} /> : null}{children ? <span>{children}</span> : null}</button>;
}

export function Opciones<T extends string | number>({ titulo, valor, op, al, oculto }: { titulo: string; valor: T; op: readonly { v: T; t: string; que?: string }[]; al: (v: T) => void; oculto?: boolean }) {
  const id = useId(); return <fieldset class="opciones"><legend class={oculto ? 'oculto' : ''}>{titulo}</legend><div>{op.map((o) => <label key={o.v} class={valor === o.v ? 'si' : ''} title={o.que}><input type="radio" name={id} id={`${id}-${o.v}`} checked={valor === o.v} onChange={() => al(o.v)} />{o.t}</label>)}</div></fieldset>;
}
export function Lista<T extends string>({ titulo, valor, op, al, id, oculto }: { titulo: string; valor: T; op: Record<T, string> | readonly (readonly [T, string])[]; al: (v: T) => void; id?: string; oculto?: boolean }) {
  const u = useId(), k = id ?? u, l = Array.isArray(op) ? (op as readonly (readonly [T, string])[]) : (Object.entries(op) as [T, string][]);
  return <div class="campo"><label for={k} class={oculto ? 'oculto' : ''}>{titulo}</label><select id={k} value={valor} onChange={(e) => al(e.currentTarget.value as T)}>{l.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>;
}
export function Deslizador({ titulo, valor, min, max, paso = 1, al, ver, id, oculto }: { titulo: string; valor: number; min: number; max: number; paso?: number; al: (v: number) => void; ver?: (v: number) => string; id?: string; oculto?: boolean }) {
  const u = useId(), k = id ?? u, t = ver ? ver(valor) : String(valor); return <div class="deslizador"><label for={k} class={oculto ? 'oculto' : ''}>{titulo}</label><output for={k}>{t}</output><input id={k} type="range" min={min} max={max} step={paso} value={valor} aria-valuetext={t} style={{ '--k': `${((valor - min) / (max - min || 1)) * 100}%` }} onInput={(e) => al(Number(e.currentTarget.value))} /></div>;
}
export function Interruptor({ titulo, valor, al, que }: { titulo: string; valor: boolean; al: (v: boolean) => void; que?: string }) {
  return <label class="interruptor"><input type="checkbox" role="switch" checked={valor} onChange={(e) => al(e.currentTarget.checked)} /><span class="palanca" aria-hidden="true" /><span>{titulo}{que ? <small>{que}</small> : null}</span></label>;
}
/** Casillas de varias opciones con un máximo. */
export function Varias<T extends string>({ titulo, valor, op, al, max = 99 }: { titulo: string; valor: readonly T[]; op: Record<T, string>; al: (v: T[]) => void; max?: number }) {
  return <fieldset class="varias"><legend>{titulo}</legend><div>{(Object.entries(op) as [T, string][]).map(([k, t]) => { const si = valor.includes(k), no = !si && valor.length >= max; return <label key={k} class={`${si ? 'si' : ''}${no ? ' no' : ''}`}><input type="checkbox" checked={si} disabled={no} onChange={() => al(si ? valor.filter((x) => x !== k) : [...valor, k])} />{t}</label>; })}</div></fieldset>;
}
/** Texto editable que avisa mientras se escribe. Crece solo si tiene varias líneas. */
export function Campo({ titulo, valor, al, id, lineas = 1, max = 400, pista, oculto, clase = '', idioma }: { titulo: string; valor: string; al: (v: string) => void; id?: string; lineas?: number; max?: number; pista?: string; oculto?: boolean; clase?: string; idioma?: string }) {
  const u = useId(), k = id ?? u, r = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const t = r.current; if (!t) return; t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; }, [valor, lineas]);
  return <div class={`campo ${clase}`}><label for={k} class={oculto ? 'oculto' : ''}>{titulo}</label>{lineas > 1 ? <textarea id={k} ref={r} rows={lineas} maxLength={max} value={valor} placeholder={pista} lang={idioma} spellcheck={!idioma} onInput={(e) => al(e.currentTarget.value)} /> : <input id={k} type="text" maxLength={max} value={valor} placeholder={pista} lang={idioma} autocomplete="off" onInput={(e) => al(e.currentTarget.value)} />}</div>;
}
export const ColorDe = ({ titulo, valor, al }: { titulo: string; valor: string; al: (v: string) => void }) => { const id = useId(); return <div class="color"><input id={id} type="color" value={valor} onInput={(e) => al(e.currentTarget.value)} /><label for={id}>{titulo}</label></div>; };
export const Progreso = ({ k, titulo }: { k: number; titulo: string }) => <div class="progreso" role="progressbar" aria-label={titulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(k * 100)}><i style={{ width: `${Math.max(0, Math.min(1, k)) * 100}%` }} /></div>;

/** Abre el selector de archivos del sistema. */
export function elegirArchivos(acepta: string, varios: boolean, al: (f: File[]) => void): void {
  const i = document.createElement('input'); i.type = 'file'; i.accept = acepta; i.multiple = varios; i.style.display = 'none'; document.body.append(i); i.addEventListener('change', () => { const l = [...(i.files ?? [])]; i.remove(); if (l.length) al(l); }, { once: true }); i.addEventListener('cancel', () => i.remove(), { once: true }); i.click();
}
export async function alPortapapeles(t: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;inset:0;opacity:0'; (document.querySelector('dialog[open]') ?? document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); return ok; }
}
/** Botón que copia y lo dice en el propio botón. */
export function Copiar({ texto, children, chico, tono = 'normal' }: { texto: string | (() => string); children: string; chico?: boolean; tono?: PropsBoton['tono'] }) {
  const [e, pon] = useState<'' | 'si' | 'no'>(''), r = useRef<ReturnType<typeof setTimeout> | undefined>(undefined); useEffect(() => () => clearTimeout(r.current), []);
  return <Boton tono={tono} chico={chico ?? false} icono={e === 'si' ? 'bien' : 'copiar'} onClick={() => { void alPortapapeles(typeof texto === 'function' ? texto() : texto).then((ok) => { pon(ok ? 'si' : 'no'); clearTimeout(r.current); r.current = setTimeout(() => pon(''), 2200); }); }}>{e === 'si' ? 'Copiado' : e === 'no' ? 'No pude copiar' : children}</Boton>;
}

export function Dialogo({ titulo, alCerrar, children, pie, clase = '' }: { titulo: string; alCerrar: () => void; children: ComponentChildren; pie?: ComponentChildren; clase?: string }) {
  const r = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = r.current!, foco = document.activeElement as HTMLElement | null; if (!d.open) d.showModal(); document.documentElement.classList.add('con-dialogo'); return () => { d.close(); if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('con-dialogo'); foco?.focus?.(); }; }, []);
  return <dialog ref={r} class={`dialogo ${clase}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); alCerrar(); }} onMouseDown={(e) => { if (e.target === r.current) alCerrar(); }}><div class="dentro"><header><h2 id={id}>{titulo}</h2><Boton solo="Cerrar" tono="suave" icono="cerrar" onClick={alCerrar} /></header><div class="cuerpo">{children}</div>{pie ? <footer>{pie}</footer> : null}</div></dialog>;
}
/** Pregunta antes de algo que no se puede deshacer. */
export const Confirmar = ({ titulo, texto, si, alSi, alNo }: { titulo: string; texto: string; si: string; alSi: () => void; alNo: () => void }) => <Dialogo titulo={titulo} alCerrar={alNo} clase="corto" pie={<><Boton onClick={alNo}>Cancelar</Boton><Boton tono="peligro" onClick={alSi}>{si}</Boton></>}><p>{texto}</p></Dialogo>;

export function Menu({ titulo, op }: { titulo: string; op: { t: string; icono: NombreIcono; hacer: () => void; peligro?: boolean; no?: boolean }[] }) {
  const [ve, pon] = useState(false), r = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!ve) return; const f = (e: Event) => { if (!r.current?.contains(e.target as Node)) pon(false); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); pon(false); r.current?.querySelector('button')?.focus(); } }; document.addEventListener('pointerdown', f); document.addEventListener('keydown', k, true); return () => { document.removeEventListener('pointerdown', f); document.removeEventListener('keydown', k, true); }; }, [ve]);
  return <div class="menu" ref={r}><Boton solo={titulo} tono="suave" icono="puntos" aria-expanded={ve} aria-haspopup="menu" onClick={() => pon(!ve)} />{ve ? <div role="menu">{op.map((o) => <button key={o.t} type="button" role="menuitem" disabled={o.no} class={o.peligro ? 'peligro' : ''} onClick={() => { pon(false); o.hacer(); }}><Icono n={o.icono} t={18} />{o.t}</button>)}</div> : null}</div>;
}
export const Avisos = () => <div class="avisos" role="status" aria-live="polite">{avisos.value.map((a) => <div key={a.id} class={`aviso ${a.tono}`}><Icono n={a.tono === 'mal' ? 'alerta' : a.tono === 'bien' ? 'bien' : 'reloj'} t={18} /><p>{a.texto}</p>{a.accion ? <button type="button" onClick={() => { a.accion!.hacer(); avisos.value = avisos.value.filter((x) => x.id !== a.id); }}>{a.accion.texto}</button> : null}<button type="button" class="x" aria-label="Quitar aviso" onClick={() => { avisos.value = avisos.value.filter((x) => x.id !== a.id); }}><Icono n="cerrar" t={16} /></button></div>)}</div>;
