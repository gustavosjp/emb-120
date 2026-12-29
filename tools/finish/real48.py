"""Cockpit, 0.9.8: every surface had the same gloss and the seats were rows of inflated tubes. Pilots' seats rebuilt after the real ones (tweed cushion cut out at the front for the control column, dark vinyl sides
with piping, back with a tweed panel); glareshield and straps with a surface of their own; plastics, steel and paints that had one flat colour on the shared fine sheets, the colour in the vertices; gloss by kind of
surface in the big sheet; the white specks of the control columns out. Works on pkg after lowspd46.py, or: python real48.py <in> <out> <texture folder in> <texture folder out>"""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from gl import Gltf
Image.MAX_IMAGE_PIXELS = None
A, B, TI, TO = sys.argv[1:5] if len(sys.argv) > 4 else ['pkg/EMB120ER_INTERIOR'] * 2 + ['texture'] * 2
g = Gltf(A); d = g.d; N = d['nodes']; MT = d['materials']; f32 = lambda a: np.ascontiguousarray(a, np.float32); mat = lambda n: next(i for i, m in enumerate(MT) if m['name'] == n)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); st = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


# ---- 1 sheets: tweed and belt webbing
def sheet(name, alb, rough, h, S):
    s = np.where(alb <= .0031308, alb * 12.92, 1.055 * np.clip(alb, 0, 1) ** (1 / 2.4) - .055); Image.fromarray((np.clip(np.stack([s] * 3, -1), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{TO}/EMB120_{name}_ALBD.PNG')
    occ = .72 + .28 * st(h / h.max(), .1, .8); Image.fromarray((np.clip(np.stack([occ, rough, np.zeros((S, S))], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{TO}/EMB120_{name}_COMP.PNG')
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; Image.fromarray(((unit(np.stack([-dx, dy, np.ones_like(h)], -1)) * .5 + .5) * 255 + .5).astype(np.uint8)).save(f'{TO}/EMB120_{name}_NORM.PNG')


def weave(n, S, amp, own, over):   # plain weave, n threads each way: a thread shows where it runs over the other
    r = np.random.default_rng(48); y, x = np.mgrid[0:S, 0:S] / S * n; i, j = x.astype(int) % n, y.astype(int) % n; u, v = x % 1 - .5, y % 1 - .5; up = (i // over + j) % 2 == 0
    warp, weft = r.normal(0, own, (n, n)), r.normal(0, own, (n, n))   # every visible stitch has its own shade: that is what makes tweed
    round_ = lambda a, b: np.sqrt(np.clip(1 - (2 * a) ** 2 * .86, 0, 1)) * (.62 + .38 * np.cos(np.pi * b))
    h = np.where(up, round_(u, v), round_(v, u)); tone = np.where(up, warp[j, i] + .10, weft[j, i] - .10); return h * amp, np.exp(tone), h


H, tone, hh = weave(72, 1024, 2.6, .20, 1); sheet('TTWEED', np.clip(.62 * tone * (.55 + .45 * hh), 0, .98), .93 - .05 * hh, H, 1024)
H, tone, hh = weave(48, 512, 2.2, .04, 2); sheet('TWEBBING', np.clip(.80 * tone * (.70 + .30 * hh), 0, .98), .70 - .10 * hh, H, 512)


def tex(name):
    d['images'].append({'uri': f'../texture/EMB120_{name}.PNG'}); d['textures'].append({'sampler': 0, 'source': len(d['images']) - 1}); return len(d['textures']) - 1


def tiled(name, k, rough=1., metal=1.):   # material on a shared sheet: the sheet's own images if some material uses them already
    t = []
    for q in ('ALBD', 'COMP', 'NORM'):
        i = [i for i, x in enumerate(d['textures']) if d['images'][x['source']].get('uri', '').endswith(f'EMB120_{k}_{q}.PNG')] if all('source' in x for x in d['textures']) else []
        t.append(i[0] if i else tex(f'{k}_{q}'))
    MT.append({'name': 'EMB120_' + name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': t[0]}, 'metallicRoughnessTexture': {'index': t[1]}, 'metallicFactor': metal, 'roughnessFactor': rough}, 'normalTexture': {'index': t[2]}, 'occlusionTexture': {'index': t[1]}, 'doubleSided': True}); return len(MT) - 1


TWEED, VINYL, BELT = tiled('CkTweed', 'TTWEED'), tiled('CkVinyl', 'TLEATHER', .92), tiled('CkBelt', 'TWEBBING'); SHELL = mat('EMB120_CkSeat')


def primitive(P, no, tg, uv, col, I, m):
    return {'attributes': {'POSITION': g.add(f32(P), 'VEC3'), 'NORMAL': g.add(f32(no), 'VEC3'), 'TANGENT': g.add(f32(tg), 'VEC4'), 'TEXCOORD_0': g.add(f32(uv), 'VEC2'), 'COLOR_0': g.add(f32(np.clip(col, 0, 1)), 'VEC3')},
            'indices': g.add(I.astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963), 'material': m, 'mode': 4}


def tangent(P, uv, no, I):   # from the texture coordinates
    e1, e2 = P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]; a, b = uv[I[:, 1]] - uv[I[:, 0]], uv[I[:, 2]] - uv[I[:, 0]]; r = a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)[:, None]; w = np.abs(r)
    T, Bt = np.zeros_like(P), np.zeros_like(P)
    for k in range(3): np.add.at(T, I[:, k], (e1 * b[:, 1:] - e2 * a[:, 1:]) / r * w); np.add.at(Bt, I[:, k], (e2 * a[:, :1] - e1 * b[:, :1]) / r * w)
    t = T - no * (T * no).sum(1, keepdims=True); bad = np.linalg.norm(t, axis=1) < 1e-9; t[bad] = np.cross(no[bad], [.3, .5, .81]); t = unit(t); return np.c_[t, np.where((np.cross(no, t) * Bt).sum(1) < 0, 1., -1.) * -1]


def smooth(P, I):   # normals shared by equal positions
    _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); t = P[I]; c = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); s = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(s, w[I[:, k]], c)
    return unit(s)[w]


# ---- 2 the pilots' seats
class Cushion:
    """Star shaped outline in (u right, v away) and a height w over it, on a frame at(u, v, w). Panels: 'top' in cloth, 'side' in vinyl, a piping between them."""
    def __init__(s, at, outline, centre, low, high, r, H, rings=9):
        n = len(outline); t = unit(np.roll(outline, -1, 0) - np.roll(outline, 1, 0)); nn = np.c_[t[:, 1], -t[:, 0]]; nn *= np.sign(((outline - centre) * nn).sum(1).mean()); c = np.asarray(centre, float); s.at, s.n = at, n
        S = [(outline, np.full(n, w)) for w in np.linspace(low, high - r, 2)]; F = [(outline - nn * r * (1 - np.cos(a)), high - r + r * np.sin(a) + H(outline - nn * r * (1 - np.cos(a))) * np.sin(a)) for a in np.linspace(0, np.pi / 2, 7)]
        q = outline - nn * r; T = [(c + (q - c) * f, high + H(c + (q - c) * f)) for f in np.linspace(1, 0, rings) ** .8]; s.cut = 3   # the seam runs at this ring of the rounded edge
        s.side, s.top = S[:-1] + F[:s.cut + 1], F[s.cut:-1] + T; s.arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[outline, outline[:1]], axis=0), axis=1))]

    def grid(s, R):
        n = s.n + 1; w = lambda a: np.concatenate([a, a[:1]]); Q = np.concatenate([np.c_[w(a), w(b)] for a, b in R]); P = s.at(*Q.T); I = [[k * n + i, k * n + i + 1, (k + 1) * n + i] for k in range(len(R) - 1) for i in range(s.n)] + [[k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i] for k in range(len(R) - 1) for i in range(s.n)]
        I = np.array(I); e = np.ptp(R[-1][0], axis=0).max() < 1e-9   # rings that end in a point: one vertex there, no empty triangles
        if e: z = (len(R) - 1) * n; I = np.minimum(I, z); P, Q = P[:z + 1], Q[:z + 1]
        c = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1); I = I[c > 1e-12]
        return P, Q, I

    def build(s, cloth, vinyl, shade, scale=.17, pipe=.0032, top=None):
        out = []; up = s.at(0, 0, 1.) - s.at(0, 0, 0.)
        for R, m, col in ((s.side, VINYL, vinyl), (s.top, TWEED if top is None else top, cloth)):
            P, Q, I = s.grid(R); no = smooth(P, I); mid = s.at(*np.r_[Q[:, :2].mean(0), Q[:, 2].min()]); mid = np.ravel(mid)
            if ((P - mid) * no).sum() < 0: I = I[:, ::-1]; no = -no
            if m == TWEED or m == top: uv = np.c_[Q[:, 0], -Q[:, 1]] / scale; f = shade(Q)
            else: uv = np.c_[np.tile(s.arc, len(R)), Q[:, 2]] / .16; f = .62 + .38 * st(Q[:, 2], Q[:, 2].min(), Q[:, 2].max())
            tg = tangent(P, uv, no, I)
            if m == TWEED or m == top: t = np.ravel(s.at(1., 0, 0) - s.at(0., 0, 0)); t = unit(t - no * (no @ t)[:, None]); tg = np.c_[t, np.full(len(t), np.median(tg[:, 3]))]   # flat laid: the middle, where the rings end in a point, has no direction of its own
            out.append(primitive(P, no, tg, uv, np.outer(f, col), I, m))
        o, w = s.top[0]; P = s.at(o[:, 0], o[:, 1], w); t = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)); a = unit(np.cross(t, np.broadcast_to(np.ravel(up), t.shape))); b = np.cross(t, a); k = 6; th = np.linspace(0, 2 * np.pi, k, endpoint=False)
        V = (P[:, None] + pipe * (a[:, None] * np.cos(th)[None, :, None] + b[:, None] * np.sin(th)[None, :, None])).reshape(-1, 3); no = unit(V - np.repeat(P, k, 0)); n = s.n
        I = np.array([[i * k + j, (i + 1) % n * k + j, i * k + (j + 1) % k] for i in range(n) for j in range(k)] + [[(i + 1) % n * k + j, (i + 1) % n * k + (j + 1) % k, i * k + (j + 1) % k] for i in range(n) for j in range(k)]); c = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
        if (c * no[I[:, 0]]).sum() < 0: I = I[:, ::-1]
        uv = np.c_[np.repeat(s.arc[:-1], k), np.tile(th * pipe, n)] / .16; out.append(primitive(V, no, tangent(V, uv, no, I), uv, np.outer(np.ones(len(V)), vinyl), I, VINYL)); return out


