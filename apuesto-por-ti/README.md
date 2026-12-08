# Apuesto por ti — Hakari × Kirara (lyric video pixel-art 3D)

Video vertical (1080×1920, 30 fps, 58 s) para TikTok con el fragmento "Soy experto en otra materia…"
hasta el final del último estribillo. Hakari controla el **casino** (verde y oro) y Kirara las
**constelaciones** (rosa y violeta); los dos abren **expansiones de dominio** y al final chocan.

22 mundos: pasillo de casino → dominio de Hakari con el LED 4:11 → tambor de revólver (ruleta rusa) →
escalera real → "MUSA" en estrellas → dados → casino del día a la noche → moneda → dominio celeste de
Kirara → jackpot 7-7-7 → ruleta cósmica → pentagrama de estrellas → medidor de tensión con rayos →
"CONSTELACIÓN" en estrellas → red de estrellas que se vuelve corazón → título HAKARI × KIRARA →
rueda de la fortuna de constelaciones → vinilo → choque de dominios → CONS-TELA-CIÓN →
tragaperras de corazones → final "APUESTO POR TI".

## Cómo se genera

```bash
npm install
# out/song.wav (canción), out/vocals.wav + out/instrumental.wav (tools/separar_voz.py)
python3 tools/alinear.py out/vocals.wav data/letra.txt data/lyrics.json   # letra -> tiempos
python3 tools/prepare_audio.py out/song.wav out/instrumental.wav out/      # out/audio.wav + timeline
node tools/render.js --workers 3          # -> out/apuesto_por_ti.mp4 + out/apuesto_por_ti_tiktok.mp4
node tools/preview.js /tmp/pv 0:58:0.5 && python3 tools/sheet.py /tmp/pv /tmp/pv.jpg 10 216
```

## Dónde cambiar cosas

- `data/letra.txt` — la letra (sacada con Whisper + los subtítulos del edit; puede tener alguna
  palabra mal). Se corrige ahí y se vuelve a ejecutar `tools/alinear.py` y `tools/prepare_audio.py`.
- `src/director.js` — orden de los mundos, transiciones y golpes de cámara.
- `src/worlds/hakari.js` (0-19 s), `kirara.js` (19-40 s), `kirara2.js` (40-58 s) — los mundos.
- `src/magia/` — constelaciones, casino, dominios y brillos.

El audio (`out/`) no se sube al repositorio (tiene copyright).
