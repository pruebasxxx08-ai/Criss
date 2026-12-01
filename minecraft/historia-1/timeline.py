"""Arma la línea de tiempo (cuándo empieza cada línea) para el Short y el video largo.

python3 timeline.py  ->  build/timeline_short.json  build/timeline_largo.json
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, "build")
story = json.load(open(os.path.join(HERE, "story.json")))
timing = json.load(open(os.path.join(B, "timing.json")))

def build(fmt):
    lines = [l for l in story["lineas"] if (l["short"] if fmt == "short" else l["largo"])]
    segs, t = [], 0.0
    if fmt == "largo":
        segs.append({"tipo": "intro", "escena": "granja1", "t0": 0.0, "t1": 3.4})
        t = 3.4
    for i, l in enumerate(lines):
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        d = timing[f"{l['id']:03d}"]
        lead, tail = 0.12, 0.38
        if nxt is None or nxt["escena"] != l["escena"]:
            tail += 0.55
        if any(a.split(":")[0] in ("walk", "run", "push", "bed_move", "trapdoor_open") for a in l["act"]):
            tail += 0.35
        total = lead + d + tail
        if any(a.split(":")[0] in ("walk", "run") for a in l["act"]):
            total = max(total, 2.6)
        if l["quien"] == "fx":
            lead, total = 0.0, d
        if nxt is None:
            total += 2.2          # cartel final
        segs.append({"tipo": "linea", "id": l["id"], "escena": l["escena"], "t0": round(t, 3),
                     "t1": round(t + total, 3), "audio": round(t + lead, 3), "dur": d})
        t += total
    return {"formato": fmt, "duracion": round(t, 3), "segmentos": segs}

for fmt in ("short", "largo"):
    tl = build(fmt)
    json.dump(tl, open(os.path.join(B, f"timeline_{fmt}.json"), "w"), indent=1)
    print(fmt, tl["duracion"], "s")