def rounded(x0, y0, x1, y1, r, m=9, side=8):   # rounded rectangle, r = one radius or (bottom, top)
    r0, r1 = r if isinstance(r, tuple) else (r, r); c = [(x1 - r1, y1 - r1, r1, 0), (x0 + r1, y1 - r1, r1, 90), (x0 + r0, y0 + r0, r0, 180), (x1 - r0, y0 + r0, r0, 270)]; P = [np.array([[cx + q * np.cos(np.radians(a + b)), cy + q * np.sin(np.radians(a + b))] for b in np.linspace(0, 90, m)]) for cx, cy, q, a in c]; out = []
    for i in range(4): e, f = P[i][-1], P[(i + 1) % 4][0]; out += [P[i], np.array([e + (f - e) * t for t in np.linspace(0, 1, side + 2)[1:-1]])]
    return np.concatenate(out)


def strip(line, half, at, col, lift):   # belt lying on a surface: points of the middle (u, v, w), half its width across the run
    L = np.asarray(line, float); t = unit(np.gradient(L[:, :2], axis=0)); a = np.c_[-t[:, 1], t[:, 0]]; R = np.concatenate([np.c_[L[:, :2] + a * k * half, L[:, 2] + lift - (0 if abs(k) < .95 else .0012)] for k in (-1, -.92, .92, 1)]); n = len(L)
    P = at(*R.T); I = np.array([[k * n + i, k * n + i + 1, (k + 1) * n + i] for k in range(3) for i in range(n - 1)] + [[k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i] for k in range(3) for i in range(n - 1)]); no = smooth(P, I); up = np.ravel(at(0, 0, 1.) - at(0, 0, 0.))
    if (no @ up).sum() < 0: I = I[:, ::-1]; no = -no
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; uv = np.c_[np.tile(s, 4), np.repeat([-half, -.92 * half, .92 * half, half], n)] / .06; return primitive(P, no, tangent(P, uv, no, I), uv, np.outer(np.ones(len(P)), col), I, BELT)


