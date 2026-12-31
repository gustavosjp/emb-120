"""Cockpit sheets in 8K, after gray51.py. The drawing is made sharp again at the new size and gets what a bigger sheet has room for: fine scratches, rubbed edges, grime around the fasteners,
relief of the legends. Also here: the rudder trim knob in dark metal with white marks, the APU and landing gear panels in the greener paint of the airplane.
Small sheets: the levers go to 4K, 16 px for each mm. python hires51.py <folder with the gray sheets> <folder with the other sheets> <folder for the new sheets>"""
import os, shutil, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from gray51 import box, luma, ramp
Image.MAX_IMAGE_PIXELS = None
TG, TI, TO = sys.argv[1:4] if len(sys.argv) > 3 else ('src/gray51', 'src/pre51', 'texture')
N = 8192; rng = np.random.default_rng(51); done = set()


def load(n, d): return Image.open(f'{d}/EMB120_{n}.PNG').convert('RGB')
def save(n, a): done.add(n); Image.fromarray(a if a.dtype == np.uint8 else (a + .5).clip(0, 255).astype(np.uint8)).save(f'{TO}/EMB120_{n}.PNG', compress_level=6); print(n, a.shape[0])


def crisp(im, n, gain=1.9):
    """bigger, with edges as narrow as the new size allows: between the darkest and the lightest neighbour the step gets steeper, flat places do not change"""
    if im.size[0] == n: return np.asarray(im)
    lo, hi = (im.filter(q(3)).resize((n, n), Image.BILINEAR) for q in (ImageFilter.MinFilter, ImageFilter.MaxFilter)); im = im.resize((n, n), Image.BICUBIC); o = np.empty((n, n, 3), np.uint8)
    for c in range(3):
        x, a, b = (np.asarray(q.getchannel(c), np.float32) for q in (im, lo, hi)); m, h = (a + b) / 2, (b - a) / 2; w = ramp(h, 5, 14); o[..., c] = (x + (np.clip((x - m) * gain, -h, h) + m - x) * w + .5).clip(0, 255)
    return o


