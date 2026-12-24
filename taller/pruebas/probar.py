"""Pruebas del taller con modelos enanos. Uso: python probar.py CARPETA_TEMPORAL [texto]"""
import json, os, shutil, subprocess, sys, time, zipfile
from pathlib import Path

os.environ.setdefault('TALLER_SIN_TARJETA', '1')
os.environ.setdefault('TALLER_CABEZA', '32')
AQUI = Path(__file__).resolve().parent
sys.path[:0] = [str(AQUI), str(AQUI.parent)]
import enanos, taller  # noqa: E402

RAIZ = Path(sys.argv[1]).resolve()
MEDIDAS = {f: {'dibujo': d, 'borrador': c, 'normal': c, 'alta': c} for f, d, c in (('16:9', (128, 64), (96, 64)), ('9:16', (64, 128), (64, 96)))}
os.environ['TALLER_CATALOGO'] = str(enanos.fabricar(RAIZ / 'enanos'))
os.environ['TALLER_MEDIDAS'] = json.dumps(MEDIDAS)
E = RAIZ / 'enanos'
PRUEBAS = []


def prueba(f):
    PRUEBAS.append(f)
    return f


def pedido(**k):
    return {'v': 1, 'id': 'p_abc123', 'titulo': 'Marea contra Ceniza', 'formato': '16:9', 'motor': 'anime', 'calidad': 'normal', 'fichas': [{'l': 'A', 'en': 'Tall woman, short teal hair, long oilskin coat', 's': 11}, {'l': 'B', 'en': 'Stocky man, shaved head, ash grey vest', 's': 12}],
            'planos': [{'n': 1, 'id': 'x1', 'img': 'Wide shot of a flooded shipyard at night', 'ref': [], 's': 1, 'vid': 'Slow push-in, rain falls', 'f': 33, 'fps': 16}, {'n': 2, 'id': 'x2', 'img': 'Fighter A lunges, low angle', 'ref': ['A', 'B'], 's': 2, 'vid': 'She lunges and hits', 'f': 17, 'fps': 24},
                       {'n': 3, 'id': 'x3', 'img': 'Extreme close-up on the eyes of fighter B', 'ref': ['B'], 's': 3}], **k}


def carpeta(nombre, p):
    c = RAIZ / nombre
    shutil.rmtree(c, ignore_errors=True)
    c.mkdir(parents=True)
    (c / 'pedido.json').write_text(json.dumps(taller.validar(p)), 'utf-8')
    return c


def parecidos(a, b, tope):
    d = ((a - b).norm() / b.norm()).item()
    assert d < tope, f'se separa {d:.4f}, y el tope es {tope}'
    return d


def cat(*k):
    r = json.loads(Path(os.environ['TALLER_CATALOGO']).read_text())
    for x in k:
        r = r[x]
    return r


@prueba
def pedido_ida_y_vuelta():
    t = taller.escribir_pedido(pedido())
    p = taller.leer_pedido(f'  texto de antes {t[:40]}\n {t[40:]} \n')
    assert [x['n'] for x in p['planos']] == [1, 2, 3] and p['planos'][0]['f'] == 33 and p['planos'][2]['f'] == 0
    for malo, dice in (('', 'Falta el pedido'), ('hola', 'no es un pedido'), (t[:-30], 'cortado'), (t[:60] + 'A' + t[61:], 'cortado'), (taller.escribir_pedido({'v': 1}), 'no se entiende'), (taller.escribir_pedido(pedido(v=2)), 'más nueva'), (taller.escribir_pedido({'v': 1, 'planos': []}), 'vacío')):
        try:
            taller.leer_pedido(malo)
        except taller.Aviso as e:
            assert dice in str(e), (dice, str(e))
        else:
            raise AssertionError(f'aceptó un pedido malo: {dice}')


@prueba
def pedido_raro():
    p = taller.validar({'v': 1, 'id': '../../x', 'titulo': 'T' * 500, 'formato': 'otro', 'motor': 7, 'planos': [{'n': 3, 'f': 1000, 'vid': 'a', 'fps': 900, 's': -4}, {'n': 3}, 'nada', {'n': 0}, {'n': 1, 'f': 10, 'vid': 'b'}, {'n': 2, 'f': 30}], 'fichas': [{'l': 'C'}, {'l': 'A'}]})
    assert p['id'] == 'x' and len(p['titulo']) == 90 and p['formato'] == '16:9' and p['motor'] == 'anime' and len(p['fichas']) == 1
    assert [(x['n'], x['f'], x['fps'], x['s']) for x in p['planos']] == [(1, 13, 16, 1), (2, 0, 16, 2), (3, 121, 30, 0)], p['planos']