def parts(P, I):   # number of the joined piece of every point
    _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); T = w[I]; p = np.arange(w.max() + 1)
    while True:
        m = p[T].min(1); q = p.copy()
        for k in range(3): np.minimum.at(q, T[:, k], m)
        q = q[q]
        if (q == p).all(): return p[w]
        p = q


CLOTH, SKIN, WEB = np.array([.235, .245, .262]), np.array([.040, .042, .046]), np.array([.022, .022, .024])
# the pan: 45 cm wide, front edge cut out for the control column
th = np.linspace(0, 1, 160, endpoint=False); base = rounded(-.224, -.215, .224, .238, (.045, .070), 9, 16); cut = lambda P: P - np.c_[np.zeros(len(P)), st(P[:, 1], .0, .20) * .098 * np.exp(-(np.abs(P[:, 0]) / .070) ** 2.6)]
def dish(P): u, v = P[:, 0], P[:, 1]; return .010 * st(np.abs(u), .10, .20) - .006 * np.exp(-((v + .06) / .12) ** 2) * (1 - st(np.abs(u), .08, .19)) - .010 * st(v, .14, .24) + .008 * st(-v, .10, .21)
seat_at = lambda u, v, w: np.stack(np.broadcast_arrays(u, w, v), -1).astype(float)
ca, sa = np.cos(np.radians(12)), np.sin(np.radians(12)); back_at = lambda u, v, w: np.stack(np.broadcast_arrays(u, .240 + v * ca + w * sa, .060 - v * sa + w * ca), -1).astype(float)
def bolster(P): u, v = P[:, 0], P[:, 1]; return .020 * st(np.abs(u), .125, .185) * (1 - st(v, .10, .30)) + .010 * np.exp(-((v + .13) / .10) ** 2)
def taper(P): return np.c_[P[:, 0] * (1 - .17 * st(P[:, 1], -.02, .33)), P[:, 1]]
soft = lambda Q: .86 + .14 * st(np.abs(Q[:, 0]), .02, .20) if len(Q) else 1
def crown(hu, v0, v1, c=.004): return lambda P: c * (1 - (P[:, 0] / hu) ** 2) * (1 - ((P[:, 1] - (v0 + v1) / 2) / ((v1 - v0) / 2)) ** 2) + .010 * np.exp(-((P[:, 1] + .13) / .10) ** 2)
for tag in 'LR':
    q = g.prim(f'CK_SEAT_SEAT_{tag}_MESH'); new = []
    for p in q:
        nm = MT[p['material']]['name'];
        if nm == 'EMB120_CkParts': continue   # flat belts: made again on the new cushion
        if nm == 'EMB120_CkSeat':
            P = g.acc(p['attributes']['POSITION'])[:, :3]; I = g.acc(p['indices']).reshape(-1, 3).astype(int); c = parts(P, I); keep = [k for k in np.unique(c) if P[c == k, 1].max() < .32]; assert len(keep) == 2, len(keep); I = I[np.isin(c[I[:, 0]], keep)]; p = {**p, 'indices': g.add(I.astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)}
        new.append(p)
    pan = Cushion(seat_at, cut(base), (0, -.05), .316, .4165, .020, dish, 8); new += pan.build(CLOTH, SKIN, soft)
    for s in (-1, 1):
        u = np.linspace(.018, .212, 22); new.append(strip(np.c_[s * u, np.full(22, -.033) - .012 * (u / .2) ** 2, .4165 + dish(np.c_[u, np.full(22, -.033)])], .0225, seat_at, WEB, .0022))
    q[:] = new
    q = g.prim(f'CK_SEAT_BACK_{tag}_MESH'); new = []
    for p in q:
        nm = MT[p['material']]['name']; P = g.acc(p['attributes']['POSITION'])[:, :3]; I = g.acc(p['indices']).reshape(-1, 3).astype(int)
        if nm == 'EMB120_CkSeat': c = parts(P, I); keep = [k for k in np.unique(c) if g.acc(p['attributes']['COLOR_0'])[c == k].mean() < .09]; assert len(keep) == 2, len(keep); I = I[np.isin(c[I[:, 0]], keep)]; p = {**p, 'indices': g.add(I.astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)}
        elif nm == 'EMB120_CkParts':   # shoulder straps, same place, webbing
            v = np.unique(I); no = smooth(P, I) if 0 else g.acc(p['attributes']['NORMAL'])[:, :3].astype(float); uv = np.c_[P[:, 1], P[:, 0]] / .06; p = primitive(P, no, tangent(P.astype(float), uv, no, I), uv, np.outer(np.ones(len(P)), WEB), I, BELT)
        new.append(p)
    new += Cushion(back_at, taper(rounded(-.214, -.318, .214, .312, (.040, .085), 8, 11)), (0, 0), -.028, .034, .018, bolster, 9).build(SKIN * 1.15, SKIN, lambda Q: np.ones(len(Q)), .16, .0028, VINYL)
    for v0, v1 in ((-.292, .038), (.046, .286)):
        new += Cushion(back_at, taper(rounded(-.128, v0, .128, v1, .016, 5, 7)), (0, (v0 + v1) / 2), .020, .046, .008, crown(.128, v0, v1), 9).build(CLOTH, SKIN, soft, .17, .0024)
    new += Cushion(back_at, rounded(-.122, .330, .122, .462, .030, 7, 5), (0, .396), -.018, .046, .020, lambda P: .003 * (1 - (P[:, 0] / .122) ** 2), 7).build(CLOTH, SKIN, soft, .17, .0024); q[:] = new
    p = Cushion(lambda u, v, w: back_at(-u, v, -.036 - w), rounded(-.122, .330, .122, .462, .030, 7, 5), (0, .396), -.019, .002, .010, lambda P: P[:, 0] * 0, 5).build(SKIN, SKIN, lambda Q: np.ones(len(Q)), .16, .0001, VINYL); q += p[:2]   # back of the headrest

