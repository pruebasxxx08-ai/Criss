#!/usr/bin/env python3
"""Taller gratis del Generador de peleas anime.

La app escribe la pelea y prepara un pedido: personajes, planos y órdenes de dibujo. Este programa
lo cumple con modelos abiertos en una tarjeta gráfica gratuita (Google Colab o Kaggle) y devuelve un
ZIP que la app sabe abrir. Trabaja por piezas: si se corta, al volver a ejecutarlo sigue por donde iba.

Uso dentro del cuaderno:   taller.cuaderno(PEDIDO)
Uso suelto:                python taller.py etapa dibujos --carpeta DIR
"""
import argparse, base64, gc, hashlib, html, io, json, math, os, re, shutil, subprocess, sys, threading, time, warnings, zipfile, zlib
from pathlib import Path

VERSION = 1
MARCA = 'PELEA1.'
LIBRERIAS = ['diffusers==0.43.0', 'transformers==5.27.1', 'accelerate==1.16.0', 'gguf==0.19.0', 'sentencepiece', 'protobuf', 'ftfy', 'imageio-ffmpeg', 'safetensors', 'pillow']

# ---------- modelos ----------
# Cada archivo tiene varias opciones por orden de preferencia: (repositorio, nombre que debe cumplir).
CATALOGO = {
    'dibujo': {
        'base': 'black-forest-labs/FLUX.2-klein-4B', 'pasos': 4,
        'tronco': [('unsloth/FLUX.2-klein-4B-GGUF', r'Q8_0\.gguf$'), ('unsloth/FLUX.2-klein-4B-GGUF', r'Q[4-6]_K(_M|_S)?\.gguf$')],
        'texto': [('unsloth/Qwen3-4B-GGUF', r'Q8_0\.gguf$'), ('Qwen/Qwen3-4B-GGUF', r'(?i)Q8_0\.gguf$'), ('unsloth/Qwen3-4B-GGUF', r'Q[4-6]_K(_M|_S)?\.gguf$')],
        # Sin este ajuste, el dibujante hace historieta occidental aunque se le pida anime.
        'estilo': {'archivo': [('Sawata97/flux2_4b_koni_animestyle', r'\.safetensors$'), ('Atomic-Germ/flux2_4b_koni_animestyle-lora', r'\.safetensors$')], 'antes': 'anime_style, ', 'peso': 1.0},
    },
    'video': {
        'base': 'Wan-AI/Wan2.2-I2V-A14B-Diffusers',
        'texto': [('city96/umt5-xxl-encoder-gguf', r'(?i)Q8_0\.gguf$'), ('city96/umt5-xxl-encoder-gguf', r'(?i)Q[4-6]_K(_M|_S)?\.gguf$')],
    },
    # Animadores. Todos parten del mismo modelo base y caben en una tarjeta de 16 GB, de mitad en mitad: «alto» decide el
    # movimiento y «bajo» dibuja las líneas. `prisa` es el ajuste que deja trabajar en 4 pasos a la mitad que no lo trae dentro;
    # `antes` y `despues` van alrededor de la orden de movimiento.
    'mezcla': {  # la buena: probada con el mismo dibujo y la misma orden, es la que se mueve desde el primer fotograma
        'nombre': 'Wan 2.2 con el trazo de AnimeGen', 'antes': 'Japanese anime style, ',
        # Ruido que queda tras cada paso. Los dos primeros ponen el movimiento y los demás, la línea. Comparados con el mismo arranque:
        # con dos de línea, lo que se mueve rápido sale punteado; con tres, el último cerca del final, queda el trazo limpio.
        'cortes': {'borrador': (1, .9375, .8333, .45, 0), 'normal': (1, .9375, .8333, .5, .2, 0)},
        'alto': [('jayn7/WAN2.2-I2V_A14B-DISTILL-LIGHTX2V-4STEP-GGUF', rf'(?i)high_noise.*_1030-{q}\.gguf$') for q in ('Q4_K_M', 'Q4_K_S', 'Q3_K_M')],
        'bajo': [('NullpoLab/AnimeGen-I2V-GGUF', rf'(?i)low[^/]*{q}\.gguf$') for q in ('Q4_K_M', 'Q5_K_M')],
        'prisa': {'bajo': [('lightx2v/Wan2.2-Distill-Loras', r'i2v[^/]*low_noise_lora[^/]*4step_1022\.safetensors$')]},
    },
    'animegen': {
        'nombre': 'AnimeGen I2V', 'pasos': 4, 'desplazo': 5.0, 'antes': 'Japanese anime style, ',
        'alto': [('NullpoLab/AnimeGen-I2V-GGUF', rf'(?i)high[^/]*{q}\.gguf$') for q in ('Q4_K_M', 'Q5_K_M')],
        'bajo': [('NullpoLab/AnimeGen-I2V-GGUF', rf'(?i)low[^/]*{q}\.gguf$') for q in ('Q4_K_M', 'Q5_K_M')],
        # Con este ajuste la figura se mueve, aunque tarda un segundo en arrancar; con el anterior (Wan2.2-Lightning) la imagen se quedaba quieta.
        'prisa': {m: [('lightx2v/Wan2.2-Distill-Loras', rf'i2v[^/]*{n}_noise_lora[^/]*4step_1022\.safetensors$')] for m, n in (('alto', 'high'), ('bajo', 'low'))},
    },
    'anisora': {
        'nombre': 'AniSora V3.2', 'pasos': 8, 'desplazo': 5.0, 'despues': ' aesthetic score: 5.5. motion score: {fuerza}. There is no text in the video.',
        'alto': [('youcef079/Index-Anisora-V3.2-GGUF', rf'(?i)high[^/]*{q}\.gguf$') for q in ('Q4_K_M', 'Q4_K_S', 'Q4_0', 'Q3_K_M')],
        'bajo': [('youcef079/Index-Anisora-V3.2-GGUF', rf'(?i)low[^/]*{q}\.gguf$') for q in ('Q4_K_M', 'Q4_K_S', 'Q4_0', 'Q3_K_M')],
    },
    'wan': {
        'nombre': 'Wan 2.2 de 4 pasos', 'pasos': 4, 'desplazo': 5.0, 'despues': ' No text.',
        'alto': [('jayn7/WAN2.2-I2V_A14B-DISTILL-LIGHTX2V-4STEP-GGUF', rf'(?i)high_noise.*{q}\.gguf$') for q in ('_1030-Q4_K_M', 'Q4_K_M', 'Q4_K_S', 'Q3_K_M')],
        'bajo': [('jayn7/WAN2.2-I2V_A14B-DISTILL-LIGHTX2V-4STEP-GGUF', rf'(?i)low_noise.*{q}\.gguf$') for q in ('4step-Q4_K_M', 'Q4_K_M', 'Q4_K_S', 'Q3_K_M')],  # la pareja de la 1030
    },
    'lupa': 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-animevideov3.pth',
}
# Qué recetas prueba cada opción de la app, por orden: se usa la primera cuyos archivos sigan en su sitio.
MOTORES = {'anime': ('mezcla', 'wan', 'animegen', 'anisora'), 'rapido': ('wan', 'mezcla')}
PESO_VIDEO = 30  # gigas libres que hacen falta para bajar el modelo que anima
AL_DIA = 480  # cada cuántos segundos, como mucho, se rehace el ZIP mientras salen clips
ANIMADO = 2  # sube cuando cambia la forma de animar: así no se reaprovechan clips hechos con la anterior
FRONTERA = 0.9  # por encima de este ruido trabaja la mitad «alto»; por debajo, la mitad «bajo»
MEDIDAS = {
    '16:9': {'dibujo': (1280, 720), 'borrador': (640, 368), 'normal': (848, 480), 'alta': (1024, 576)},
    '9:16': {'dibujo': (720, 1280), 'borrador': (368, 640), 'normal': (480, 848), 'alta': (576, 1024)},
}


class Aviso(Exception):
    """Un tropiezo que se le puede contar a la persona tal cual."""


def di(**k):
    """Cuenta algo al capataz: una línea por aviso."""
    print('@@' + json.dumps(k, ensure_ascii=False), flush=True)


# ---------- pedido ----------
def leer_pedido(texto):
    """Abre el texto que copia la app. Avisa si llegó cortado o si no es un pedido."""
    t = re.sub(r'\s+', '', texto or '')
    if not t:
        raise Aviso('Falta el pedido. En la app, pulsa «Copiar el pedido» y pégalo aquí.')
    i = t.find(MARCA)
    if i < 0:
        raise Aviso('Eso no es un pedido de la app. En la app, pulsa «Copiar el pedido» y pégalo aquí entero.')
    m = re.match(r'([A-Za-z0-9_-]+)\.([0-9a-f]{8})', t[i + len(MARCA):])
    try:
        crudo = base64.urlsafe_b64decode(m[1] + '=' * (-len(m[1]) % 4))
        if f'{zlib.crc32(crudo):08x}' != m[2]:
            raise ValueError
        d = zlib.decompressobj(-15)
        datos = json.loads(d.decompress(crudo, 8_000_000).decode('utf-8'))
    except Exception:
        raise Aviso('El pedido llegó cortado. Cópialo otra vez en la app y pégalo entero.') from None
    return validar(datos)


def escribir_pedido(datos):
    """Lo mismo que hace la app, para las pruebas."""
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    crudo = c.compress(json.dumps(datos, ensure_ascii=False, separators=(',', ':')).encode()) + c.flush()
    return f'{MARCA}{base64.urlsafe_b64encode(crudo).decode().rstrip("=")}.{zlib.crc32(crudo):08x}'


