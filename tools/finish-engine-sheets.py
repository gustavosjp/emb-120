# The sheets of tools/prep-engine-bay.py (bay_*_albd, _norm, _ao, 4096 px) made ready for the model:  python tools/finish-engine-sheets.py <folder with bay_left_*, bay_right_*>
#   engine_l.png / _r        colour, 4096: air between the islands filled (it drew black hairlines along every pipe), the baked-in darkness lifted, small contrast brought out, fine grime
#   engine_*_norm(.png|_dx)  relief of the full model that the light one lost, 2048 (green up for the preview, green down for the simulator)
#   engine_*_comp.png        red = shade between the pipes, green = roughness, blue = metal, by what each thing is: grey and bright = bare metal, dark or coloured = hose, cable, paint
import sys, numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], 'tools/data/engine/'
def resize(a, n, f=Image.LANCZOS): return np.stack([np.asarray(Image.fromarray(a[..., k]).resize((n, n), f)) for k in range(a.shape[2])], -1)
def fill(a, m):
    """Push-pull: each empty texel takes the colour of the nearest filled ones."""
    a = a.astype(np.float32) * m[..., None]; w = m.astype(np.float32); L = [(a, w)]
    while L[-1][1].shape[0] > 4: p, q = L[-1]; s = lambda x: x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]; P, Q = s(p), s(q); L.append((P / np.maximum(Q, 1e-6)[..., None] * (Q > 0)[..., None], (Q > 0).astype(np.float32)))
    r = L[-1][0]
    for p, q in L[-2::-1]: r = np.where(q[..., None] > 0, p, r.repeat(2, 0).repeat(2, 1))
    return r
def blur(a, r): return np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
rng = np.random.default_rng(120)
def noise(n, cell): return np.asarray(Image.fromarray(rng.random((n // cell, n // cell), dtype=np.float32)).resize((n, n), Image.BICUBIC)) - 0.5
for side, k in (('left', 'l'), ('right', 'r')):
    rd = lambda n: np.asarray(Image.open(f'{SRC}/bay_{side}_{n}.png').convert('RGB'))
    al, no, ao = rd('albd'), rd('norm'), rd('ao')[..., 0]; m = al.max(-1) > 0; m &= no.max(-1) > 0; print(side, 'sheet used', round(float(m.mean()), 3))
    c = fill(al, m) / 255; n = c.shape[0]
    L = c.max(-1); lift = np.maximum(L, 1e-3) ** 0.60 / np.maximum(L, 1e-3); c = c * np.minimum(lift, 3.0)[..., None]                 # the photo's own shadows lifted: the simulator lights it again
    b = blur(c, 14); c = b + (c - b) * 1.35; s = blur(c, 1.6); c = c + (np.clip(c, 0, 1) - s) * 0.55
    hi = c.max(-1, keepdims=True); st = (hi - c.min(-1, keepdims=True)) / np.maximum(hi, 1e-3); k0 = np.clip((0.55 - st) / 0.25, 0, 1) * 0.55; c = c + (c.mean(-1, keepdims=True) * np.float32([1.02, 1.0, 0.96]) - c) * k0   # the photo's violet cast taken off the dull parts; red, blue and yellow ones stay
    v = c.max(-1); sat = np.where(v > 1e-3, (v - c.min(-1)) / np.maximum(v, 1e-3), 0)
    g = noise(n, 4) * 0.6 + noise(n, 16) * 0.8 + noise(n, 128) * 0.6
    c = np.clip(c * (1 + 0.10 * g[..., None]), 0.012, 1); Image.fromarray((c * 255).astype(np.uint8)).save(OUT + f'engine_{k}.png', optimize=True)
    metal = np.clip((0.34 - sat) / 0.14, 0, 1) * np.clip((v - 0.22) / 0.16, 0, 1); rough = np.where(metal > 0.5, 0.36, 0.62) + 0.16 * g + 0.14 * (0.5 - v)
    comp = np.stack([fill(ao[..., None].astype(np.float32), m)[..., 0] / 255, np.clip(rough, 0.22, 0.95), metal * 0.7], -1); Image.fromarray(np.clip(resize(comp.astype(np.float32), 2048) * 255, 0, 255).astype(np.uint8)).save(OUT + f'engine_{k}_comp.png', optimize=True)
    q = fill(no, m) / 255 * 2 - 1; q[..., 2] = np.maximum(q[..., 2], 0.2); q = resize(q.astype(np.float32), 2048); q /= np.linalg.norm(q, axis=-1, keepdims=True); q = ((q * 0.5 + 0.5) * 255).astype(np.uint8)
    Image.fromarray(q).save(OUT + f'engine_{k}_norm.png', optimize=True); q[..., 1] = 255 - q[..., 1]; Image.fromarray(q).save(OUT + f'engine_{k}_norm_dx.png', optimize=True)