# ---- 3 flat colours on the fine sheets, their colour in the vertices
pal = np.asarray(Image.open(f'{TI}/EMB120_PALETTE.PNG').convert('RGB')); atl = np.asarray(Image.open(f'{TI}/EMB120_PARTS_ALBD.PNG').convert('RGB').resize((1024, 1024), Image.BOX)); done = {}; grown = 0


def onsheet(p, m, size, img, gain, thin=None):
    """the primitive on a tiled sheet, each side laid from the axis it faces; points are split where that axis changes"""
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); no = g.acc(p['attributes']['NORMAL'])[:, :3].astype(float); u = g.acc(p['attributes']['TEXCOORD_0']).astype(float) % 1; I = g.acc(p['indices']).reshape(-1, 3).astype(int); n = img.shape[0]
    c = lin(img[(u[:, 1] * n).astype(int) % n, (u[:, 0] * n).astype(int) % n] / 255.) * gain; ax = np.abs(no).argmax(1)
    if thin: c = np.maximum(c, thin)
    r = np.arange(len(P)); ua, va = np.where(ax == 0, 2, 0), np.where(ax == 1, 2, 1); uv = np.c_[P[r, ua], -P[r, va]] / size; T = np.zeros_like(P); T[r, ua] = 1; Bt = np.zeros_like(P); Bt[r, va] = 1; t = unit(T - no * (T * no).sum(1, keepdims=True)); tg = np.c_[t, np.where((np.cross(no, t) * Bt).sum(1) < 0, -1., 1.)]
    q = primitive(P, no, tg, uv, c, I, m); q.update({k: v for k, v in p.items() if k not in ('attributes', 'indices', 'material', 'mode')}); return q