def validar(d):
    txt = lambda v, n: str(v or '')[:n]
    ent = lambda v, a, b, x: max(a, min(b, int(v))) if isinstance(v, (int, float)) and math.isfinite(v) else x
    pieza = lambda v: v if isinstance(v, str) and re.fullmatch(r'[0-9a-f]{10}', v) else ''
    if not isinstance(d, dict) or not isinstance(d.get('planos'), list):
        raise Aviso('Ese pedido no se entiende. Actualiza la app y cópialo otra vez.')
    if ent(d.get('v'), 0, 999, 0) > VERSION:
        raise Aviso('El pedido es de una app más nueva que este cuaderno. Abre el cuaderno otra vez desde la app.')
    r = {
        'v': VERSION, 'id': re.sub(r'[^A-Za-z0-9_-]', '', txt(d.get('id'), 60)) or 'pelea', 'titulo': txt(d.get('titulo'), 90) or 'Pelea',
        'formato': d.get('formato') if d.get('formato') in MEDIDAS else '16:9', 'motor': d.get('motor') if d.get('motor') in ('anime', 'rapido') else 'anime',
        'calidad': d.get('calidad') if d.get('calidad') in ('borrador', 'normal', 'alta') else 'normal', 'solo': 'dibujos' if d.get('solo') == 'dibujos' else '', 'fichas': [], 'planos': [],
    }
    for f in (d.get('fichas') or [])[:4]:
        if isinstance(f, dict) and f.get('l') in ('A', 'B'):
            r['fichas'].append({'l': f['l'], 'en': txt(f.get('en'), 4000), 's': ent(f.get('s'), 0, 2**31 - 1, 1), 'usa': pieza(f.get('usa')), 'trae': bool(f.get('trae'))})
    vistos = set()
    for p in d['planos'][:160]:
        if not isinstance(p, dict):
            continue
        n = ent(p.get('n'), 0, 1000, 0)
        if not 0 < n < 1000 or n in vistos:
            continue
        vistos.add(n)
        f = ent(p.get('f'), 0, 121, 0)
        r['planos'].append({
            'n': n, 'id': re.sub(r'[^A-Za-z0-9_-]', '', txt(p.get('id'), 60)), 'img': txt(p.get('img'), 5000), 'ref': [x for x in (p.get('ref') or []) if x in ('A', 'B')][:2], 'cara': p.get('cara') is True,
            's': ent(p.get('s'), 0, 2**31 - 1, n), 'usa': pieza(p.get('usa')), 'sv': ent(p.get('sv'), 0, 2**31 - 1, ent(p.get('s'), 0, 2**31 - 1, n)), 'vid': txt(p.get('vid'), 3000), 'f': max(9, (f + 2) // 4 * 4 + 1) if f and p.get('vid') else 0,
            'fps': ent(p.get('fps'), 8, 30, 16), 'trae': bool(p.get('trae')), 'dibujo': p.get('dibujo') is not False,
        })
    if not r['planos'] and not r['fichas']:
        raise Aviso('El pedido está vacío. Escribe primero el guion en la app.')
    r['planos'].sort(key=lambda x: x['n'])
    return r


def huella(*cosas):
    return hashlib.sha256(json.dumps(cosas, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:10]


class Obra:
    """Las piezas de un pedido y dónde va cada una. El nombre lleva una huella de lo que la define:
    si cambia la orden o la semilla, es otra pieza; si no, se aprovecha la que ya está."""

    def __init__(self, carpeta):
        self.carpeta = Path(carpeta)
        self.p = json.loads((self.carpeta / 'pedido.json').read_text('utf-8'))
        self.piezas = self.carpeta / 'piezas'
        self.piezas.mkdir(parents=True, exist_ok=True)
        self.paso = Path(os.environ.get('TALLER_PASO') or self.carpeta / 'paso')
        self.paso.mkdir(parents=True, exist_ok=True)
        self.trae = self.carpeta / 'traidos'
        self.formato = MEDIDAS[self.p['formato']]
        if os.environ.get('TALLER_MEDIDAS'):  # pruebas con modelos enanos
            self.formato = json.loads(os.environ['TALLER_MEDIDAS'])[self.p['formato']]
        # Las fichas van siempre apaisadas: tres vistas y una cabeza grande no caben en un dibujo vertical.
        self.apaisada = tuple(sorted(self.formato['dibujo'], reverse=True))
        # `usa` es la pieza que la persona ya tiene en la app: si sigue aquí, se anima esa misma y no otra parecida.
        ya = {'-'.join((a.name.split('-')[0], a.stem.split('-')[-1])): a for a in self.piezas.glob('*.webp')}
        self.ya_ficha = {f['l']: ya[f"ficha-{f['usa']}"] for f in self.p['fichas'] if f"ficha-{f['usa']}" in ya}
        self.ya_dibujo = {x['n']: ya[f"dibujo-{x['usa']}"] for x in self.p['planos'] if f"dibujo-{x['usa']}" in ya}
        self.h_ficha = {f['l']: f['usa'] if f['l'] in self.ya_ficha else huella('ficha', f['en'], f['s'], self.apaisada, self._traido(f"ficha-{f['l']}") if f['trae'] else '') for f in self.p['fichas']}
        self.h_dibujo = {x['n']: x['usa'] if x['n'] in self.ya_dibujo else huella('dibujo', x['img'], x['s'], self.formato['dibujo'], [self.h_ficha.get(l, '') + ('c' if x['cara'] else '') for l in x['ref']], self._traido(f"{x['n']:02d}") if x['trae'] else '') for x in self.p['planos']}
        self.h_clip = {x['n']: huella('clip', ANIMADO, self.h_dibujo[x['n']], x['vid'], x['f'], x['fps'], x['sv'], self.p['motor'], self.formato[self.p['calidad']]) for x in self.p['planos'] if x['f']}

    def _traido(self, nombre):
        a = self.traido(nombre)
        return hashlib.sha256(a.read_bytes()).hexdigest()[:10] if a else ''

    def traido(self, nombre):
        return next((a for a in sorted(self.trae.glob(f'{nombre}.*')) if a.suffix.lower() in ('.webp', '.jpg', '.jpeg', '.png')), None) if self.trae.is_dir() else None

    def ficha(self, l):
        return self.ya_ficha.get(l) or self.piezas / f'ficha-{l}-{self.h_ficha[l]}.webp'

    def dibujo(self, n):
        return self.ya_dibujo.get(n) or self.piezas / f'dibujo-{n:03d}-{self.h_dibujo[n]}.webp'

    def clip(self, n):
        return self.piezas / f'clip-{n:03d}-{self.h_clip[n]}.mp4'

    def fichas_pendientes(self):
        return [f for f in self.p['fichas'] if not self.ficha(f['l']).exists()]

    def dibujos_pendientes(self):
        return [x for x in self.p['planos'] if not self.dibujo(x['n']).exists()]

    def clips_pendientes(self):
        return [] if self.p['solo'] else [x for x in self.p['planos'] if x['f'] and not self.clip(x['n']).exists()]


def guardar(ruta, escribir):
    """Escribe a un lado y cambia el nombre al final: una pieza a medias nunca cuenta como hecha."""
    tmp = ruta.with_name(f'.{ruta.stem}.tmp{ruta.suffix}')
    escribir(tmp)
    os.replace(tmp, ruta)


# ---------- archivos de los modelos ----------
def elegir(opciones, bajar=True):
    """Busca el primer archivo que exista de la lista y lo baja. Con una ruta local, la usa."""
    from huggingface_hub import hf_hub_download
    fallos = []
    for repo, patron in opciones:
        if Path(repo).is_dir():
            nombres = sorted(str(a.relative_to(repo)) for a in Path(repo).rglob('*') if a.is_file())
        else:
            try:
                nombres = _lista(repo)
            except Exception as e:
                fallos.append(f'{repo}: {type(e).__name__}')
                continue
        hay = sorted((n for n in nombres if re.search(patron, n)), key=lambda n: (n.count('/'), n), reverse=False)
        if hay:
            elegido = hay[-1] if len({n.count('/') for n in hay}) == 1 else hay[0]
            return str(Path(repo) / elegido) if Path(repo).is_dir() or not bajar else hf_hub_download(repo, elegido)
        fallos.append(f'{repo}: sin {patron}')
    raise Aviso(f'No encuentro uno de los modelos. Prueba más tarde. ({"; ".join(fallos)[:400]})')


_listas = {}


def _lista(repo):
    from huggingface_hub import HfApi
    from huggingface_hub.errors import RepositoryNotFoundError
    if repo not in _listas:
        for intento in range(4):
            try:
                _listas[repo] = HfApi().list_repo_files(repo)
                break
            except RepositoryNotFoundError:
                raise  # no existe o es privado: esperar no lo arregla
            except Exception:
                if intento == 3:
                    raise
                time.sleep(3 * 2**intento)
    return _listas[repo]


def catalogo():
    extra = os.environ.get('TALLER_CATALOGO')
    return {**CATALOGO, **json.loads(Path(extra).read_text())} if extra else CATALOGO


def receta(motor, paso=None):
    """La receta del animador: la primera que tenga todos sus archivos. Se apunta para que todas las etapas usen la misma."""
    c, nota, fallos = catalogo(), Path(paso) / f'receta-{motor}.txt' if paso else None, []
    if nota and nota.exists() and (nombre := nota.read_text('utf-8').strip()) in c:
        return c[nombre]
    for nombre in MOTORES[motor]:
        r = c[nombre]
        try:
            for q in (r['alto'], r['bajo'], *(r.get('prisa') or {}).values()):
                elegir(q, bajar=False)
        except Aviso as e:
            fallos.append(str(e))
            continue
        if nota:
            guardar(nota, lambda t: t.write_text(nombre, 'utf-8'))
        return r
    raise Aviso(fallos[0])


def bajar(que, paso=None):
    """Trae los modelos por adelantado, mientras la tarjeta trabaja en otra cosa."""
    from huggingface_hub import snapshot_download
    c = catalogo()
    if que == 'dibujo':
        if not Path(c['dibujo']['base']).is_dir():
            snapshot_download(c['dibujo']['base'], allow_patterns=['vae/*', 'tokenizer/*', 'scheduler/*', '*/config.json', 'model_index.json'])
        elegir(c['dibujo']['texto']); elegir(c['dibujo']['tronco'])
        estilo_dibujo(c['dibujo'])
    else:
        if not Path(c['video']['base']).is_dir():
            snapshot_download(c['video']['base'], allow_patterns=['vae/*', 'tokenizer/*', 'text_encoder/config.json', 'model_index.json'])
        elegir(c['video']['texto'])
        r = receta(que, paso)
        for q in (r['alto'], r['bajo'], *(r.get('prisa') or {}).values()):
            elegir(q)


def sitio_libre():
    """Gigas libres donde se guardan los modelos."""
    a = Path(os.environ.get('HF_HOME') or Path.home() / '.cache/huggingface')
    while not a.exists():
        a = a.parent
    return shutil.disk_usage(a).free / 1e9


def tirar_dibujante():
    """Borra los modelos que dibujan cuando ya no hacen falta y el disco va justo. Si hicieran falta otra vez, se bajan de nuevo."""
    from huggingface_hub.constants import HF_HUB_CACHE
    c = catalogo()['dibujo']
    for repo in {c['base'], *(r for q in (c['tronco'], c['texto'], (c.get('estilo') or {}).get('archivo', ())) for r, _ in q)}:
        if not Path(repo).is_dir():
            shutil.rmtree(Path(HF_HUB_CACHE) / f"models--{repo.replace('/', '--')}", ignore_errors=True)


# ---------- cargar modelos comprimidos ----------
def tensores_gguf(ruta):
    """Los pesos de un GGUF sin copiarlos a la memoria: cada uno apunta a su sitio en el disco."""
    import gguf, torch
    from diffusers.quantizers.gguf.utils import GGUFParameter, SUPPORTED_GGUF_QUANT_TYPES
    lector, r = gguf.GGUFReader(str(ruta)), {}
    with warnings.catch_warnings():
        warnings.simplefilter('ignore')  # avisa de que el disco es de solo lectura: es lo que queremos
        for t in lector.tensors:
            d = torch.from_numpy(t.data)
            if t.tensor_type in (gguf.GGMLQuantizationType.F32, gguf.GGMLQuantizationType.F16):
                c = lector.get_field(f'comfy.gguf.orig_shape.{t.name}')
                r[t.name] = d.reshape([int(c.parts[i][0]) for i in c.data]) if c else d
            elif t.tensor_type in SUPPORTED_GGUF_QUANT_TYPES:
                r[t.name] = GGUFParameter(d, quant_type=t.tensor_type)
            else:
                raise Aviso(f'El modelo viene en un formato que este taller no conoce ({t.tensor_type.name}).')
    return r


def volcar(modelo, pesos, disp, calculo, fp32=(), opcionales=r'^$'):
    """Mete los pesos en un modelo vacío, uno a uno y directos a la tarjeta."""
    import torch
    from torch import nn
    from diffusers.quantizers.gguf.utils import GGUFLinear, GGUFParameter, _replace_with_gguf_linear, dequantize_gguf_tensor
    _replace_with_gguf_linear(modelo, calculo, pesos, modules_to_not_convert=list(fp32))
    faltan = []
    for nombre, hueco in [*modelo.named_parameters()]:
        ruta, _, hoja = nombre.rpartition('.')
        mod, v = modelo.get_submodule(ruta), pesos.pop(nombre, None)
        if v is None:
            faltan.append(nombre)
            continue
        if isinstance(v, GGUFParameter) and isinstance(mod, GGUFLinear) and hoja == 'weight':
            mod._parameters[hoja] = GGUFParameter(v.as_tensor().to(disp), quant_type=v.quant_type)
            continue
        if isinstance(v, GGUFParameter):
            v = dequantize_gguf_tensor(GGUFParameter(v.as_tensor().to(disp), quant_type=v.quant_type))
        v = v.to(disp, torch.float32 if any(m in nombre.split('.') for m in fp32) else calculo, copy=True)
        if v.shape != hueco.shape:
            if v.numel() != hueco.numel():
                raise Aviso(f'El modelo no encaja: {nombre} mide {tuple(v.shape)} y debería medir {tuple(hueco.shape)}.')
            v = v.reshape(hueco.shape)
        mod._parameters[hoja] = nn.Parameter(v, requires_grad=False)
    faltan = [n for n in faltan if not re.search(opcionales, n)]
    if faltan:
        raise Aviso(f'Al modelo le faltan {len(faltan)} piezas, por ejemplo {faltan[0]}.')
    for nombre, b in [*modelo.named_buffers()]:
        ruta, _, hoja = nombre.rpartition('.')
        modelo.get_submodule(ruta)._buffers[hoja] = pesos.pop(nombre, b).to(disp)
    sobran = [n for n in pesos if not re.search(r'inv_freq|rope_freqs|^output\.weight$|^lm_head', n)]
    if sobran:
        print(f'Pesos que el modelo no usa: {len(sobran)}, por ejemplo {sobran[0]}', flush=True)
    return modelo.eval()


def vacio(clase, *a, **k):
    from accelerate import init_empty_weights
    with init_empty_weights(include_buffers=False):
        return clase(*a, **k)


def tronco_video(ruta, disp, calculo):
    """El modelo que anima. Su forma se deduce del propio archivo."""
    import torch
    from diffusers import WanTransformer3DModel
    from diffusers.loaders.single_file_utils import convert_wan_transformer_to_diffusers
    crudo = tensores_gguf(ruta)
    crudo = {k.removeprefix('model.diffusion_model.'): v for k, v in crudo.items()}
    ancho, entra = crudo['patch_embedding.weight'].reshape(-1, *crudo['patch_embedding.weight'].shape[-4:]).shape[:2]
    capas = 1 + max(int(k.split('.')[1]) for k in crudo if k.startswith('blocks.'))
    talla = lambda k: getattr(crudo[k], 'quant_shape', crudo[k].shape)
    cabeza = int(os.environ.get('TALLER_CABEZA', 128))
    m = vacio(WanTransformer3DModel, patch_size=(1, 2, 2), num_attention_heads=ancho // cabeza, attention_head_dim=cabeza, in_channels=entra, out_channels=talla('head.head.weight')[0] // 4,
              text_dim=talla('text_embedding.0.weight')[1], freq_dim=talla('time_embedding.0.weight')[1], ffn_dim=talla('blocks.0.ffn.0.weight')[0], num_layers=capas, cross_attn_norm=True, qk_norm='rms_norm_across_heads', eps=1e-6)
    return volcar(m, convert_wan_transformer_to_diffusers(crudo), disp, calculo, fp32=m._keep_in_fp32_modules or ())


CAPAS_VIDEO = [(r'\.self_attn\.([qkv])$', r'.attn1.to_\1'), (r'\.self_attn\.o$', '.attn1.to_out.0'), (r'\.cross_attn\.([qkv])$', r'.attn2.to_\1'), (r'\.cross_attn\.o$', '.attn2.to_out.0'), (r'\.ffn\.0$', '.ffn.net.0.proj'), (r'\.ffn\.2$', '.ffn.net.2'),
               (r'\.self_attn\.norm_', '.attn1.norm_'), (r'\.cross_attn\.norm_', '.attn2.norm_'), (r'\.norm3$', '.norm2'), (r'^text_embedding\.0$', 'condition_embedder.text_embedder.linear_1'), (r'^text_embedding\.2$', 'condition_embedder.text_embedder.linear_2'),
               (r'^time_embedding\.0$', 'condition_embedder.time_embedder.linear_1'), (r'^time_embedding\.2$', 'condition_embedder.time_embedder.linear_2'), (r'^time_projection\.1$', 'condition_embedder.time_proj'), (r'^head\.head$', 'proj_out'), (r'^head$', '')]
CAPAS_DIBUJO = [(r'^single_blocks\.(\d+)\.linear1$', r'single_transformer_blocks.\1.attn.to_qkv_mlp_proj'), (r'^single_blocks\.(\d+)\.linear2$', r'single_transformer_blocks.\1.attn.to_out'), (r'^double_blocks\.', 'transformer_blocks.'),
                (r'^(.+)\.img_attn\.qkv$', r'\1.attn.to_q|\1.attn.to_k|\1.attn.to_v'), (r'^(.+)\.txt_attn\.qkv$', r'\1.attn.add_q_proj|\1.attn.add_k_proj|\1.attn.add_v_proj'), (r'\.img_attn\.proj$', '.attn.to_out.0'), (r'\.txt_attn\.proj$', '.attn.to_add_out'),
                (r'\.img_mlp\.0$', '.ff.linear_in'), (r'\.img_mlp\.2$', '.ff.linear_out'), (r'\.txt_mlp\.0$', '.ff_context.linear_in'), (r'\.txt_mlp\.2$', '.ff_context.linear_out')]


def ajustar(modelo, ruta, cambios, disp, calculo, peso=1.0):
    """Mete un ajuste (LoRA) dentro de cada capa. Los pesos comprimidos no se tocan: el cambio se suma al abrirlos, antes de
    redondear; sumado después, en 16 bits se perdía una parte. `cambios` traduce los nombres; una barra reparte una capa original
    entre varias de la biblioteca. Además de las parejas de matrices, entiende los cambios directos (diff, diff_b y diff_m)."""
    import torch
    from torch import nn
    from diffusers.quantizers.gguf.utils import GGUFParameter, dequantize_gguf_tensor
    from safetensors import safe_open
    puestas = 0

    def cambiar(mod, hoja, cambio):
        p = getattr(mod, hoja)
        p, clase = (dequantize_gguf_tensor(p), torch.float32) if isinstance(p, GGUFParameter) else (p, p.dtype)
        mod._parameters[hoja] = nn.Parameter((p.float() + cambio.to(p.device).float().reshape(p.shape)).to(clase), requires_grad=False)

    with safe_open(str(ruta), 'pt') as f:
        claves = set(f.keys())
        for k in sorted(claves):
            m = re.fullmatch(r'(.+)\.(lora_down\.weight|lora_A\.weight|diff|diff_b|diff_m)', k)
            if not m or re.search(r'\bimg_emb\.|cross_attn\.\w+_img\.', k):  # lo segundo son piezas de una versión anterior, que este modelo no tiene
                continue
            raiz, clase = m[1], m[2]
            donde = re.sub(r'^(diffusion_model|transformer)\.', '', raiz)
            for de, a in cambios:
                donde = re.sub(de, a, donde)
            t, destinos = f.get_tensor(k), donde.split('|')
            try:
                capas = [modelo.get_submodule(d) for d in destinos]
                if clase.startswith('diff'):
                    cambiar(capas[0], {'diff': 'weight', 'diff_b': 'bias', 'diff_m': 'scale_shift_table'}[clase], t * peso)
                    puestas += 1
                    continue
            except AttributeError:
                raise Aviso(f'El ajuste no encaja con el modelo: no conozco {donde}.') from None
            arriba = f.get_tensor(f"{raiz}.{'lora_up' if clase.startswith('lora_down') else 'lora_B'}.weight")
            fuerza = peso * (float(f.get_tensor(f'{raiz}.alpha')) / t.shape[0] if f'{raiz}.alpha' in claves else 1.0)
            ligero = torch.float16 if t.dtype == torch.float32 and calculo != torch.float32 else t.dtype  # a mitad de memoria en la tarjeta
            t, arriba = t.to(disp, ligero), arriba.to(disp, ligero)
            for capa, trozo in zip(capas, arriba.chunk(len(capas))):
                if isinstance(capa.weight, GGUFParameter):
                    capa.ajustes = [*getattr(capa, 'ajustes', []), (t, trozo, fuerza)]
                    capa.forward = con_ajustes(capa, calculo)
                else:
                    cambiar(capa, 'weight', trozo.float() @ t.float() * fuerza)
                puestas += 1
    if not puestas:
        raise Aviso('El ajuste llegó vacío.')
    return modelo


def peso_de(capa, calculo):
    """El peso de una capa listo para multiplicar: abierto si viene comprimido y con sus ajustes sumados."""
    from diffusers.quantizers.gguf.utils import GGUFParameter, dequantize_gguf_tensor
    w = capa.weight
    if isinstance(w, GGUFParameter):
        w = dequantize_gguf_tensor(w)
        if ajustes := getattr(capa, 'ajustes', None):
            w = w.float()
            for abajo, arriba, fuerza in ajustes:
                w.addmm_(arriba.float(), abajo.float(), alpha=fuerza)
    return w.to(calculo), None if capa.bias is None else capa.bias.to(calculo)


def con_ajustes(capa, calculo):
    """La cuenta de una capa comprimida con sus ajustes sumados al peso."""
    from torch.nn import functional as F
    return lambda x: F.linear(x.to(calculo), *peso_de(capa, calculo))


def tronco_dibujo(ruta, base, disp, calculo):
    from diffusers import Flux2Transformer2DModel
    from diffusers.loaders.single_file_utils import convert_flux2_transformer_checkpoint_to_diffusers
    c = Flux2Transformer2DModel.load_config(base, subfolder='transformer')
    m = vacio(Flux2Transformer2DModel.from_config, c)
    crudo = {k.removeprefix('model.diffusion_model.'): v for k, v in tensores_gguf(ruta).items()}
    return volcar(m, convert_flux2_transformer_checkpoint_to_diffusers(crudo), disp, calculo, fp32=m._keep_in_fp32_modules or (), opcionales=r'guidance_embedder')


def lector_t5(ruta, base, disp):
    """El lector de órdenes del modelo de video (umT5)."""
    import torch
    from transformers import AutoConfig, UMT5EncoderModel
    c = AutoConfig.from_pretrained(base, subfolder='text_encoder')
    m = vacio(UMT5EncoderModel, c)
    cambios = [(r'^token_embd', 'shared'), (r'^enc\.output_norm', 'encoder.final_layer_norm'), (r'^enc\.blk\.(\d+)\.attn_rel_b', r'encoder.block.\1.layer.0.SelfAttention.relative_attention_bias'),
               (r'^enc\.blk\.(\d+)\.attn_norm', r'encoder.block.\1.layer.0.layer_norm'), (r'^enc\.blk\.(\d+)\.attn_([qkvo])\.', r'encoder.block.\1.layer.0.SelfAttention.\2.'),
               (r'^enc\.blk\.(\d+)\.ffn_gate', r'encoder.block.\1.layer.1.DenseReluDense.wi_0'), (r'^enc\.blk\.(\d+)\.ffn_up', r'encoder.block.\1.layer.1.DenseReluDense.wi_1'),
               (r'^enc\.blk\.(\d+)\.ffn_down', r'encoder.block.\1.layer.1.DenseReluDense.wo'), (r'^enc\.blk\.(\d+)\.ffn_norm', r'encoder.block.\1.layer.1.layer_norm')]
    volcar(m, renombrar(tensores_gguf(ruta), cambios), disp, torch.float32, opcionales=r'encoder\.embed_tokens')
    m.encoder.embed_tokens = m.shared
    for b in m.encoder.block:
        b.layer[1].DenseReluDense.wo = Tapada(b.layer[1].DenseReluDense.wo)
    return m


def Tapada(capa):
    """La biblioteca mira el tipo de este peso para convertir lo que entra, y uno comprimido la confunde: se le esconde."""
    from torch import nn
    m = nn.Module()
    m.weight, m.capa, m.forward = None, capa, capa.forward
    return m


def lector_qwen(ruta, base, disp):
    """El lector de órdenes del modelo de dibujo (Qwen3)."""
    import torch
    from transformers import AutoConfig, Qwen3Model
    c = AutoConfig.from_pretrained(base, subfolder='text_encoder')
    m = vacio(Qwen3Model, c)
    pieza = {'attn_q': 'self_attn.q_proj', 'attn_k': 'self_attn.k_proj', 'attn_v': 'self_attn.v_proj', 'attn_output': 'self_attn.o_proj', 'attn_q_norm': 'self_attn.q_norm', 'attn_k_norm': 'self_attn.k_norm',
             'attn_norm': 'input_layernorm', 'ffn_norm': 'post_attention_layernorm', 'ffn_gate': 'mlp.gate_proj', 'ffn_up': 'mlp.up_proj', 'ffn_down': 'mlp.down_proj'}
    cambios = [(r'^token_embd', 'embed_tokens'), (r'^output_norm', 'norm'), *((rf'^blk\.(\d+)\.{a}\.', rf'layers.\1.{b}.') for a, b in pieza.items())]
    return volcar(m, renombrar(tensores_gguf(ruta), cambios), disp, torch.float32)


def renombrar(pesos, cambios):
    r = {}
    for k, v in pesos.items():
        for de, a in cambios:
            k, n = re.subn(de, a, k)
            if n:
                break
        r[k] = v
    return r


# ---------- tarjeta ----------
def tarjeta():
    """Dónde y con qué precisión calcular. La T4 gratuita trabaja mejor a media precisión clásica."""
    import torch
    if not torch.cuda.is_available():
        if os.environ.get('TALLER_SIN_TARJETA'):
            torch.set_num_threads(max(1, os.cpu_count() or 1))
            return 'cpu', torch.float32, 0
        raise Aviso('No hay tarjeta gráfica. En Colab: menú Entorno de ejecución, Cambiar tipo de entorno, T4 GPU. En Kaggle: Settings, Accelerator, GPU T4 x2.')
    return 'cuda', torch.bfloat16 if torch.cuda.get_device_capability()[0] >= 8 else torch.float16, torch.cuda.get_device_properties(0).total_memory / 2**30


def soltar():
    import torch
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
        torch.cuda.ipc_collect()


def imagen(ruta, medida=None):
    """Abre una imagen y, si se pide, la ajusta llenando el cuadro."""
    from PIL import Image, ImageOps
    im = Image.open(ruta).convert('RGB')
    return ImageOps.fit(im, tuple(medida), Image.LANCZOS) if medida else im


# ---------- dibujar ----------
def estilo_dibujo(c):
    """El archivo del ajuste anime. Si un día deja de estar en internet, se dibuja sin él antes que no dibujar."""
    if not c.get('estilo'):
        return None
    try:
        return elegir(c['estilo']['archivo'])
    except Aviso:
        di(e='aviso', t='No encuentro el ajuste de estilo anime. Los dibujos saldrán con un acabado más sencillo.')
        return None


def referencia(ruta, cara, lado):
    """La ficha que copia el dibujante. En los planos de cara o de ojos, solo la cabeza grande de la derecha:
    con la ficha entera delante, encima de los ojos aparece el cuerpo."""
    r = imagen(ruta)
    if cara and r.width > r.height * 1.4:
        r = r.crop((round(r.width * 0.67), 0, r.width, r.height))
    k = min(1, math.sqrt(lado / (r.width * r.height)))
    return r.resize((max(64, round(r.width * k / 16) * 16), max(64, round(r.height * k / 16) * 16)))


def etapa_dibujos(o):
    """Primero las fichas de los personajes; después, un dibujo por plano que las copia."""
    import torch
    from diffusers import AutoencoderKLFlux2, FlowMatchEulerDiscreteScheduler, Flux2KleinPipeline
    from transformers import AutoTokenizer
    for f in o.fichas_pendientes():
        if f['trae'] and (a := o.traido(f"ficha-{f['l']}")):
            guardar(o.ficha(f['l']), lambda t, a=a: imagen(a).save(t, 'WEBP', quality=95))
    for x in o.dibujos_pendientes():
        if x['trae'] and (a := o.traido(f"{x['n']:02d}")):
            guardar(o.dibujo(x['n']), lambda t, a=a: imagen(a).save(t, 'WEBP', quality=95))
    fichas, planos = o.fichas_pendientes(), [x for x in o.dibujos_pendientes() if x['img']]
    total = len(fichas) + len(planos)
    if not total:
        return
    c, (disp, tipo, _) = catalogo()['dibujo'], tarjeta()
    di(e='paso', t='Preparando al dibujante')
    ruta_texto, ruta_tronco, estilo = elegir(c['texto']), elegir(c['tronco']), estilo_dibujo(c)
    tok = AutoTokenizer.from_pretrained(c['base'], subfolder='tokenizer')
    lector = lector_qwen(ruta_texto, c['base'], disp)
    antes = c['estilo']['antes'] if estilo else ''
    ordenes = {('f', f['l']): antes + f['en'] for f in fichas} | {('p', x['n']): antes + x['img'] for x in planos}
    largo = 512
    with torch.inference_mode():
        textos = {k: Flux2KleinPipeline._get_qwen3_prompt_embeds(lector, tok, t, dtype=torch.float32, max_sequence_length=largo, hidden_states_layers=tuple(c.get('capas', (9, 18, 27)))).to('cpu') for k, t in ordenes.items()}
        textos = {k: q if torch.isfinite(q := t.to(tipo)).all() else t for k, t in textos.items()}
    del lector
    soltar()
    vae = AutoencoderKLFlux2.from_pretrained(c['base'], subfolder='vae', torch_dtype=torch.float32).to(disp)

    def preparar(calculo):
        tronco = tronco_dibujo(ruta_tronco, c['base'], disp, calculo)
        if estilo:
            ajustar(tronco, estilo, CAPAS_DIBUJO, disp, calculo, c['estilo']['peso'])
        t = Flux2KleinPipeline(scheduler=FlowMatchEulerDiscreteScheduler.from_pretrained(c['base'], subfolder='scheduler'), vae=vae, text_encoder=None, tokenizer=None, transformer=tronco, is_distilled=True)
        t.set_progress_bar_config(disable=True)
        return t

    calculo, tubo = tipo, preparar(tipo)
    w, h = o.formato['dibujo']

    def dibujar(clave, semilla, refs, w=w, h=h):
        nonlocal calculo, tubo
        while True:
            with torch.inference_mode():
                z = tubo(prompt_embeds=textos[clave].to(disp, calculo), image=refs or None, width=w, height=h, num_inference_steps=c['pasos'], guidance_scale=1.0, generator=torch.Generator('cpu').manual_seed(semilla), output_type='latent').images
                px = vae.decode(z.to(disp, torch.float32), return_dict=False)[0]
            if torch.isfinite(px).all():
                return tubo.image_processor.postprocess(px, output_type='pil')[0]
            if calculo == torch.float32:
                raise Aviso('El dibujo salió vacío. Vuelve a ejecutar el cuaderno.')
            # A media precisión algún número se salió de la escala: este dibujo y los que siguen van con la completa.
            di(e='paso', t='Repitiendo un dibujo con más precisión')
            tubo, z, px = None, None, None
            soltar()
            calculo = torch.float32
            tubo = preparar(calculo)

    hechos = 0
    for f in fichas:
        t0 = time.time()
        im = dibujar(('f', f['l']), f['s'], None, *o.apaisada)
        guardar(o.ficha(f['l']), lambda t: im.save(t, 'WEBP', quality=95))
        hechos += 1
        di(e='pieza', tipo='ficha', archivo=str(o.ficha(f['l'])), t=f"Ficha del luchador {f['l']}", k=hechos / total, seg=time.time() - t0)
    lado = 1024 * 576 if w * h > 1024 * 576 else w * h
    for x in planos:
        t0 = time.time()
        refs = []
        for l in x['ref']:
            if l in o.h_ficha and o.ficha(l).exists():
                refs.append(referencia(o.ficha(l), x['cara'], lado))
        im = dibujar(('p', x['n']), x['s'], refs)
        guardar(o.dibujo(x['n']), lambda t: im.save(t, 'WEBP', quality=95))
        hechos += 1
        di(e='pieza', tipo='dibujo', archivo=str(o.dibujo(x['n'])), t=f"Dibujo del plano {x['n']}", k=hechos / total, seg=time.time() - t0)


# ---------- animar ----------
def limpiar(t):
    try:
        import ftfy
        t = ftfy.fix_text(t)
    except ImportError:
        pass
    return re.sub(r'\s+', ' ', html.unescape(html.unescape(t))).strip()


def orden_de(x, r):
    """La orden de movimiento de un plano, con las notas que espera el animador elegido."""
    return limpiar(f"{r.get('antes', '')}{x['vid']}{r.get('despues', '').replace('{fuerza}', '4.0' if x['fps'] >= 24 else '3.0')}")


def etapa_textos(o):
    """Lee todas las órdenes de movimiento de una vez, para cargar ese modelo solo una vez."""
    import torch
    from transformers import AutoTokenizer
    c = catalogo()
    faltan, pend = {}, o.clips_pendientes()
    r = receta(o.p['motor'], o.paso) if pend else {}
    for x in pend:
        t = orden_de(x, r)
        a = o.paso / f'texto-{huella(t)}.pt'
        if not a.exists():
            faltan[a] = t
    if not faltan:
        return
    di(e='paso', t='Leyendo las órdenes de movimiento')
    disp, _, _ = tarjeta()
    tok = AutoTokenizer.from_pretrained(c['video']['base'], subfolder='tokenizer')
    lector = lector_t5(elegir(c['video']['texto']), c['video']['base'], disp)
    with torch.inference_mode():
        for a, t in faltan.items():
            q = tok([t], max_length=512, truncation=True, return_attention_mask=True, return_tensors='pt')
            s = lector(q.input_ids.to(disp), q.attention_mask.to(disp)).last_hidden_state[0]
            guardar(a, lambda f: torch.save(s.to('cpu', torch.float16 if disp == 'cuda' else torch.float32).clone(), f))
    del lector
    soltar()


def horario(receta, calidad='normal'):
    """Cuánto ruido queda en cada paso, de 1 a 0."""
    if c := receta.get('cortes'):
        return [float(v) for v in c.get(calidad, c['normal'])]
    pasos, desplazo = receta['pasos'], receta['desplazo']
    s = [1 - i / pasos for i in range(pasos + 1)]
    return [desplazo * v / (1 + (desplazo - 1) * v) for v in s]


def ahorrar(modelo, trozo=4096):
    """Cambia la cuenta de cada bloque del animador por la misma hecha a trozos y sobre la marcha. Da el mismo resultado con menos de
    la mitad de memoria: así caben en la tarjeta gratuita los planos largos y la calidad alta."""
    for b in modelo.blocks:
        b.forward = a_trozos(b, trozo)


def a_trozos(b, trozo):
    import torch
    from torch.nn import functional as F
    propia, cruzada = b.attn1, b.attn2
    mirar = lambda q, k, v: F.scaled_dot_product_attention(q, k, v).transpose(1, 2).flatten(2)
    cabezas = lambda x, a: x.unflatten(2, (a.heads, -1)).transpose(1, 2)

    def pasa(h, texto, tiempo, giro):
        partes = [slice(i, i + trozo) for i in range(0, h.shape[1], trozo)]
        mueve, escala, cuanto, mueve2, escala2, cuanto2 = (b.scale_shift_table + tiempo.float()).chunk(6, dim=1)

        def normal(q, norma):
            for s in partes:
                q[:, s] = norma(q[:, s])
            return q

        def girar(q, norma):
            """La norma y la vuelta que dice en qué sitio y momento está cada trozo."""
            for s in partes:
                t = norma(q[:, s]).unflatten(2, (propia.heads, -1))
                a, d = t[..., 0::2], t[..., 1::2]
                co, se = giro[0][:, s, :, 0::2], giro[1][:, s, :, 1::2]
                q[:, s] = torch.stack([a * co - d * se, a * se + d * co], -1).flatten(3).flatten(2).type_as(q)
            return q

        # 1. Cada punto mira a todos los demás, en el espacio y en el tiempo.
        x = torch.empty_like(h)
        for s in partes:
            x[:, s] = (b.norm1(h[:, s].float()) * (1 + escala) + mueve).type_as(h)
        q, k, v = girar(propia.to_q(x), propia.norm_q), girar(propia.to_k(x), propia.norm_k), propia.to_v(x)
        del x
        r = mirar(cabezas(q, propia), cabezas(k, propia), cabezas(v, propia))
        del q, k, v
        r = propia.to_out[0](r)
        for s in partes:
            h[:, s] = (h[:, s].float() + r[:, s] * cuanto).type_as(h)
        del r
        # 2. Lee la orden.
        x = torch.empty_like(h)
        for s in partes:
            x[:, s] = b.norm2(h[:, s].float()).type_as(h)
        q = normal(cruzada.to_q(x), cruzada.norm_q)
        del x
        r = mirar(cabezas(q, cruzada), cabezas(cruzada.norm_k(cruzada.to_k(texto)), cruzada), cabezas(cruzada.to_v(texto), cruzada))
        del q
        h += cruzada.to_out[0](r)
        del r
        # 3. Piensa cada punto por su cuenta. Los pesos se abren una vez para todos los trozos.
        sube, baja = (peso_de(c, h.dtype) for c in (b.ffn.net[0].proj, b.ffn.net[2]))
        for s in partes:
            t = h[:, s].float()
            y = F.linear(F.gelu(F.linear((b.norm3(t) * (1 + escala2) + mueve2).type_as(h), *sube), approximate='tanh'), *baja)
            h[:, s] = (t + y.float() * cuanto2).type_as(h)
        return h
    return pasa


class Animador:
    """Convierte cada dibujo en un clip. El modelo viene en dos mitades y en la tarjeta gratuita solo
    cabe una, así que trabaja por tandas: todos los planos de la tanda por una mitad y luego por la otra."""

    def __init__(self, o):
        import torch
        from diffusers import AutoencoderKLWan
        self.o, self.c, self.m = o, catalogo(), None
        self.disp, self.tipo, self.gigas = tarjeta()
        self.receta = receta(o.p['motor'], o.paso)
        self.medida = tuple(o.formato[o.p['calidad']])
        self.s = horario(self.receta, o.p['calidad'])
        self.corte = next((i for i, v in enumerate(self.s) if v < FRONTERA), len(self.s) - 1)
        self.vae = AutoencoderKLWan.from_pretrained(self.c['video']['base'], subfolder='vae', torch_dtype=torch.float16 if self.disp == 'cuda' else torch.float32).to(self.disp).eval()
        v = lambda q: torch.tensor(q, dtype=torch.float32, device=self.disp).view(1, -1, 1, 1, 1)
        self.media, self.desvio = v(self.vae.config.latents_mean), v(self.vae.config.latents_std)
        self.lupa = Lupa(self.c['lupa'], self.disp)
        self.cargado, self.guardados = '', {}

    def mitad(self, cual):
        if self.cargado == cual:
            return self.m
        if cual in self.guardados:
            self.m = self.guardados[cual]
        else:
            if self.gigas < 30:  # en la tarjeta gratuita solo cabe una
                self.despejar()
            di(e='paso', t='Cargando al animador' + (' (1 de 2)' if cual == 'alto' else ' (2 de 2)'))
            self.m = tronco_video(elegir(self.receta[cual]), self.disp, self.tipo)
            if prisa := (self.receta.get('prisa') or {}).get(cual):
                ajustar(self.m, elegir(prisa), CAPAS_VIDEO, self.disp, self.tipo)
            ahorrar(self.m)
            self.guardados[cual] = self.m
        self.cargado = cual
        return self.m

    def con_todo(self, cual):
        """Vuelve a cargar esa mitad para que calcule con la precisión completa."""
        import torch
        self.tipo = torch.float32
        self.despejar()
        self.mitad(cual)

    def despejar(self):
        """Saca al animador de la tarjeta."""
        self.m, self.cargado = None, ''
        self.guardados.clear()
        soltar()

    def con_vae(self, fn):
        """Pasa de imagen a cuentas o al revés. Si a media precisión algo se desborda, repite solo eso con la completa."""
        import torch
        medio, r = self.vae.dtype, fn(self.vae.dtype)
        if medio == torch.float32 or torch.isfinite(r).all():
            return r
        self.vae.to(torch.float32)
        try:
            return fn(torch.float32)
        finally:
            self.vae.to(medio)

    def condicion(self, x):
        """El dibujo, como primer fotograma fijo, y una marca que dice que los demás están por hacer."""
        import numpy as np, torch
        w, h = self.medida
        px = torch.from_numpy(np.asarray(imagen(self.o.dibujo(x['n']), self.medida)).copy()).permute(2, 0, 1).float()[None, :, None] / 127.5 - 1
        video = torch.cat([px, torch.zeros(1, 3, x['f'] - 1, h, w)], 2)
        z = (self.con_vae(lambda t: self.vae.encode(video.to(self.disp, t)).latent_dist.mode().float()) - self.media) / self.desvio
        marca = torch.zeros(1, 4, *z.shape[2:], device=self.disp)
        marca[:, :, 0] = 1
        return torch.cat([marca, z], 1)

    def pasos(self, x, z, cond, desde, hasta, avisar):
        import torch
        m, texto = self.m, torch.load(self.o.paso / f'texto-{huella(orden_de(x, self.receta))}.pt', weights_only=True).to(self.disp, self.tipo)
        texto = torch.nn.functional.pad(texto, (0, 0, 0, 512 - texto.shape[0]))[None]
        for i in range(desde, hasta):
            v = m(hidden_states=torch.cat([z, cond], 1).to(self.tipo), timestep=torch.tensor([self.s[i] * 1000], device=self.disp), encoder_hidden_states=texto, return_dict=False)[0].float()
            z = z + (self.s[i + 1] - self.s[i]) * v
            avisar()
        return z

    def con_red(self, fn):
        """Si falta memoria, afloja y repite una vez."""
        import torch
        try:
            return fn()
        except torch.cuda.OutOfMemoryError:
            pass
        soltar()
        self.vae.enable_tiling()
        return fn()

    def cada(self, planos, avance, fn):
        """Hace algo con cada plano. El que no cabe en la tarjeta se queda con su dibujo y no para a los demás."""
        import torch
        for x in list(planos):
            try:
                fn(x)
            except torch.cuda.OutOfMemoryError:
                planos.remove(x)
                avance.fuera(x)
                di(e='aviso', t=f"El plano {x['n']} no cabe en la tarjeta y se queda con su dibujo. Hazlo más corto o baja la calidad.")
            soltar()

    def tanda(self, planos, avance):
        import torch
        planos, conds, latentes = list(planos), {}, {}

        def preparar(x):
            conds[x['n']] = self.con_red(lambda: self.condicion(x)).cpu()

        def mover(x, cual, desde, hasta):
            n, (w, h) = x['n'], self.medida
            ruido = torch.randn((1, 16, (x['f'] - 1) // 4 + 1, h // 8, w // 8), generator=torch.Generator('cpu').manual_seed(x['sv'])) if cual == 'alto' else latentes[n]

            def una():
                avance.plano(x, cual, desde)
                return self.pasos(x, ruido.to(self.disp), conds[n].to(self.disp), desde, hasta, avance.paso).cpu()
            r = self.con_red(una)
            if not torch.isfinite(r).all() and self.tipo != torch.float32:
                # A media precisión algún número se salió de la escala: este plano y los que siguen van con la completa.
                di(e='paso', t='Repitiendo un plano con más precisión')
                self.con_todo(cual)
                r = self.con_red(una)
            latentes[n] = r

        def terminar(x):
            t0, z = time.time(), latentes[x['n']].to(self.disp)
            px = self.con_red(lambda: self.con_vae(lambda t: self.vae.decode((z * self.desvio + self.media).to(t), return_dict=False)[0].cpu().float()))
            if not torch.isfinite(px).all():
                di(e='aviso', t=f"El plano {x['n']} salió vacío y se queda con su dibujo.")
                return
            self.escribir(x, igualar(px[0].clamp(-1, 1) / 2 + 0.5, imagen(self.o.dibujo(x['n']), self.medida)))
            avance.clip(x, self.o.clip(x['n']), time.time() - t0)

        with torch.inference_mode():
            self.cada(planos, avance, preparar)
            for cual, desde, hasta in (('alto', 0, self.corte), ('bajo', self.corte, len(self.s) - 1)):
                if desde < hasta and planos:
                    self.mitad(cual)
                    self.cada(planos, avance, lambda x: mover(x, cual, desde, hasta))
            if self.gigas < 30:
                self.despejar()  # la tanda siguiente empieza por la otra mitad: mientras, todo el sitio es para pasar a imagen
            self.cada(planos, avance, terminar)

    def escribir(self, x, px):
        """Agranda los fotogramas y los guarda en MP4, con cortes frecuentes para que la app salte a cualquiera."""
        import torch
        px = px.permute(1, 0, 2, 3)
        trozos = [(self.lupa(px[i:i + 4]).clamp(0, 1) * 255).round().to(torch.uint8).permute(0, 2, 3, 1).cpu() for i in range(0, len(px), 4)]
        todo = torch.cat(trozos).contiguous().numpy()
        guardar(self.o.clip(x['n']), lambda t: a_mp4(t, todo, x['fps']))


def igualar(px, dibujo):
    """Corrige el pequeño cambio de color que mete el animador, midiendo el primer fotograma contra el dibujo."""
    import numpy as np, torch
    d = torch.from_numpy(np.asarray(dibujo).copy()).to(px.device).permute(2, 0, 1).float() / 255
    a, b = px[:, 0].flatten(1), d.flatten(1)
    gana = (b.std(1) / a.std(1).clamp(min=1e-3)).clamp(0.85, 1.18)
    return ((px - a.mean(1)[:, None, None, None]) * gana[:, None, None, None] + (a.mean(1) + (b.mean(1) - a.mean(1)).clamp(-0.08, 0.08))[:, None, None, None]).clamp(0, 1)


def ffmpeg():
    if os.environ.get('TALLER_FFMPEG'):
        return os.environ['TALLER_FFMPEG']
    if shutil.which('ffmpeg'):
        return 'ffmpeg'
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def a_mp4(ruta, cuadros, fps):
    n, h, w, _ = cuadros.shape
    r = subprocess.run([ffmpeg(), '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p',
                        '-g', '6', '-bf', '0', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', '-f', 'mp4', str(ruta)], input=cuadros.tobytes(), capture_output=True)
    if r.returncode:
        raise Aviso(f'No pude guardar un clip: {r.stderr.decode(errors="replace")[-300:]}')


class Lupa:
    """Real-ESRGAN para video de anime: duplica el tamaño y deja la línea limpia. Si no se puede bajar, se sigue sin ella."""

    def __init__(self, origen, disp):
        import torch
        from torch import nn
        self.red, self.disp = None, disp
        if not origen:
            return
        try:
            a = Path(origen) if Path(origen).is_file() else Path(torch.hub.get_dir()) / 'taller' / Path(origen).name
            if not a.exists():
                a.parent.mkdir(parents=True, exist_ok=True)
                torch.hub.download_url_to_file(origen, str(a), progress=False)
            pesos = torch.load(a, map_location='cpu', weights_only=True)
            pesos = pesos.get('params_ema') or pesos.get('params') or pesos
            capas = [nn.Conv2d(3, 64, 3, 1, 1), nn.PReLU(64)]
            for _ in range(sum(1 for k, v in pesos.items() if k.endswith('.weight') and v.ndim == 4) - 2):
                capas += [nn.Conv2d(64, 64, 3, 1, 1), nn.PReLU(64)]
            capas += [nn.Conv2d(64, 48, 3, 1, 1)]
            red = nn.Module()
            red.body = nn.ModuleList(capas)
            red.load_state_dict(pesos)
            self.red = red.to(disp, torch.float16 if disp == 'cuda' else torch.float32).eval()
        except Exception as e:
            print(f'Sigo sin agrandar los clips: {type(e).__name__}: {e}', flush=True)

    def __call__(self, x):
        import torch
        from torch.nn import functional as F
        if self.red is None:
            return x
        y = x.to(self.disp, next(self.red.parameters()).dtype)
        z = y
        for capa in self.red.body:
            z = capa(z)
        z = F.pixel_shuffle(z, 4) + F.interpolate(y, scale_factor=4, mode='nearest')
        return F.interpolate(z.float(), scale_factor=0.5, mode='area')


class Avance:
    """Cuenta los pasos hechos y calcula lo que falta, según lo que tarda de verdad esta tarjeta."""

    def __init__(self, planos, pasos):
        self.peso, self.pasos = {x['n']: x['f'] for x in planos}, pasos
        self.dados, self.n, self.t = dict.fromkeys(self.peso, 0), None, time.time()

    def k(self):
        return min(1.0, sum(self.dados[n] * f for n, f in self.peso.items()) / (sum(self.peso.values()) * self.pasos or 1))

    def plano(self, x, cual, desde):
        """Empieza un plano, o lo repite: se cuenta desde el paso en que está."""
        self.n, self.dados[x['n']] = x['n'], desde
        self.nombre = f"Animando el plano {x['n']}" + (': el movimiento' if cual == 'alto' else ': los detalles')
        di(e='avance', t=self.nombre, k=self.k())

    def paso(self):
        self.dados[self.n] += 1
        k = self.k()
        di(e='avance', t=self.nombre, k=k, quedan=(time.time() - self.t) * (1 - k) / k)

    def fuera(self, x):
        self.peso.pop(x['n'], None)

    def clip(self, x, archivo, seg):
        di(e='pieza', tipo='clip', archivo=str(archivo), t=f"Clip del plano {x['n']}", k=self.k(), seg=seg)


def etapa_clips(o, parte=(0, 1), tanda=6):
    """Anima lo que falte. Con dos tarjetas, cada una lleva la mitad de los planos."""
    pend = [x for i, x in enumerate(x for x in o.p['planos'] if x['f']) if i % parte[1] == parte[0]]
    pend = [x for x in pend if x in o.clips_pendientes() and o.dibujo(x['n']).exists()]
    if not pend:
        return
    a = Animador(o)
    if a.gigas >= 30:
        tanda = len(pend)
    avance = Avance(pend, len(a.s) - 1)
    for i in range(0, len(pend), tanda):
        a.tanda(pend[i:i + tanda], avance)


# ---------- paquete ----------
def golpe_en(ps):
    """Segundo en que pega un clip, o None si ningún momento destaca. `ps`: (segundo, cambio, luz) por fotograma.
    La misma cuenta está en src/montaje/compas.ts; una prueba compara las dos."""
    if len(ps) < 8:
        return None
    normal = max(.004, sorted(c for _, c, _ in ps[1:])[(len(ps) - 1) // 2])
    dur, mejor, nota = ps[-1][0] + ps[1][0] - ps[0][0], None, 0
    for i in range(2, len(ps) - 1):
        s, cambio, luz = ps[i]
        k, fuerza, destello = s / dur, cambio / normal, max(0, luz - min(ps[i - 1][2], ps[i - 2][2]))
        if k < .15 or k > .88 or ((fuerza < 2.2 or cambio < .012) and destello < .14):
            continue
        n = (min(fuerza, 12) + destello * 20) * (1 - .4 * abs(k - .45))
        if n > nota:
            nota, mejor = n, s
    return mejor


_golpes = {}


def golpe_de(ruta, fps):
    """Busca el golpe en el clip ya guardado, para que la app ponga ahí el sonido y la tinta de impacto."""
    import numpy as np
    if ruta.name not in _golpes:
        r = subprocess.run([ffmpeg(), '-loglevel', 'error', '-i', str(ruta), '-vf', 'scale=48:28,format=gray', '-f', 'rawvideo', '-'], capture_output=True)
        y = np.frombuffer(r.stdout, np.uint8)
        y = y[:len(y) // 1344 * 1344].reshape(-1, 1344).astype(np.float32) / 255
        cambio = [0.] + np.abs(np.diff(y, axis=0)).mean(1).tolist()
        _golpes[ruta.name] = golpe_en([(i / fps, c, l) for i, (c, l) in enumerate(zip(cambio, y.mean(1).tolist()))])
    return _golpes[ruta.name]


def empaquetar(o, destino):
    """El ZIP que abre la app. Vale también a medias: lleva lo que haya y dice lo que falta."""
    m = {'v': VERSION, 'taller': True, 'id': o.p['id'], 'titulo': o.p['titulo'], 'formato': o.p['formato'], 'motor': o.p['motor'], 'piezas': [], 'faltan': []}
    dentro = []

    def meter(archivo, nombre, **datos):
        if archivo.exists():
            dentro.append((archivo, nombre))
            m['piezas'].append({**datos, 'archivo': nombre})
        else:
            m['faltan'].append(datos)

    for f in o.p['fichas']:
        meter(o.ficha(f['l']), f"fichas/{f['l']}.webp", tipo='ficha', l=f['l'], s=f['s'], h=o.h_ficha[f['l']], trae=f['trae'])
    for x in o.p['planos']:
        meter(o.dibujo(x['n']), f"dibujos/{x['n']:02d}.webp", tipo='dibujo', n=x['n'], id=x['id'], s=x['s'], h=o.h_dibujo[x['n']], trae=x['trae'])
        if x['f'] and not o.p['solo']:
            meter(o.clip(x['n']), f"clips/{x['n']:02d}.mp4", tipo='clip', n=x['n'], id=x['id'], s=x['sv'], h=o.h_clip[x['n']], fps=x['fps'], f=x['f'],
                  golpe=golpe_de(o.clip(x['n']), x['fps']) if o.clip(x['n']).exists() else None)

    def escribir(t):
        with zipfile.ZipFile(t, 'w', zipfile.ZIP_STORED) as z:
            z.writestr('manifiesto.json', json.dumps(m, ensure_ascii=False, indent=1))
            for archivo, nombre in dentro:
                z.write(archivo, nombre)
    guardar(Path(destino), escribir)
    return m


def abrir_archivo(ruta, carpeta):
    """Un pedido en archivo: el texto y, si los hay, los dibujos que eligió la persona."""
    b = Path(ruta).read_bytes()
    if b[:2] != b'PK':
        return leer_pedido(b.decode('utf-8', 'replace'))
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        if 'pedido.txt' not in z.namelist():
            raise Aviso('Ese archivo no es un pedido de la app. En la app, pulsa «Guardar el pedido».')
        p = leer_pedido(z.read('pedido.txt').decode('utf-8', 'replace'))
        destino = Path(carpeta) / 'traidos'
        shutil.rmtree(destino, ignore_errors=True)
        destino.mkdir(parents=True, exist_ok=True)
        for i in z.infolist():
            m = re.fullmatch(r'dibujos/((?:\d{2,3}|ficha-[AB])\.(?:webp|jpe?g|png))', i.filename, re.I)
            if m and i.file_size < 40_000_000:
                (destino / m[1]).write_bytes(z.read(i))
    return p


# ---------- capataz ----------
class Capataz:
    """Lanza cada etapa en su propio proceso, para que devuelva toda la memoria al acabar, y pinta el avance."""

    def __init__(self, carpeta, panel=None):
        self.carpeta, self.panel = Path(carpeta), panel or (lambda **k: print(k.get('t', ''), flush=True))
        self.registro = open(self.carpeta / 'registro.txt', 'a', encoding='utf-8')
        self.vivos, self.cerrojo = [], threading.Lock()

    def lanzar(self, *args, entorno=None, al_aviso=None):
        pr = subprocess.Popen([sys.executable, str(Path(__file__).resolve()), *args, '--carpeta', str(self.carpeta)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace',
                              env={**os.environ, 'PYTHONUNBUFFERED': '1', 'PYTORCH_ALLOC_CONF': 'expandable_segments:True', 'PYTORCH_CUDA_ALLOC_CONF': 'expandable_segments:True', 'HF_HUB_DISABLE_PROGRESS_BARS': '1', 'TOKENIZERS_PARALLELISM': 'false', **(entorno or {})})
        self.vivos.append(pr)
        cola, fallo = [], [None]
        for linea in pr.stdout:
            linea = linea.rstrip('\n')
            if linea.startswith('@@'):
                try:
                    d = json.loads(linea[2:])
                except ValueError:
                    continue
                if d.get('e') == 'fallo':
                    fallo[0] = d['t']
                elif al_aviso:
                    al_aviso(d)
            else:
                cola = [*cola[-30:], linea]
            with self.cerrojo:
                self.registro.write(linea + '\n')
                self.registro.flush()
        cod = pr.wait()
        self.vivos.remove(pr)
        return cod, fallo[0], '\n'.join(cola[-12:])

    def etapa(self, *args, **k):
        """Repite lo que se corta. Al bajar modelos espera más: si el sitio está saturado, se le pasa en unos minutos."""
        baja = args[0] == 'bajar'
        esperas = (5, 40, 120, 240) if baja else (4, 4)
        for i in range(len(esperas) + 1):
            cod, fallo, cola = self.lanzar(*args, **k)
            if not cod:
                if baja and i > 1:
                    self.panel(e='aviso', t='Ya responde. Sigo.')
                return
            ultima = i == len(esperas)
            if fallo and (ultima or 'No hay tarjeta' in fallo):
                raise Aviso(fallo)
            if ultima:
                raise Aviso(f'Algo se rompió en la etapa «{args[1] if len(args) > 1 else args[0]}». Vuelve a ejecutar: sigue por donde iba.\n{cola[-900:]}')
            if baja and i:
                self.panel(e='aviso', t='El sitio de donde se bajan los modelos no responde. Espero un poco y lo intento otra vez. No cierres esto.')
            time.sleep(esperas[i])

    def parar(self):
        for pr in list(self.vivos):
            pr.terminate()
        for pr in list(self.vivos):
            try:
                pr.wait(10)
            except subprocess.TimeoutExpired:
                pr.kill()


def tarjetas():
    try:
        r = subprocess.run(['nvidia-smi', '--query-gpu=index', '--format=csv,noheader'], capture_output=True, text=True, timeout=30)
        return len([x for x in r.stdout.splitlines() if x.strip().isdigit()]) if not r.returncode else 0
    except (OSError, subprocess.TimeoutExpired):
        return 0


def fabricar(carpeta, panel=None):
    """Del pedido al ZIP. Se puede cortar y repetir cuantas veces haga falta."""
    o, jefe = Obra(carpeta), Capataz(carpeta, panel)
    motor, n = o.p['motor'], max(1, tarjetas())
    zip_ = Path(carpeta) / f"{re.sub(r'[^a-z0-9]+', '-', _sin_tildes(o.p['titulo']).lower()).strip('-')[:50] or 'pelea'}.zip"
    total_d, total_c = len(o.p['fichas']) + len(o.p['planos']), sum(1 for x in o.p['planos'] if x['f']) if not o.p['solo'] else 0
    # Un dibujo tarda segundos y un clip minutos: el reparto de la barra lo tiene en cuenta.
    peso_d, peso_c = total_d * 0.35, total_c * 6.0
    base = (total_d - len(o.fichas_pendientes()) - len(o.dibujos_pendientes())) * 0.35

    ultimo, cerrojo = [time.time()], threading.Lock()

    def avisa(suma, parte, cuanto):
        def f(d):
            k = d.get('k')
            jefe.panel(**{**d, 'k': None if k is None else (suma + cuanto(k)) / max(1e-6, peso_d + peso_c), 'parte': parte})
            if d.get('tipo') == 'clip' and time.time() - ultimo[0] > AL_DIA:  # si la sesión se corta, en su Drive queda un ZIP casi al día
                with cerrojo:
                    empaquetar(o, zip_)
                    ultimo[0] = time.time()
        return f
    adelanto = None
    try:
        if o.fichas_pendientes() or o.dibujos_pendientes():
            pend = len(o.fichas_pendientes()) + len(o.dibujos_pendientes())
            jefe.panel(e='paso', t='Bajando el modelo que dibuja (unos 9 GB)', k=base / max(1e-6, peso_d + peso_c))
            jefe.etapa('bajar', 'dibujo')
            if o.clips_pendientes() and sitio_libre() > PESO_VIDEO:
                adelanto = threading.Thread(target=lambda: jefe.lanzar('bajar', motor), daemon=True)
                adelanto.start()
            jefe.etapa('etapa', 'dibujos', al_aviso=avisa(base, 0, lambda k: k * pend * 0.35))
            empaquetar(o, zip_)
        if o.clips_pendientes():
            jefe.panel(e='paso', t='Bajando el modelo que anima (unos 26 GB). Tarda unos minutos')
            if adelanto:
                adelanto.join()
            elif sitio_libre() < PESO_VIDEO:
                tirar_dibujante()
            jefe.etapa('bajar', motor)
            jefe.etapa('etapa', 'textos', al_aviso=avisa(peso_d, 0, lambda k: 0))
            hechos, fallos, k_de = (total_c - len(o.clips_pendientes())) * 6.0, [], [0.0] * n
            falta_c = len(o.clips_pendientes()) * 6.0

            def lado(i):
                def cuanto(k):
                    k_de[i] = k
                    return sum(k_de) / n * falta_c
                try:
                    jefe.etapa('etapa', 'clips', '--parte', f'{i}/{n}', entorno={'CUDA_VISIBLE_DEVICES': str(i)} if n > 1 else None, al_aviso=avisa(peso_d + hechos, i, cuanto))
                except Exception as e:
                    fallos.append(e)
            hilos = [threading.Thread(target=lado, args=(i,)) for i in range(n)]
            for h in hilos:
                h.start()
            for h in hilos:
                h.join()
            if fallos:
                raise fallos[0]
    finally:
        jefe.parar()
        m = empaquetar(o, zip_)
        jefe.registro.close()
    return zip_, m


def _sin_tildes(t):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn')


# ---------- cuaderno ----------
class Panel:
    """Lo que se ve en el celular mientras trabaja: qué hace, cuánto falta y las últimas piezas."""

    def __init__(self, titulo):
        from IPython.display import HTML, display
        self.HTML, self.titulo, self.t, self.k, self.piezas, self.quedan, self.nota = HTML, titulo, 'Empezando', 0.0, [], {}, ''
        self.desde, self.cerrojo, self.ultimo = time.time(), threading.Lock(), 0.0
        self.sitio = display(HTML(self.html()), display_id=True)

    def __call__(self, **d):
        with self.cerrojo:
            if d.get('t'):
                if d.get('e') == 'aviso':
                    self.nota = d['t']
                else:
                    self.t = d['t']
            if d.get('k') is not None:
                self.k = max(self.k, min(1.0, d['k']))
            if d.get('quedan') is not None:
                self.quedan[d.get('parte', 0)] = d['quedan']
            if d.get('e') == 'pieza':
                self.piezas = [*self.piezas[-5:], miniatura(d['archivo'])]
            if d.get('e') in ('pieza', 'paso', 'fin') or time.time() - self.ultimo > 2:
                self.ultimo = time.time()
                self.sitio.update(self.HTML(self.html()))

    def html(self, fin=''):
        q = max(self.quedan.values(), default=0)
        falta = f'Quedan unos {max(1, round(q / 60))} min' if q > 45 else ''
        fotos = ''.join(f'<img src="{u}" style="width:31%;min-width:96px;border-radius:6px;display:block" alt="">' for u in self.piezas if u)
        nota = f'<p style="opacity:.8;font-size:14px">{html.escape(self.nota)}</p>' if self.nota else ''
        return (f'<div style="font:16px/1.45 system-ui,sans-serif;max-width:640px;padding:14px 4px"><div style="font-weight:700;font-size:19px">{html.escape(self.titulo)}</div>'
                f'<div style="margin:8px 0 6px">{fin or html.escape(self.t)}</div><div style="height:10px;border-radius:5px;background:#8883;overflow:hidden"><div style="height:100%;width:{self.k * 100:.1f}%;background:#e5383b"></div></div>'
                f'<div style="display:flex;justify-content:space-between;opacity:.75;font-size:14px;margin:4px 0 12px"><span>{self.k * 100:.0f} %</span><span>{falta}</span></div><div style="display:flex;flex-wrap:wrap;gap:6px">{fotos}</div>{nota}</div>')


def miniatura(archivo):
    """Una vista pequeña de la pieza, metida en la propia página."""
    try:
        from PIL import Image
        if str(archivo).endswith('.mp4'):
            r = subprocess.run([ffmpeg(), '-loglevel', 'error', '-i', str(archivo), '-vf', "select='eq(n,8)+eq(n,4)',scale=320:-2", '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'], capture_output=True, timeout=30)
            b = r.stdout
        else:
            im = Image.open(archivo).convert('RGB')
            im.thumbnail((320, 320))
            s = io.BytesIO()
            im.save(s, 'JPEG', quality=72)
            b = s.getvalue()
        return 'data:image/jpeg;base64,' + base64.b64encode(b).decode() if b else ''
    except Exception:
        return ''


def despierto():
    """Los celulares duermen las pestañas al apagar la pantalla, salvo si suena algo. Un reproductor con un tono que no se oye:
    50 Hz, muy por debajo de lo que da su altavoz, pero no silencio total, que el navegador no cuenta como sonido."""
    import array
    import wave
    from IPython.display import HTML, display
    hz, b = 8000, io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(hz)
        w.writeframes(array.array('h', (round(60 * math.sin(2 * math.pi * 50 * i / hz)) for i in range(hz * 10))).tobytes())
    display(HTML('<div style="font:16px/1.45 system-ui,sans-serif;max-width:640px;padding:12px 4px 4px"><b>En el celular, pulsa ▶ aquí.</b> Suena un tono que no se oye y ayuda a que el teléfono no duerma esta pestaña '
                 f'si apagas la pantalla o cambias de app.<audio controls loop style="display:block;width:100%;margin-top:8px" src="data:audio/wav;base64,{base64.b64encode(b.getvalue()).decode()}"></audio></div>'))


def donde(drive):
    """Colab, Kaggle u otro sitio, y la carpeta donde guardar para que nada se pierda."""
    if os.path.isdir('/kaggle/working'):
        os.environ.setdefault('HF_HOME', '/tmp/hf')
        return 'kaggle', Path('/kaggle/working/Peleas de anime')
    try:
        import google.colab  # noqa: F401
    except ImportError:
        return 'otro', Path.cwd() / 'Peleas de anime'
    if drive:
        try:
            from google.colab import drive as d
            d.mount('/content/drive')
            return 'colab', Path('/content/drive/MyDrive/Peleas de anime')
        except Exception as e:
            print(f'Sigo sin Google Drive ({type(e).__name__}). Si se corta, habrá que empezar de nuevo.')
    return 'colab', Path('/content/Peleas de anime')


def instalar():
    faltan = []
    from importlib import metadata
    for x in LIBRERIAS:
        nombre, _, v = x.partition('==')
        try:
            if v and metadata.version(nombre) != v:
                faltan.append(x)
        except metadata.PackageNotFoundError:
            faltan.append(x)
    if faltan:
        print('Preparando el taller. Tarda un par de minutos la primera vez.', flush=True)
        r = subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', *faltan], capture_output=True, text=True)
        if r.returncode:
            raise Aviso(f'No pude instalar lo que falta. Vuelve a ejecutar.\n{r.stderr[-600:]}')


def cuaderno(pedido='', drive=True):
    """Todo lo que hace la única celda del cuaderno."""
    try:
        pedido = (pedido or '').strip()
        sitio, raiz = donde(drive)
        tmp = Path('/tmp/pedido-nuevo')
        shutil.rmtree(tmp, ignore_errors=True)
        tmp.mkdir(parents=True)
        if pedido:
            p = leer_pedido(pedido)
        else:
            p = pedir(sitio, tmp)
        if not tarjetas():
            raise Aviso('No hay tarjeta gráfica. En Colab: menú Entorno de ejecución, Cambiar tipo de entorno, T4 GPU. En Kaggle: Settings, Accelerator, GPU T4 x2. Después ejecuta otra vez.')
        if sitio == 'colab':
            despierto()
        instalar()
        carpeta = raiz / f"{re.sub(r'[^A-Za-z0-9 ]+', '', _sin_tildes(p['titulo'])).strip()[:50] or 'Pelea'} {p['id'][-6:]}"
        carpeta.mkdir(parents=True, exist_ok=True)
        os.environ['TALLER_PASO'] = f"/tmp/taller-paso/{p['id']}"
        if (tmp / 'traidos').is_dir():
            shutil.rmtree(carpeta / 'traidos', ignore_errors=True)
            shutil.copytree(tmp / 'traidos', carpeta / 'traidos')
        (carpeta / 'pedido.json').write_text(json.dumps(p, ensure_ascii=False), 'utf-8')
        panel = Panel(p['titulo'])
        try:
            zip_, m = fabricar(carpeta, panel)
        except (KeyboardInterrupt, Exception) as e:
            hay, quien = any((carpeta / 'piezas').glob('*-*.*')), 'Lo detuviste.' if isinstance(e, KeyboardInterrupt) else 'Se paró antes de acabar.'
            panel(e='fin', t=f"{quien} {'Lo que ya estaba hecho está guardado: al ejecutar otra vez, sigue por ahí.' if hay else ''}")
            if not isinstance(e, KeyboardInterrupt):
                aviso(str(e) if isinstance(e, Aviso) else f'Algo se rompió. Vuelve a ejecutar.\n{type(e).__name__}: {str(e)[:400]}')
            if hay and (zip_ := next(iter(carpeta.glob('[!.]*.zip')), None)):
                entregar(sitio, zip_)
            return
        n = len(m['faltan'])
        panel.k = 1.0 if not n else panel.k
        panel.quedan.clear()
        panel(e='fin', t='Listo. Vuelve a la app, pulsa «Traer lo del taller» y elige el archivo ZIP.' if not n else f'Terminé, pero faltan {n} piezas. Trae el ZIP a la app: allí puedes pedir solo lo que falta.')
        entregar(sitio, zip_)
    except Aviso as e:
        aviso(str(e))


def pedir(sitio, tmp):
    """Sin pedido pegado: deja elegir el archivo que guarda la app o pegarlo en un cuadro."""
    if sitio == 'colab':
        from google.colab import files
        print('No has pegado el pedido. Si lo guardaste como archivo, elígelo aquí:')
        s = files.upload()
        if s:
            nombre, b = next(iter(s.items()))
            a = tmp / 'archivo'
            a.write_bytes(b)
            Path(nombre).unlink(missing_ok=True)
            return abrir_archivo(a, tmp)
    try:
        return leer_pedido(input('Pega aquí el pedido y pulsa Intro: '))
    except (EOFError, RuntimeError, NotImplementedError):
        raise Aviso('Falta el pedido. Pégalo entre las comillas de PEDIDO, en la primera línea, y ejecuta otra vez.') from None


def aviso(t):
    from IPython.display import HTML, display
    display(HTML(f'<div style="font:16px/1.5 system-ui,sans-serif;max-width:640px;padding:12px 14px;border-left:4px solid #e5383b;white-space:pre-wrap">{html.escape(t)}</div>'))


def entregar(sitio, zip_):
    if sitio == 'colab':
        from google.colab import files
        files.download(str(zip_))
        if '/drive/' in str(zip_):
            print(f'También está en tu Google Drive: Peleas de anime / {zip_.parent.name} / {zip_.name}')
    elif sitio == 'kaggle':
        from IPython.display import FileLink, display
        os.chdir('/kaggle/working')
        display(FileLink(str(zip_.relative_to('/kaggle/working')), result_html_prefix='Bájalo de aquí o de la pestaña Output: '))
    else:
        print(zip_)


def main():
    a = argparse.ArgumentParser(description='Taller gratis del Generador de peleas anime')
    a.add_argument('orden', choices=['etapa', 'bajar', 'fabricar'])
    a.add_argument('que', nargs='?', default='')
    a.add_argument('--carpeta', required=True)
    a.add_argument('--parte', default='0/1')
    k = a.parse_args()
    try:
        if k.orden == 'bajar':
            bajar(k.que, Obra(k.carpeta).paso)
        elif k.orden == 'fabricar':
            print(fabricar(k.carpeta)[0])
        else:
            o = Obra(k.carpeta)
            if k.que == 'dibujos':
                etapa_dibujos(o)
            elif k.que == 'textos':
                etapa_textos(o)
            elif k.que == 'clips':
                i, n = map(int, k.parte.split('/'))
                etapa_clips(o, (i, n))
            else:
                a.error('etapa desconocida')
    except Aviso as e:
        di(e='fallo', t=str(e))
        sys.exit(3)


if __name__ == '__main__':
    main()
