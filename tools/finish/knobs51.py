"""Rotary knobs of the overhead: DC POWER selector as a pointer knob with a broad flat nose, temperature and PANEL LT knobs as a round grip on a skirt with one index line.
Also the ON light under the EMERG / PARK BRAKE handle and the travel of the brake TEST buttons.
python knobs51.py <in model> <out model> <texture folder>      (models without extension; the .xml beside <out> and the cockpit sheets are changed in place)"""
import re, sys, numpy as np
from PIL import Image, ImageDraw
from gl import Gltf
SRC, OUT, TEX = sys.argv[1:4]; g = Gltf(SRC); d = g.d; MAT = [m['name'] for m in d['materials']]; A = lambda *x: np.array(x, float)
W = A(0, -.978148, -.207912); U = A(-1, 0, 0); V = np.cross(W, U); B = np.stack([U, V, W])   # right, up on the panel, out of it
D2 = np.pi / 180
lerp = lambda a, b, t: a + (b - a) * t


class Mesh:
    """Quads by rows; vertices with the same smoothing group share their normal."""
    def __init__(s): s.P = []; s.T = []; s.G = []
    def grid(s, R, closed=True, group=0):   # R: rows x n x 3; outside to the right of the way along a row, going up the rows
        n = len(R[0]); o = sum(map(len, s.P)); R = np.asarray(R, float); s.P.append(R.reshape(-1, 3)); m = n if closed else n - 1; t = []
        for i in range(len(R) - 1):
            for k in range(m): a, b = o + i * n + k, o + i * n + (k + 1) % n; c, e = a + n, b + n; t += [[a, b, e], [a, e, c]]
        s.T.append(np.array(t)); s.G.append(np.full(len(t), group))
    def done(s):
        P = np.concatenate(s.P); T = np.concatenate(s.T); G = np.concatenate(s.G); X = P[T]; N = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); k = np.linalg.norm(N, axis=1) > 1e-12; T, G, N = T[k], G[k], N[k]
        key = np.c_[(P[T].reshape(-1, 3) * 2e6).round(), np.repeat(G, 3)]; _, first, w = np.unique(key, axis=0, return_index=True, return_inverse=True); w = w.ravel(); Q = P[T].reshape(-1, 3)[first]; S = np.zeros_like(Q); np.add.at(S, w, np.repeat(N, 3, 0)); S /= np.linalg.norm(S, axis=1)[:, None]
        return Q, S, w.reshape(-1, 3)


ring = lambda r, z, n: np.stack([r * np.sin(TH(n)), r * np.cos(TH(n)), np.broadcast_to(z, (n,))], 1)
TH = lambda n: -np.arange(n) * 2 * np.pi / n   # counterclockwise seen from the pilot, from 12 o'clock


