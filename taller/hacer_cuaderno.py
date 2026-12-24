#!/usr/bin/env python3
"""Mete taller.py dentro del cuaderno que se abre en Colab o Kaggle. Uso: python taller/hacer_cuaderno.py

El cuaderno lleva todo el código en una sola celda, para que desde el celular baste con pegar el
pedido y pulsar el botón de ejecutar."""
import json, sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SALIDA = AQUI / 'Taller_de_peleas_anime.ipynb'

GUIA = '''# Taller de peleas anime

1. En la app, pulsa **Copiar el pedido**.
2. Pégalo abajo, en la casilla **PEDIDO**.
3. Pulsa el botón ▶ de esa casilla. Si Google avisa de que el cuaderno no es suyo, elige **Ejecutar de todos modos**.

Verás los dibujos y los clips según van saliendo. Al terminar se baja un archivo ZIP: vuelve a la app y pulsa **Traer lo del taller**.

Si se corta, vuelve a pulsar ▶ con el mismo pedido y sigue por donde iba. Puedes pararlo cuando quieras: te llevas lo que ya esté hecho.'''

CELDA = '''#@title ▶ Pega el pedido y ejecuta { display-mode: "form" }
PEDIDO = "" #@param {type:"string"}
#@markdown Guarda cada pieza en la carpeta «Peleas de anime» de tu Google Drive, para no perder nada si se corta. Google te pedirá permiso.
GUARDAR_EN_DRIVE = True #@param {type:"boolean"}

CODIGO = r\'\'\'%s\'\'\'

import importlib, pathlib, sys
pathlib.Path("/tmp/taller").mkdir(exist_ok=True)
pathlib.Path("/tmp/taller/taller.py").write_text(CODIGO, encoding="utf-8")
sys.path.insert(0, "/tmp/taller") if "/tmp/taller" not in sys.path else None
import taller
importlib.reload(taller)
taller.cuaderno(PEDIDO, GUARDAR_EN_DRIVE)
'''


def cuaderno():
    codigo = (AQUI / 'taller.py').read_text('utf-8')
    if "\'\'\'" in codigo:
        sys.exit("taller.py no puede llevar tres comillas simples seguidas: rompería el cuaderno.")
    lineas = lambda t: t.splitlines(keepends=True)
    return {
        'nbformat': 4, 'nbformat_minor': 0,
        'metadata': {'accelerator': 'GPU', 'colab': {'name': 'Taller de peleas anime', 'provenance': [], 'gpuType': 'T4'}, 'kernelspec': {'name': 'python3', 'display_name': 'Python 3'}, 'language_info': {'name': 'python'},
                     'kaggle': {'accelerator': 'nvidiaTeslaT4', 'isInternetEnabled': True, 'isGpuEnabled': True, 'language': 'python', 'sourceType': 'notebook', 'dataSources': []}},
        'cells': [{'cell_type': 'markdown', 'metadata': {}, 'source': lineas(GUIA)}, {'cell_type': 'code', 'metadata': {'cellView': 'form'}, 'execution_count': None, 'outputs': [], 'source': lineas(CELDA % codigo)}],
    }


if __name__ == '__main__':
    texto = json.dumps(cuaderno(), ensure_ascii=False, indent=1) + '\n'
    if '--comprobar' in sys.argv:
        sys.exit(0 if SALIDA.exists() and SALIDA.read_text('utf-8') == texto else 'El cuaderno no está al día: ejecuta python taller/hacer_cuaderno.py')
    SALIDA.write_text(texto, 'utf-8')
    print(SALIDA.name, f'{len(texto) / 1024:.0f} KB')
