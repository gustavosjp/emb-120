"""Cockpit, 0.9.8: the control stand after the real one. Grips of the power, condition and flap levers, gust lock, red fuel cut-off stop, raised flap sector with its gates, quadrant painted in the grey of the
panels with the marks of the airplane, and the buttons of the POWER PLANT panel, which now move inside fixed collars. One new sheet, EMB120_LEVERS, painted here. A condition lever goes down to the stop at
FEATHER; pressed there, it passes on to FUEL CUT. python lever49.py <in> <out> <texture folder in> <texture folder out>; the chain keeps what it starts from in src/pre49"""
import os, re, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from gl import Gltf
Image.MAX_IMAGE_PIXELS = None
F, O, TI, TO = sys.argv[1:5] if len(sys.argv) > 4 else ['pkg/EMB120ER_INTERIOR'] * 2 + ['texture'] * 2
g = Gltf(F); d = g.d; N = d['nodes']; ix = {n['name']: i for i, n in enumerate(N)}; MT = [m['name'] for m in d['materials']]; f32 = lambda a: np.ascontiguousarray(a, np.float32); A = np.array; assert 'EMB120_CkLevers' not in MT, 'already done'
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12); lin = lambda c: np.where(A(c) / 255 <= .04045, A(c) / 255 / 12.92, ((A(c) / 255 + .055) / 1.055) ** 2.4)
st = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); FONT = lambda k: next(f for f in (f'C:/Windows/Fonts/{k}', 'C:/Windows/Fonts/arial.ttf') if os.path.exists(f)); GREY = (92, 103, 112)
rng = np.random.default_rng(49)


def noise(h, w, a, b):   # smooth noise with details between a and b cycles across 1024 px
    n = 1024; k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None]) * n; x = np.fft.ifft2(np.fft.fft2(rng.normal(size=(n, n))) * np.where((k > a) & (k < b), 1 / np.maximum(k, 1), 0)).real; x /= x.std(); return np.tile(x, (h // n + 1, w // n + 1))[:h, :w]


# ---- 1 solids. Local axes: x across the airplane (+ = left), a forward, b up; a lever or a part of the drum lives in the axes of the drum
def rpoly(pts, r, m=5):   # polygon with rounded corners
    P = A(pts, float); n = len(P); r = np.broadcast_to(r, n); out = []
    for i in range(n):
        p, u, v = P[i], unit(P[i - 1] - P[i]), unit(P[(i + 1) % n] - P[i])
        if u @ v < -.995 or r[i] < 1e-5: out.append(p); continue
        h = np.arccos(np.clip(u @ v, -1, 1)) / 2; t = r[i] / np.tan(h); c = p + unit(u + v) * r[i] / np.sin(h); s, e = p + u * t - c, p + v * t - c; w = np.pi - 2 * h
        out += [c + (np.sin((1 - q) * w) * s + np.sin(q * w) * e) / np.sin(w) for q in np.linspace(0, 1, m)]
    return A(out)


def dense(P, step): return A([p + (q - p) * t for p, q in zip(P, np.roll(P, -1, 0)) for t in np.arange(0, 1, 1 / max(1, int(np.ceil(np.linalg.norm(q - p) / step))))])


def even(P, n):   # the same outline with evenly spaced points, small kinks gone
    P = P[np.r_[True, np.linalg.norm(np.diff(P, axis=0), axis=1) > 2e-5]]; q = np.r_[P, P[:1]]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, s[-1], n * 6, endpoint=False); P = np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])]
    for _ in range(14): P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
    return P[::6]


def smooth(P, I):
    _, w = np.unique(P.round(6), axis=0, return_inverse=True); w = w.ravel(); t = P[I]; c = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); s = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(s, w[I[:, k]], c)
    return unit(s)[w]


def prim(P, I, uv, m, col=None, no=None):
    I = I[np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) > 1e-13]; no = smooth(P, I) if no is None else no; e1, e2 = P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]; a, b = uv[I[:, 1]] - uv[I[:, 0]], uv[I[:, 2]] - uv[I[:, 0]]; r = a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]; w = np.where(np.abs(r) < 1e-12, 0, np.sign(r))[:, None]
    T, B = np.zeros_like(P), np.zeros_like(P)
    for k in range(3): np.add.at(T, I[:, k], (e1 * b[:, 1:] - e2 * a[:, 1:]) * w); np.add.at(B, I[:, k], (e2 * a[:, :1] - e1 * b[:, :1]) * w)
    t = T - no * (T * no).sum(1, keepdims=True); bad = np.linalg.norm(t, axis=1) < 1e-12; t[bad] = np.cross(no[bad], [.3, .5, .81]); t = unit(t); at = {'POSITION': g.add(f32(P), 'VEC3'), 'NORMAL': g.add(f32(no), 'VEC3'), 'TANGENT': g.add(f32(np.c_[t, np.where((np.cross(no, t) * B).sum(1) < 0, 1., -1.) * -1]), 'VEC4'), 'TEXCOORD_0': g.add(f32(uv), 'VEC2')}
    if col is not None: at['COLOR_0'] = g.add(f32(np.clip(np.broadcast_to(col, P.shape), 0, 1)), 'VEC3')
    return {'attributes': at, 'indices': g.add(I.astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963), 'material': m, 'mode': 4}


