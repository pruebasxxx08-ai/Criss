// Arma la pista de voz (audio/NN.mp3 en orden) y el mapa de tiempo que ajusta el video a la voz.
// Escribe src/timemap.js y out/voz.wav.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { SUBS } from './src/subs.js';

const GAP = 0.25; // pausa entre frases
const dur = (f) => +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${f}`).toString();
let t = 0; const map = []; const clips = [];
SUBS.forEach(([a, b], i) => {
  const f = `audio/${String(i).padStart(2, '0')}.mp3`;
  const d = dur(f);
  const A = t, B = t + d + GAP;
  map.push([+A.toFixed(3), +B.toFixed(3), a, b]);
  clips.push([f, A]);
  t = B;
});
fs.writeFileSync('src/timemap.js', '// [inicio nuevo, fin nuevo, inicio original, fin original] por frase\nexport const TIMEMAP = ' + JSON.stringify(map) + ';\n');

const inputs = clips.map(([f]) => `-i ${f}`).join(' ');
const delays = clips.map(([, A], i) => `[${i}:a]aresample=44100,adelay=${Math.round(A * 1000)}|${Math.round(A * 1000)}[a${i}]`).join(';');
const mix = clips.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${clips.length}:normalize=0,apad=whole_dur=${t.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11[out]`;
execSync(`ffmpeg -y -v error ${inputs} -filter_complex "${delays};${mix}" -map "[out]" -ar 44100 -ac 2 -t ${t.toFixed(3)} out/voz.wav`);
console.log('duración total:', t.toFixed(2), 's');
