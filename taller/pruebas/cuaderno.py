"""Ejecuta el cuaderno entero en un Jupyter de verdad, con un Colab simulado y los modelos enanos.
Uso: python cuaderno.py CARPETA_TEMPORAL   (necesita nbclient e ipykernel)"""
import json, os, shutil, sys, time, zipfile
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path[:0] = [str(AQUI), str(AQUI.parent)]
import enanos, taller  # noqa: E402

RAIZ = Path(sys.argv[1]).resolve()
shutil.rmtree(RAIZ / 'colab', ignore_errors=True)
falso = RAIZ / 'colab'
(falso / 'google/colab').mkdir(parents=True)
(falso / 'bin').mkdir()
(falso / 'bin/nvidia-smi').write_text('#!/bin/sh\necho 0\n'); (falso / 'bin/nvidia-smi').chmod(0o755)
(falso / 'google/__init__.py').write_text('')
(falso / 'google/colab/__init__.py').write_text('')
(falso / 'google/colab/files.py').write_text(f'''
import os, shutil
def download(a):
    shutil.copy(a, {str(falso)!r}); print("DESCARGA", os.path.basename(a))
def upload():
    b = open({str(falso / 'pedido.zip')!r}, "rb").read(); open("pedido.zip", "wb").write(b); return {{"pedido.zip": b}}
''')
(falso / 'google/colab/drive.py').write_text('def mount(d):\n    print("Mounted at", d)\n')

os.environ.update(TALLER_SIN_TARJETA='1', TALLER_CABEZA='32', TALLER_CATALOGO=str(enanos.fabricar(RAIZ / 'enanos')), PYTHONPATH=str(falso), PATH=f"{falso / 'bin'}:{os.environ['PATH']}", PYTHONDONTWRITEBYTECODE='1',
                  TALLER_MEDIDAS=json.dumps({f: {'dibujo': d, 'borrador': c, 'normal': c, 'alta': c} for f, d, c in (('16:9', (320, 176), (96, 64)), ('9:16', (176, 320), (64, 96)))}))
import nbclient, nbformat  # noqa: E402

plano = lambda n, f, **k: {'n': n, 'id': f'x{n}', 'img': f'Plano {n}', 'ref': ['A'], 's': n, 'vid': 'Rain falls', 'f': f, 'fps': 16, **k}
pedido = {'v': 1, 'id': 'p_zz9911', 'titulo': 'Marea contra Ceniza', 'formato': '16:9', 'motor': 'rapido', 'calidad': 'normal', 'fichas': [{'l': 'A', 'en': 'Tall woman, teal hair', 's': 5}], 'planos': [plano(1, 17), plano(2, 9), plano(3, 0)]}


def correr(texto):
    nb = nbformat.read(AQUI.parent / 'Taller_de_peleas_anime.ipynb', 4)
    c = nb.cells[1]
    c.source = c.source.replace('PEDIDO = ""', f'PEDIDO = {texto!r}', 1).replace('/content/drive/MyDrive', str(falso / 'drive')).replace('/content/Peleas', str(falso / 'sin-drive'))
    t = time.time()
    nbclient.NotebookClient(nb, timeout=170, kernel_name='python3', resources={'metadata': {'path': str(falso)}}).execute()
    salidas = [(o.get('data', {}).get('text/html') or o.get('text', '')) for o in c.outputs]
    return salidas, time.time() - t


s, t = correr(taller.escribir_pedido(pedido))
panel = next(x for x in s if 'border-radius:5px' in x)
assert 'Listo. Vuelve a la app' in panel and '100 %' in panel and panel.count('<img') == 6, panel[:900]
assert any('DESCARGA marea-contra-ceniza.zip' in x for x in s) and any('Google Drive: Peleas de anime' in x for x in s), s
# El reproductor que mantiene despierta la pestaña en el celular: uno, antes del panel, con sonido de verdad y casi mudo
import array, base64, io, re, wave  # noqa: E402
suena = [i for i, x in enumerate(s) if '<audio' in x]
assert len(suena) == 1 and suena[0] < s.index(panel) and 'loop' in s[suena[0]] and 'controls' in s[suena[0]], suena
with wave.open(io.BytesIO(base64.b64decode(re.search(r'data:audio/wav;base64,([^"]+)', s[suena[0]])[1]))) as w:
    muestras = array.array('h', w.readframes(w.getnframes()))
    assert w.getnframes() / w.getframerate() > 5 and 30 < max(muestras) < 100 and abs(muestras[0] - muestras[-1]) < 5, 'dura poco, se oye o da un chasquido al repetirse'
z = zipfile.ZipFile(falso / 'marea-contra-ceniza.zip')
assert {'clips/01.mp4', 'clips/02.mp4', 'dibujos/03.webp', 'fichas/A.webp', 'manifiesto.json'} <= set(z.namelist())
(RAIZ / 'panel.html').write_text(f'<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:12px">{panel}')
print(f'bien  cuaderno entero ({t:.0f} s)')
s, _ = correr('PELEA1.abc')
assert any('llegó cortado' in x for x in s), s
with zipfile.ZipFile(falso / 'pedido.zip', 'w') as q:
    q.writestr('pedido.txt', taller.escribir_pedido(pedido))
s, t = correr('')
assert any('Listo. Vuelve a la app' in x for x in s) and t < 60, (t, s)
print(f'bien  pedido cortado y pedido en archivo ({t:.0f} s)')