def noise(n, *sig):   # sum of soft noises, spread 1, no seams
    t = np.zeros((2048, 2048), np.float32); f = np.fft.fftfreq(2048)[:, None] ** 2 + np.fft.rfftfreq(2048)[None] ** 2
    for s in sig: x = np.fft.irfft2(np.fft.rfft2(rng.normal(size=t.shape)) * np.exp(-2 * np.pi ** 2 * s * s * f), t.shape); t += (x / x.std()).astype(np.float32)
    return np.tile(t / t.std(), (n // 2048,) * 2) if n >= 2048 else t[:n, :n]


def scratches(n, many, a, b):   # thin lines, most of them hardly visible; a..b: length in px
    im = Image.new('L', (n, n)); d = ImageDraw.Draw(im)
    for x, y, l, t, c, v in zip(*rng.random((2, many)) * n, a + (b - a) * rng.random(many) ** 3, rng.random(many) * np.pi, rng.normal(0, .35, many), 40 + 215 * rng.random(many) ** 3):
        s = np.linspace(-.5, .5, 7); u = t + c * s; d.line(list(zip(x + l * s * np.cos(u), y + l * s * np.sin(u))), fill=int(v), width=1)
    return np.asarray(im, np.float32) / 255


def fill(ims, ok):   # colours of the parts run on into the empty space around them, or the small versions of the sheet draw dark seams on the edges
    w0 = np.asarray(Image.fromarray(ok.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(3)), np.float32) / 255 + .004 * ok; out = []
    for a in ims:
        a = np.asarray(a, np.float32); P = [(a * w0[..., None], w0)]
        while P[-1][1].shape[0] > 1: v, w = P[-1]; h = w.shape[0] // 2; v, w = v.reshape(h, 2, h, 2, 3).sum((1, 3)), w.reshape(h, 2, h, 2).sum((1, 3)); k = 1 / np.maximum(w, 1); P.append((v * k[..., None], w * k))
        v = P[-1][0] / np.maximum(P[-1][1], 1e-6)[..., None]
        for q, w in P[-2::-1]: s = w.shape[0]; v = np.stack([np.asarray(Image.fromarray(v[..., c]).resize((s, s), Image.BILINEAR if s > 4 else Image.NEAREST)) for c in range(3)], -1); k = np.minimum(w * 4, 1)[..., None]; v = v * (1 - k) + q / np.maximum(w, 1e-6)[..., None] * k
        out.append(Image.fromarray((np.where((w0 > .9)[..., None], a, v) + .5).clip(0, 255).astype(np.uint8)))
    return out


def normals(im, h, k):   # relief of the old sheet, finer, and the new heights h over it (green down)
    b = np.asarray(im.resize((h.shape[0],) * 2, Image.BICUBIC), np.float32) / 127.5 - 1; b[np.abs(b) < .012] = 0; z = np.maximum(b[..., 2], .2)
    x = b[..., 0] / z - np.gradient(h, axis=1) * k; y = b[..., 1] / z - np.gradient(h, axis=0) * k; l = 1 / np.sqrt(x * x + y * y + 1); return np.stack([x * l, y * l, l], -1) * 127.5 + 127.5


def rims(im, n, much):   # paint rubbed off on the edges of plates and heads of screws, in short pieces
    b = np.asarray(im, np.float32) / 127.5 - 1; e = ramp(np.hypot(b[..., 0], b[..., 1]), .16, .34); e = np.asarray(Image.fromarray(e).resize((n, n), Image.BICUBIC)); return ramp(e * (1 + .55 * noise(n, 2, 24) + .5 * noise(n, 90)), 2.35 - much, 2.75 - much)


def wear(alb, comp, scr, rub, soft, paint):   # lighter lines and bare metal on the colour; the same places shine
    a = alb.astype(np.float32); m = (soft * 1.1)[..., None]; a += m * paint[..., None]; s = (scr * paint)[..., None]; a += (np.float32([150, 152, 153]) - a) * s * .34; r = (rub * paint)[..., None]; a += (np.float32([172, 173, 171]) - a) * r * .62
    c = comp.astype(np.float32); c[..., 1] += paint * (soft * 5 - 38 * scr - 45 * rub); c[..., 2] = np.maximum(c[..., 2], 150 * rub * paint); c[..., 1] = c[..., 1].clip(45, 250); return a.clip(0, 255), c


def isgray(a): y = luma(a.astype(np.float32)); f = a.astype(np.int16); return ramp(y, 74, 87) * (1 - ramp(y, 126, 138)) * (1 - ramp((f.max(-1) - f.min(-1)).astype(np.float32), 26, 40))


def cockpit():   # 5 px for each mm
    a = np.array(load('COCKPIT_ALBD', TG)).astype(np.float32); old = load('COCKPIT_NORM', TI); yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    # rudder trim knob: worn dark metal, white marks
    x0, y0, R = 4328, 4654, 197; s = np.s_[y0 - R:y0 + R, x0 - R:x0 + R]; p = a[s]; r = np.hypot(xx[s] - x0, yy[s] - y0); y = luma(p); flat = np.where(r < 48, y.min(), 198); ink = ramp(188 - y, 12, 80) * (r > 48) * (r < R - 12); t = np.arctan2(yy[s] - y0, xx[s] - x0)
    turned = 60 + 2.5 * noise(2048, 1.2)[(r * 2).astype(int), (t * 8).astype(int) % 2048] + 26 * ramp(r + 5 * noise(2048, 9)[:2 * R, :2 * R], R - 13, R - 3) - 26 * (r < 46) + 10 * np.cos(2 * t + .6)
    p += ((turned + (226 - turned) * ink)[..., None] * np.float32([1, 1, .985]) - p) * ramp(R - r, 0, 1.5)[..., None]; knob = np.zeros((N, N), np.float32); knob[s] = ramp(R - r, 0, 1.5) * (1 - ink)
    # slot of the landing gear lever: the ragged light border was not on the airplane
    s = np.s_[1000:1262, 5152:5236]; p = a[s]; y = luma(p); p += (np.float32([102, 104.5, 105.5]) - p) * ramp(y, 107, 112)[..., None]
    s = np.s_[2520:2612, 1012:1788]; p = a[s]; red = ramp(p[..., 0] - p[..., 2], 6, 16) * (1 - ramp(luma(p), 110, 150)); p += (np.float32([24, 25, 26]) - p) * red[..., None]   # the caution plate on the pedestal is black
    g = isgray(a)
    # the greener paint of the APU panel and of the landing gear panel, with the brown marks around the fasteners
    for (l, u, r_, d), pts in (((1112, 5072, 2129, 5948), ((1162, 5138), (2082, 5125), (1324, 5902), (1858, 5898))), ((4968, 612, 5573, 1296), ())):
        s = np.s_[u:d, l:r_]; p = a[s]; e = np.minimum(np.minimum(xx[s] - l, r_ - xx[s]), np.minimum(yy[s] - u, d - yy[s])); w = g[s] * ramp(e, 0, 5); p *= 1 + (np.float32([.875, 1.02, .985]) - 1) * w[..., None]
        for x, y in pts: q = np.hypot(xx[s] - x, yy[s] - y) + 9 * noise(2048, 14)[:d - u, :r_ - l]; k = (ramp(62 - q, 0, 40) * w * .42)[..., None]; p += (np.float32([112, 92, 52]) - p) * k
    # clear yellow-green of the trim scales
    b = (a[..., 1] - np.maximum(a[..., 0], a[..., 2]) > 45); b[:2800] = b[4100:] = False; a[b] = a[b] * np.float32([1.85, 1.12, .75])
    legend = ramp(luma(a), 150, 200); soft = noise(N, 60, 200) * .6 + noise(N, 5) * .4; rub = rims(old, N, .4) * (1 - legend); scr = scratches(N, 7000, 10, 150) * (1 - legend); g = np.maximum(isgray(a), 0)
    a, c = wear(a, crisp(load('COCKPIT_COMP', TI), N, 1.4), scr, rub, soft, g); c[..., 1] += (95 - c[..., 1]) * knob; c[..., 2] += (190 - c[..., 2]) * knob; save('COCKPIT_ALBD', a); save('COCKPIT_COMP', c); del c
    save('COCKPIT_NORM', normals(old, .10 * noise(N, 2.2) * g - .30 * legend - .5 * scr * g - .5 * rub * g, .16))


def parts():   # large solids, 1 px for each mm
    S = load('PARTS_ALBD', TG); ok = np.asarray(S).max(-1) > 10; I = fill([S, load('PARTS_COMP', TI), load('PARTS_NORM', TI)], ok)
    a = crisp(I[0], N, 1.6); w = isgray(a); soft = noise(N, 30, 140) * .7 + noise(N, 2) * .3; scr = scratches(N, 9000, 8, 130) * .8; inside = np.asarray(Image.fromarray(ok).resize((N, N)).filter(ImageFilter.MinFilter(3)), np.float32); rub = rims(I[2], N, .45) * inside
    a, c = wear(a, crisp(I[1], N, 1.3), scr, rub, soft, w); save('PARTS_ALBD', a); save('PARTS_COMP', c); del a, c; save('PARTS_NORM', normals(I[2], -.4 * scr * w - .3 * rub * w, .16))


def kit():   # radio heads and the like, 18 px for each mm
    a = crisp(load('KIT_ALBD', TG), N); w = isgray(a); scr = scratches(N, 3500, 30, 420); soft = noise(N, 100, 250) * .6 + noise(N, 12) * .4
    a, c = wear(a, crisp(load('KIT_COMP', TI), N), scr, np.zeros((N, N), np.float32), soft, w); save('KIT_ALBD', a); save('KIT_COMP', c)


def levers():
    for k, d in (('ALBD', TG), ('COMP', TI)): save('LEVERS_' + k, crisp(load('LEVERS_' + k, d), 4096))
    save('LEVERS_NORM', normals(load('LEVERS_NORM', TI), np.zeros((4096, 4096), np.float32), 0))


if __name__ == '__main__':
    only = sys.argv[4:]
    for f in (cockpit, parts, kit, levers):
        if not only or f.__name__ in only: f()
    for f in os.listdir(TG):
        if not only and f[7:-4] not in done: shutil.copy(f'{TG}/{f}', TO)