KIND = {'EMB120_CkSteel': ('TMETAL', .14, .92, .90, pal), 'EMB120_CkPlastic': ('TPLAST', .10, .86, 1., pal), 'EMB120_CkPaint': ('TPAINT', .25, 1.1, 1., pal), 'EMB120_CkCloth': ('TLEATHER', .20, 1.4, 1., pal)}
for n in N:
    if 'mesh' not in n: continue
    M = d['meshes'][n['mesh']]
    for k, p in enumerate(M['primitives']):
        nm = MT[p['material']]['name']
        if nm in KIND:
            s, size, rf, mf, img = KIND[nm]
            if nm not in done: done[nm] = tiled(nm[7:] + 'Fine', s, rf, mf)
            M['primitives'][k] = onsheet(p, done[nm], size, img, 1.06)
        elif nm == 'EMB120_CkParts' and n['name'] == 'CK_GLARESHIELD': M['primitives'][k] = onsheet(p, mat('EMB120_CkGlare') if 'EMB120_CkGlare' in [m['name'] for m in MT] else tiled('CkGlare', 'TLEATHER', 1.55), .24, atl, 1.0)

# ---- 4 gloss of each kind of surface in the big sheet (4096), and the specks of the columns
alb = np.asarray(Image.open(f'{TI}/EMB120_PARTS_ALBD.PNG').convert('RGB')).copy(); comp = np.asarray(Image.open(f'{TI}/EMB120_PARTS_COMP.PNG').convert('RGB')).copy(); S = comp.shape[0]; SA = alb.shape[0]


