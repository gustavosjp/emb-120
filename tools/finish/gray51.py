"""Cockpit, 0.9.11: the pilots' cockpit in one family of aviation gray, overhead and breaker panels included, after the colours that Hudson Frota proposed (cockpit-texturas-reais).
The blue-gray paint of the sheets turns lighter, with just a trace of blue, the legends stay as sharp and get a little lighter with it, the green EFIS panels keep a trace of green; reliefs stay as they were made.
Flat colours of the model follow, the toggles are worn nickel and the glareshield is matt black. python gray51.py <in> <out> <folder of the sheets> <folder for the new sheets>; hires51.py makes the last sheets from them"""
import copy, glob, os, shutil, sys, numpy as np
from PIL import Image
from gl import Gltf
Image.MAX_IMAGE_PIXELS = None
F, O, TI, TO = sys.argv[1:5] if len(sys.argv) > 4 else ('src/pre51/EMB120ER_INTERIOR', 'pkg/EMB120ER_INTERIOR', 'src/pre51', 'texture')
PAINT = np.float32([.970, 1.003, 1.045])   # tint of the gray, luminance 1
TEAL = np.float32([.90, 1.035, .985])
KNOTS = [0, 47, 84, 118, 170, 255], [0, 47, 100, 117, 170, 255]   # luminance of flat paint, before and after
WHITE = 232.   # legends