def bar(prof, x0, x1, r, dip=(0, 0), rim=.002, xs=1, caps=6):
    """Profile (a, b) drawn along x from x0 to x1, edges rounded with radius r, its ends hollowed by dip inside a rim. Gives points, triangles, place across (0..1), length along the profile from its first point."""
    P = A(prof, float); n = len(P); P = P if (np.roll(P[:, 0], -1) * P[:, 1] - P[:, 0] * np.roll(P[:, 1], -1)).sum() < 0 else P[::-1]; t = unit(unit(np.roll(P, -1, 0) - P) + unit(P - np.roll(P, 1, 0))); inw = np.c_[t[:, 1], -t[:, 0]]; c = P.mean(0); s = np.r_[0, np.cumsum(np.linalg.norm(np.roll(P, -1, 0) - P, axis=1))]
    if ((c - P) * inw).sum() < 0: inw = -inw
    R = []
    for side, x, q in ((0, x0, 1), (1, x1, -1)):
        dd = dip[side]
        edge = [(x + q * r * (1 - np.sin(k)), P + inw * r * (1 - np.cos(k))) for k in np.linspace(0, np.pi / 2, 5)]   # from the long side to the end
        g_ = P + inw * (r + rim); cap = [(x + q * dd * st(A(k), 0, 1) if dd else x, g_ + (c - g_) * k) for k in np.linspace(0, 1, caps)]
        R.append((edge, cap))
    rings = [y for y in reversed(R[0][1])] + [y for y in reversed(R[0][0])] + [(x0 + r + (x1 - x0 - 2 * r) * k, P) for k in np.linspace(0, 1, xs + 1)[1:-1]] + R[1][0] + R[1][1]
    w = lambda q: np.concatenate([q, q[:1]]); V = np.concatenate([np.c_[np.full(n + 1, float(x)), w(q)] for x, q in rings]); m = n + 1; j, i = np.meshgrid(np.arange(len(rings) - 1), np.arange(n), indexing='ij'); k = (j * m + i).ravel(); I = np.concatenate([np.c_[k, k + 1, k + m], np.c_[k + 1, k + m + 1, k + m]])
    e = np.isin(np.repeat(np.arange(len(rings)), m), [len(R[0][1]) + z for z in range(1, 4)] + [len(rings) - len(R[1][1]) - 1 - z for z in range(1, 4)]); T = V[I]; vol = np.einsum('ij,ij->i', T[:, 0], np.cross(T[:, 1], T[:, 2])).sum()
    if vol < 0: I = I[:, ::-1]
    ring = np.repeat(np.arange(len(rings)), m); cap = (ring < caps) | (ring >= len(rings) - caps); return dict(P=V, I=I, x=(V[:, 0] - x0) / (x1 - x0), s=np.tile(s, len(rings)), edge=e, cap=cap, prof=P, len=s)


def lathe(o, axis, prof, seg=24):   # prof: radius, height
    ax = unit(A(axis, float)); u = unit(np.cross(ax, [.31, .77, .55])); v = np.cross(ax, u); th = np.linspace(0, 2 * np.pi, seg + 1); P, I, U = [], [], []; k = 0
    for (r0, h0), (r1, h1) in zip(prof, prof[1:]):   # every step has its own points: crisp edges
        for r, h in ((r0, h0), (r1, h1)): P.append(A(o) + r * (np.cos(th)[:, None] * u + np.sin(th)[:, None] * v) + ax * h); U.append(np.c_[th * .01, np.full(seg + 1, h + r)] / .1)
        i = np.arange(seg) + k; I.append(np.r_[np.c_[i, i + 1, i + seg + 1], np.c_[i + 1, i + seg + 2, i + seg + 1]]); k += 2 * seg + 2
    P, I = np.concatenate(P), np.concatenate(I); T = P[I[0]]; n = np.cross(T[1] - T[0], T[2] - T[0]); m = T.mean(0) - A(o)   # profiles start on the outer wall
    if n @ (m - ax * (m @ ax)) < 0: I = I[:, ::-1]
    return P, I, np.concatenate(U)


# place of a solid: the drum axes (a forward, b up) or turned by deg about the drum axis, with the origin on radius r
def frame(deg=0., r=0., du=0.): t = np.radians(deg); f, u = A([0, -np.sin(t), np.cos(t)]), A([0, np.cos(t), np.sin(t)]); return lambda V: np.c_[V[:, 0] + du, np.zeros((len(V), 2))] + np.outer(V[:, 1], f) + np.outer(V[:, 2] + r, u)


def boxuv(P, no, size): r = np.arange(len(P)); ax = np.abs(no).argmax(1); return np.c_[P[r, np.where(ax == 0, 2, 0)], -P[r, np.where(ax == 1, 2, 1)]] / size


FINE = {'plast': (MT.index('EMB120_CkPlasticFine'), .10), 'steel': (MT.index('EMB120_CkSteelFine'), .14), 'paint': (MT.index('EMB120_CkPaintFine'), .25)}
def plain(S, at, kind, rgb, worn=None, amount=.55):   # solid on a shared sheet, its colour in the points; worn = colour that shows on the edges
    P = at(S['P']); I = S['I'][:, ::-1] if np.linalg.det(at(np.eye(3)) - at(np.zeros((3, 3)))) < 0 else S['I']; no = smooth(P, I); m, size = FINE[kind]; c = np.tile(lin(rgb), (len(P), 1))
    if worn: k = S['edge'] * amount * np.clip(.55 + .6 * np.sin(P @ [911., 1303., 1717.]) * np.sin(P @ [523., -811., 1201.]), 0, 1); c = c + (lin(worn) - c) * k[:, None]
    return prim(P, I, boxuv(P, no, size), m, c, no)
def turned(o, axis, prof, kind, rgb, seg=24): P, I, U = lathe(o, axis, prof, seg); return prim(P, I, U, FINE[kind][0], lin(rgb))


