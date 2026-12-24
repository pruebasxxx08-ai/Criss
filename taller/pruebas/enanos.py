"""Modelos enanos con la misma forma y los mismos nombres de piezas que los de verdad.

Sirven para probar el taller entero sin tarjeta gráfica ni descargas: dibujan ruido, pero recorren
el mismo camino (archivos comprimidos, dos mitades del animador, MP4 y ZIP)."""
import json, re, sys
from pathlib import Path

import gguf, numpy as np, torch

Q = gguf.GGMLQuantizationType


def escribir_gguf(ruta, pesos, tipo, arq='wan', sin_5d=False):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    w = gguf.GGUFWriter(str(ruta), arq)
    for k, v in pesos.items():
        a = v.detach().float().numpy()
        if a.ndim == 5 and sin_5d:  # algunos archivos guardan aplanado lo que tiene cinco medidas
            w.add_array(f'comfy.gguf.orig_shape.{k}', list(a.shape))
            a = a.reshape(a.shape[0] * a.shape[1], *a.shape[2:])
        if a.ndim == 2 and a.shape[1] % gguf.GGML_QUANT_SIZES[tipo][0] == 0 and tipo not in (Q.F16, Q.F32):
            w.add_tensor(k, gguf.quants.quantize(a, tipo), raw_dtype=tipo)
        else:
            w.add_tensor(k, a.astype(np.float16 if a.ndim > 1 else np.float32))
    w.write_header_to_file(); w.write_kv_data_to_file(); w.write_tensors_to_file(); w.close()


def a_wan(sd):
    """De los nombres de diffusers a los del archivo original."""
    r = {}
    for k, v in sd.items():
        k = 'head.modulation' if k == 'scale_shift_table' else k
        for de, a in (('condition_embedder.time_embedder.linear_1', 'time_embedding.0'), ('condition_embedder.time_embedder.linear_2', 'time_embedding.2'), ('condition_embedder.text_embedder.linear_1', 'text_embedding.0'),
                      ('condition_embedder.text_embedder.linear_2', 'text_embedding.2'), ('condition_embedder.time_proj', 'time_projection.1'), ('attn1', 'self_attn'), ('attn2', 'cross_attn'), ('.to_out.0.', '.o.'), ('.to_q.', '.q.'),
                      ('.to_k.', '.k.'), ('.to_v.', '.v.'), ('proj_out', 'head.head'), ('.scale_shift_table', '.modulation'), ('ffn.net.0.proj', 'ffn.0'), ('ffn.net.2', 'ffn.2'), ('norm2', 'norm3')):
            k = k.replace(de, a)
        r[k] = v
    return r


