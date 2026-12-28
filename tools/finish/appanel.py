"""Autopilot panel of the aft pedestal: controls closer together, bigger turn knob, L and R, ridges between the keys, DN and UP clear of the wheel.
Also the areas to click of the go-around switches on the power levers. Reads the cockpit and its sheets from src/pre41, so it can run again."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from gl import Gltf
Image.MAX_IMAGE_PIXELS = None
F = 'pkg/EMB120ER_INTERIOR'; g = Gltf('src/pre41/EMB120ER_INTERIOR'); d = g.d; mat = {m['name']: i for i, m in enumerate(d['materials'])}; f32 = lambda a: np.ascontiguousarray(a, np.float32)
# face of the aft pedestal: u to the right, v ahead, w out of it
U = np.array([-1, 0, 0.]); V = np.array([0, .0469568, .99889692]); W = np.cross(U, V); O = np.array([0, -.158, 4.760001]); R = np.stack([U, V, W], 1)
loc = lambda P: (P - O) @ R; glo = lambda L: O + L @ R.T
UV = lambda u, v: np.stack([.494 + (u + .176) * .63483, .351 + (.162 - v) * .6359], -1)
nodes = d['nodes']; par = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}; ix = {n.get('name'): i for i, n in enumerate(nodes)}
YB, KN = .1225, (-.0395, .1212)   # row of the keys, middle of the knob
KEY = {'AP_YAW_HIT': ((-.152, .122), (-.1316, YB), 1.15), 'AP_ENG_HIT': ((-.120, .122), (-.0989, YB), 1.15), 'AP_SR_HIT': ((-.020, .135), (.0238, .1345), 1.24), 'AP_HB_HIT': ((-.020, .112), (.0238, .1112), 1.24)}
HALF = {'AP_YAW_HIT': (.00825, .010), 'AP_ENG_HIT': (.00825, .010), 'AP_SR_HIT': (.0065, .00575), 'AP_HB_HIT': (.0065, .00575)}
WH, SV = (.0604, .1225), .70; KO, KS = (-.064, .124), 1.27
RIDGE = [(-.1480, .0024, .0130), (-.1152, .0024, .0130), (-.0800, .0024, .0130), (-.0010, .0024, .0130), (WH[0] - .0168, .0032, .0190), (WH[0] + .0168, .0032, .0190)]   # u, width, half length

# ---- solids
def referenced(p): return np.unique(g.acc(p['indices']))
def move(p, box, old, new, s, uv=False):   # what lies in the box goes to its new place, scaled about its middle
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); L = loc(P); (a, b, c, e) = box; m = (L[:, 0] > a) & (L[:, 0] < b) & (L[:, 1] > c) & (L[:, 1] < e) & (L[:, 2] > .0012 if uv else L[:, 2] > .0005) & (L[:, 2] < .03)
    q = np.zeros(len(P), bool); q[referenced(p)] = True; m &= q; assert m.sum() > 20, (box, m.sum())
    L[m] = np.array([*new, 0]) + (L[m] - [*old, 0]) * s; at = dict(p['attributes']); at['POSITION'] = g.add(f32(np.where(m[:, None], glo(L), P)), 'VEC3')
    if uv: T = g.acc(at['TEXCOORD_0']).astype(float); at['TEXCOORD_0'] = g.add(f32(np.where(m[:, None], UV(L[:, 0], L[:, 1]), T)), 'VEC2')
    p['attributes'] = at; return int(m.sum())

def prim(node, material): return next(p for p in g.prim(node) if d['materials'][p['material']]['name'] == material)
face = prim('CK_PEDESTAL_EMIS', 'EMB120_CkAtlas')
for k in ('AP_ENG_HIT', 'AP_YAW_HIT', 'AP_SR_HIT', 'AP_HB_HIT'):   # AP first: YAW moves to where it was
    old, new, s = KEY[k]; a, b = HALF[k]; print(k, move(face, (old[0] - a - .0004, old[0] + a + .0004, old[1] - b - .0004, old[1] + b + .0004), old, new, [s, s, 1.1], True), 'points')
print('wheel', move(prim('CK_PEDESTAL', 'EMB120_CkPlastic'), (.0110, .0290, .1088, .1392), (.020, .124), WH, [1.22, SV, 1.1]))
# windows of the lights and areas to click
def quad(n, old, new, s):
    q = nodes[ix[n]]; t = np.array(q.get('translation', [0, 0, 0]), float)
    for p in d['meshes'][q['mesh']]['primitives']:
        L = loc(g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + t); L = np.array([*new, 0]) + (L - [*old, 0]) * s; p['attributes'] = {**p['attributes'], 'POSITION': g.add(f32(glo(L) - t), 'VEC3')}
def middle(i):
    n = nodes[i]; return loc(g.acc(d['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION'])[:, :3].astype(float) + n.get('translation', [0, 0, 0])).mean(0)
win = {n['name']: middle(i) for i, n in enumerate(nodes) if n.get('name', '').startswith('SCREEN_AUX_L')}; strips = 0
for k, (old, new, s) in KEY.items():
    quad(k, old, new, [s, s, 1.05]); h = [n for n, m in win.items() if np.hypot(*(m[:2] - old)) < .002 and .005 < m[2] < .012]; assert len(h) == 1, (k, h); quad(h[0], old, new, [s, s, 1.1])
for n, m in win.items():
    if abs(m[1] - .1515) < .002 and abs(m[2]) < .01 and min(abs(m[0] + .1), abs(m[0] - .0315)) < .002: quad(n, (0, .1515), (0, .1515), [1, 1.45, 1]); strips += 1   # taller letters in the strip
assert strips == 2, strips
for k, o in (('AP_DN_HIT', .135), ('AP_UP_HIT', .113)): quad(k, (.020, .124), WH, [1.2, 1, 1.1])
# knob: bigger about its own axis; the axis moves with the animation
D = glo(np.array([*KN, 0])) - glo(np.array([*KO, 0])); nk = nodes[ix['AP_TURN']]; T0 = np.array(nk['translation'], float); print('knob axis', loc(T0).round(4)); nk['translation'] = [float(x) for x in T0 + D]
sc = np.array([KS, KS, .92])
for c in nk['children']:
    n = nodes[c]
    if 'mesh' in n:
        for p in d['meshes'][n['mesh']]['primitives']: p['attributes'] = {**p['attributes'], 'POSITION': g.add(f32((g.acc(p['attributes']['POSITION'])[:, :3].astype(float) @ R * sc) @ R.T), 'VEC3')}
quad('AP_TURN_KNOB', KO, KN, [KS, KS, .95])
for a in d['animations']:
    for c in a['channels']:
        if c['target'].get('node') == ix['AP_TURN'] and c['target']['path'] == 'translation': s = a['samplers'][c['sampler']]; s['output'] = g.add(f32(g.acc(s['output']).astype(float) + D), 'VEC3', None)
# ridges between the keys and beside the wheel
P, N, J = [], [], []
def flat(q, n):
    q = np.asarray(q, float); n = np.asarray(n, float); k = len(P); P.extend(q); N.extend([n / np.linalg.norm(n)] * 4); f = np.cross(q[1] - q[0], q[2] - q[0]) @ n > 0; J.extend([(k, k + 1, k + 2), (k, k + 2, k + 3)] if f else [(k, k + 2, k + 1), (k, k + 3, k + 2)])
def ridge(u, w, l, v, h=.0042, b=.0007):
    x, y = w / 2, l; a = [(-x, -y), (x, -y), (x, y), (-x, y)]; i = [(-x + b, -y + b), (x - b, -y + b), (x - b, y - b), (-x + b, y - b)]; at = lambda q, z: [u + q[0], v + q[1], z]
    flat([at(q, h) for q in i], (0, 0, 1))
    for k, n in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))):
        m = (k + 1) % 4; flat([at(a[k], 0), at(a[m], 0), at(a[m], h - b), at(a[k], h - b)], n); flat([at(a[k], h - b), at(a[m], h - b), at(i[m], h), at(i[k], h)], np.array(n) + [0, 0, 1])
for u, w, l in RIDGE: ridge(u, w, l, YB)
P, N = np.array(P), np.array(N); tg = f32(np.tile([*U, 1.], (len(P), 1))); uv = UV(P[:, 0], P[:, 1])
d['meshes'][nodes[ix['CK_PEDESTAL_EMIS']]['mesh']]['primitives'].append({'attributes': {'POSITION': g.add(f32(glo(P)), 'VEC3'), 'NORMAL': g.add(f32(N @ R.T), 'VEC3'), 'TANGENT': g.add(tg, 'VEC4'), 'TEXCOORD_0': g.add(f32(uv), 'VEC2')}, 'indices': g.add(np.array(J, np.uint32).reshape(-1, 1), 'SCALAR', 34963), 'material': mat['EMB120_CkAtlas']})
# go-around switch: the round button at the outer end of each power lever; its area to click moves with the lever
B = np.array([[x, y, z] for z in (-.5, .5) for y in (-.5, .5) for x in (-.5, .5)]); BJ = np.array([[0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6], [0, 1, 4], [1, 5, 4], [2, 6, 3], [3, 6, 7], [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5]])
for k, s in ((1, 1), (2, -1)):
    c = np.array([s * .0305, .272, 0]); X = f32(c + B * [.013, .019, .019]); nm = f'GA_HIT_{k}'
    d['meshes'].append({'name': nm, 'primitives': [{'attributes': {'POSITION': g.add(X, 'VEC3'), 'NORMAL': g.add(f32((X - c) / np.linalg.norm(X - c, axis=1, keepdims=True)), 'VEC3'), 'TANGENT': g.add(f32(np.tile([1, 0, 0, 1], (8, 1))), 'VEC4'), 'TEXCOORD_0': g.add(np.full((8, 2), .5, np.float32), 'VEC2')}, 'indices': g.add(BJ.reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963), 'material': mat['EMB120_CkHitbox']}]})
    nodes.append({'name': nm, 'mesh': len(d['meshes']) - 1, 'translation': [0, 0, 0], 'extensions': {'ASOBO_unique_id': {'id': nm}}}); nodes[ix[f'POWER_LEVER_{k}']]['children'].append(len(nodes) - 1)
g.save(F)

# ---- sheets: the panel is painted again from its own blank part, with the controls at their new places
C = (-.1655, .1040, .1003, .1469); FONT = next(f for f in ('C:/Windows/Fonts/ARIALNB.TTF', 'C:/Windows/Fonts/arialbd.ttf') if os.path.exists(f)); S = 4
def paint(name):
    im = Image.open(f'src/pre41/EMB120_COCKPIT_{name}.PNG').convert('RGB'); n = im.size[0]; x0, y1 = UV(-.176, .098) * n; x1, y0 = UV(.114, .162) * n; bx = (int(x0), int(y0), int(np.ceil(x1)), int(np.ceil(y1))); A = np.asarray(im.crop(bx), float); H, WW = A.shape[:2]
    X = lambda u: UV(u, 0)[..., 0] * n - bx[0]; Y = lambda v: UV(0, v)[..., 1] * n - bx[1]; k = .63483 * n; at = lambda u, v: A[int(Y(v)), int(X(u))].copy()
    def mask(f, blur=0):
        m = Image.new('L', (WW * S, H * S)); f(ImageDraw.Draw(m)); m = m.resize((WW, H), Image.BOX); return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)) if blur else m, float)[..., None] / 255
    rect = lambda q, u0, v0, u1, v1, r=0.: q.rounded_rectangle([X(u0) * S, Y(v1) * S, X(u1) * S, Y(v0) * S], r * k * S, fill=255)
    a, b = int(X(.0360)), int(X(.1000)); i0, i1 = int(X(C[0])), int(X(C[1])); j0, j1 = int(Y(C[3])), int(Y(C[2])); t = A[j0:j1, a:b]; t = np.concatenate([t, t[:, ::-1]], 1); base = A.copy(); base[j0:j1, i0:i1] = np.tile(t, (1, 1 + (i1 - i0) // t.shape[1], 1))[:, :i1 - i0]
    m = mask(lambda q: rect(q, C[0] + .0008, C[2] + .0008, C[1] - .0008, C[3] + .0004), .0004 * k); m = m * np.clip((np.arange(WW) - X(C[0])) / (.0045 * k), 0, 1)[None, :, None]; out = A * (1 - m) + base * m
    put = lambda m, c: out * (1 - m) + np.asarray(c, float) * m
    keys = [(*new, HALF[i][0] * s, HALF[i][1] * s) for i, (_, new, s) in KEY.items()]
    def text(q, u, v, s, h): f = ImageFont.truetype(FONT, int(h * 1.38 * k * S)); q.text((X(u) * S, Y(v) * S), s, font=f, fill=255, anchor='mm')
    tri = lambda q, u, v, a, r: q.polygon([(X(u + r * np.cos(np.radians(a + e))) * S, Y(v + r * np.sin(np.radians(a + e))) * S) for e in (0, 125, 235)], fill=255)
    def legends(q):
        text(q, -.0672, .1428, 'L', .0036); text(q, -.0118, .1428, 'R', .0036); tri(q, -.0672, .1372, 215, .0022); tri(q, -.0118, .1372, -35, .0022)
        for v, a, s in ((WH[1] + .0194, 90, 'DN'), (WH[1] - .0194, -90, 'UP')): tri(q, WH[0] - .0050, v, a, .0019); text(q, WH[0] + .0022, v, s, .0036)
        for i, s in (('AP_YAW_HIT', ('YAW', 'ENG')), ('AP_ENG_HIT', ('AP', 'ENG')), ('AP_SR_HIT', ('SR',)), ('AP_HB_HIT', ('1/2Ø',))):
            u, v = KEY[i][1]
            for e, w in enumerate(s): text(q, u, v + (len(s) - 1) * .0023 - e * .0046, w, .0033)
    if name == 'EMIS':
        old = A[int(Y(.1455)):int(Y(.1405)), int(X(.0100)):int(X(.0300))].reshape(-1, 3); c = old[old.sum(1).argmax()]; out = put(mask(legends), c)
    else:
        shade = mask(lambda q: ([rect(q, u - a - .0006, v - b - .0016, u + a + .0006, v + b + .0002, .001) for u, v, a, b in keys], q.ellipse([(X(KN[0]) - .0222 * k) * S, (Y(KN[1]) - .0212 * k) * S, (X(KN[0]) + .0222 * k) * S, (Y(KN[1]) + .0226 * k) * S], fill=255), [rect(q, u - w / 2 - .0004, YB - l - .0010, u + w / 2 + .0004, YB + l, .0005) for u, w, l in RIDGE]), .0016 * k)
        white, dark = at(-.1597, .122), at(-.1570, .1150); plate = at(.0125, .1040); under = at(-.064, .124); line = at(-.1597, .122)
        out = out * (1 - (.42 if name == 'ALBD' else .5) * shade * ([1, 1, 1] if name == 'ALBD' else [1, 0, 0]))
        out = put(mask(lambda q: rect(q, WH[0] - .0148, WH[1] - .0225, WH[0] + .0148, WH[1] + .0225, .0015)), plate); out = put(mask(lambda q: rect(q, WH[0] - .0108, WH[1] - .0122, WH[0] + .0108, WH[1] + .0122)), at(.0200, .1240) if name == 'COMP' else plate * .7)
        out = put(mask(lambda q: q.ellipse([(X(KN[0]) - .0200 * k) * S, (Y(KN[1]) - .0200 * k) * S, (X(KN[0]) + .0200 * k) * S, (Y(KN[1]) + .0200 * k) * S], fill=255)), under)
        out = put(mask(lambda q: [rect(q, u - a, v - b, u + a, v + b, .0010) for u, v, a, b in keys]), white); out = put(mask(lambda q: [rect(q, u - a + .0011, v - b + .0011, u + a - .0011, v + b - .0011, .0006) for u, v, a, b in keys]), dark)
        if name == 'ALBD':
            ends = mask(lambda q: [rect(q, u - w / 2 + .0002, YB - l + .0002, u + w / 2 - .0002, YB + l - .0002, .0004) for u, w, l in RIDGE]); out = out * (1 + .22 * ends)
        out = put(mask(legends), [222, 222, 216] if name == 'ALBD' else at(-.1597, .122))
    im.paste(Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8)), bx[:2]); im.save(f'texture/EMB120_COCKPIT_{name}.PNG', compress_level=3); print(name, 'painted')
for n in ('ALBD', 'COMP', 'EMIS'): paint(n)
