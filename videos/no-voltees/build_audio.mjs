// Arma la pista de voz (audio/NN.mp3 en orden) y el mapa de tiempo que ajusta el video a la voz.
// - recorta silencios al inicio/fin de cada frase
// - acelera un poco (TEMPO) sin cambiar el tono
// - frase 16 ("Meliiisa… ven conmigo al bosque") con eco
// Escribe audio/clean/NN.wav, src/timemap.js y out/voz.wav.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { SUBS } from './src/subs.js';

const TEMPO = 1.1;    // 10 % más rápido
const GAP = 0.1;      // pausa entre frases
const ECHO = new Set([16]);
// pausas extra después de ciertas frases (efecto dramático)
const EXTRA = { 0: 0.3, 5: 0.2, 15: 0.2, 16: 0.5, 17: 0.15, 18: 0.6, 23: 0.25 };

fs.mkdirSync('audio/clean', { recursive: true }); fs.mkdirSync('out', { recursive: true });
const dur = (f) => +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${f}`).toString();
const trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse';

let t = 0.15; const map = []; const clips = [];
SUBS.forEach(([a, b], i) => {
  const n = String(i).padStart(2, '0');
  const src = `audio/${n}.mp3`, dst = `audio/clean/${n}.wav`;
  let f = `aresample=44100,${trim},atempo=${TEMPO}`;
  if (ECHO.has(i)) f += ',apad=pad_dur=1.2,aecho=0.8:0.85:260|520|780:0.5|0.32|0.18';
  execSync(`ffmpeg -y -v error -i ${src} -af "${f}" -ac 1 ${dst}`);
  const d = dur(dst);
  const A = t, B = t + d + GAP + (EXTRA[i] || 0);
  map.push([+A.toFixed(3), +B.toFixed(3), a, b]);
  clips.push([dst, A]);
  t = B;
});
t += 0.4;
map[map.length - 1][1] = +t.toFixed(3);
fs.writeFileSync('src/timemap.js', '// [inicio nuevo, fin nuevo, inicio original, fin original] por frase\nexport const TIMEMAP = ' + JSON.stringify(map) + ';\n');

const inputs = clips.map(([f]) => `-i ${f}`).join(' ');
const delays = clips.map(([, A], i) => `[${i}:a]adelay=${Math.round(A * 1000)}|${Math.round(A * 1000)}[a${i}]`).join(';');
const mix = clips.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${clips.length}:normalize=0,apad=whole_dur=${t.toFixed(3)},loudnorm=I=-15:TP=-1.5:LRA=11[out]`;
execSync(`ffmpeg -y -v error ${inputs} -filter_complex "${delays};${mix}" -map "[out]" -ar 44100 -ac 2 -t ${t.toFixed(3)} out/voz.wav`);
console.log('duración total:', t.toFixed(2), 's');