def pointer(r):
    """Flat face from the rim at the index (12 o'clock) up to a broad blunt nose at 6 o'clock; the sides fall in a hollow curve to the round skirt."""
    n = 72; th = TH(n); dx, dy = np.sin(th), np.cos(th)
    hp = A(1.02, .80, .50, .20, -.15, -.55, -1.30); hz = A(.40, .62, .88, 1.06, 1.19, 1.27, 1.33)
    f = np.polynomial.Polynomial.fit(hp, hz, 4); h = lambda y: r * f(np.clip(y / r, -1.3, 1.02))
    F = np.array([(-.46, -1.16), (-.80, -.70), (-.76, -.42), (-.48, .10), (-.27, .55), (-.15, .97), (.15, .97), (.27, .55), (.48, .10), (.76, -.42), (.80, -.70), (.46, -1.16)]) * r
    E = np.roll(F, -1, 0) - F; fr = np.zeros(n)
    for k in range(n):   # where the ray from the middle leaves the face
        for a, e in zip(F, E):
            q = dx[k] * e[1] - dy[k] * e[0]
            if abs(q) < 1e-12: continue
            t = (a[0] * e[1] - a[1] * e[0]) / q; s = (a[0] * dy[k] - a[1] * dx[k]) / q
            if t > 0 and -1e-9 <= s <= 1 + 1e-9: fr[k] = t
    fr = np.convolve(np.r_[fr[-1:], fr, fr[:1]], [.12, .76, .12], 'valid'); m = Mesh()
    pt = lambda rr, z: np.stack([dx * rr, dy * rr, z], 1); zs = .36 * r
    face = lambda k: pt(fr * k, h(dy * fr * k))
    b = .035 * r; zt = h(dy * fr)
    m.grid([pt(fr * 0 + .9999e-6, h(dy * 0)), face(.35), face(.7), pt(fr - b, h(dy * (fr - b)))][::-1], group=0)
    rows = [pt(fr - b, h(dy * (fr - b))), pt(fr - b * .3, zt - b * .25), pt(fr, zt - b)]; R1 = np.maximum(r * .985, fr * .985)
    for t in (.08, .18, .32, .48, .64, .80, 1.):   # hollow side; on the nose a wall that leans in
        end = np.where(fr > r * .985, r * .97, r * .985); q = 1 - t; rows.append(pt(lerp(fr, end, t), zs + (zt - b - zs) * (q ** 3.2 * .82 + q * .18)))
    m.grid(rows[::-1], group=0); m.grid([ring(r, -.001, n), ring(r, zs - .055 * r, n), pt(np.full(n, r * .985), np.full(n, zs))], group=1)
    ys = np.linspace(1.0, -.30, 15) * r; line = [(y, h(y)) for y in ys]; line = [(r * 1.003, .12 * r), (r * 1.003, .30 * r)] + line
    return m, line


def grip(r):
    """Skirt with a rounded rim, tall round grip with broad shallow flutes, flat end."""
    n = 72; th = TH(n); m = Mesh(); a = np.abs(((np.arange(n) / n * 9 + .5) % 1) - .5) * 2   # 0 = middle of a land; the index is on a land
    fl = np.clip((a - .42) / .16, 0, 1); fl = fl * fl * (3 - 2 * fl); H = 1.42 * r
    m.grid([ring(r, -.001, n), ring(r, .20 * r, n), ring(r * .985, .27 * r, n), ring(r * .94, .315 * r, n), ring(r * .87, .33 * r, n), ring(r * .82, .30 * r, n), ring(r * .70, .30 * r, n)], group=0)
    side = lambda z, k: (.735 - .045 * z) * r - .042 * r * fl * k
    m.grid([ring(side(0, 0) + .02 * r, .30 * r, n), ring(side(.05, 0), .36 * r, n), ring(side(.12, 0), .44 * r, n), ring(side(.16, 1), .50 * r, n), ring(side(.86, 1), H - .16 * r, n), ring(side(.95, .45), H - .08 * r, n), ring(side(1, .35) - .014 * r, H - .03 * r, n), ring(side(1, .3) - .05 * r, H, n)], group=1)
    m.grid([ring(side(1, .3) - .05 * r, H, n), ring(.35 * r, H, n), ring(1e-6, H, n)], group=2)
    s1 = .690 * r
    return m, [(r * 1.003, .10 * r), (r * 1.003, .20 * r), (r * .988, .275 * r), (r * .94, .32 * r), (r * .87, .335 * r), (r * .80, .335 * r), (.742 * r, .37 * r), (.728 * r, .50 * r), (s1 + .004 * r, H - .09 * r), (s1 - .012 * r, H - .03 * r), (s1 - .05 * r, H + .0002), (.45 * r, H), (.16 * r, H)]


