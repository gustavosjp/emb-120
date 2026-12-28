"""The captain's tablet: a 10 inch screen on an arm at the forward lower corner of the side window. A click on its frame sets it down on the side console, and another puts it back on the arm.
The screen is a page of its own ($EMB120_EFB, [VCockpit02] of panel.cfg). Works on pkg after kit42.py."""
import numpy as np
from gl import Gltf
F = 'pkg/EMB120ER_INTERIOR'; g = Gltf(F); d = g.d; N = d['nodes']; X = open(F + '.xml', encoding='utf-8', newline='').read(); NL = '\r\n' if '\r\n' in X else '\n'; X = X.replace('\r\n', '\n')
A = np.array; f32 = lambda a: np.ascontiguousarray(a, np.float32); NZ = lambda v: A(v, float) / np.linalg.norm(v); mat = [m['name'] for m in d['materials']]
assert 'EFB_TABLET' not in {n['name'] for n in N}, 'already done'

# ---------------------------------------------------------------- places, metres: x to the left, y up, z forward
EYE, ON = A([.45, .62, 4.85]), A([.722, .386, 5.148])   # the captain's eye, the tablet on its arm
def frame(look, up=(0, 1, 0)):   # columns: right, up and out of the screen for someone who looks that way
    f = NZ(look); u = NZ(np.cross(f, up)); return np.stack([u, np.cross(-f, u), -f], 1)
B_ON = frame(ON - EYE); SL = np.radians(7.2)   # the console climbs forward
B_OFF = np.stack([[0, np.sin(SL), np.cos(SL)], [1, 0, 0], [0, np.cos(SL), -np.sin(SL)]], 1); OFF = A([.884, .0265, 4.590])
W2, H2, T2 = .1175, .0775, .0042   # half the tablet
SW, SH = .1080, .0675   # half its screen, 16 to 10
def quat(m):
    w = np.sqrt(max(0, 1 + np.trace(m))) / 2
    if w > .1: return A([(m[2, 1] - m[1, 2]) / 4 / w, (m[0, 2] - m[2, 0]) / 4 / w, (m[1, 0] - m[0, 1]) / 4 / w, w])
    v, e = np.linalg.eigh((m + m.T) / 2); a = e[:, -1]; return np.r_[a, 0.]
def slerp(a, b, t):
    if a @ b < 0: b = -b
    o = np.arccos(np.clip(a @ b, -1, 1)); return NZ((np.sin((1 - t) * o) * a + np.sin(t * o) * b) if o > 1e-3 else a + (b - a) * t)

