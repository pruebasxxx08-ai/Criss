"""Mete en la app lo que hizo el taller con la pelea de ejemplo.

    python3 taller/a_muestra.py resultado.zip

Copia cada pieza a src/muestra/ y escribe piezas.json. Se puede repetir: una pieza nueva sustituye a la anterior
y las que no vienen en el ZIP se quedan. Un dibujo nuevo quita el clip que salió del dibujo anterior.
"""
import io, json, subprocess, sys, zipfile
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).resolve().parent.parent / 'src' / 'muestra'


def dura(ruta):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(ruta)], capture_output=True, text=True, check=True).stdout)


def main(zip_):
    AQUI.mkdir(parents=True, exist_ok=True)
    indice = AQUI / 'piezas.json'
    piezas = {x['archivo']: x for x in (json.loads(indice.read_text('utf-8'))['piezas'] if indice.exists() else [])}
    with zipfile.ZipFile(zip_) as z:
        lista = json.loads(z.read('manifiesto.json'))['piezas']
        for x in sorted(lista, key=lambda x: x['tipo'] == 'clip'):
            de, clip = x['l'] if x['tipo'] == 'ficha' else x['id'], x['tipo'] == 'clip'
            nombre = f"{'ficha-' if x['tipo'] == 'ficha' else ''}{de}.{'mp4' if clip else 'webp'}"
            if piezas.get(nombre, {}).get('h') == x['h']:
                continue
            datos = z.read(x['archivo'])
            d = {'de': de, 'archivo': nombre, 'h': x['h']}
            if clip:
                (AQUI / nombre).write_bytes(datos)
                w, h = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', str(AQUI / nombre)], capture_output=True, text=True, check=True).stdout.strip().split(',')[:2]
                d |= {'ancho': int(w), 'alto': int(h), 'dur': round(dura(AQUI / nombre), 3)}
                if x.get('golpe'):
                    d['golpe'] = round(x['golpe'], 3)
            else:
                im = Image.open(io.BytesIO(datos)).convert('RGB')
                im.save(AQUI / nombre, 'WEBP', quality=82, method=6)
                d |= {'ancho': im.width, 'alto': im.height}
                viejo = f'{de}.mp4'
                if viejo in piezas:
                    del piezas[viejo]
                    (AQUI / viejo).unlink(missing_ok=True)
            piezas[nombre] = d
    indice.write_text(json.dumps({'piezas': [piezas[k] for k in sorted(piezas)]}, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    peso = sum(a.stat().st_size for a in AQUI.iterdir())
    print(f"{len(piezas)} piezas en src/muestra, {peso / 1e6:.1f} MB")


if __name__ == '__main__':
    main(sys.argv[1])
