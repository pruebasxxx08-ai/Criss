import { describe, expect, it } from 'vitest';
import { MODELOS } from '../e2e/conectores.mjs';
import { type Cuenta, calidadDe, casillaPrimera, casillaUltima, casillasRef, cercano, duraciones, esCalidad, esDur, esFormato, leerEstado, leerModelos, prepararImagen, prepararVideo, rellenar } from '../../src/motores/kling';

const modelos = leerModelos({ availableModels: MODELOS }), c: Cuenta = { servidor: 'Kling AI', modelos, membresia: '', creditos: 100 };
const val = (e: { argumentos: { name: string; value: string }[] }, n: string) => e.argumentos.find((a) => a.name === n)?.value;

describe('modelos de Kling', () => {
  it('lee ajustes, casillas y topes', () => { expect(modelos.image_to_video?.map((m) => m.model)).toEqual(['kling-video-v4_0', 'kling-video-v4_0_flash', 'kling-video-v4_5_preview']); expect(modelos.image_to_image?.[0]?.tope).toBe(10); expect(duraciones(modelos.image_to_video![1]!)).toEqual(Array.from({ length: 18 }, (_, i) => i + 3)); });
  it('acepta snake_case, números sueltos y listas vacías', () => {
    const m = leerModelos({ available_models: { image_to_image: [{ model: 'x', arguments: [{ name: 'prompt', required: true }, { name: 'n', allowed_values: [1, 2] }], inputs: [{ name: 'image_1' }], combined_item_cap: 3 }, { alias: 'sin modelo' }], text_to_video: [] } }); expect(m.image_to_image).toHaveLength(1); expect(m.image_to_image![0]).toMatchObject({ model: 'x', alias: 'x', tope: 3, args: [{ name: 'prompt' }, { name: 'n', valores: ['1', '2'] }] }); expect(m.text_to_video).toBeUndefined(); expect(leerModelos(null)).toEqual({}); expect(leerModelos('hola')).toEqual({});
  });
  it('no confunde duración con formato', () => { expect([esDur('duration'), esFormato('duration'), esFormato('aspect_ratio'), esDur('aspect_ratio'), esCalidad('img_resolution'), esCalidad('resolution')]).toEqual([true, false, true, false, true, true]); });
  it('la duración más cercana nunca se queda corta si hay otra', () => { expect(cercano(['5', '10', '3'], 4)).toBe('5'); expect(cercano(['5s', '10s'], 10)).toBe('10s'); expect(cercano(['5', '10'], 30)).toBe('10'); expect(cercano([], 7)).toBe('7'); });
});

describe('lo que se envía', () => {
  it('solo valores que el modelo admite, siempre una copia', () => {
    for (const [h, l] of Object.entries(modelos)) for (const m of l!) for (const formato of ['16:9', '9:16']) for (const segundos of [1, 4.2, 12, 99]) for (const calidad of ['', '1080p', '4k', 'rara']) for (const sonido of [true, false]) {
      const r = rellenar(m, { prompt: 'x', formato, segundos, calidad, sonido }); expect(new Set(r.map((a) => a.name)).size).toBe(r.length);
      for (const a of m.args) { const v = r.find((x) => x.name === a.name)?.value; if (a.required) expect(v, `${h} ${m.model} ${a.name}`).toBeTruthy(); if (v !== undefined && a.valores) expect(a.valores, `${h} ${m.model} ${a.name}`).toContain(v); if (a.name === 'imageCount') expect(v).toBe('1'); }
    }
  });
  it('dibujo con referencias: una casilla para cada una, sin pasarse', () => { const e = prepararImagen(c, { prompt: 'x', formato: '9:16' }, ['https://a/1', 'https://a/2']); expect([e.herramienta, e.entradas.map((q) => [q.name, q.url])]).toEqual(['image_to_image', [['image_1', 'https://a/1'], ['image_2', 'https://a/2']]]); expect(val(e, 'aspect_ratio')).toBe('9:16'); expect(prepararImagen(c, { prompt: 'x', formato: '16:9' }, Array.from({ length: 14 }, (_, i) => `https://a/${i}`)).entradas).toHaveLength(10); expect(prepararImagen(c, { prompt: 'x', formato: '16:9' }, []).herramienta).toBe('text_to_image'); });
  it('video: primera imagen, última si cabe, y duración del plano', () => {
    const e = prepararVideo(c, { prompt: 'x', formato: '16:9', segundos: 2.4, calidad: '1080p', sonido: false }, 'https://a/1', 'https://a/2'); expect([e.herramienta, val(e, 'duration'), val(e, 'resolution'), e.entradas.map((q) => q.name)]).toEqual(['image_to_video', '3', '1080p', ['first_image', 'tail_image']]);
    const p = prepararVideo(c, { prompt: 'x', formato: '16:9', segundos: 6, sonido: false }, 'https://a/1', null, 'kling-video-v4_5_preview'); expect([p.modelo.model, val(p, 'enable_audio'), val(p, 'duration'), val(p, 'resolution')]).toEqual(['kling-video-v4_5_preview', 'false', '6', '1080p']);
    expect(prepararVideo(c, { prompt: 'x', formato: '16:9', segundos: 6 }, 'https://a/1', 'https://a/2', 'kling-video-v4_0_flash').entradas).toHaveLength(1); expect(prepararVideo(c, { prompt: 'x', formato: '16:9' }, null, null).herramienta).toBe('text_to_video'); expect(() => prepararVideo({ ...c, modelos: {} }, { prompt: 'x', formato: '16:9' }, 'https://a/1', null)).toThrow(/no ofrece/);
  });
  it('la calidad que se enseña es la que se pide', () => { const m = modelos.image_to_video![0]!; expect(calidadDe(m, '')).toBe('720p'); expect(calidadDe(m, '1080p')).toBe('1080p'); expect(calidadDe(m, '4k')).toBe('720p'); });
  it('casillas con otros nombres', () => { const m = (n: string[]) => ({ model: 'm', alias: 'm', que: '', args: [], casillas: n.map((name) => ({ name, required: false })) }); expect(casillaPrimera(m(['tail_image', 'input_image']))).toBe('input_image'); expect(casillaUltima(m(['input_image']))).toBeNull(); expect(casillasRef(m(['image_10', 'image_2', 'first_image', 'mask_image', 'image_1']))).toEqual(['image_1', 'image_2', 'image_10']); });
});

describe('estado de un trabajo', () => {
  const obra = { contentType: 'VIDEO', url: 'https://a/m.mp4', urlWithoutWatermark: 'https://a/s.mp4', coverUrl: 'https://a/p.jpg', status: 'SUCCEED' };
  it.each([[{ status: 'SUBMITTED' }, 'espera'], [{ status: 'processing', works: [] }, 'espera'], [{ status: 'Succeed', works: [obra] }, 'lista'], [{ status: 'FAILED', errorMessage: 'no' }, 'fallo']])('%j', (v, fase) => expect(leerEstado(v).fase).toBe(fase));
  it('entrega el archivo y su portada', () => expect(leerEstado({ status: 'succeed', works: [obra] }).obras[0]).toMatchObject({ tipo: 'video', portada: 'https://a/p.jpg' }));
  it('lo que no conoce no se da por terminado', () => { for (const v of [null, {}, [], 'x', { status: 'pausado' }, { status: 5 }]) expect(['rara', 'espera']).toContain(leerEstado(v).fase); });
});
