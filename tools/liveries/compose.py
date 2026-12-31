"""The compositor of the paintkit, for the tools here: python tools/liveries/compose.py <paint.png> <out.png> [size]"""
import os, sys, numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..'); sys.path.insert(0, ROOT + '/docs/paintkit')
from make_livery import compose, load, load_base, plate, LIN
def gloss(id, n=4096):   # occlusion, roughness and metal of a livery with bare metal (<id>.metal.png of draw.mjs); None for the others, which share the sheet of the airplane
    p = f'{ROOT}/assets/livery/paint/{id}.metal.png'
    if not os.path.exists(p): return None
    m = load(p, n, 'RGB').astype(np.float32) / 255; b = load_base(n).astype(np.float32); s = load(ROOT + '/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/EMB120_LIVERY_COMP.PNG', n, 'RGB').astype(np.float32)
    k = m[..., 0] * np.clip((b[..., :3].mean(2) - 70) / 90, 0, 1); r = 40 - 24 * m[..., 1] / np.maximum(m[..., 0], .01) + np.clip(s[..., 1] - 51, -8, 60) * .45   # boots, vents and seams of the airplane stay as they are
    return np.stack([s[..., 0], s[..., 1] * (1 - k) + np.clip(r, 12, 255) * k, s[..., 2] * (1 - k) + 255 * k], 2).round().clip(0, 255).astype(np.uint8)
if __name__ == '__main__': n = int(sys.argv[3]) if len(sys.argv) > 3 else 8192; Image.fromarray(compose(load(sys.argv[1], n, 'RGB'), load_base(n))).save(sys.argv[2], compress_level=1); print(sys.argv[2])
