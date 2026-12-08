# Audio, letra y ritmo

## Elegir el fragmento
- Lo más usado en edits: pre-coro + coro con el título (+ el drop instrumental). 40-50 s.
- Empezar justo antes de la primera palabra (≈0.3 s) para enganchar en el primer segundo.
- Terminar en un golpe: si el corte cae en mitad de un verso, usar el instrumental separado
  (crossfade 15 ms) y añadir la explosión sintetizada `boom()` de `tools/prepare_audio.py`.
- Limitar a −1 dBFS; quedó en −14 LUFS integrados (lo que TikTok normaliza). Verificar:
  `ffmpeg -i x.mp4 -af ebur128=framelog=quiet -f null - 2>&1 | grep -E "I:|LRA:"`

## Separar voz / instrumental (todo en CPU, sin torch)
`python3 tools/separar_voz.py Kim_Vocal_2.onnx out/song.wav out/` → `out/vocals.wav` + `out/instrumental.wav`
(modelo de GitHub releases `TRvlvr/model_repo`, ~2-4 min por canción). Sirve para la cola instrumental,
para medir las sílabas y para transcribir.

## Letra cuando no está en internet
1. `python3 tools/transcribir.py <sherpa-onnx-whisper-turbo> out/vocals.wav out/whisper.json --lang es`
   (modelo de GitHub releases `k2-fsa/sherpa-onnx`, tag `asr-models`).
2. Comparar con los subtítulos del edit que manda el usuario (sacar fotogramas con ffmpeg y leerlos).
3. Escribir `data/letra.txt`: `id | who | t0 | t1 | TEXTO` (segundos de la canción original).
4. `python3 tools/alinear.py out/vocals.wav data/letra.txt data/lyrics.json` → cada palabra en su sílaba.
   `PALABRA@123.45` fija una palabra a mano.

## Tiempos de palabras
- Escuchar no es posible: se estiman con onsets de la voz (energía 300-3000 Hz de la mezcla menos el
  instrumental) + la métrica del verso; luego ajustar a mano en `data/lyrics.json`.
- Las palabras aparecen 0.07 s antes de su tiempo (`lead`) para que el ojo llegue a tiempo.
- Avisar al usuario de que la letra puede tener palabras sacadas de oído.

## timeline.json (lo genera prepare_audio.py)
`beats`, `bars` (compases, para cortes de mundo), `kicks`, `snares`, `env` (volumen por frame),
`lines: [{id, who, words: [{w, t}]}]` con t en segundos del fragmento.
Amor Explosivo: 89.1 BPM, compases cada ≈2.69 s. Apuesto por ti: 112.35 BPM, compases cada ≈2.14 s.