# ---- 2 the sheet of the grips: 8 px for each mm; right of a region = right of the airplane, down = from the front over the top to the back
W = 2048; D = 8000.; alb, rgh, met, hgt = np.full((W, W, 3), 226.), np.full((W, W), .40), np.zeros((W, W)), np.zeros((W, W)); pos = [4, 0]; REG = {}
def region(name, S, rgb, rough, prime, texts=(), wear=1., hard=.34):
    w, h = int((S['P'][:, 0].max() - S['P'][:, 0].min()) * D), int(S['len'][-1] * D); x, y = pos[0], 4; pos[0] += w + 10; assert pos[0] < 1700, pos; yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum(xx, w - 1 - xx) / 8.
    P = S['prof']; q = np.concatenate([P, P[:1]]); t = unit(np.gradient(q, axis=0)); bend = np.abs(np.gradient(np.unwrap(np.arctan2(t[:, 1], t[:, 0]))) / np.maximum(np.gradient(S['len']), 1e-6)); bend = np.interp(yy[:, 0] / D, S['len'], bend); corner = st(bend, 120, 320)[:, None] * np.ones((1, w))   # corners across the piece wear too
    n1, n2, n3 = noise(h, w, 2, 14), noise(h, w, 14, 120), noise(h, w, 90, 400); k = np.maximum(1 - e / 1.6, corner * .8); bare = np.clip((k * 1.5 + .42 * n2 + .30 * n1 - 1.62) * 6, 0, 1) * wear; bare = np.maximum(bare, np.clip((n1 * .8 + n2 * .6 - 3.15) * 5, 0, 1) * wear * .8)
    c = A(rgb, float)[None, None] * (1 + .012 * n1 + .010 * n3)[..., None]; grime = np.clip(.10 + .10 * n1 + .05 * n2, 0, 1)[..., None]; c = c * (1 - grime * .30) + A([112, 98, 76.]) * grime * .30; c = c * (1 - bare[..., None]) + A(prime, float) * (1 + .05 * n3)[..., None] * bare[..., None]
    H = -1.6 * bare + .10 * n3; R = rough + .05 * n1 + .03 * n2 + bare * (.62 - rough); ink = Image.new('L', (w * 3, h * 3)); dr = ImageDraw.Draw(ink)
    for t_, (a, b), u, size, turn in texts:   # t_ stands at the point of the profile next to (a, b)
        v = S['len'][np.linalg.norm(P - A([a, b]), axis=1).argmin()] * D; f = ImageFont.truetype(FONT('arial.ttf'), int(size * 8 * 3 * 1.38)); L = sum(f.getlength(z) + size * 2.4 for z in t_) - size * 2.4; X_ = u * w * 3 - L / 2
        for z in t_: dr.text((X_, v * 3), z, font=f, fill=255, anchor='lm', stroke_width=int(size * .8)); X_ += f.getlength(z) + size * 2.4
    i = np.asarray(ink.resize((w, h), Image.BOX), float) / 255 * np.clip(1.15 - .22 * np.clip(n2, 0, 3), 0, 1); c = c * (1 - i[..., None]) + 22 * i[..., None]; R = R + i * .1; H = H - 2.2 * i
    alb[y:y + h, x:x + w], rgh[y:y + h, x:x + w], hgt[y:y + h, x:x + w] = c, R, H; met[y:y + h, x:x + w] = 0
    sw = pos[2:] or [4]; X0 = REG.get('_x', 4); s = 200; Y0 = 1730; n1, n3 = noise(s, s, 3, 30), noise(s, s, 90, 400); alb[Y0:Y0 + s, X0:X0 + s] = A(rgb, float) * (.95 + .02 * n1 + .01 * n3)[..., None]; rgh[Y0:Y0 + s, X0:X0 + s] = rough + .06 + .04 * n1; hgt[Y0:Y0 + s, X0:X0 + s] = .1 * n3; REG['_x'] = X0 + s + 10
    REG[name] = (x, y, w, h, X0 + s / 2, Y0 + s / 2)
LEV = len(MT)
def grip(S, name, at):
    x, y, w, h, cx, cy = REG[name]; P = at(S['P']); I = S['I'][:, ::-1] if np.linalg.det(at(np.eye(3)) - at(np.zeros((3, 3)))) < 0 else S['I']; no = smooth(P, I); cap = S['cap'][I].any(1); uv = np.c_[x + .5 + (1 - S['x']) * (w - 1), y + .5 + S['s'] / S['len'][-1] * (h - 1)] / W
    m = S['P'][:, 1:].mean(0); cu = np.c_[cx + (S['P'][:, 1] - m[0]) * 3000, cy - (S['P'][:, 2] - m[1]) * 3000] / W; return [prim(P, I[~cap], uv, LEV, None, no), prim(P, I[cap], cu, LEV, None, no)]


WHITE, YEL = (229, 229, 224), (226, 158, 22); circle = lambda r, n=40: A([[r * np.cos(t), r * np.sin(t)] for t in np.linspace(np.pi * .25, np.pi * 2.25, n, endpoint=False)])
# power grip: cylinder 41 mm across, GO AROUND on the side of the pilots, hollow end with the button in it
gp = circle(.0205) + [0, .272]; Gp = [bar(gp, -.0325, .0325, .0022, dip, .0022) for dip in ((0, .0030), (.0030, 0))]; Gp = {1: Gp[0], -1: Gp[1]}
region('power', Gp[1], WHITE, .36, (150, 146, 136), [('GO AROUND', (-.0190, .2797), .5, 4.4, 0)], .55)
# condition grip: flat block with two scoops for the fingers across its top
z = np.linspace(-1, 1, 25); top = np.c_[z[::-1] * .0235, .2835 + .0024 * np.cos(z * 2 * np.pi)[::-1] + .0018 * z[::-1]]; cp = dense(rpoly(np.r_[[[-.0262, .2590], [.0262, .2590]], [[.0262, .2885]], top[1:-1], [[-.0262, .2850]]], np.r_[.0040, .0040, .0042, np.zeros(23), .0042], 4), .004); cp = even(cp, 64)
Gc = bar(cp, -.0187, .0187, .0030, xs=1); region('cond', Gc, WHITE, .38, (150, 146, 136), (), .5)
# flap grip: hollow-ended wedge with the name on its face; its axes are the panel's: a forward, b up from the panel
fp = dense(rpoly([[-.0215, .0720], [-.0150, .1010], [.0070, .1080], [.0140, .1010], [.0010, .0730], [-.0120, .0640]], [.0060, .0065, .0065, .0070, .0080, .0060], 5), .006); Gf = bar(fp, -.0225, .0225, .0022, (.0050, .0050), .0024); region('flap', Gf, WHITE, .30, (92, 88, 78), [('FLAP', (-.0185, .0875), .5, 8.2, 0)], .9)
# gust lock block, in the drum axes turned to its place
bp = dense(rpoly([[-.0170, -.0040], [-.0130, .0165], [.0150, .0290], [.0215, .0230], [.0100, -.0060]], [.0035, .0030, .0040, .0040, .0035], 5), .006); Gb = [bar(bp, .0045, .0290, .0018, (0, .0090), .0028), bar(bp, -.0250, -.0045, .0018, (.0040, 0), .0028)]
region('gustL', Gb[0], YEL, .44, (120, 122, 100), [('GUST', (-.0142, .0105), .5, 4.4, 0), ('LOCK', (-.0158, .0020), .5, 4.4, 0)], 1.25); region('gustR', Gb[1], YEL, .44, (120, 122, 100), (), 1.5)