def a_flux(sd):
    r, qkv = {}, {}
    for k, v in sd.items():
        if m := re.fullmatch(r'transformer_blocks\.(\d+)\.attn\.(add_)?(?:to_)?([qkv])(?:_proj)?\.weight', k):
            qkv.setdefault((m[1], 'txt' if m[2] else 'img'), {})[m[3]] = v
            continue
        if k == 'norm_out.linear.weight':
            a, b = v.chunk(2)
            r['final_layer.adaLN_modulation.1.weight'] = torch.cat([b, a])
            continue
        for de, a in (('time_guidance_embed.timestep_embedder.linear_1', 'time_in.in_layer'), ('time_guidance_embed.timestep_embedder.linear_2', 'time_in.out_layer'), ('double_stream_modulation_img.linear', 'double_stream_modulation_img.lin'),
                      ('double_stream_modulation_txt.linear', 'double_stream_modulation_txt.lin'), ('single_stream_modulation.linear', 'single_stream_modulation.lin'), ('x_embedder', 'img_in'), ('context_embedder', 'txt_in'), ('proj_out', 'final_layer.linear')):
            k = re.sub(rf'^{re.escape(de)}(?=\.)', a, k)
        k = re.sub(r'^single_transformer_blocks\.(\d+)\.attn\.', r'single_blocks.\1.', k)
        k = re.sub(r'^transformer_blocks\.(\d+)\.', r'double_blocks.\1.', k)
        if k.startswith('single_blocks'):
            for de, a in (('to_qkv_mlp_proj', 'linear1'), ('to_out', 'linear2'), ('norm_q.weight', 'norm.query_norm.scale'), ('norm_k.weight', 'norm.key_norm.scale')):
                k = k.replace(de, a)
        if k.startswith('double_blocks'):
            for de, a in (('attn.norm_added_q.weight', 'txt_attn.norm.query_norm.scale'), ('attn.norm_added_k.weight', 'txt_attn.norm.key_norm.scale'), ('attn.norm_q.weight', 'img_attn.norm.query_norm.scale'), ('attn.norm_k.weight', 'img_attn.norm.key_norm.scale'),
                          ('attn.to_out.0', 'img_attn.proj'), ('attn.to_add_out', 'txt_attn.proj'), ('ff_context.linear_in', 'txt_mlp.0'), ('ff_context.linear_out', 'txt_mlp.2'), ('ff.linear_in', 'img_mlp.0'), ('ff.linear_out', 'img_mlp.2')):
                k = k.replace(de, a)
        r[k] = v
    for (i, cual), q in qkv.items():
        r[f'double_blocks.{i}.{cual}_attn.qkv.weight'] = torch.cat([q['q'], q['k'], q['v']])
    return r


def a_t5(sd):
    r = {}
    for k, v in sd.items():
        if k == 'encoder.embed_tokens.weight':
            continue
        for de, a in ((r'^shared', 'token_embd'), (r'^encoder\.final_layer_norm', 'enc.output_norm'), (r'^encoder\.block\.(\d+)\.layer\.0\.SelfAttention\.relative_attention_bias', r'enc.blk.\1.attn_rel_b'),
                      (r'^encoder\.block\.(\d+)\.layer\.0\.SelfAttention\.([qkvo])\.', r'enc.blk.\1.attn_\2.'), (r'^encoder\.block\.(\d+)\.layer\.0\.layer_norm', r'enc.blk.\1.attn_norm'), (r'^encoder\.block\.(\d+)\.layer\.1\.DenseReluDense\.wi_0', r'enc.blk.\1.ffn_gate'),
                      (r'^encoder\.block\.(\d+)\.layer\.1\.DenseReluDense\.wi_1', r'enc.blk.\1.ffn_up'), (r'^encoder\.block\.(\d+)\.layer\.1\.DenseReluDense\.wo', r'enc.blk.\1.ffn_down'), (r'^encoder\.block\.(\d+)\.layer\.1\.layer_norm', r'enc.blk.\1.ffn_norm')):
            k = re.sub(de, a, k)
        r[k] = v
    return r


def a_qwen(sd):
    r = {}
    for k, v in sd.items():
        for de, a in (('embed_tokens', 'token_embd'), (r'^norm\.', 'output_norm.'), (r'^layers\.', 'blk.'), ('self_attn.q_proj', 'attn_q'), ('self_attn.k_proj', 'attn_k'), ('self_attn.v_proj', 'attn_v'), ('self_attn.o_proj', 'attn_output'), ('self_attn.q_norm', 'attn_q_norm'),
                      ('self_attn.k_norm', 'attn_k_norm'), ('input_layernorm', 'attn_norm'), ('post_attention_layernorm', 'ffn_norm'), ('mlp.gate_proj', 'ffn_gate'), ('mlp.up_proj', 'ffn_up'), ('mlp.down_proj', 'ffn_down')):
            k = re.sub(de, a, k)
        r[k] = v
    return r