# ---------------------------------------------------------------- materials
def material(name, col, metal, rough, tags=None, **k):
    d['materials'].append({'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [*col, 1], 'metallicFactor': metal, 'roughnessFactor': rough}, **k, **({'extensions': {'ASOBO_tags': {'tags': tags}}} if tags else {})}); return len(d['materials']) - 1
BODY = material('EMB120_EfbBody', (.030, .032, .035), .55, .48); GLASS = material('EMB120_EfbGlass', (.004, .004, .005), 0, .10); RUBBER = material('EMB120_EfbRubber', (.016, .016, .017), 0, .82); ALU = material('EMB120_EfbAlu', (.42, .43, .45), .9, .36)
d['materials'].append({'name': '$EMB120_EFB', 'emissiveFactor': [1, 1, 1], 'extensions': {'ASOBO_tags': {'tags': ['Collision']}}}); SCREEN = len(d['materials']) - 1; HIT = mat.index('EMB120_CkHitbox')

# ---------------------------------------------------------------- solids
class Solid:
    def __init__(s): s.P, s.N, s.J = [], [], []
    def grid(s, P, Nn):   # rows of points with their normals; the side is taken from the normals
        P, Nn = A(P, float), A(Nn, float); r, c = P.shape[:2]; k = sum(map(len, s.P)); s.P.append(P.reshape(-1, 3)); s.N.append(Nn.reshape(-1, 3))
        for i in range(r - 1):
            for j in range(c - 1):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                for t in ((0, 1, 2), (0, 2, 3)):
                    a, b, e = (P[q[x]] for x in t); n = np.cross(b - a, e - a)
                    if np.linalg.norm(n) < 1e-13: continue
                    v = [k + q[x][0] * c + q[x][1] for x in t]; s.J.append(v if n @ sum(Nn[q[x]] for x in t) > 0 else v[::-1])
    def slab(s, w, h, r, z0, z1, b, o=(0, 0), hole=None, back=True):   # plate with round corners and a rounded edge; hole: half width and half height of an opening in its front
        def ring(e):
            q = []
            for cx, cy, a in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
                for t in np.radians(np.linspace(a, a + 90, 9)): q.append((cx + (r - e) * np.cos(t), cy + (r - e) * np.sin(t), np.cos(t), np.sin(t)))
            return A(q + q[:1])
        rows = [(b - b * np.sin(t), z0 + b - b * np.cos(t), np.sin(t), -np.cos(t)) for t in np.radians([0, 30, 60, 90])] + [(b - b * np.cos(t), z1 - b + b * np.sin(t), np.cos(t), np.sin(t)) for t in np.radians([0, 30, 60, 90])]
        P, Q = [], []
        for e, z, out, up in rows: k = ring(e); P.append(np.c_[k[:, 0] + o[0], k[:, 1] + o[1], np.full(len(k), z)]); Q.append(np.c_[k[:, 2] * out, k[:, 3] * out, np.full(len(k), up)])
        s.grid(P, Q); e = ring(b)[:, :2] + o
        for z, n in ((z1, 1), (z0, -1)):
            if n < 0 and not back: continue
            if n > 0 and hole: inner = np.clip(e - o, [-hole[0], -hole[1]], [hole[0], hole[1]]) + o
            else: inner = np.tile(A(o, float), (len(e), 1))
            s.grid([np.c_[e, np.full(len(e), z)], np.c_[inner, np.full(len(e), z)]], [[(0, 0, n)] * len(e)] * 2)
    def tube(s, path, r, seg=16, caps=True):   # round bar along a path, r one number or one for each point
        p = A(path, float); r = np.broadcast_to(r, len(p)); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = NZ(np.cross(t[0], [.31, .9, .21])); P, Q = [], []; a = np.linspace(0, 2 * np.pi, seg + 1)
        for i in range(len(p)): u = NZ(u - t[i] * (u @ t[i])); v = np.cross(t[i], u); k = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; P.append(p[i] + k * r[i]); Q.append(k)
        s.grid(P, Q)
        if caps:
            for i, sg in ((0, -1), (-1, 1)): s.grid([P[i], np.tile(p[i], (seg + 1, 1))], [[t[i] * sg] * (seg + 1)] * 2)
    def turn(s, o, ax, prof, seg=28):   # turned part: (radius, height) along an axis, sharp edges
        ax = NZ(ax); u = NZ(np.cross(ax, [.31, .9, .21])); v = np.cross(ax, u); a = np.linspace(0, 2 * np.pi, seg + 1); k = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v
        for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
            n = NZ([h1 - h0, r0 - r1]); s.grid([A(o) + k * r0 + ax * h0, A(o) + k * r1 + ax * h1], [k * n[0] + ax * n[1]] * 2)
    def ball(s, o, r): t = np.linspace(0, np.pi, 13); a = np.linspace(0, 2 * np.pi, 25); n = np.stack([np.sin(t)[:, None] * np.cos(a), np.cos(t)[:, None] * np.ones(25), np.sin(t)[:, None] * np.sin(a)], 2); s.grid(A(o) + n * r, n)
    def box(s, a, b):
        a, b = A(a, float), A(b, float)
        for k in range(3):
            for z, n in ((a, -1), (b, 1)):
                i, j = (k + 1) % 3, (k + 2) % 3; q = np.zeros((2, 2, 3)); q[..., k] = z[k]; q[0, :, i], q[1, :, i] = a[i], b[i]; q[:, 0, j], q[:, 1, j] = a[j], b[j]; e = np.zeros(3); e[k] = n; s.grid(q, np.broadcast_to(e, (2, 2, 3)))
    def put(s, m, uv=None):
        P, Q = np.concatenate(s.P), np.concatenate(s.N); T = np.cross([0, 1, 0], Q); T[np.linalg.norm(T, axis=1) < 1e-6] = [1, 0, 0]; T /= np.linalg.norm(T, axis=1, keepdims=True); global points; points += len(P)
        return {'attributes': {'POSITION': g.add(f32(P), 'VEC3'), 'NORMAL': g.add(f32(Q), 'VEC3'), 'TANGENT': g.add(f32(np.c_[T, np.ones(len(T))]), 'VEC4'), 'TEXCOORD_0': g.add(f32(np.zeros((len(P), 2)) if uv is None else uv), 'VEC2')}, 'indices': g.add(A(s.J, np.uint32).reshape(-1, 1), 'SCALAR', 34963), 'material': m}
points = 0
def node(nm, prims=(), o=(0, 0, 0), q=None, kids=(), root=True):
    n = {'name': nm, 'translation': [float(x) for x in o], 'extensions': {'ASOBO_unique_id': {'id': nm}}}
    if prims: d['meshes'].append({'name': nm, 'primitives': list(prims)}); n['mesh'] = len(d['meshes']) - 1
    if q is not None: n['rotation'] = [float(x) for x in q]
    if kids: n['children'] = list(kids)
    N.append(n)
    if root: d['scenes'][0]['nodes'].append(len(N) - 1)
    return len(N) - 1

# ---------------------------------------------------------------- the tablet: x right, y up, z out of the screen; nought in the middle of its thickness
body, glass, rub = Solid(), Solid(), Solid()
body.slab(W2, H2, .0105, -T2, T2, .0016)
glass.slab(W2 - .0022, H2 - .0022, .0085, T2 - .0002, T2 + .0005, .0002, hole=(SW, SH), back=False)
rub.turn((0, H2 - .0050, T2 + .00045), (0, 0, 1), [(.0017, 0), (.0017, .0001), (0, .0001)], 16)   # camera
for x in (-.074, -.052): body.slab(.0085, .0011, .0010, -.0012, .0012, .0004, (x, H2 + .0004))   # volume
body.slab(.0011, .0070, .0010, -.0012, .0012, .0004, (W2 + .0004, H2 - .026))   # power
s4 = Solid(); s4.P, s4.N = [A([[-SW, -SH, 0], [SW, -SH, 0], [SW, SH, 0], [-SW, SH, 0]]) + [0, 0, T2 + .0004]], [A([[0, 0, 1.]] * 4)]; s4.J = [[0, 1, 2], [0, 2, 3]]
scr = node('SCREEN_EFB', [s4.put(SCREEN, A([[0, 1], [1, 1], [1, 0], [0, 0]]))], root=False)
hits = Solid(); e = .008   # the frame is what is clicked, never the screen; it meets the screen, so nothing behind the tablet shows between them
for a, b in (((-W2 - e, SH, -T2), (W2 + e, H2 + e, T2 + .002)), ((-W2 - e, -H2 - e, -T2), (W2 + e, -SH, T2 + .002)), ((-W2 - e, -SH, -T2), (-SW, SH, T2 + .002)), ((SW, -SH, -T2), (W2 + e, SH, T2 + .002))): hits.box(a, b)
hit = node('EFB_FRAME_HIT', [hits.put(HIT)], root=False)
Q0, Q1 = quat(B_ON), quat(B_OFF); Q1 = Q1 if Q0 @ Q1 > 0 else -Q1
tab = node('EFB_TABLET', [body.put(BODY), glass.put(GLASS), rub.put(RUBBER)], ON, Q0, [scr, hit])
# taken off the arm towards the captain, over the steering wheel and the window handle, down on the console
way = [ON, ON + B_ON[:, 2] * .05, A([.700, .40, 5.04]), A([.755, .36, 4.88]), A([.82, .24, 4.72]), A([.875, .10, 4.61]), OFF]; turn = [0, 0, .12, .35, .72, 1, 1]
K = len(way); fine = np.linspace(0, K - 1, 25); pos = A([[np.interp(x, range(K), [w[c] for w in way]) for c in range(3)] for x in fine]); pos[1:-1] = (pos[:-2] + 2 * pos[1:-1] + pos[2:]) / 4; ang = np.interp(fine, range(K), turn)
t = g.add(f32(np.linspace(0, 100 / 24, 25)).reshape(-1, 1), 'SCALAR', None); d['accessors'][t]['min'] = [0.]; d['accessors'][t]['max'] = [float(np.float32(100 / 24))]
d['animations'].append({'name': 'EFB_TABLET', 'samplers': [{'input': t, 'output': g.add(f32(pos), 'VEC3', None), 'interpolation': 'LINEAR'}, {'input': t, 'output': g.add(f32([slerp(Q0, Q1, a) for a in ang]), 'VEC4', None), 'interpolation': 'LINEAR'}],
                        'channels': [{'sampler': 0, 'target': {'node': tab, 'path': 'translation'}}, {'sampler': 1, 'target': {'node': tab, 'path': 'rotation'}}]})

# ---------------------------------------------------------------- the arm: plate on the side wall ahead of the window handle, two bars with a knuckle, cradle behind the tablet
arm, alu, soft = Solid(), Solid(), Solid(); R, U, O = B_ON.T
BASE, BN = A([.9905, .205, 5.386]), NZ([-1, -.06, -.33]); ROOT = BASE + BN * .030; KNEE = A([.868, .228, 5.388]); HEAD = ON - O * .034
arm.turn(BASE - BN * .010, BN, [(.0300, 0), (.0300, .0125), (.0285, .0140), (.0160, .0140), (.0135, .0165), (.0110, .0300)]); arm.ball(ROOT, .0125)
for k in range(4): a = np.pi / 4 + k * np.pi / 2; u = NZ(np.cross(BN, [0, 1, 0])); v = np.cross(BN, u); alu.turn(BASE + (u * np.cos(a) + v * np.sin(a)) * .0225 + BN * .0039, BN, [(.0036, 0), (.0036, .0012), (.0028, .0020), (0, .0020)], 14)
def bar(a, b, r0, r1): x = np.linspace(0, 1, 9)[:, None]; arm.tube(a + (b - a) * x, r0 + (r1 - r0) * x[:, 0], 20)
bar(ROOT, KNEE, .0085, .0080); bar(KNEE, HEAD, .0080, .0075)
kn = NZ(np.cross(KNEE - ROOT, HEAD - KNEE)); kn = kn if kn[2] < 0 else -kn; arm.turn(KNEE - kn * .014, kn, [(0, 0), (.0130, 0), (.0140, .001), (.0140, .027), (.0130, .028), (0, .028)])
alu.turn(KNEE + kn * .014, kn, [(.0050, 0), (.0050, .006)], 16)
for i in range(3): a = i * 2 * np.pi / 3; u = NZ(np.cross(kn, [0, 1, 0])); v = np.cross(kn, u); q = u * np.cos(a) + v * np.sin(a); arm.tube([KNEE + kn * .022, KNEE + kn * .022 + q * .010, KNEE + kn * .022 + q * .018], [.0062, .0055, .0050], 12)   # clamp knob with three wings
arm.turn(KNEE + kn * .017, kn, [(.0095, 0), (.0095, .010), (0, .010)], 20); arm.ball(HEAD, .0135)
C = Solid(); C.slab(.034, .026, .006, -.0165, -.0125, .0010); C.turn((0, 0, -.034), (0, 0, 1), [(.0105, .004), (.0135, .0175)])   # cradle in the tablet's own axes, behind it
S = Solid()
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * .072, sy * (H2 + .0045); C.tube([(sx * .026, sy * .018, -.0145), (sx * .050, sy * (.018 + (H2 - .018) * .5), -.0145), (x, sy * (H2 - .004), -.0140), (x, y, -.0120)], [.0046, .0042, .0040, .0040], 12); C.tube([(x, y, -.0125), (x, y, .0040)], .0038, 12); S.tube([(x, y, -.0060), (x, y, .0062)], .0054, 14)
def world(s): s.P = [ON + p @ B_ON.T for p in s.P]; s.N = [n @ B_ON.T for n in s.N]; return s
prims = [arm.put(BODY), alu.put(ALU), world(C).put(BODY), world(S).put(RUBBER)]; node('EFB_ARM', prims)

# ---------------------------------------------------------------- behaviour
comp = lambda i, tpl, body: f'\t\t<Component ID="{i}" Node="{i}">\n\t\t\t<UseTemplate Name="{tpl}">\n' + ''.join(f'\t\t\t\t<{k}>{v}</{k}>\n' for k, v in body) + '\t\t\t</UseTemplate>\n\t\t</Component>\n'
xml = comp('EFB_TABLET', 'ASOBO_GT_Anim_Code', [('ANIM_NAME', 'EFB_TABLET'), ('ANIM_CODE', '(L:EMB120_EFB_STOW, number) 100 *'), ('ANIM_LENGTH', 100), ('ANIM_LAG', 60)])
xml += comp('EFB_FRAME_HIT', 'ASOBO_GT_Interaction_LeftSingle_Code', [('TOOLTIPID', 'TABLET: ON THE ARM / ON THE CONSOLE'), ('TOOLTIP_TITLE', 'TABLET: ON THE ARM / ON THE CONSOLE'), ('LEFT_SINGLE_CODE', '1 (&gt;L:EMB120_SND_CLK, number) (L:EMB120_EFB_STOW, number) 0 &gt; ! (&gt;L:EMB120_EFB_STOW, number)')])
# INTERCEPT_INTERACTIONS: the screen keeps the mouse, so the controls behind the tablet get neither the click nor the tooltip
xml += comp('SCREEN_EFB', 'ASOBO_GT_Material_Emissive_Code', [('INTERCEPT_INTERACTIONS', 'True'), ('EMISSIVE_CODE', '(E:TIME OF DAY, enum) 3 == if{ 0.5 } els{ (E:TIME OF DAY, enum) 2 == if{ 0.75 } els{ 1 } }')])
k = '\t\t<Component ID="Dim_LT_MAP_L" Node="LT_MAP_L">'; assert X.count(k) == 1; X = X.replace(k, xml + k)
g.save(F); open(F + '.xml', 'w', encoding='utf-8', newline='').write(X.replace('\n', NL)); print('tablet:', points, 'points')