def curved(name, w, a0, a1, r, marks, left):   # cheek of the flap sector: painted face with the numbers
    x, h = pos[0] if pos[0] > 1700 else 1700, int((a1 - a0) * np.pi / 180 * r * D); pos[0] = x + int(w * D) + 10; w = int(w * D); y = 4; yy, xx = np.mgrid[0:h, 0:w]; n1, n2, n3 = noise(h, w, 2, 14), noise(h, w, 14, 120), noise(h, w, 90, 400)
    e = np.minimum(xx, w - 1 - xx) / 8.; b = np.clip(((1 - e / .7) * 1.2 + .5 * n2 + .4 * n1 - 1.1) * 3, 0, 1); b = np.maximum(b, np.clip((n1 * .8 + n2 * .6 - 2.7) * 4, 0, 1)); c = A(GREY, float) * (1 + .02 * n1 + .012 * n3)[..., None]; c = c * (1 - b[..., None]) + A([150, 152, 148.]) * b[..., None]; ink = Image.new('L', (w * 3, h * 3)); dr = ImageDraw.Draw(ink)
    for t, a in marks: f = ImageFont.truetype(FONT('arial.ttf'), 120); dr.text((w * 3 * (.42 if left else .5), (a1 - a) / (a1 - a0) * h * 3), t, font=f, fill=255, anchor='mm', stroke_width=2)
    i = np.asarray(ink.resize((w, h), Image.BOX), float)[..., None] / 255; alb[y:y + h, x:x + w] = c * (1 - i) + 222 * i; rgh[y:y + h, x:x + w] = .46 + .04 * n1 - .1 * b; met[y:y + h, x:x + w] = b * .6; hgt[y:y + h, x:x + w] = -1.2 * b + .1 * n3; REG[name] = (x, y, w, h)