def letras(carpeta, plantilla=False):
    """Un diccionario de letras sueltas, con el formato de los de verdad."""
    from tokenizers import Tokenizer, models, pre_tokenizers
    from transformers import PreTrainedTokenizerFast
    abc = sorted(pre_tokenizers.ByteLevel.alphabet())
    vocab = {'<pad>': 0, '</s>': 1, '<|im_start|>': 2, '<|im_end|>': 3, **{c: i + 4 for i, c in enumerate(abc)}}
    t = Tokenizer(models.BPE(vocab=vocab, merges=[], unk_token=None))
    t.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False)
    f = PreTrainedTokenizerFast(tokenizer_object=t, pad_token='<pad>', eos_token='</s>', additional_special_tokens=['<|im_start|>', '<|im_end|>'])
    if plantilla:
        f.chat_template = "{% for m in messages %}<|im_start|>{{ m['role'] }}\n{{ m['content'] }}<|im_end|>\n{% endfor %}{% if add_generation_prompt %}<|im_start|>assistant\n{% endif %}"
    f.save_pretrained(carpeta)
    return len(vocab)


def fabricar(raiz):
    raiz = Path(raiz)
    if (raiz / 'catalogo.json').exists():
        return raiz / 'catalogo.json'
    from diffusers import AutoencoderKLFlux2, AutoencoderKLWan, FlowMatchEulerDiscreteScheduler, Flux2Transformer2DModel, WanTransformer3DModel
    from transformers import Qwen3Config, Qwen3Model, UMT5Config, UMT5EncoderModel
    torch.manual_seed(7)
    kb, vb = raiz / 'klein', raiz / 'wan'
    n = letras(kb / 'tokenizer', True)
    letras(vb / 'tokenizer')
    qc = Qwen3Config(vocab_size=n, hidden_size=64, intermediate_size=128, num_hidden_layers=4, num_attention_heads=4, num_key_value_heads=2, head_dim=16, max_position_embeddings=2048)
    q = Qwen3Model(qc).eval(); qc.save_pretrained(kb / 'text_encoder')
    escribir_gguf(raiz / 'qwen' / 'Qwen3-enano-Q8_0.gguf', a_qwen(q.state_dict()), Q.Q8_0, 'qwen3')
    f = Flux2Transformer2DModel(patch_size=1, in_channels=16, num_layers=1, num_single_layers=2, attention_head_dim=32, num_attention_heads=2, joint_attention_dim=192, axes_dims_rope=(8, 8, 8, 8), guidance_embeds=False).eval()
    f.save_config(kb / 'transformer')
    escribir_gguf(raiz / 'klein-gguf' / 'flux-2-klein-enano-Q8_0.gguf', a_flux(f.state_dict()), Q.Q8_0, 'flux')
    AutoencoderKLFlux2(block_out_channels=(8, 8, 8, 8), layers_per_block=1, latent_channels=4, norm_num_groups=4).save_pretrained(kb / 'vae')
    FlowMatchEulerDiscreteScheduler(use_dynamic_shifting=True, shift=3.0, time_shift_type='exponential').save_pretrained(kb / 'scheduler')
    tc = UMT5Config(vocab_size=n, d_model=64, d_kv=16, d_ff=128, num_layers=2, num_heads=4, dropout_rate=0.0)
    t5 = UMT5EncoderModel(tc).eval(); tc.save_pretrained(vb / 'text_encoder')
    escribir_gguf(raiz / 't5' / 'umt5-enano-Q8_0.gguf', a_t5(t5.state_dict()), Q.Q8_0, 't5encoder')
    AutoencoderKLWan(base_dim=8, num_res_blocks=1).save_pretrained(vb / 'vae')
    w = {}
    for i, cual in enumerate(('HighNoise', 'LowNoise')):
        w[cual] = WanTransformer3DModel(num_attention_heads=2, attention_head_dim=32, in_channels=36, out_channels=16, text_dim=64, freq_dim=64, ffn_dim=128, num_layers=2).eval()
        for tipo in (Q.Q8_0, Q.Q4_0):
            escribir_gguf(raiz / 'anime' / f'Enano-{cual[:-5]}-{tipo.name}.gguf', a_wan(w[cual].state_dict()), tipo, sin_5d=bool(i))
    # El ajuste de 4 pasos, con los nombres de capa que trae el de verdad.
    from safetensors.torch import save_file
    (raiz / 'prisa').mkdir(exist_ok=True)
    for cual in ('high', 'low'):
        d = {}
        for i in range(2):
            for capa, (sale, entra) in {**{f'{a}_attn.{p}': (64, 64) for a in ('self', 'cross') for p in 'qkvo'}, 'ffn.0': (128, 64), 'ffn.2': (64, 128)}.items():
                n_ = f'diffusion_model.blocks.{i}.{capa}'
                d |= {f'{n_}.lora_down.weight': torch.randn(4, entra) * .2, f'{n_}.lora_up.weight': torch.randn(sale, 4) * .2, f'{n_}.alpha': torch.tensor(8)}
        if cual == 'low':  # la mitad «bajo» viene como el ajuste de octubre: sin alpha, con cambios directos y con piezas que sobran
            d = {k: v for k, v in d.items() if not k.endswith('.alpha')}
            p = 'diffusion_model.'
            for capa, (sale, entra) in {'text_embedding.0': (64, 64), 'text_embedding.2': (64, 64), 'time_embedding.0': (64, 64), 'time_embedding.2': (64, 64), 'time_projection.1': (384, 64)}.items():
                d |= {f'{p}{capa}.lora_down.weight': torch.randn(4, entra) * .1, f'{p}{capa}.lora_up.weight': torch.randn(sale, 4) * .1, f'{p}{capa}.diff_b': torch.randn(sale) * .05}
            for i in range(2):
                d |= {f'{p}blocks.{i}.{a}_attn.{x}.diff_b': torch.randn(64) * .05 for a in ('self', 'cross') for x in 'qkvo'} | {f'{p}blocks.{i}.{a}_attn.norm_{x}.diff': torch.randn(64) * .05 for a in ('self', 'cross') for x in 'qk'}
                d |= {f'{p}blocks.{i}.norm3.diff': torch.randn(64) * .05, f'{p}blocks.{i}.norm3.diff_b': torch.randn(64) * .05, f'{p}blocks.{i}.diff_m': torch.randn(1, 6, 64) * .05, f'{p}blocks.{i}.ffn.0.diff_b': torch.randn(128) * .05, f'{p}blocks.{i}.ffn.2.diff_b': torch.randn(64) * .05}
                d |= {f'{p}blocks.{i}.cross_attn.k_img.lora_down.weight': torch.randn(4, 64), f'{p}blocks.{i}.cross_attn.k_img.lora_up.weight': torch.randn(64, 4), f'{p}blocks.{i}.cross_attn.norm_k_img.diff': torch.randn(64)}
            d |= {f'{p}head.diff_m': torch.randn(1, 2, 64) * .05, f'{p}head.head.diff': torch.randn(64, 64) * .05, f'{p}head.head.diff_b': torch.randn(64) * .05, f'{p}patch_embedding.diff': torch.randn(64, 36, 1, 2, 2) * .02, f'{p}patch_embedding.diff_b': torch.randn(64) * .05, f'{p}img_emb.proj.0.diff': torch.randn(64)}
        save_file({k: v.contiguous() for k, v in d.items()}, str(raiz / 'prisa' / f'{cual}_noise_model.safetensors'))
    # El ajuste de estilo del dibujante: nombres del modelo original, con las tres entradas de atención en una sola capa.
    (raiz / 'estilo').mkdir(exist_ok=True)
    medidas = {'double_blocks.0.' + a: b for a, b in {'img_attn.qkv': (192, 64), 'txt_attn.qkv': (192, 64), 'img_attn.proj': (64, 64), 'txt_attn.proj': (64, 64), 'img_mlp.0': (384, 64), 'img_mlp.2': (64, 192), 'txt_mlp.0': (384, 64), 'txt_mlp.2': (64, 192)}.items()}
    medidas |= {f'single_blocks.{i}.{a}': b for i in range(2) for a, b in {'linear1': (576, 64), 'linear2': (64, 256)}.items()}
    save_file({f'diffusion_model.{k}.lora_{x}.weight': torch.randn(*((4, entra) if x == 'A' else (sale, 4))) * .15 for k, (sale, entra) in medidas.items() for x in 'AB'}, str(raiz / 'estilo' / 'anime.safetensors'))
    # La lupa enana: los mismos nombres de piezas que la de verdad.
    k = {'body.0.weight': torch.randn(64, 3, 3, 3) * .01, 'body.0.bias': torch.zeros(64), 'body.1.weight': torch.full((64,), .2)}
    for i in range(16):
        k |= {f'body.{2 + 2 * i}.weight': torch.randn(64, 64, 3, 3) * .01, f'body.{2 + 2 * i}.bias': torch.zeros(64), f'body.{3 + 2 * i}.weight': torch.full((64,), .2)}
    k |= {'body.34.weight': torch.zeros(48, 64, 3, 3), 'body.34.bias': torch.zeros(48)}
    torch.save({'params': k}, raiz / 'lupa.pth')
    torch.save({'qwen': q.state_dict(), 'flux': f.state_dict(), 't5': t5.state_dict(), 'alto': w['HighNoise'].state_dict(), 'bajo': w['LowNoise'].state_dict()}, raiz / 'originales.pt')
    r = str
    mitades = lambda q: {'alto': [[r(raiz / 'anime'), rf'(?i)high[^/]*{q}\.gguf$']], 'bajo': [[r(raiz / 'anime'), rf'(?i)low[^/]*{q}\.gguf$']]}
    cat = {'dibujo': {'base': r(kb), 'pasos': 2, 'capas': [1, 2, 3], 'tronco': [[r(raiz / 'klein-gguf'), r'Q8_0\.gguf$']], 'texto': [[r(raiz / 'qwen'), r'Q8_0\.gguf$']], 'estilo': {'archivo': [[r(raiz / 'estilo'), r'\.safetensors$']], 'antes': 'anime_style, ', 'peso': 1.0}}, 'video': {'base': r(vb), 'texto': [[r(raiz / 't5'), r'Q8_0\.gguf$']]},
           'mezcla': {'nombre': 'enano mezclado', 'cortes': {'borrador': [1, .9375, .8333, .45, 0], 'normal': [1, .9375, .8333, .5, .2, 0]}, 'antes': 'Japanese anime style, ', 'alto': [[r(raiz / 'anime'), r'(?i)high[^/]*Q4_0\.gguf$']], 'bajo': mitades('Q8_0')['bajo'], 'prisa': {'bajo': [[r(raiz / 'prisa'), r'low_noise_model\.safetensors$']]}},
           'animegen': {'nombre': 'enano de 4 pasos', 'pasos': 4, 'desplazo': 5.0, 'antes': 'Japanese anime style, ', **mitades('Q8_0'), 'prisa': {'alto': [[r(raiz / 'prisa'), r'high_noise_model\.safetensors$']], 'bajo': [[r(raiz / 'prisa'), r'low_noise_model\.safetensors$']]}},
           'anisora': {'nombre': 'enano de 8 pasos', 'pasos': 8, 'desplazo': 5.0, 'despues': ' motion score: {fuerza}.', **mitades('Q8_0')}, 'wan': {'nombre': 'enano rápido', 'pasos': 4, 'desplazo': 5.0, **mitades('Q4_0')}, 'lupa': r(raiz / 'lupa.pth')}
    (raiz / 'catalogo.json').write_text(json.dumps(cat, indent=1))
    return raiz / 'catalogo.json'


if __name__ == '__main__':
    print(fabricar(sys.argv[1]))
