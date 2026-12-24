// Imágenes y un clip de prueba, hechos con ffmpeg y guardados en una carpeta temporal para no repetirlos.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
export const DUR = 5, FPS = 12, DESTELLO = { en: 20, cuadros: 33 };
export function prepararMedios() {
  const d = join(process.env.SIM_MEDIOS ?? tmpdir(), 'peleas-medios-3'); mkdirSync(d, { recursive: true });
  const clip = join(d, 'clip.mp4'), mudo = join(d, 'mudo.mp4'), ancho = join(d, 'grande.png');
  if (!existsSync(join(d, 'listo.jpg'))) {
    const tonos = ['0x1f6f78', '0xb4532a', '0x43407a', '0x6b7a3a', '0x8a3550', '0x2f4b66'];
    // Cada foto lleva un cuadro en otro sitio: así se nota si la app confunde una con otra.
    tonos.forEach((c, i) => ff('-f', 'lavfi', '-i', `color=${c}:s=1360x768`, '-vf', `drawbox=x=${100 + i * 180}:y=${120 + (i % 3) * 160}:w=220:h=260:color=white@0.9:t=fill,noise=alls=9:allf=t`, '-frames:v', '1', '-q:v', '3', join(d, `foto${i}.jpg`)));
    // Clip de 5 s con sonido: el cuadro claro avanza de izquierda a derecha, así cada fotograma dice qué segundo es.
    ff('-f', 'lavfi', '-i', `color=0x20242c:s=960x540:r=24:d=${DUR}`, '-f', 'lavfi', '-i', `color=0xffe9a0:s=60x300:r=24:d=${DUR}`, '-f', 'lavfi', '-i', `sine=f=440:d=${DUR}`, '-filter_complex', `[0][1]overlay=x='t/${DUR}*900':y=120[v]`, '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '24', '-c:a', 'aac', '-shortest', clip);
    ff('-i', clip, '-an', '-c:v', 'copy', mudo); ff('-i', clip, '-vf', `fps=${FPS}`, '-q:v', '4', join(d, 'c%03d.jpg'));
    ff('-f', 'lavfi', '-i', `color=0x20242c:s=960x540:r=24:d=${DESTELLO.cuadros / 24}`, '-vf', `noise=alls=12:allf=t,drawbox=t=fill:color=white:enable='between(n,${DESTELLO.en},${DESTELLO.en + 1})'`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '6', '-bf', '0', join(d, 'destello.mp4'));
    ff('-f', 'lavfi', '-i', 'color=0x7a4a20:s=5200x3000', '-frames:v', '1', ancho); ff('-i', join(d, 'foto0.jpg'), join(d, 'listo.jpg'));
  }
  const l = readdirSync(d).sort(), lee = (n) => readFileSync(join(d, n)), fotos = l.filter((x) => /^foto/.test(x));
  // Con SIM_FOTOS se usan otras imágenes, por ejemplo para hacer capturas más vistosas.
  const otras = process.env.SIM_FOTOS ? readdirSync(process.env.SIM_FOTOS).filter((x) => /\.jpg$/.test(x)).sort().map((x) => readFileSync(join(process.env.SIM_FOTOS, x))) : null;
  return { dir: d, clip, mudo, ancho, destello: join(d, 'destello.mp4'), fotos: otras ?? fotos.map(lee), rutas: fotos.map((x) => join(d, x)), cuadros: l.filter((x) => /^c\d+\.jpg$/.test(x)).map(lee), fps: FPS };
}