def box(x, r):   # two passes of a running mean
    for _ in range(2):
        for ax in (0, 1):
            c = np.cumsum(np.pad(x, [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)], 'edge'), axis=ax, dtype=np.float64); n = x.shape[ax]
            x = ((np.take(c, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return x


ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
luma = lambda a: a @ np.float32([.2126, .7152, .0722])


def paintness(a):   # 1 on gray and blue-gray paint, 0 on colours, on black and on white
    y, hi, lo = luma(a), a.max(-1), a.min(-1); blue = a[..., 2] - a[..., 0]
    return ramp(y, 48, 54) * (1 - ramp(y, 135, 150)) * (1 - ramp(hi - lo, 34, 44)) * ramp(blue, -9, -4), y


def panel(a, target=104., r=36):
    """a sheet of panels: the paint around each point goes to the target, what is darker or lighter than the paint keeps its place between black and the legends"""
    a = a.astype(np.float32); H, W = a.shape[:2]; k = 4
    for r_ in (3, 8): b = np.stack([box(a[..., c], r_) for c in range(3)], -1); q = 1 - ramp(np.abs(luma(a) - luma(b)), 3, 6); a += (b - a) * q[..., None]   # steps and specks of the baked shadows, not the drawing
    del b, q; w, y = paintness(a); green = ramp(a[..., 1] - np.maximum(a[..., 0], a[..., 2]), 8, 13) * (y < 80)
    red = lambda x: x[:H // k * k, :W // k * k].reshape(H // k, k, W // k, k).mean((1, 3))
    flat = w * (y < 112); lw = red(flat); num = box(red(flat * y), r); den = box(lw, r); wide, dw = box(red(flat * y), r * 6), box(lw, r * 6)
    loc = np.where(den > .04, num / np.maximum(den, 1e-6), wide / np.maximum(dw, 1e-6)); loc = np.clip(np.asarray(Image.fromarray(loc.astype(np.float32)).resize((W, H), Image.BILINEAR)), 58, 100); del num, den, wide, dw, lw, flat
    lo, up = np.minimum(6, (loc - 45) * .35), 14.; fine = target + (y - loc) * .55   # the mottle of the old paint, quieter; the three pieces meet
    below = 45 + (target - .55 * lo - 45) * np.clip((y - 45) / (loc - lo - 45), 0, 1) ** .62; above = target + .55 * up + (np.minimum(y, 222) - loc - up) * (WHITE - target - .55 * up) / (222 - loc - up)
    new = np.where(y < 45, y, np.where(y < loc - lo, below, np.where(y < loc + up, fine, above)))
    cap = (1 - ramp(a[..., 2] - a[..., 0], 2, 6)) * (1 - ramp(y, 54, 62)); new = new + (y - new) * cap   # black keys, lamps and instrument faces
    sat = a.max(-1) - a.min(-1); blue = a[..., 2] - a[..., 0]; teal = ramp(a[..., 1] - (a[..., 0] + a[..., 2]) / 2, 5, 11) * (y < 105)
    gray = (1 - ramp(sat, 34, 44)) * ramp(blue, -26, -14)   # reds, ambers, greens and the cream of the needles stay; so do the keys, lighter than their legends
    tint = PAINT * (1 - teal[..., None]) + TEAL * teal[..., None]; tint = 1 + (tint - 1) * (1 - ramp(new, target + 12, 200))[..., None]
    a = a + (a * np.float32([1.25, 1.75, .95]) - a) * green[..., None]; gray = gray * (1 - green)   # the band of the trim scale, clear green as on the airplane
    out = new[..., None] * tint; return (a + (out - a) * gray[..., None]).clip(0, 255)


def parts(a):   # the sheet of the solids: flat colours of many parts, no legends
    a = a.astype(np.float32); y = luma(a); sat = a.max(-1) - a.min(-1); blue = a[..., 2] - a[..., 0]; w = ramp(blue, 2, 5) * (1 - ramp(sat, 40, 50)) * ramp(y, 48, 56)
    new = np.interp(y, *KNOTS).astype(np.float32); return (a + (new[..., None] * PAINT - a) * w[..., None]).clip(0, 255)


load = lambda n: np.asarray(Image.open(f'{TI}/EMB120_{n}.PNG').convert('RGB'))
def save(n, a): Image.fromarray((a + .5).clip(0, 255).astype(np.uint8)).save(f'{TO}/EMB120_{n}.PNG', compress_level=6)


if __name__ == '__main__':
    save('COCKPIT_ALBD', panel(load('COCKPIT_ALBD')))
    save('KIT_ALBD', panel(load('KIT_ALBD')))
    save('PARTS_ALBD', parts(load('PARTS_ALBD'))); a = parts(load('LEVERS_ALBD')); w = ramp(luma(a), 150, 190) * (1 - ramp(a.max(-1) - a.min(-1), 40, 60)); save('LEVERS_ALBD', a * (1 + (np.float32([.975, .955, .90]) - 1) * w[..., None]))   # aged ivory grips
    # what stays as Hudson Frota made it: leather, tweed, carpet and floor mat
    for f in glob.glob('data51/*.PNG') or glob.glob(os.path.dirname(os.path.abspath(__file__)) + '/data/data51/*.PNG'): shutil.copy(f, TO)

    g = Gltf(F); d = g.d; MT = [m['name'] for m in d['materials']]; f32 = lambda a: np.ascontiguousarray(a, np.float32); assert 'EMB120_CkHood' not in MT, 'already done'
    lin = lambda c: np.where(np.asarray(c) / 255 <= .04045, np.asarray(c) / 255 / 12.92, ((np.asarray(c) / 255 + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055) * 255
    unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

    # ---- flat colours in the points: the blue-grays turn neutral like the sheets
    n = 0; seen = {}
    for m in d['meshes']:
        for p in m['primitives']:
            if MT[p['material']] not in ('EMB120_CkPaintFine', 'EMB120_CkPlasticFine') or 'COLOR_0' not in p['attributes']: continue
            i = p['attributes']['COLOR_0']
            if i not in seen: c = g.acc(i); s = parts(srgb(c[None, :, :3].astype(np.float64)).astype(np.float32))[0]; o = c.copy(); k = np.abs(s - srgb(c[:, :3])).max(1) > .5; o[k, :3] = lin(s[k]); n += int(k.sum()); seen[i] = g.add(f32(o), d['accessors'][i]['type']) if k.any() else i
            p['attributes']['COLOR_0'] = seen[i]
    print('points repainted', n)

    # ---- toggles: worn nickel, not white metal
    t = d['materials'][MT.index('EMB120_CkToggle_01')]['pbrMetallicRoughness']; t.update(baseColorFactor=[.43, .42, .39, 1], metallicFactor=1, roughnessFactor=.62)

    # ---- rudder trim knob: its knurled rim is dark metal
    for p in g.prim('RUD_TRIM_MESH'):
        if MT[p['material']] == 'EMB120_CkSteelFine': c = g.acc(p['attributes']['COLOR_0']).copy(); c[:, :3] *= .22; p['attributes']['COLOR_0'] = g.add(f32(c), d['accessors'][p['attributes']['COLOR_0']]['type'])

    # ---- coaming of the glareshield: matt black, no grain that breaks the light
    h = copy.deepcopy(d['materials'][MT.index('EMB120_CkPlasticFine')]); h['name'] = 'EMB120_CkHood'; h.pop('normalTexture', None); h['pbrMetallicRoughness']['roughnessFactor'] = 1.6; d['materials'].append(h); HOOD = len(d['materials']) - 1; n = 0
    for p in list(g.prim('CK_GLARESHIELD')):
        if MT[p['material']] != 'EMB120_CkPlasticFine': continue
        c = g.acc(p['attributes']['COLOR_0']); I = g.acc(p['indices']).reshape(-1, 3); k = (np.abs(srgb(c[:, :3].astype(float)) - (27, 28, 30)).max(1) < 2)[I].all(1)
        if not k.any(): continue
        o = c.copy(); o[I[k].ravel(), :3] = lin((21, 21, 22)); q = copy.deepcopy(p); q['material'] = HOOD; q['attributes']['COLOR_0'] = g.add(f32(o), 'VEC3'); q['indices'] = g.add(I[k].astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963); n += int(k.sum()); g.prim('CK_GLARESHIELD').append(q)
        if k.all(): g.prim('CK_GLARESHIELD').remove(p)
        else: p['indices'] = g.add(I[~k].astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)
    assert n > 1000, n; print('coaming', n)

    # ---- the joint between the lining and the frame of the windshields gets its retainer strip, with screws; a closing plate behind the front edge of the overhead panel
    def solid(V, I, mat, rgb, size, see=(0, .45, 4.55)):   # flat faces, turned to the seats
        T = np.asarray(V, float)[np.asarray(I)]; nn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); k = np.linalg.norm(nn, axis=1) > 1e-12; T, nn = T[k], unit(nn[k]); w = (nn * (np.asarray(see) - T.mean(1))).sum(1) < 0; T[w] = T[w][:, ::-1]; nn[w] *= -1
        P = T.reshape(-1, 3); no = np.repeat(nn, 3, 0); return P, no, mat, rgb, size
    def smooth(P, no):   # one normal at each place where the faces meet softly
        _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); s = np.zeros((w.max() + 1, 3)); np.add.at(s, w, no); s = unit(s)[w]; return np.where((s * no).sum(1, keepdims=True) > .8, s, no)
    def emit(P, no, mat, rgb, size):
        r = np.arange(len(P)); ax = np.abs(no).argmax(1); ua, va = np.where(ax == 0, 2, 0), np.where(ax == 1, 2, 1); T = np.zeros_like(P); T[r, ua] = 1; B = np.zeros_like(P); B[r, va] = 1; t = unit(T - no * (T * no).sum(1, keepdims=True)); tg = np.c_[t, np.where((np.cross(no, t) * B).sum(1) < 0, -1., 1.)]
        g.prim('CK_LINING').append({'attributes': {'POSITION': g.add(f32(P), 'VEC3'), 'NORMAL': g.add(f32(no), 'VEC3'), 'TANGENT': g.add(f32(tg), 'VEC4'), 'TEXCOORD_0': g.add(f32(np.c_[P[r, ua], -P[r, va]] / size), 'VEC2'), 'COLOR_0': g.add(f32(np.tile(lin(rgb), (len(P), 1))), 'VEC3')}, 'indices': g.add(np.arange(len(P), dtype=np.uint32).reshape(-1, 1), 'SCALAR', 34963), 'material': mat, 'mode': 4})
    Z = np.load('src/trim51.npz' if os.path.exists('src/trim51.npz') else os.path.dirname(os.path.abspath(__file__)) + '/data/trim51.npz'); A_, S_ = [], []
    for side in 'lr':
        R = Z[side].astype(float); n, m = R.shape[:2]; V = R.reshape(-1, 3); I = [q for i in range(n - 1) for j in range(m - 1) for a in [i * m + j] for q in ((a, a + 1, a + m + 1), (a, a + m + 1, a + m))]; I += [(e, e + 1, e + 2) for e in (0, (n - 1) * m)] + [(e, e + 2, e + 3) for e in (0, (n - 1) * m)]
        P, no, *_ = solid(V, I, 0, 0, 0); A_.append((P, smooth(P, no)))
        mid = (R[:, 1] + R[:, 2]) / 2; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]
        for x in np.arange(.03, s[-1] - .02, .075):   # screws
            i = int(np.searchsorted(s, x)); t = unit(mid[i] - mid[i - 1]); b = unit(R[i, 2] - R[i, 1]); u = np.cross(t, b); u = -u if (u * (np.array([0, .45, 4.55]) - mid[i])).sum() < 0 else u; b = np.cross(u, t); a = np.linspace(0, 2 * np.pi, 13)[:-1]
            K = [mid[i] + (np.cos(a)[:, None] * t + np.sin(a)[:, None] * b) * r + u * h_ for r, h_ in ((.0042, -.0005), (.0038, .0011), (.0022, .0018))]; W = np.concatenate(K + [(mid[i] + u * .002)[None]])
            J = [q for l in (0, 1) for k in range(12) for a0, a1 in [(l * 12 + k, l * 12 + (k + 1) % 12)] for q in ((a0, a1, a1 + 12), (a0, a1 + 12, a0 + 12))] + [(24 + k, 24 + (k + 1) % 12, 36) for k in range(12)]
            T = W[np.array(J)]; nn = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); w = (nn * (T.mean(1) - (mid[i] - u * .004))).sum(1) < 0; T[w] = T[w][:, ::-1]; nn[w] *= -1; S_.append((T.reshape(-1, 3), smooth(T.reshape(-1, 3), np.repeat(nn, 3, 0))))
    emit(*[np.concatenate(x) for x in zip(*A_)], MT.index('EMB120_CkPaintFine'), (126, 129, 131), .25); emit(*[np.concatenate(x) for x in zip(*S_)], MT.index('EMB120_CkSteelFine'), (150, 152, 152), .14)
    for w, y0, z in ((.36, .947, 5.112), (.02, .925, 5.1075)):   # the second one shuts the gap in the middle, behind the handle
        P, no, *_ = solid([(x, y, z) for x in (-w, w) for y in (y0, 1.02)], [(0, 1, 3), (0, 3, 2)], 0, 0, 0); emit(P, no, MT.index('EMB120_CkPaintFine'), (40, 41, 42) if w > .1 else (110, 112, 114), .25)
    print('strip', sum(len(a[0]) for a in A_) // 3, 'screws', len(S_)); g.save(O)