FR, FA = .1690, 24.; curved('sectL', .0125, -FA, FA, FR, (('0°', 20.5), ('15°', 7), ('25°', -7), ('45°', -20.5)), True); curved('sectR', .0125, -FA, FA, FR, (('25°', -7), ('45°', -20.5)), False)
nx, ny = -(np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / 2 * .55, (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) / 2 * .55; nn = unit(np.stack([nx, ny, np.ones_like(nx)], -1)); save = lambda a, k: Image.fromarray((np.clip(a, 0, 255) + .5).astype(np.uint8)).save(f'{TO}/EMB120_LEVERS_{k}.PNG', compress_level=4)
save(alb, 'ALBD'); save(np.stack([np.ones((W, W)), np.clip(rgh, .2, .95), np.clip(met, 0, 1)], -1) * 255, 'COMP'); save((nn * .5 + .5) * 255, 'NORM'); tx = []
for k in ('ALBD', 'COMP', 'NORM'): d['images'].append({'uri': f'../texture/EMB120_LEVERS_{k}.PNG'}); d['textures'].append({'sampler': 0, 'source': len(d['images']) - 1}); tx.append(len(d['textures']) - 1)
d['materials'].append({'name': 'EMB120_CkLevers', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': tx[0]}, 'metallicRoughnessTexture': {'index': tx[1]}, 'metallicFactor': 1, 'roughnessFactor': 1}, 'normalTexture': {'index': tx[2]}, 'extensions': {'ASOBO_tags': {'tags': ['Collision']}}})

# ---- 3 the levers
def mesh(n): return d['meshes'][N[ix[n]]['mesh']]
def drop(n, *mats): M = mesh(n); M['primitives'] = [p for p in M['primitives'] if not any(d['materials'][p['material']]['name'][7:].startswith(k) for k in mats)]
def shade(p, k, ok): c = g.acc(p['attributes']['COLOR_0'])[:, :3].astype(float).copy(); m = ok(g.acc(p['attributes']['POSITION'])[:, :3]); c[m] *= k; p['attributes'] = dict(p['attributes'], COLOR_0=g.add(f32(c), 'VEC3'))
here = lambda V: V[:, [0, 2, 1]]   # a lever stands on the axis of the drum: up, then forward
for i in (1, 2):
    e = 1 if i == 1 else -1; n = f'POWER_LEVER_{i}_MESH'; drop(n, 'CkLeverPlastic', 'CkPaintFine'); M = mesh(n)['primitives']; [shade(p, .30, lambda P: np.abs(P[:, 0]) < .0031) for p in M]
    M += grip(Gp[e], 'power', here); M.append(turned([e * .0290, .272, 0], [e, 0, 0], [(.0066, 0), (.0066, .0016), (.0054, .0026), (.0054, .0042), (.0044, .0050), (0, .0052)], 'plast', (16, 16, 18)))
    q = dense(rpoly([[-.0150, .2390], [-.0165, .2530], [-.0040, .2590], [.0070, .2530], [.0040, .2370]], .0050, 4), .005); M.append(plain(bar(q, *sorted((-e * .0005, -e * .0290)), .0042), here, 'paint', (74, 80, 86), (140, 142, 142)))   # cast reverse latch under the inner half
    n = f'CONDITION_LEVER_{i}_MESH'; drop(n, 'CkLeverPlastic'); M = mesh(n)['primitives']; [shade(p, .30, lambda P: np.abs(P[:, 0]) < .0031) for p in M]; M += grip(Gc, 'cond', here)

# red stop: a foot across each slot with an ear on its outer side; at FEATHER the arm of the lever rests on the foot
drop('FEATHER_STOP_MESH', 'CkPlastic'); M = mesh('FEATHER_STOP_MESH')['primitives']; RED, OLD = (176, 30, 24), (206, 176, 104); at = frame(-7.8, .178)   # its front edge where the arm of a lever at FEATHER ends
def slab(x0, x1, a0, a1, b0, b1, r=.0012): return bar(dense(rpoly([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], r, 3), .006), x0, x1, r, caps=2)
for q in ((-.0630, -.0330, -.0058, .0012, .0035, .0125), (-.0366, -.0330, -.0058, .0135, .0035, .0150), (-.0975, -.0670, -.0058, .0012, .0035, .0125), (-.0975, -.0939, -.0058, .0135, .0035, .0150)): M.append(plain(slab(*q), at, 'plast', RED, OLD, .55))

# gust lock: free at 47 degrees; block, bar with its tab and the hook that runs in the slot of the outer guide, steel tongue in the middle
drop('GUST_LOCK_MESH', 'CkPlastic'); M = mesh('GUST_LOCK_MESH')['primitives']; at = frame(47, .184, .002); Y2 = (150, 156, 150)
for S, n in zip(Gb, ('gustL', 'gustR')): M += grip(S, n, at)
at = frame(45, .184)
for q in ((.0280, .1230, -.0050, .0060, .0010, .0085), (.0560, .0800, .0010, .0060, .0060, .0230), (.1170, .1230, -.0075, .0075, -.0130, .0085)): M.append(plain(slab(*q, .0024 if q[5] > .02 else .0014), at, 'plast', YEL, (150, 150, 128), .5))
S = bar(dense(rpoly([[-.0200, -.0130], [-.0152, .0005], [-.0140, .0180], [.0120, .0296], [.0170, .0270], [.0100, .0200], [-.0080, .0130], [-.0100, -.0010], [-.0150, -.0150]], .0012, 3), .005), -.0040, .0040, .0008); M.append(plain(S, frame(47, .184, .002), 'paint', (128, 118, 92), (206, 152, 36), .7))

# flap lever: dark arm with a saddle that rides the sector, the grip on top
AFT = (A([0, -.158, 4.760001]), A([[-1, 0, 0], [0, .0469568, .99889692], [0, .99889692, -.0469568]])); fo = A(N[ix['FLAP_LEVER']]['translation'], float); H0 = -((fo - AFT[0]) @ AFT[1][2]); lever = lambda V: np.c_[V[:, 0], np.zeros((len(V), 2))] + np.outer(V[:, 1], AFT[1][1]) + np.outer(V[:, 2], AFT[1][2])
def arcs(a0, a1, r0, r1, n=14): t = np.radians(np.linspace(a0, a1, n)); return np.r_[np.c_[np.sin(t) * r1, np.cos(t) * r1], np.c_[np.sin(t) * r0, np.cos(t) * r0][::-1]]
mesh('FLAP_LEVER_MESH')['primitives'][:] = []; M = mesh('FLAP_LEVER_MESH')['primitives']; DARK, BARE = (48, 49, 51), (150, 146, 138)
M.append(plain(bar(dense(rpoly([[-.0030, .1500], [.0030, .1500], [.0030, H0 + .0850], [-.0030, H0 + .0850]], .0010, 3), .010), -.0085, .0085, .0010), lever, 'paint', DARK, BARE)); M.append(plain(bar(arcs(-9.5, 1.2, .1640, .1735), -.0165, .0165, .0012), lever, 'paint', (40, 41, 43), BARE))
for x in (-.0150, .0050): M.append(plain(bar(arcs(-8.4, -2.8, .1720, .1760, 8), x, x + .0100, .0010), lever, 'steel', (150, 144, 136), (206, 200, 190)))
M = mesh('FLAP_BLOCK'); t = A(N[ix['FLAP_BLOCK']]['translation'], float); M['primitives'] = grip(Gf, 'flap', lambda V: lever(np.c_[V[:, :2], V[:, 2] + H0]) - t)

# flap sector on the panel: two painted cheeks, a dark well between them and the worn steel gates
T0, KNOBS = [], []; put = lambda V: lever(V) + fo; WELL = .0085
for name, x0, x1 in (('sectL', .0085, .0210), ('sectR', -.0210, -.0085)):
    x, y, w, h = REG[name]; n = 40; a = np.radians(np.linspace(-FA, FA, n)); V = np.concatenate([np.c_[np.full(n, q), np.sin(a) * FR, np.cos(a) * FR] for q in (x0, x1)]); P = put(V); k = np.arange(n - 1); I = np.r_[np.c_[k, k + 1, k + n], np.c_[k + 1, k + n + 1, k + n]]; no = lever(np.c_[np.zeros(2 * n), np.tile(np.sin(a), 2), np.tile(np.cos(a), 2)])
    if (np.cross(P[I[0, 1]] - P[I[0, 0]], P[I[0, 2]] - P[I[0, 0]]) @ no[0]) < 0: I = I[:, ::-1]
    uv = np.c_[x + np.repeat([1., 0.] if 1 else 0, n) * (w - 1) + .5, y + .5 + (1 - np.tile(np.linspace(0, 1, n), 2)) * (h - 1)] / W; T0.append(prim(P, I, uv, LEV, None, no)); S = bar(arcs(-FA, FA, .1500, FR - .0002, 30), x0, x1, .0004, caps=2); T0.append(plain(S, put, 'paint', GREY))
T0.append(plain(bar(arcs(-FA, FA, .1450, .1575, 24), -.0086, .0086, .0003, caps=2), put, 'paint', (14, 14, 15)))
for a0, a1, r1 in ((-20.5, -9.5, .1655), (-5.0, 5.0, .1630), (9.0, 20.5, .1655)):
    for x in (-.0078, .0022): T0.append(plain(bar(arcs(a0, a1, .1560, r1, 9), x, x + .0056, .0008, caps=2), put, 'steel', (128, 122, 114), (196, 184, 160)))
T0.append(plain(bar(arcs(-FA, FA, .1600, .1625, 30), .0232, .0247, .0006, caps=2), put, 'steel', (170, 172, 172)))
M = mesh('CK_PEDESTAL')['primitives']; M += T0
# dark metal of the pedestal round the quadrant: the sides of the guides in the colour of their faces
for p in M:
    if 'COLOR_0' in p['attributes'] and p not in T0:
        P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); r, a = np.hypot(P[:, 1] + .249, P[:, 2] - 5.126), np.degrees(np.arctan2(P[:, 2] - 5.126, P[:, 1] + .249)); k = (r > .1651) & (r < .1786) & (np.abs(P[:, 0]) < .1385) & (np.abs(a) < 56)
        if k.any(): c = g.acc(p['attributes']['COLOR_0'])[:, :3].astype(float).copy(); c[k] = lin(GREY) * .8; p['attributes'] = dict(p['attributes'], COLOR_0=g.add(f32(c), 'VEC3'))
for u in (-.0835, -.0575): t = np.radians(2.); n = A([0, np.cos(t), np.sin(t)]); M.append(turned(A([-u, -.249, 5.126]) + n * .1778, n, [(.0027, 0), (.0027, .0006), (.0021, .0012), (0, .0013)], 'steel', (196, 198, 198), 16))

for u, a in ((-.0705, -39.5), (.065, -39.5)): t = np.radians(a); n = A([0, np.cos(t), np.sin(t)]); KNOBS.append((A([-u, -.249, 5.126]) + n * .178, n))
for p in M:   # the plain friction knobs go, fluted ones come
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); I = g.acc(p['indices']).reshape(-1, 3).astype(int); gone = np.zeros(len(I), bool)
    for o, n in KNOBS: h = (P - o) @ n; gone |= ((np.linalg.norm(P - o - h[:, None] * n, axis=1) < .0135) & (h > .0004) & (h < .05))[I].all(1)
    if gone.any(): print('knobs', d['materials'][p['material']]['name'], gone.sum(), ((P[np.unique(I[gone])] - KNOBS[0][0]) @ KNOBS[0][1]).max().round(4)); p['indices'] = g.add(I[~gone].astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)
for o, n in KNOBS:
    P, I, uv = lathe(o, n, [(.0126, 0), (.0126, .0030), (.0112, .0036), (.0108, .0170), (.0098, .0184), (.0000, .0188)], 48); h = (P - o) @ n; q = P - o - h[:, None] * n; r = np.linalg.norm(q, axis=1); w = np.r_[np.tile(np.arange(49), len(P) // 49)]; k = (h > .0034) & (h < .0186) & (r > .009); P = P - q * (k * (w % 4 == 2) * .085 + k * (w % 2 == 1) * .02)[:, None]; M.append(prim(P, I, uv, FINE['plast'][0], lin((20, 21, 23))))

# ---- 4 the face of the quadrant on the big sheet: 5.2 px for each mm across, 15 px for each degree of the drum
K = {t: Image.open(f'{TI}/EMB120_COCKPIT_{t}.PNG').convert('RGB') for t in ('ALBD', 'COMP', 'NORM', 'EMIS')}; X0, Y0, X1, Y1 = 2262, 2500, 3702, 4057; SS = 2; w, h = X1 - X0, Y1 - Y0; U = lambda u: (5198.6 * u + 2981.89 - X0) * SS; V_ = lambda a: (3278.69 - 14.9738 * a - Y0) * SS
GUIDES = [(-.138, -.112), (-.098, -.043), (-.029, .038), (.052, .078), (.092, .138)]; paint, ink, slot = (Image.new('L', (w * SS, h * SS)) for _ in range(3)); dp, di, ds = map(ImageDraw.Draw, (paint, ink, slot)); [dp.rectangle([U(a), 0, U(b), h * SS], fill=255) for a, b in GUIDES]
def text(u, a, t, mm, sp=.18): f = ImageFont.truetype(FONT('arial.ttf'), int(mm * 5.2 * SS * 1.38)); s = mm * 5.2 * SS * sp; L = sum(f.getlength(c) + s for c in t) - s; x = U(u) - L / 2; [(di.text((x + sum(f.getlength(q) + s for q in t[:i]), V_(a)), c, font=f, fill=255, anchor='lm', stroke_width=1)) for i, c in enumerate(t)]; return L / 2 / SS / 5198.6
line = lambda u0, u1, a, mm=.55: di.rectangle([U(u0), V_(a) - mm * 5.2 * SS / 2, U(u1), V_(a) + mm * 5.2 * SS / 2], fill=255)
def marked(u, a, t, mm, half): q = text(u, a, t, mm) + .0016; line(u - half, u - q, a); line(u + q, u + half, a)
C = -.0705; marked(C, 28, 'MAX', 3.2, .0235); [text(C, 20 - 3.1 * i, c, 4.2) for i, c in enumerate('POWER')]; marked(C, -4, 'FLT IDLE', 3.2, .0235); [line(C - .0165, C + .0165, -4 - 2.4 * i) for i in (1, 2, 3, 4)]; marked(C, -16, 'GND IDLE', 3.2, .0235); [line(C - .0165, C + .0165, -16 - 2.4 * i) for i in (1, 2, 3, 4, 5)]
for u, q in ((-.1165, 1), (-.0245, -1)): [text(u - q * .0032, -20.5 - 2.0 * i, c, 2.6) for i, c in enumerate('REV')]; [line(*sorted((u, u + q * .0036)), -19 - 2.2 * i, .5) for i in range(5)]
C = .065; marked(C, 28, 'MAX RPM', 2.4, .0118); [text(C, 21 - 3.1 * i, c, 4.2) for i, c in enumerate('COND')]; marked(C, 0, 'MIN RPM', 2.4, .0118); [line(C - .0095, C + .0095, -2.6 - 2.2 * i) for i in range(6)]; text(.0215, -16, 'FEATHER', 2.4); text(.1112, -16, 'FEATHER', 2.4); text(.004, -43, 'FRICTION LOCK', 4.0); text(-.1305, 47.5, 'FREE', 2.5); text(-.125, -1.5, 'LOCKED', 2.8)
for u, a0, a1, q in ((-.1200, 49, 3, .0026), (.0, 50, -5, .0034)): ds.rounded_rectangle([U(u - q), V_(a0), U(u + q), V_(a1)], q * 5198.6 * SS, fill=255)
small = lambda im: np.asarray(im.resize((w, h), Image.BOX), float) / 255; paint, ink, slot = map(small, (paint, ink, slot)); edge = np.clip(paint - np.asarray(Image.fromarray((paint * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(7)), float) / 255, 0, 1); rim = np.clip(np.asarray(Image.fromarray((slot * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)), float) / 255 - slot, 0, 1)
for u in (-.018, .026, .125, -.126): yy, xx = np.mgrid[0:h, 0:w]; paint[np.hypot(xx - U(u) / SS, yy - (4057 - 60 - Y0)) < 21] = 0   # the four screws stay as they are
n1, n2, n3 = noise(h, w, 2, 12), noise(h, w, 12, 90), noise(h, w, 90, 380); worn = np.clip(edge * (.55 + .5 * n2 + .3 * n1), 0, 1); c = A(GREY, float) * (1 + .022 * n1 + .010 * n2 + .010 * n3)[..., None]; c = c + (A([164, 168, 168]) - c) * (worn * .75)[..., None]; c = c + (A([150, 156, 160]) - c) * (rim * .6)[..., None]; c = c * (1 - slot[..., None]) + 12 * slot[..., None]; c = c * (1 - ink[..., None]) + 224 * ink[..., None]
def lay(t, v, m): s = K[t].width // 4096; b = tuple(int(q * s / 2) for q in (X0, Y0, X1, Y1)); im = K[t]; o = np.asarray(im.crop(b), float); z = (b[2] - b[0], b[3] - b[1]); r = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize(z, Image.BOX)); m = r(m)[..., None]; v = np.stack([r(np.broadcast_to(v[..., k], (h, w))) for k in range(3)], -1); im.paste(Image.fromarray((o * (1 - m) + v * m + .5).clip(0, 255).astype(np.uint8)), b[:2])
lay('ALBD', c, paint); lay('COMP', np.stack([np.full((h, w), 255.) * (1 - .75 * slot), 255 * (.43 + .035 * n1 + .02 * n2 - .08 * worn + .3 * slot), 255 * .5 * worn], -1), paint); lay('EMIS', ink[..., None] * A([255., 190, 98]), paint); lay('NORM', np.stack([128 + 3 * n3, 128 + 3 * np.roll(n3, 7, 0), np.full((h, w), 254.)], -1), paint)

# ---- 5 POWER PLANT buttons: collars that stay, blue-black buttons that go in; low pitch stop 2 has a flat ring, as on the airplane
OV = -unit(A([0, .0585, .0120])); T1, numbers, FEET = [], [], []
for n, r, hc, rb, hb in (('SLPS1', .0088, .0068, .0046, .0032), ('SLPS2', .0084, .0026, .0050, .0062), ('NPOS1', .0098, .0088, .0046, .0024), ('NPOS2', .0098, .0088, .0046, .0024), ('PAUX1', 0, 0, .0052, .0068), ('PAUX2', 0, 0, .0052, .0068)):
    M = mesh(f'PR_OH_{n}_M'); q = M['primitives'][0]; P = g.acc(q['attributes']['POSITION'])[:, :3].astype(float); t = A(N[ix[f'PR_OH_{n}']]['translation'], float); m = (P.min(0) + P.max(0)) / 2; b = m + OV * ((P - m) @ OV).min()   # middle of the foot
    if hc: k = r * .80; T1.append(turned(b + t, OV, [(r, -.002), (r * .97, hc * .6), (r * .94, hc), (k, hc), (k * .92, .0004), (rb * 1.02, .0004)] if hc > .004 else [(r, -.002), (r, hc * .7), (r * .95, hc), (rb * 1.05, hc), (rb * 1.05, 0)], 'plast', (96, 99, 103), 40))
    FEET.append((b + t, .0118 if hc else .0085))
    M['primitives'] = [turned(b, OV, [(rb * 1.12, -.002), (rb * 1.12, hb * .45), (rb, hb * .5), (rb, hb * .86), (rb * .86, hb), (0, hb * 1.02)], 'plast', (22, 24, 34), 32)]
    if n[:4] == 'SLPS': numbers.append((b + t, n[-1]))
for p in mesh('CK_OVERHEAD')['primitives']:   # the old collars go
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); I = g.acc(p['indices']).reshape(-1, 3).astype(int); gone = np.zeros(len(I), bool)
    if d['materials'][p['material']]['name'] == 'EMB120_CkAtlas': continue
    for b, r in FEET:
        h = (P - b) @ OV; k = (np.linalg.norm(P - b - h[:, None] * OV, axis=1) < r) & (h > -.004) & (h < .03)
        near = np.linalg.norm(P - b, axis=1) < .021; on = k[I].all(1); _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel()[I]; seen = np.zeros(w.max() + 1, bool); ok = near[I].all(1)
        while on.any():   # the whole piece, not only what lies under the button
            seen[w[on].ravel()] = True; new = ok & seen[w].any(1); new &= ~on
            if not new.any(): break
            on |= new
        gone |= on
    if gone.any(): print('collars', d['materials'][p['material']]['name'], gone.sum()); p['indices'] = g.add(I[~gone].astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)
mesh('CK_OVERHEAD')['primitives'] += T1; J = [ImageDraw.Draw(K[t]) for t in ('ALBD', 'EMIS')]
def drawn(P0):   # where the drawing of the panel has a place
    best = None
    for nd in ('CK_OVERHEAD', 'CK_OVERHEAD_EMIS'):
        for p in mesh(nd)['primitives']:
            if d['materials'][p['material']]['name'] != 'EMB120_CkAtlas': continue
            P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); I = g.acc(p['indices']).reshape(-1, 3).astype(int); uv = g.acc(p['attributes']['TEXCOORD_0']).astype(float); a, e1, e2 = P[I[:, 0]], P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]; c = np.cross(e1, e2); q = (c * c).sum(1); q = np.where(q < 1e-20, 1, q); w_ = P0 - a; s = (np.cross(w_, e2) * c).sum(1) / q; v = (np.cross(e1, w_) * c).sum(1) / q; dist = np.abs((w_ * c).sum(1)) / np.sqrt(q); ok = (s >= 0) & (v >= 0) & (s + v <= 1) & (dist < .006) & (np.sqrt(q) > 1e-7)
            for i in np.nonzero(ok)[0]:
                if best is None or dist[i] < best[0]: best = (dist[i], uv[I[i, 0]] + s[i] * (uv[I[i, 1]] - uv[I[i, 0]]) + v[i] * (uv[I[i, 2]] - uv[I[i, 0]]))
    assert best, 'no drawing under the button'; return best[1] * 8192
for b, r in FEET:   # the wide dark rounds drawn under the old collars go
    if r < .01: continue
    x, y = np.round(drawn(b)).astype(int); q = (x - 80, y - 80, x + 80, y + 80); a = np.asarray(K['ALBD'].crop(q), float); yy, xx = np.mgrid[-80:80, -80:80]; k = (np.hypot(xx, yy) < 79) & (a.sum(2) < 183) & (a[..., 2] - a[..., 0] < 7); base = np.median(a[(a[..., 2] - a[..., 0] >= 7) & (a.sum(2) < 240)], axis=0); k = np.asarray(Image.fromarray((k * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.2)), float)[..., None] / 255
    print('round', x, y, base, k.mean().round(2)); n_ = noise(160, 160, 8, 200)[..., None]; K['ALBD'].paste(Image.fromarray((a * (1 - k) + (base + n_ * 1.2) * k + .5).clip(0, 255).astype(np.uint8)), q[:2])
for b, t in numbers:   # 1 and 2 under them
    x, y = drawn(b + unit(A([0, -.0120, .0585])) * .0128); f = ImageFont.truetype(FONT('ARIALNB.TTF'), 16); J[0].text((x, y), t, font=f, fill=(214, 214, 208), anchor='mm'); J[1].text((x, y), t, font=f, fill=(255, 190, 98), anchor='mm')
for t, im in K.items(): im.save(f'{TO}/EMB120_COCKPIT_{t}.PNG', compress_level=3)
# old numbers beside the flap lever: covered with the grain of the plate next to them
for t in ('ALBD', 'EMIS'):
    im = Image.open(f'{TI}/EMB120_KIT_{t}.PNG').convert('RGB'); px = lambda u, v: (int(2640 + (u + 29) * 9), int(2060 + (99 - v) * 9)); s = im.crop((*px(-28.4, 48), *px(-15.6, 36)))
    for u, v in ((-28.4, 68), (-28.4, 26), (-28.4, -14), (-28.4, -56)): im.paste(s, px(u, v))
    s = im.crop((*px(19.6, 48), *px(28.6, 36))); [im.paste(s, px(19.6, v)) for v in (-14, -56)]; im.save(f'{TO}/EMB120_KIT_{t}.PNG', compress_level=3)

# ---- 6 the stop: a lever that rests at FEATHER passes on only if it is pressed there (or the red stop is) in the last four seconds
x = open(F + '.xml', encoding='utf-8', newline='').read(); NL = '\r\n' if '\r\n' in x else '\n'; x = x.replace('\r\n', '\n'); NOW = '(E:SIMULATION TIME, second)'; ARM = lambda i: f'(L:EMB120_CUT_ARM_{i}, number)'; SETA = lambda i: f'(&gt;L:EMB120_CUT_ARM_{i}, number)'; OPEN = lambda i: f'{ARM(i)} 0 &gt; {NOW} {ARM(i)} - 4 &lt; and'
for i in (1, 2):
    a = x.index(f'<Component ID="Condition{i}"'); b = x.index('</Component>', a); c = x[a:b]; k = c.count('(L:EMB120_FEATHER_STOP, bool) and'); assert k == 2 and c.count('0 (&gt;L:EMB120_FEATHER_STOP, bool)') == 2, k; mix, prop = f'(A:GENERAL ENG MIXTURE LEVER POSITION:{i}, percent)', f'(A:GENERAL ENG PROPELLER LEVER POSITION:{i}, percent)'
    c = c.replace('(L:EMB120_FEATHER_STOP, bool) and', f'{OPEN(i)} and').replace('0 (&gt;L:EMB120_FEATHER_STOP, bool)', f'0 {SETA(i)} 0 (&gt;L:EMB120_COND_CUT_{i}, bool)').replace(f'(&gt;K:MIXTURE{i}_LEAN)', f'(&gt;K:MIXTURE{i}_LEAN) {NOW} 3.4 - {SETA(i)} 1 (&gt;L:EMB120_COND_CUT_{i}, bool)')
    c = c.replace('<DOWN_CODE></DOWN_CODE>', f'<DOWN_CODE>{mix} 1 &lt; ! {prop} 0.5 &lt; and if{{ {NOW} {SETA(i)} 5 (&gt;L:EMB120_SND_CLK, number) }}</DOWN_CODE>'); old = f'(A:GENERAL ENG COMBUSTION:{i}, bool) ! and'; assert old in c and NOW in c.split('DRAG_CODE')[0]; c = c.replace(old, f'(A:GENERAL ENG COMBUSTION:{i}, bool) ! (L:EMB120_COND_CUT_{i}, bool) or and')
    c = c.replace('</ANIM_CODE>\n\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>', '</ANIM_CODE>\n\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>\n\t\t\t\t<ANIM_LAG>250</ANIM_LAG>'); c = c.replace(f'CONDITION LEVER {i}<', f'CONDITION LEVER {i} (AT FEATHER, PRESS IT AND PULL FOR FUEL CUT)<'); x = x[:a] + c + x[b:]
m = re.search(r'(<ANIM_NAME>FEATHER_STOP</ANIM_NAME>\s*<ANIM_CODE>).*?(</ANIM_CODE>)', x); x = x[:m.start()] + m[1] + f'{OPEN(1)} {OPEN(2)} or 100 *' + m[2] + x[m.end():]
old = '(L:EMB120_FEATHER_STOP, bool) ! (&gt;L:EMB120_FEATHER_STOP, bool)'; assert x.count(old) == 1; x = x.replace(old, f'{NOW} {SETA(1)} {NOW} {SETA(2)}'); assert 'EMB120_FEATHER_STOP,' not in x
for n in ('FLAP_BLOCK',): x = re.sub(rf'\t\t<Component ID="Light_{n}".*?</Component>\n', '', x, flags=re.S)
open(O + '.xml', 'w', encoding='utf-8', newline='').write(x.replace('\n', NL)); g.save(O); print('vertices', sum(d['accessors'][p['attributes']['POSITION']]['count'] for n in N if 'mesh' in n for p in d['meshes'][n['mesh']]['primitives']))