@prueba
def comprimidos_k():
    """Los formatos K no se pueden fabricar aquí, pero sí leer: se comparan con la versión de referencia."""
    import gguf, numpy as np, torch
    from diffusers.quantizers.gguf.utils import GGUFParameter, dequantize_gguf_tensor
    r = np.random.default_rng(3)
    for t in ('Q4_K', 'Q5_K', 'Q6_K', 'Q3_K', 'Q4_0', 'Q8_0'):
        q = gguf.GGMLQuantizationType[t]
        bloque, bytes_ = gguf.GGML_QUANT_SIZES[q]
        base = gguf.quants.quantize(r.normal(size=(6, 512)).astype(np.float32), q) if t in ('Q4_0', 'Q8_0') else r.integers(0, 256, (6, 512 // bloque * bytes_), dtype=np.uint8)
        a, b = gguf.quants.dequantize(base, q), dequantize_gguf_tensor(GGUFParameter(torch.from_numpy(base.copy()), quant_type=q)).float().numpy()
        ok = np.isfinite(a) & np.isfinite(b) & (np.abs(a) < 6e4)
        tope = np.abs(np.where(ok, a, 0)).reshape(6, -1, bloque).max(-1, keepdims=True) * .01 + 1e-6
        assert ok.mean() > .5 and (np.where(ok, np.abs(a - b), 0).reshape(6, -1, bloque) <= tope).all(), t


@prueba
def animador_igual_que_el_original():
    import torch
    from diffusers import WanTransformer3DModel
    sd = torch.load(E / 'originales.pt', weights_only=True)
    x = {'hidden_states': torch.randn(1, 36, 3, 8, 12), 'timestep': torch.tensor([937.5]), 'encoder_hidden_states': torch.randn(1, 512, 64), 'return_dict': False}
    for cual in ('alto', 'bajo'):
        m = WanTransformer3DModel(num_attention_heads=2, attention_head_dim=32, in_channels=36, out_channels=16, text_dim=64, freq_dim=64, ffn_dim=128, num_layers=2).eval()
        m.load_state_dict(sd[cual])
        g = taller.tronco_video(taller.elegir(cat('anime', cual)), 'cpu', torch.float32)
        assert type(g.blocks[0].attn1.to_q).__name__ == 'GGUFLinear' and g.condition_embedder.time_embedder.linear_1.weight.dtype == torch.float32
        with torch.inference_mode():
            a, b = m(**x)[0], g(**x)[0]
            parecidos(b, a, .03)
            taller.ahorrar(g, 7)
            parecidos(g(**x)[0], b, 1e-5)


@prueba
def dibujante_igual_que_el_original():
    import torch
    from diffusers import Flux2Transformer2DModel
    sd = torch.load(E / 'originales.pt', weights_only=True)
    base = cat('dibujo', 'base')
    m = Flux2Transformer2DModel.from_config(Flux2Transformer2DModel.load_config(base, subfolder='transformer')).eval()
    m.load_state_dict(sd['flux'])
    g = taller.tronco_dibujo(taller.elegir(cat('dibujo', 'tronco')), base, 'cpu', torch.float32)
    ids = torch.zeros(1, 24, 4)
    x = {'hidden_states': torch.randn(1, 24, 16), 'timestep': torch.tensor([.7]), 'guidance': None, 'encoder_hidden_states': torch.randn(1, 10, 192), 'txt_ids': torch.zeros(1, 10, 4), 'img_ids': ids, 'return_dict': False}
    with torch.inference_mode():
        parecidos(g(**x)[0], m(**x)[0], .04)


@prueba
def lectores_iguales_que_los_originales():
    import torch
    from transformers import AutoConfig, Qwen3Model, UMT5EncoderModel
    sd = torch.load(E / 'originales.pt', weights_only=True)
    ids, mk = torch.randint(4, 200, (1, 40)), torch.ones(1, 40, dtype=torch.long)
    mk[:, 30:] = 0
    with torch.inference_mode():
        base = cat('video', 'base')
        m = UMT5EncoderModel(AutoConfig.from_pretrained(base, subfolder='text_encoder')).eval()
        m.load_state_dict(sd['t5'])
        g = taller.lector_t5(taller.elegir(cat('video', 'texto')), base, 'cpu')
        parecidos(g(ids, mk).last_hidden_state[:, :30], m(ids, mk).last_hidden_state[:, :30], .03)
        base = cat('dibujo', 'base')
        m = Qwen3Model(AutoConfig.from_pretrained(base, subfolder='text_encoder')).eval()
        m.load_state_dict(sd['qwen'])
        g = taller.lector_qwen(taller.elegir(cat('dibujo', 'texto')), base, 'cpu')
        a, b = (q(input_ids=ids, attention_mask=mk, output_hidden_states=True, use_cache=False).hidden_states for q in (g, m))
        for i in (1, 2, 3):
            parecidos(a[i][:, :30], b[i][:, :30], .03)


@prueba
def horarios():
    s = taller.horario(8, 5.0)
    assert len(s) == 9 and s[0] == 1 and s[-1] == 0 and sum(1 for v in s if v >= taller.FRONTERA) == 3
    assert sum(1 for v in taller.horario(4, 5.0) if v >= taller.FRONTERA) == 2


@prueba
def igual_que_la_tuberia_oficial():
    """El mismo plano por el camino del taller y por el de la biblioteca: tienen que salir iguales."""
    import numpy as np, torch
    from diffusers import FlowMatchEulerDiscreteScheduler, WanImageToVideoPipeline
    from PIL import Image
    c = carpeta('oficial', pedido(fichas=[], planos=[pedido()['planos'][0]]))
    o = taller.Obra(c)
    Image.fromarray(np.random.default_rng(1).integers(0, 255, (64, 96, 3), dtype=np.uint8)).save(o.dibujo(1), 'WEBP', lossless=True)
    taller.etapa_textos(o)
    a, x = taller.Animador(o), o.p['planos'][0]
    with torch.inference_mode():
        cond = a.condicion(x)
        ruido = torch.randn((1, 16, 9, 8, 12), generator=torch.Generator().manual_seed(1))
        a.mitad('alto'); z = a.pasos(x, ruido, cond, 0, a.corte, lambda: None)
        a.mitad('bajo'); z = a.pasos(x, z, cond, a.corte, 8, lambda: None)
        texto = torch.load(o.paso / f"texto-{taller.huella(x['vid'])}.pt", weights_only=True)
        tubo = WanImageToVideoPipeline(tokenizer=None, text_encoder=None, vae=a.vae, scheduler=FlowMatchEulerDiscreteScheduler(shift=5.0), transformer=taller.tronco_video(taller.elegir(cat('anime', 'alto')), 'cpu', torch.float32), transformer_2=taller.tronco_video(taller.elegir(cat('anime', 'bajo')), 'cpu', torch.float32), boundary_ratio=.9)
        tubo.scheduler.set_timesteps = lambda n, device=None, _f=tubo.scheduler.set_timesteps: _f(sigmas=[1 - i / 8 for i in range(8)], device=device)
        tubo.set_progress_bar_config(disable=True)
        b = tubo(image=Image.open(o.dibujo(1)), prompt_embeds=torch.nn.functional.pad(texto, (0, 0, 0, 512 - len(texto)))[None], height=64, width=96, num_frames=33, num_inference_steps=8, guidance_scale=1.0, latents=ruido, output_type='latent').frames
    parecidos(z, b, 1e-4)


@prueba
def el_golpe_de_un_clip():
    """Un clip con un destello en el fotograma 20 lo dice; uno parejo no se inventa nada."""
    d = RAIZ / 'golpe'; d.mkdir(parents=True, exist_ok=True)
    for nombre, filtro in (('destello', "noise=alls=12:allf=t,drawbox=t=fill:color=white:enable='between(n,20,21)'"), ('parejo', 'noise=alls=12:allf=t')):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=0x20242c:s=640x368:r=24:d=1.375', '-vf', filtro, '-pix_fmt', 'yuv420p', str(d / f'{nombre}.mp4')], check=True)
    assert abs(taller.golpe_de(d / 'destello.mp4', 24) - 20 / 24) < .001, taller.golpe_de(d / 'destello.mp4', 24)
    assert taller.golpe_de(d / 'parejo.mp4', 24) is None


@prueba
def de_punta_a_punta():
    c = carpeta('entera', pedido())
    vistos = []
    zip_, m = taller.fabricar(c, lambda **d: vistos.append(d))
    assert not m['faltan'] and len(m['piezas']) == 7, m
    assert all('golpe' in x for x in m['piezas'] if x['tipo'] == 'clip'), m
    with zipfile.ZipFile(zip_) as z:
        assert sorted(z.namelist()) == ['clips/01.mp4', 'clips/02.mp4', 'dibujos/01.webp', 'dibujos/02.webp', 'dibujos/03.webp', 'fichas/A.webp', 'fichas/B.webp', 'manifiesto.json'], z.namelist()
        z.extractall(c / 'fuera')
    for n, cuadros, fps in ((1, 33, '16/1'), (2, 17, '24/1')):
        r = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames,r_frame_rate,pix_fmt', '-of', 'json', str(c / f'fuera/clips/{n:02d}.mp4')], capture_output=True, text=True).stdout)['streams'][0]
        assert (r['width'], r['height'], int(r['nb_read_frames']), r['r_frame_rate'], r['pix_fmt']) == (192, 128, cuadros, fps, 'yuv420p'), r
    ks = [d['k'] for d in vistos if d.get('k') is not None]
    assert len(ks) > 8 and all(0 <= k <= 1.0001 for k in ks) and ks[-1] > .95, ks
    assert any(d.get('quedan') is not None for d in vistos) and sum(d.get('e') == 'pieza' for d in vistos) == 7
    # Repetir no rehace nada; cambiar un plano rehace solo ese.
    fechas = {a.name: a.stat().st_mtime_ns for a in (c / 'piezas').iterdir()}
    t = time.time(); taller.fabricar(c, lambda **d: None); assert time.time() - t < 3
    assert fechas == {a.name: a.stat().st_mtime_ns for a in (c / 'piezas').iterdir()}
    p = pedido(); p['planos'][1]['s'] = 99
    (c / 'pedido.json').write_text(json.dumps(taller.validar(p)))
    _, m = taller.fabricar(c, lambda **d: None)
    nuevos = {a.name[:9] for a in (c / 'piezas').iterdir() if a.name not in fechas}
    assert not m['faltan'] and nuevos == {'dibujo-00', 'clip-002-'}, nuevos


@prueba
def cortar_y_seguir():
    """Se corta a mitad de los clips: queda un ZIP con lo hecho y, al volver, solo hace lo que falta."""
    p = pedido(motor='rapido'); p['planos'] = [{**p['planos'][1], 'n': i, 'id': f'x{i}', 's': i} for i in range(1, 9)]
    c = carpeta('cortada', p)
    o = taller.Obra(c)

    def corta(**d):
        if d.get('tipo') == 'clip' and d['archivo'].endswith(o.clip(3).name):
            raise KeyboardInterrupt
    pr = subprocess.Popen([sys.executable, str(AQUI.parent / 'taller.py'), 'fabricar', '--carpeta', str(c)], stdout=subprocess.PIPE, text=True)
    fin = time.time() + 90
    while not o.clip(3).exists() and time.time() < fin:
        time.sleep(.05)
    pr.send_signal(2)
    pr.wait(30)
    hechos = [n for n in range(1, 9) if o.clip(n).exists()]
    assert 3 in hechos and 8 not in hechos, hechos
    z = next(c.glob('*.zip'))
    assert len([n for n in zipfile.ZipFile(z).namelist() if n.startswith('clips/')]) >= len(hechos) - 1
    vistos = []
    _, m = taller.fabricar(c, lambda **d: vistos.append(d))
    assert not m['faltan'] and len([d for d in vistos if d.get('tipo') == 'clip']) == 8 - len(hechos), (m['faltan'], hechos)


@prueba
def dos_tarjetas():
    p = pedido(motor='rapido'); p['planos'] = [{**p['planos'][1], 'n': i, 'id': f'x{i}', 's': i} for i in range(1, 6)]
    c = carpeta('dos', p)
    antes, taller.tarjetas = taller.tarjetas, lambda: 2
    try:
        vistos = []
        _, m = taller.fabricar(c, lambda **d: vistos.append(d))
    finally:
        taller.tarjetas = antes
    assert not m['faltan'] and {d.get('parte') for d in vistos if d.get('tipo') == 'clip'} == {0, 1}
    assert max(d['k'] for d in vistos if d.get('k') is not None) <= 1.0001


@prueba
def solo_dibujos_y_vertical():
    from PIL import Image
    c = carpeta('dibujos', pedido(solo='dibujos', formato='9:16'))
    zip_, m = taller.fabricar(c, lambda **d: None)
    assert not m['faltan'] and {q['tipo'] for q in m['piezas']} == {'ficha', 'dibujo'}
    assert Image.open(taller.Obra(c).dibujo(1)).size == (64, 128)


@prueba
def pedido_con_mis_dibujos():
    """La persona cambió un dibujo en la app: el taller anima ese, no uno nuevo."""
    import io, numpy as np
    from PIL import Image
    p = pedido(fichas=[], planos=[{**pedido()['planos'][1], 'trae': True, 'ref': []}])
    c = RAIZ / 'mios'
    shutil.rmtree(c, ignore_errors=True); c.mkdir()
    s = io.BytesIO(); Image.fromarray(np.full((90, 160, 3), (200, 30, 40), np.uint8)).save(s, 'JPEG')
    with zipfile.ZipFile(c / 'pedido.zip', 'w') as z:
        z.writestr('pedido.txt', taller.escribir_pedido(p)); z.writestr('dibujos/02.jpg', s.getvalue()); z.writestr('../fuera.txt', 'x'); z.writestr('dibujos/../../y.jpg', 'x')
    q = taller.abrir_archivo(c / 'pedido.zip', c)
    assert [a.name for a in (c / 'traidos').iterdir()] == ['02.jpg'] and not (RAIZ / 'fuera.txt').exists()
    (c / 'pedido.json').write_text(json.dumps(q))
    _, m = taller.fabricar(c, lambda **d: None)
    assert not m['faltan'] and np.abs(np.asarray(Image.open(taller.Obra(c).dibujo(2)).convert('RGB')).astype(int) - (200, 30, 40)).max() < 12
    otro = pedido(planos=[{**pedido()['planos'][1], 'trae': True}])
    assert taller.Obra(carpeta('mios2', otro)).dibujo(2).name != taller.Obra(c).dibujo(2).name


@prueba
def repetir_solo_el_clip():
    """Animar otra vez con el dibujo que ya se eligió, aunque su orden haya cambiado después."""
    p = pedido(fichas=[], motor='rapido', planos=[{**pedido()['planos'][1], 'ref': []}])
    c = carpeta('repetir', p)
    _, m = taller.fabricar(c, lambda **d: None)
    d, k = (next(q for q in m['piezas'] if q['tipo'] == t) for t in ('dibujo', 'clip'))
    p['planos'][0] |= {'n': 7, 'img': 'Otra orden distinta', 'usa': d['h'], 'sv': 555}
    (c / 'pedido.json').write_text(json.dumps(taller.validar(p)))
    antes = {a.name for a in (c / 'piezas').iterdir()}
    _, m = taller.fabricar(c, lambda **d: None)
    d2, k2 = (next(q for q in m['piezas'] if q['tipo'] == t) for t in ('dibujo', 'clip'))
    nuevos = {a.name for a in (c / 'piezas').iterdir()} - antes
    assert d2['h'] == d['h'] and d2['n'] == 7 and k2['h'] != k['h'] and len(nuevos) == 1 and nuevos.pop().startswith('clip-007-'), (d, d2, k, k2)
    # Si la pieza ya no está en la carpeta, se dibuja con su orden y no falla.
    q = taller.Obra(carpeta('repetir2', p))
    assert not q.ya_dibujo and q.h_dibujo[7] != d['h'] and len(q.dibujos_pendientes()) == 1


@prueba
def avisos_claros():
    c = carpeta('sin', pedido())
    malo = json.loads(Path(os.environ['TALLER_CATALOGO']).read_text()); malo['dibujo']['tronco'] = [[str(E / 'klein-gguf'), 'no-existe']]
    (RAIZ / 'malo.json').write_text(json.dumps(malo))
    antes = os.environ['TALLER_CATALOGO']; os.environ['TALLER_CATALOGO'] = str(RAIZ / 'malo.json')
    dormir, taller.time.sleep = taller.time.sleep, lambda s: None
    try:
        taller.fabricar(c, lambda **d: None)
    except taller.Aviso as e:
        assert 'No encuentro uno de los modelos' in str(e), e
    else:
        raise AssertionError('no avisó')
    finally:
        os.environ['TALLER_CATALOGO'] = antes; taller.time.sleep = dormir
    r = subprocess.run([sys.executable, str(AQUI.parent / 'taller.py'), 'etapa', 'dibujos', '--carpeta', str(c)], capture_output=True, text=True, env={k: v for k, v in os.environ.items() if k != 'TALLER_SIN_TARJETA'})
    assert r.returncode == 3 and 'No hay tarjeta gráfica' in r.stdout, r.stdout + r.stderr


if __name__ == '__main__':
    filtro, mal = sys.argv[2:] or [''], 0
    for f in PRUEBAS:
        if not any(x in f.__name__ for x in filtro):
            continue
        t = time.time()
        try:
            f()
            print(f'bien  {f.__name__} ({time.time() - t:.1f} s)', flush=True)
        except Exception as e:
            mal += 1
            import traceback
            print(f'MAL   {f.__name__}: {type(e).__name__}: {e}\n{"".join(traceback.format_tb(e.__traceback__)[-2:])}', flush=True)
    sys.exit(1 if mal else 0)