def mask(names, size):
    im = Image.new('L', (size, size), 0); dr = ImageDraw.Draw(im)
    for n in N:
        if 'mesh' in n and any(k in n['name'] for k in names):
            for p in d['meshes'][n['mesh']]['primitives']:
                if MT[p['material']]['name'] != 'EMB120_CkParts': continue
                u = g.acc(p['attributes']['TEXCOORD_0']).astype(float); I = g.acc(p['indices']).reshape(-1, 3).astype(int)
                for t in u[I] * size: dr.polygon([tuple(x) for x in t], fill=255, outline=255)
    return np.asarray(im) > 0


rng = np.random.default_rng(480); k = np.fft.fftfreq(1024) * 1024; r = np.hypot(k[None], k[:, None]); hand = np.fft.ifft2(np.fft.fft2(rng.normal(size=(1024, 1024))) * np.where((r > 8) & (r < 90), 1 / np.maximum(r, 1), 0)).real; hand /= hand.std(); hand = np.asarray(Image.fromarray(hand.astype(np.float32)).resize((S, S), Image.BICUBIC))
dark = np.asarray(Image.fromarray(alb).convert('L').resize((S, S), Image.BOX)).astype(float) < 62
for names, light, black, var in ((('CK_LINING', 'CK_CONSOLE', 'CK_FLOOR', 'CK_FFBOX', 'CK_STOWAGE'), -.12, .02, .035), (('CK_PEDESTAL', 'CK_OVERHEAD', 'CK_MAIN_PANEL'), -.08, -.17, .025), (('YOKE_',), -.14, -.10, .040), (('CK_POST', 'SIDE_WIN'), -.14, 0, .02)):
    m = mask(names, S); G = comp[..., 1].astype(float) / 255; G = np.where(m, np.clip(G + np.where(dark, black, light) + var * np.clip(hand, -2, 2), .26, .95), G); comp[..., 1] = (G * 255 + .5).astype(np.uint8)