def ribbon(line, hw, lift, short=0):
    L = np.array(line, float); t = np.gradient(L, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nn = np.stack([t[:, 1], -t[:, 0]], 1); nn *= np.where((nn @ A(.5, 1))[:, None] < 0, -1, 1); L = L + nn * lift
    if short: L[-1] -= t[-1] * short
    m = Mesh(); m.grid([[(x, y, z) for x in (-hw, hw)] for y, z in L], closed=False, group=0); return m


def f32(x): return np.ascontiguousarray(np.asarray(x, np.float32))


def turn(P, a): c, s = np.cos(a * D2), np.sin(a * D2); return np.c_[P[:, 0] * c + P[:, 1] * s, -P[:, 0] * s + P[:, 1] * c, P[:, 2]]   # a = degrees clockwise


def put(name, parts, col, a=0):
    """New geometry for the two materials of a knob: plastic, and the painted line (black, white)."""
    ps = g.prim(name); K = {'EMB120_CkPlasticFine': [(parts[0], col)], 'EMB120_CkPaintFine': [(parts[1], (.006, .006, .007)), (parts[2], (.80, .79, .74))]}
    for q in ps:
        at = q['attributes']; old = g.acc(at['COLOR_0']); PP, NN, CC, II, o = [], [], [], [], 0
        for m, c in K[MAT[q['material']]]:
            P, N, I = m.done(); P, N = turn(P, a), turn(N, a); PP.append(P @ B); NN.append(N @ B); CC.append(np.tile([*c, 1.][:old.shape[1]], (len(P), 1))); II.append(I + o); o += len(P)
        P, N, C, I = map(np.concatenate, (PP, NN, CC, II)); T = np.cross(N, W); T = np.where(np.linalg.norm(T, axis=1)[:, None] < .05, U, T); T -= N * (T * N).sum(1)[:, None]; T /= np.linalg.norm(T, axis=1)[:, None]
        uv = np.c_[P @ U, P @ V + P @ W] / .05
        q['attributes'] = {'POSITION': g.add(f32(P), 'VEC3'), 'NORMAL': g.add(f32(N), 'VEC3'), 'TANGENT': g.add(f32(np.c_[T, np.ones(len(T))]), 'VEC4'), 'TEXCOORD_0': g.add(f32(uv), 'VEC2'), 'COLOR_0': g.add(f32(C), 'VEC4' if old.shape[1] == 4 else 'VEC3')}
        q['indices'] = g.add(np.ascontiguousarray(I.reshape(-1, 1).astype(np.uint16)), 'SCALAR', 34963)
    print(name, sum(d['accessors'][q['indices']]['count'] for q in ps) // 3, 'triangles')


ivory, bone = A(.43, .405, .345), A(.46, .426, .343)
def selector(n, R): m, l = pointer(R); put(n, (m, ribbon(l, .115 * R, .00007), ribbon(l, .050 * R, .00014, .065 * R)), ivory)
selector('OV_VSEL_MESH', .0112)
for k in ('PACK1', 'PACK2', 'WIP1', 'WIP2', 'EEC1', 'EEC2'):   # the other pointer knobs, each with its own size
    n = f'OV_{k}_MESH'; selector(n, float(max(np.abs(g.acc(q['attributes']['POSITION'])[:, 0]).max() for q in g.prim(n))))
for k in 1, 2: R = .0120; m, l = grip(R); put(f'OV_TEMP{k}_MESH', (m, ribbon(l, .105 * R, .00007), ribbon(l, .045 * R, .00014, .06 * R)), bone)
R = .0092; m, l = grip(R); put('PR_PANEL_LT_M', (m, ribbon(l, .105 * R, .00007), ribbon(l, .045 * R, .00014, .06 * R)), bone, -145)
# DC POWER stops: 60 degrees apart, at the three marks
for an in d['animations']:
    if an['name'] != 'OV_VSEL': continue
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; q = [[*(-W * np.sin(x * D2 / 2) * 1.), np.cos(x * D2 / 2)] for x in (-60, 0, 60)]; s['output'] = g.add(f32(q), 'VEC4', None); print('stops', np.round(q, 3).tolist())

# white blocks on the panel at the three stops, on the paint and on the sheet of the lit legends
c0, R, K = A(581.6, 5672) / 8192, .0112, 6000 / 8192
for k in ('ALBD', 'EMIS'):
    f = f'{TEX}/EMB120_COCKPIT_{k}.PNG'; im = Image.open(f).convert('RGB'); n = im.size[0]; box = [int(v * n) for v in (c0[0] - .013, c0[1] - .026, c0[0] + .013, c0[1] - .012)]; t = np.asarray(im.crop(box)).reshape(-1, 3); ink = np.median(t[t.sum(1) >= np.percentile(t.sum(1), 98.5)], 0)   # the colour of the words above the knob
    S = 4; q = int(.022 * n); o = [int(c0[0] * n) - q, int(c0[1] * n) - q]; m = Image.new('L', (2 * q * S,) * 2); dr = ImageDraw.Draw(m)
    for x in (-60, 0, 60):
        s_, c_ = np.sin(x * D2), np.cos(x * D2); dr.polygon([tuple(((c0 + A(a * c_ + b * s_, a * s_ - b * c_) * K) * n - o) * S) for a, b in ((-.0014, R + .0006), (.0014, R + .0006), (.0014, R + .0021), (-.0014, R + .0021))], fill=255)
    im.paste(Image.new('RGB', (2 * q,) * 2, tuple(int(v) for v in ink)), o, m.resize((2 * q,) * 2, Image.BOX)); im.save(f, compress_level=3); print(k, 'marks', ink)

# ---- the ON light under the EMERG / PARK BRAKE handle: letters that stay black until the brake has pressure
x = open(OUT + '.xml', encoding='utf-8', newline='').read(); nl = '\r\n' if '\r\n' in x else '\n'
C0 = A(6.345374e-4 * -152.5 + .605667872, -6.347128e-4 * -128 + .453894887)   # middle of the black window on the cockpit sheet
HANDLE = A(*g.nodes['PARK_BRAKE']['translation'])
def window():   # the triangle of the panel that shows it, the one by the handle: place, right, up, out
    for n in d['nodes']:
        if n['name'] != 'CK_PEDESTAL' and not n['name'].startswith('CK_'): continue
        for p in d['meshes'][n['mesh']]['primitives'] if 'mesh' in n else ():
            if MAT[p['material']] not in ('EMB120_CkAtlas', 'EMB120_CkPaint'): continue
            Q = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + A(*n.get('translation', (0, 0, 0))); t = g.acc(p['attributes']['TEXCOORD_0']).astype(float); J = g.acc(p['indices']).reshape(-1, 3).astype(int); a, e, f = (t[J[:, k]] for k in range(3))
            D = (e[:, 0] - a[:, 0]) * (f[:, 1] - a[:, 1]) - (e[:, 1] - a[:, 1]) * (f[:, 0] - a[:, 0]); D[np.abs(D) < 1e-9] = np.inf; q = C0 - a; s = (q[:, 0] * (f[:, 1] - a[:, 1]) - q[:, 1] * (f[:, 0] - a[:, 0])) / D; r = ((e[:, 0] - a[:, 0]) * q[:, 1] - (e[:, 1] - a[:, 1]) * q[:, 0]) / D
            for i in np.flatnonzero((s >= 0) & (r >= 0) & (s + r <= 1) & np.isfinite(D)):
                X = Q[J[i]]; e1, e2 = X[1] - X[0], X[2] - X[0]; N = np.cross(e1, e2); N /= np.linalg.norm(N)
                if N[1] < .5 or np.linalg.norm(X[0] + s[i] * e1 + r[i] * e2 - HANDLE) > .06: continue
                return X[0] + s[i] * e1 + r[i] * e2, np.stack([A(-1, 0, 0), np.cross(N, A(-1, 0, 0)), N])
    raise SystemExit('no window for the ON light')
o, BL = window(); print('ON light at', o.round(4), 'facing', BL[2].round(3))
if 'EMB120_CkOnLamp' not in MAT: d['materials'].append({'name': 'EMB120_CkOnLamp', 'pbrMetallicRoughness': {'baseColorFactor': [.016, .016, .017, 1], 'metallicFactor': 0, 'roughnessFactor': .5}, 'emissiveFactor': [1, 1, 1]}); MAT.append('EMB120_CkOnLamp')
bars = []
a_ = np.arange(0, 361, 20) * D2
for r0, r1 in ((.0011, .0016),): bars.append(np.stack([np.c_[-.0019 + r1 * .82 * np.cos(a_), r1 * np.sin(a_)], np.c_[-.0019 + r0 * .72 * np.cos(a_), r0 * np.sin(a_)]]))
bars += [A([[x0, -.0016], [x0, .0016]], [[x0 + .0005, -.0016], [x0 + .0005, .0016]]) for x0 in (.0006, .0028)] + [A([[.0006, .0016], [.0028, -.0016]], [[.0011, .0016], [.0033, -.0016]])]
PP, II, n0 = [], [], 0
for b in bars:
    m = b.shape[1]; PP.append(np.c_[b.reshape(-1, 2), np.full(2 * m, .0002)])
    for k in range(m - 1): II += [[n0 + k, n0 + k + 1, n0 + m + k + 1], [n0 + k, n0 + m + k + 1, n0 + m + k]]
    n0 += 2 * m
P = np.concatenate(PP); I = np.array(II); X = P[I]; I = np.where((np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0])[:, 2] < 0)[:, None], I[:, ::-1], I); I = I if np.linalg.det(BL) > 0 else I[:, ::-1]
d['meshes'].append({'name': 'PARK_ON_LAMP', 'primitives': [{'attributes': {'POSITION': g.add(f32(P @ BL), 'VEC3'), 'NORMAL': g.add(f32(np.tile(BL[2], (len(P), 1))), 'VEC3'), 'TANGENT': g.add(f32(np.tile([*BL[0], 1], (len(P), 1))), 'VEC4'), 'TEXCOORD_0': g.add(f32(P[:, :2] / .01), 'VEC2')}, 'indices': g.add(np.ascontiguousarray(I.reshape(-1, 1).astype(np.uint16)), 'SCALAR', 34963), 'material': MAT.index('EMB120_CkOnLamp')}]})
d['nodes'].append({'name': 'PARK_ON_LAMP', 'mesh': len(d['meshes']) - 1, 'translation': [float(v) for v in o], 'extensions': {'ASOBO_unique_id': {'id': 'PARK_ON_LAMP'}}}); d['scenes'][0]['nodes'].append(len(d['nodes']) - 1)
if 'Node="PARK_ON_LAMP"' not in x:
    c = f'\t\t<Component ID="Light_PARK_ON_LAMP" Node="PARK_ON_LAMP">{nl}\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">{nl}\t\t\t\t<EMISSIVE_CODE>(L:EMB120_ELEC_V_6, number) 18 &gt; (L:EMB120_PARK_BRK_PSI, number) 300 &gt; and if{{ (E:TIME OF DAY, enum) 1 == if{{ 1.6 }} els{{ 1 }} }} els{{ 0 }}</EMISSIVE_CODE>{nl}\t\t\t</UseTemplate>{nl}\t\t</Component>{nl}'
    i = x.index('\t\t<Component ID="ParkBrake"'); x = x[:i] + c + x[i:]
# the brake TEST buttons stay in for as long as they act: held, or 10 s after a click
for k in ('BRKT_O', 'BRKT_I'):
    t = f'(E:SIMULATION TIME, second) (L:EMB120_SW_{k}_T, number) -'; code = f'(L:EMB120_SW_{k}_DN, number) 0 &gt; (L:EMB120_SW_{k}_T, number) 0 &gt; {t} 10 &lt; and or 100 *'
    x, c = re.subn(rf'(<ANIM_NAME>PR_OH_{k}</ANIM_NAME>\s*<ANIM_CODE>).*?(</ANIM_CODE>)', lambda q: q[1] + code + q[2], x, flags=re.S); assert c == 1, k
open(OUT + '.xml', 'w', encoding='utf-8', newline='').write(x); g.save(OUT)
