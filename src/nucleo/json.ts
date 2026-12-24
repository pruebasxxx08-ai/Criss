// Lee el JSON que devuelve la IA aunque venga envuelto en texto, con comas de más o cortado al final.

/** Cierra comillas, llaves y corchetes que quedaron abiertos y quita el último trozo a medias. */
function cerrar(t: string): string {
  const pila: string[] = []; let cad = false, esc = false, bueno = 0; let pilaBuena = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (cad) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') cad = false; continue; }
    if (c === '"') cad = true;
    else if (c === '{') pila.push('}'); else if (c === '[') pila.push(']');
    else if (c === '}' || c === ']') { pila.pop(); bueno = i + 1; pilaBuena = pila.slice().reverse().join(''); if (!pila.length) return t.slice(0, i + 1); }
  }
  // Se cortó: vuelve al último objeto o lista completos.
  return bueno ? t.slice(0, bueno) + pilaBuena : t + (cad ? '"' : '') + pila.reverse().join('');
}
const pulir = (t: string): string => t.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, '$1');

export function leerJSON(bruto: string): unknown {
  const sin = bruto.replace(/```(?:json)?/gi, ''), ini = sin.search(/[{[]/);
  if (ini < 0) throw Object.assign(new Error('La respuesta no trae datos'), { code: 'invalid_json', text: bruto });
  const t = sin.slice(ini);
  for (const v of [() => t, () => cerrar(t), () => cerrar(t.replace(/,(\s*[}\]])/g, '$1')), () => pulir(cerrar(t))]) {
    try { return JSON.parse(v()); } catch { /* prueba con el siguiente arreglo */ }
  }
  throw Object.assign(new Error('La respuesta llegó mal escrita'), { code: 'invalid_json', text: bruto });
}

/** Objetos ya completos dentro de la lista `clave` de un JSON que todavía se está escribiendo. */
export function objetosListos(parcial: string, clave: string): unknown[] {
  const k = parcial.indexOf(`"${clave}"`); if (k < 0) return [];
  const a = parcial.indexOf('[', k); if (a < 0) return [];
  const r: unknown[] = []; let nivel = 0, ini = -1, cad = false, esc = false;
  for (let i = a + 1; i < parcial.length; i++) {
    const c = parcial[i]!;
    if (cad) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') cad = false; continue; }
    if (c === '"') cad = true;
    else if (c === '{' || c === '[') { if (nivel === 0 && c === '{') ini = i; nivel++; }
    else if (c === '}' || c === ']') { if (nivel === 0) break; nivel--; if (nivel === 0 && ini >= 0) { try { r.push(JSON.parse(parcial.slice(ini, i + 1))); } catch { /* aún no es válido */ } ini = -1; } }
  }
  return r;
}