def spread(a, m, r):   # mean of the masked points around each one
    w = box(m.astype(np.float32), r); return np.stack([box(a[..., c] * m, r) for c in range(a.shape[-1])], -1) / np.maximum(w, 1e-4)[..., None]


def box(x, r):   # two passes of a running mean
    for _ in range(2):
        for ax in (0, 1):
            c = np.cumsum(np.pad(x, [(r + 1, r) if k == ax else (0, 0) for k in (0, 1)], 'edge'), axis=ax, dtype=np.float64); n = x.shape[ax]; x = ((np.take(c, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return x


m = mask(('YOKE_',), SA); ys, xs = np.nonzero(m); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; a, q = alb[y0:y1, x0:x1].astype(np.float32), m[y0:y1, x0:x1]; L = a.max(2)
k = q & (L > 70) & (a.min(2) > 45); lo = spread(a, k, 9); a[k] = (lo + np.clip(a - lo, -9, 2))[k]; alb[y0:y1, x0:x1] = a.clip(0, 255) + .5; print('yokes', int(k.sum()))   # painted castings: no pale specks, the shadows stay
Image.fromarray(alb).save(f'{TO}/EMB120_PARTS_ALBD.PNG', compress_level=3); Image.fromarray(comp).save(f'{TO}/EMB120_PARTS_COMP.PNG', compress_level=3)
# chips strewn over the flat of the panels: the same noise that put them there (tools/cockpit/textures.py) says where they are; worn edges stay
def fractal(rng, n, base, oct=7, g_=.6):
    o = np.zeros((n, n), np.float32); a = 1
    for i in range(oct): s = base * 2 ** i; o += a * np.asarray(Image.fromarray(rng.random((s, s), np.float32)).resize((n, n), Image.BICUBIC)); a *= g_
    return (o - o.mean()) / o.std()


rng = np.random.default_rng(120); n1 = fractal(rng, 4096, 6); n2 = fractal(rng, 4096, 64, 6, .7); chip = Image.fromarray(((n2 > 2.2) & (n1 > .2)).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7)); im = Image.open(f'{TI}/EMB120_COCKPIT_ALBD.PNG').convert('RGB'); c = np.asarray(chip) > 0
a = np.asarray(im.resize((4096, 4096), Image.BOX), np.float32); L = a.mean(2); lo = spread(a, ~c & (np.abs(L - box(L, 20)) < 14), 14); up = lambda x: np.stack([np.asarray(Image.fromarray(x[..., k]).resize(im.size, Image.BILINEAR)) for k in range(3)], -1)
f = np.array(im); d_ = f.mean(2) - up(lo).mean(2); hole = (np.asarray(chip.resize(im.size)) > 0) & (d_ > 3) & (d_ < 75); f[hole] = (up(lo)[hole] + .5).clip(0, 255); Image.fromarray(f).save(f'{TO}/EMB120_COCKPIT_ALBD.PNG', compress_level=3); print('chips', int(hole.sum()))

# ---- 5 painted panels are smooth: the grain laid over them looked like leather in the simulator
for m in MT:
    x = m.get('extensions', {}).get('ASOBO_material_detail_map')
    if x and m['name'] in ('EMB120_CkAtlas', 'EMB120_CkKeys', 'EMB120_CkParts', 'EMB120_CkPartsClick'): x['detailNormalTexture']['scale'] = .10 if m['name'] in ('EMB120_CkAtlas', 'EMB120_CkKeys') else .05; x['UVScale'] = round(x['UVScale'] * 1.6, 2)
g.save(B); print(B, 'vertices', sum(d['accessors'][p['attributes']['POSITION']]['count'] for n in N if 'mesh' in n for p in d['meshes'][n['mesh']]['primitives']), 'materials', len(MT))
