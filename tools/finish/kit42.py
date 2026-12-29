"""Panels that were a flat drawing, or drawn knobs that nobody could turn, made again as solids that move: course heading panel, weather radar panel, both display control panels,
the six radio heads, both audio panels and the cockpit voice recorder.
One new sheet, EMB120_KIT, painted here. Works on pkg after press41.py."""
import json, os, re
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from gl import Gltf
F = 'pkg/EMB120ER_INTERIOR'; g = Gltf(F); d = g.d; N = d['nodes']; X = open(F + '.xml', encoding='utf-8', newline='').read(); NL = '\r\n' if '\r\n' in X else '\n'; X = X.replace('\r\n', '\n')
ix = {n['name']: i for i, n in enumerate(N)}; mat = [m['name'] for m in d['materials']]; f32 = lambda a: np.ascontiguousarray(a, np.float32); A = np.array
assert 'KIT_CHP' not in ix, 'already done'
ROOT = next(p for p in ('.', '..', '../..') if os.path.exists(p + '/instruments/src/units/pagemap.ts'))
# faces, in metres: origin, right, up, out of the panel
PANEL = (A([0, .246, 5.526]), A([[-1, 0, 0], [0, .97815, .20791], [0, .20791, -.97815]])); PED = (A([0, -.039, 5.371]), A([[-1, 0, 0], [0, .71699, .69708], [0, .69708, -.71699]])); AFT = (A([0, -.158, 4.760001]), A([[-1, 0, 0], [0, .0469568, .99889692], [0, .99889692, -.0469568]]))

# ================================================================ sheet
W, H, S, SS = 4096, 4096, 9.0, 3
FT = next(f for f in ('C:/Windows/Fonts/ARIALNB.TTF', 'C:/Windows/Fonts/arialbd.ttf') if os.path.exists(f)); GLOW = (255, 190, 98)
sheet = {k: Image.new('RGB', (W, H), c) for k, c in (('ALBD', (40, 42, 45)), ('COMP', (255, 150, 0)), ('EMIS', (0, 0, 0)))}
SW = {k: (i, c) for i, (k, c) in enumerate({'black': ((20, 21, 23), 105, 0), 'soft': ((30, 31, 33), 150, 0), 'grey': ((92, 94, 95), 120, 0), 'light': ((168, 168, 162), 105, 40), 'steel': ((172, 176, 178), 85, 235), 'white': ((226, 226, 220), 110, 0), 'red': ((168, 34, 28), 90, 0), 'green': ((34, 132, 66), 90, 0), 'dark': ((9, 9, 10), 170, 0), 'ivory': ((206, 200, 180), 100, 0), 'pit': ((3, 3, 4), 230, 0), 'slate': ((70, 74, 84), 135, 0), 'wine': ((62, 9, 13), 150, 0), 'sky': ((112, 154, 180), 95, 0), 'cast': ((150, 156, 162), 110, 60), 'castd': ((92, 98, 105), 130, 40), 'frame': ((98, 113, 130), 120, 0), 'bone': ((190, 180, 160), 150, 0), 'copper': ((176, 104, 80), 110, 120), 'strap': ((40, 42, 45), 125, 0), 'worn': ((96, 98, 100), 110, 60), 'base': ((78, 90, 99), 140, 0), 'blank': ((70, 81, 91), 140, 0)}.items())}
def swatch(k): i = SW[k][0]; return (W - 40) / W, (1540 + i * 40 + 20) / H
for k, (i, (c, r, m)) in SW.items():
    bx = (W - 60, 1540 + i * 40, W - 20, 1580 + i * 40); sheet['ALBD'].paste(c, bx); sheet['COMP'].paste((255, r, m), bx)
class Art:   # one panel of the sheet; positions in mm from its middle, y up
    def __init__(s, x, y, w, h, col, rough=150):
        s.x, s.y, s.w, s.h = x, y, w, h; z = (int(w * S * SS), int(h * S * SS)); s.im = {'ALBD': Image.new('RGB', z, col), 'COMP': Image.new('RGB', z, (255, rough, 0)), 'EMIS': Image.new('RGB', z)}; s.q = {k: ImageDraw.Draw(v) for k, v in s.im.items()}; s.col = col
        r = np.random.default_rng(int(x + y)); n = np.asarray(s.im['ALBD'].resize((z[0] // 2, z[1] // 2)), float); n = n * (1 + r.normal(0, .025, n.shape[:2]))[..., None]; s.im['ALBD'] = Image.fromarray(np.clip(n, 0, 255).astype(np.uint8)).resize(z, Image.BILINEAR); s.q['ALBD'] = ImageDraw.Draw(s.im['ALBD'])
    def P(s, u, v): return (u + s.w / 2) * S * SS, (s.h / 2 - v) * S * SS
    def uv(s, u, v): return (s.x + (u + s.w / 2) * S) / W, (s.y + (s.h / 2 - v) * S) / H
    def rect(s, u0, v0, u1, v1, col, r=0., emis=None, rough=None, line=None, lw=.3):
        a, b = s.P(u0, v1), s.P(u1, v0); k = S * SS
        s.q['ALBD'].rounded_rectangle([*a, *b], r * k, fill=col, outline=line, width=int(lw * k) if line else 0)
        if col is not None or emis: s.q['EMIS'].rounded_rectangle([*a, *b], r * k, fill=emis or (0, 0, 0))
        if rough is not None: s.q['COMP'].rounded_rectangle([*a, *b], r * k, fill=(255, rough, 0))
    def disc(s, u, v, r, col, emis=(0, 0, 0)):
        x, y = s.P(u, v); k = r * S * SS; s.q['ALBD'].ellipse([x - k, y - k, x + k, y + k], fill=col); s.q['EMIS'].ellipse([x - k, y - k, x + k, y + k], fill=emis)
    def line(s, pts, w=.35, col=(226, 226, 220), emis=GLOW):
        q = [s.P(*p) for p in pts]; s.q['ALBD'].line(q, fill=col, width=int(w * S * SS), joint='curve')
        if emis: s.q['EMIS'].line(q, fill=emis, width=int(w * S * SS), joint='curve')
    def text(s, u, v, t, h=2.3, col=(232, 232, 226), emis=GLOW, anchor='mm', turn=0, fit=None):
        f = ImageFont.truetype(FT, int(h * 1.38 * S * SS))
        if fit and (n := f.getlength(t) / S / SS) > fit: f = ImageFont.truetype(FT, int(h * 1.38 * S * SS * fit / n))
        if turn:
            n = int(f.getlength(t)) + 20; m = Image.new('L', (n, n)); ImageDraw.Draw(m).text((n / 2, n / 2), t, font=f, fill=255, anchor='mm'); m = m.rotate(turn, Image.BICUBIC); x, y = s.P(u, v); at = (int(x - n / 2), int(y - n / 2)); s.im['ALBD'].paste(col, at, m)
            if emis: s.im['EMIS'].paste(emis, at, m)
            return
        s.q['ALBD'].text(s.P(u, v), t, font=f, fill=col, anchor=anchor)
        if emis is not None: s.q['EMIS'].text(s.P(u, v), t, font=f, fill=emis, anchor=anchor)
    def screw(s, u, v, r=2.2): s.disc(u, v, r * 1.25, (22, 24, 26)); s.disc(u, v, r, (120, 124, 128)); s.line([(u - r * .6, v + r * .45), (u + r * .6, v - r * .45)], .55, (28, 29, 31), None)
    def put(s):
        for k, im in s.im.items(): sheet[k].paste(im.resize((int(s.w * S), int(s.h * S)), Image.BOX), (int(s.x), int(s.y)))

# ================================================================ solids
class Solid:
    def __init__(s): s.P, s.N, s.U, s.J = [], [], [], []
    def face(s, q, n, uv):   # polygon with one normal (n) or a normal for each corner
        q = A(q, float); n = A(n, float); n = np.tile(n, (len(q), 1)) if n.ndim == 1 else n; uv = A(uv, float); uv = np.tile(uv, (len(q), 1)) if uv.ndim == 1 else uv
        k = len(s.P); up = sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(q) - 1)) @ n[0] > 0; s.P += list(q); s.N += list(n / np.linalg.norm(n, axis=1, keepdims=True)); s.U += list(uv)
        for i in range(1, len(q) - 1): s.J += [k, k + i, k + i + 1] if up else [k, k + i + 1, k + i]
    def box(s, u0, v0, u1, v1, z0, z1, side, top=None, b=.4, r=0.):   # bevelled; top = function (u, v) -> place on the sheet
        o = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]; i = [(u0 + b, v0 + b), (u1 - b, v0 + b), (u1 - b, v1 - b), (u0 + b, v1 - b)]; sd = swatch(side); at = top or (lambda u, v: sd)
        s.face([(*p, z1) for p in i], (0, 0, 1), [at(*p) for p in i])
        for k, n in enumerate(((0, -1, 0), (1, 0, 0), (0, 1, 0), (-1, 0, 0))):
            m = (k + 1) % 4; s.face([(*o[k], z0), (*o[m], z0), (*o[m], z1 - b), (*o[k], z1 - b)], n, sd); s.face([(*o[k], z1 - b), (*o[m], z1 - b), (*i[m], z1), (*i[k], z1)], A(n) + [0, 0, 1], [at(*p) for p in (o[k], o[m], i[m], i[k])] if top else sd)
    def lathe(s, u, v, prof, col, seg=24, flute=0., cap=None):   # prof: radius, height from the bottom up; closes with a flat top
        t = np.arange(seg + 1) * 2 * np.pi / seg; sd = swatch(col); w = 1 - flute * (np.arange(seg + 1) % 2); c, z = np.cos(t), np.sin(t)
        for (r0, a), (r1, b) in zip(prof, prof[1:]):
            if r0 == r1 and a == b: continue
            k = len(s.P); f0, f1 = (w if r > prof[-1][0] * .93 and flute else 1 for r in (r0, r1)); sl = A([b - a, r0 - r1]); sl = sl / np.linalg.norm(sl)
            s.P += list(np.stack([u + r0 * f0 * c, v + r0 * f0 * z, np.full(seg + 1, a)], 1)) + list(np.stack([u + r1 * f1 * c, v + r1 * f1 * z, np.full(seg + 1, b)], 1)); s.N += list(np.stack([sl[0] * c, sl[0] * z, np.full(seg + 1, sl[1])], 1)) * 2; s.U += [sd] * (2 * seg + 2)
            for i in range(seg): e = k + i; h = e + seg + 1; s.J += [e, e + 1, h + 1, e, h + 1, h]
        r, h = prof[-1]; q = [(u + r * np.cos(a), v + r * np.sin(a), h) for a in t[:-1]]; s.face(q, (0, 0, 1), [cap(p[0] - u, p[1] - v) for p in q] if cap else sd)
    def stick(s, u, v, z, h, r0, r1, lean, col, seg=10):   # bat of a toggle leaning in v
        t = np.arange(seg + 1) * 2 * np.pi / seg; sd = swatch(col); R = [(0, r0), (.6, r1), (.92, r1), (1, r1 * .6)]
        for (a, p), (b, q) in zip(R, R[1:]):
            k = len(s.P)
            for f, r in ((a, p), (b, q)): s.P += [(u + r * np.cos(x), v + lean * f * h + r * np.sin(x), z + f * h) for x in t]; s.N += [(np.cos(x), np.sin(x), .15) for x in t]; s.U += [sd] * (seg + 1)
            for i in range(seg): e = k + i; w = e + seg + 1; s.J += [e, e + 1, w + 1, e, w + 1, w]
        s.face([(u + r1 * .6 * np.cos(x), v + lean * h + r1 * .6 * np.sin(x), z + h) for x in t[:-1]], (0, 0, 1), sd)

tex0 = len(d['images'])
for k in ('ALBD', 'COMP', 'EMIS'): d['images'].append({'uri': f'../texture/EMB120_KIT_{k}.PNG'}); d['textures'].append({'sampler': 0, 'source': len(d['images']) - 1})
KT = len(d['textures']) - 3; d['materials'].append({'name': 'EMB120_CkKit', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': KT}, 'metallicRoughnessTexture': {'index': KT + 1}, 'metallicFactor': 1, 'roughnessFactor': 1}, 'occlusionTexture': {'index': KT + 1}, 'emissiveTexture': {'index': KT + 2}, 'emissiveFactor': [0, 0, 0]}); MK = len(d['materials']) - 1; HB = mat.index('EMB120_CkHitbox')
SCREEN_LT = '(L:EMB120_ELEC_V_6, number) 18 &gt; '
xml = []; PTS = [0]
def node(nm, solid=None, o=(0, 0, 0), kids=(), root=True, rot=None, m=None, face=None):
    n = {'name': nm, 'translation': [float(x) for x in o], 'extensions': {'ASOBO_unique_id': {'id': nm}}}
    if solid and solid.P:
        B = face[1]; P = f32(A(solid.P) / 1000 @ B); T = np.tile([*B[0], 1.], (len(P), 1)); PTS[0] += len(P)
        J = A(solid.J, np.uint32).reshape(-1, 3)
        if np.linalg.det(B) < 0: J = J[:, ::-1].copy()
        d['meshes'].append({'name': nm, 'primitives': [{'attributes': {'POSITION': g.add(P, 'VEC3'), 'NORMAL': g.add(f32(A(solid.N) @ B), 'VEC3'), 'TANGENT': g.add(f32(T), 'VEC4'), 'TEXCOORD_0': g.add(f32(solid.U), 'VEC2')}, 'indices': g.add(J.reshape(-1, 1), 'SCALAR', 34963), 'material': MK if m is None else m}]}); n['mesh'] = len(d['meshes']) - 1
    if kids: n['children'] = list(kids)
    if rot is not None: n['rotation'] = rot
    N.append(n); ix[nm] = len(N) - 1
    if root: d['scenes'][0]['nodes'].append(len(N) - 1)
    return len(N) - 1
def quat(n, deg): w = np.radians(deg) / -2; return [*(n * np.sin(w)), np.cos(w)]
def animate(nm, i, path, vals):
    t = g.add(f32(np.linspace(0, 100 / 24, len(vals))).reshape(-1, 1), 'SCALAR', None); d['accessors'][t]['min'] = [0.]; d['accessors'][t]['max'] = [float(np.float32(100 / 24))]
    d['animations'].append({'name': nm, 'samplers': [{'input': t, 'output': g.add(f32(vals), 'VEC4' if path == 'rotation' else 'VEC3', None), 'interpolation': 'LINEAR'}], 'channels': [{'sampler': 0, 'target': {'node': i, 'path': path}}]}); N[i][path] = [float(x) for x in vals[0]]
comp = lambda i, n, t, body: xml.append(f'\t\t<Component ID="{i}" Node="{n}">\n\t\t\t<UseTemplate Name="{t}">\n' + ''.join(f'\t\t\t\t<{k}>{v}</{k}>\n' for k, v in body) + '\t\t\t</UseTemplate>\n\t\t</Component>\n')
def move(nm, code, lag=900, wrap=False): comp(nm, nm, 'ASOBO_GT_Anim_Code', [('ANIM_NAME', nm), ('ANIM_CODE', code), ('ANIM_LENGTH', 100), ('ANIM_WRAP', 'True') if wrap else ('ANIM_LAG', lag)])
def glow(nm, code): comp('Light_' + nm, nm, 'ASOBO_GT_Material_Emissive_Code', [('EMISSIVE_CODE', code)])
tip = lambda t: [('TOOLTIPID', t), ('TOOLTIP_TITLE', t)]
def click(nm, name, code, snd=2): comp(nm, nm, 'ASOBO_GT_Interaction_LeftSingle_Code', tip(name) + [('LEFT_SINGLE_CODE', f'{snd} (&gt;L:EMB120_SND_CLK, number) {code}')])
def wheel(nm, name, up, down, press='', release=None): c = '3 (&gt;L:EMB120_SND_CLK, number) '; comp(nm, nm, 'ASOBO_GT_Interaction_WheelLeftDrag_Axis', tip(name) + [('AXIS', 'Y'), ('DOWN_CODE', c + press if press else '')] + ([('RELEASE_CODE', release)] if release else []) + [('DRAG_CODE', ''), ('POSITIVE_AXIS_CODE', c + up), ('NEGATIVE_AXIS_CODE', c + down)])
TM = '(E:SIMULATION TIME, second)'; L = lambda n: f'(L:EMB120_{n}, number)'; St = lambda n: f'(&gt;L:EMB120_{n}, number)'; Hv = lambda n: f'(&gt;H:EMB120_{n})'
recent = lambda n, t=.22: f'{L(n)} 0 &gt; {TM} {L(n)} - {t} &lt; and'; stamp = lambda n: f'{TM} {St(n)} '; bump = lambda n, k: f'{L(n)} {k} + {St(n)} '; notch = lambda n, s: f'{L(n)} {s} * 100 % 100 + 100 %'
def legend(side=1): k = f'(L:EMB120_LT_PANEL_{"R" if side == 2 else "L"}, number)'; return f'{SCREEN_LT}if{{ {k} (E:TIME OF DAY, enum) 1 == if{{ 0.08 * }} els{{ (E:TIME OF DAY, enum) 3 == if{{ 0.88 * }} els{{ 0.55 * }} }} }} els{{ 0 }}'
def lit(code, side=1, low=.35): k = f'(L:EMB120_LT_PANEL_{"R" if side == 2 else "L"}, number)'; return f'{SCREEN_LT}if{{ {code} if{{ (E:TIME OF DAY, enum) 1 == if{{ 1.6 }} els{{ 1 }} }} els{{ {k} (E:TIME OF DAY, enum) 1 == if{{ 0.04 * }} els{{ {low} * }} }} }} els{{ 0 }}'

class Panel:   # place of a panel on its face; mm from its middle
    def __init__(s, nm, face, u, v, art, side=1): s.nm, s.B, s.art, s.side = nm, face[1], art, side; s.o = face[0] + A([u, v, 0]) @ s.B; s.fix = Solid(); s.c = (u, v); s.face = face
    def at(s, u, v, z=0.): return s.o + A([u, v, z]) / 1000 @ s.B
    def plate(s, w, h, z0, z1, side='soft', cu=0, cv=0): s.fix.box(cu - w / 2, cv - h / 2, cu + w / 2, cv + h / 2, z0, z1, side, s.art.uv, .5); s.z = z1
    def done(s): node('KIT_' + s.nm, s.fix, s.o, face=(0, s.B)); glow('KIT_' + s.nm, legend(s.side))
    def hit(s, nm, u, v, a, b, z0, z1, parent=None):
        q = Solid(); q.box(-a, -b, a, b, z0, z1, 'black', b=.3); o = s.at(u, v); i = node(nm, q, o, m=HB, face=(0, s.B)); return nm
    def key(s, nm, u, v, w, h, z=5., side='black', travel=1.5, code=None, glw=None, on=None):   # its face is drawn on the panel's art where it stands
        q = Solid(); q.box(-w / 2, -h / 2, w / 2, h / 2, -.5, z, side, lambda a, b: s.art.uv(u + a, v + b), .45); o = s.at(u, v, s.z); i = node(nm, q, o, face=(0, s.B)); animate(nm, i, 'translation', [o, o - s.B[2] * travel / 1000]); move(nm, code or recent(nm + '_T') + ' 100 *'); glow(nm, glw or legend(s.side)); s.hit(nm + '_HIT', u, v, w / 2 + .8, h / 2 + .8, s.z, s.z + z + 1.2); return nm + '_HIT'
    def knob(s, nm, u, v, build, span, code, wrap=False, pull=None, hit=None, z0=0., lag=600):   # pull: (mm, code) = pulled out; hit: radius, bottom, top
        q = Solid(); build(q); o = s.at(u, v, s.z); vals = [quat(s.B[2], a) for a in np.linspace(span[0], span[1], 13)]
        if pull: i = node(nm, q, (0, 0, 0), root=False, face=(0, s.B)); animate(nm, i, 'rotation', vals); j = node(nm + '_PULL', None, o, [i]); animate(nm + '_PULL', j, 'translation', [o, o + s.B[2] * pull[0] / 1000]); move(nm + '_PULL', pull[1])
        else: i = node(nm, q, o, face=(0, s.B)); animate(nm, i, 'rotation', vals)
        move(nm, code, lag, wrap)
        if hit: s.hit(nm + '_HIT', u, v, hit[0], hit[0], s.z + hit[1], s.z + hit[2])
        return nm + '_HIT'

# knobs
def pointer(r, h, col='black', cap='white'):
    def b(q): q.lathe(0, 0, [(r, 0), (r, 1.6), (r * .9, 2.6)], col); q.lathe(0, 0, [(r * .80, 2.5), (r * .76, h - 1), (r * .66, h)], col, flute=.07); q.box(-r * .13, r * .12, r * .13, r * .66, h - .3, h + .25, cap, b=.05); q.box(-r * .1, r * .72, r * .1, r * .97, 1.6, 2.75, cap, b=.05)
    return b
def cap(r, h, col, ring='steel', mark=True, base=None, top=None, flute=.06, seg=28):
    def b(q):
        if base: q.lathe(0, 0, [(base, 0), (base, 2)], 'black')
        q.lathe(0, 0, [(r, 0 if not base else 1.5), (r, h - 1.2), (r * .93, h)], col, seg, flute)
        if ring: q.lathe(0, 0, [(r * .92, h - .4), (r * .92, h + .25), (r * .84, h + .4)], ring, seg, cap=top)
        if mark: q.box(-r * .06, -r * .7, r * .06, r * .7, h + (.35 if ring else -.1), h + (.6 if ring else .25), 'dark', b=.03)
    return b

# ---- what the new panels take the place of
def comps(P, I):
    _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); T = w[I]; p = np.arange(w.max() + 1)
    while True:
        m = p[T].min(1); q = p.copy()
        for k in range(3): np.minimum.at(q, T[:, k], m)
        q = q[q]
        if (q == p).all(): return p[w]
        p = q
cache = {}
def clear(face, u0, v0, u1, v1, low=-.007, names=r'CK_(MAIN|PEDESTAL)'):
    tot = 0
    for n in N:
        if 'mesh' not in n or not re.match(names, n['name']): continue
        for p in d['meshes'][n['mesh']]['primitives']:
            if id(p) not in cache: P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + n.get('translation', [0, 0, 0]); I = g.acc(p['indices']).reshape(-1, 3).astype(int); cache[id(p)] = [P, I, comps(P, I)] if len(I) else None
            if not cache[id(p)]: continue
            P, I, c = cache[id(p)]; Q = (P - face[0]) @ face[1].T; ok = (Q[:, 0] > u0) & (Q[:, 0] < u1) & (Q[:, 1] > v0) & (Q[:, 1] < v1) & (Q[:, 2] > low) & (Q[:, 2] < .05); go = np.setdiff1d(np.unique(c[ok]), np.unique(c[~ok])); k = np.isin(c[I[:, 0]], go)
            if k.any(): tot += int(k.sum()); cache[id(p)][1] = I = I[~k]; p['indices'] = g.add(I.reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963)
    return tot
def drop(nm):   # a node and what drives it
    global X
    n = N[ix[nm]]; n.pop('mesh', None); X, k = re.subn(rf'\t\t<Component ID="[^"]+" Node="{nm}">\n.*?\n\t\t</Component>\n', '', X, flags=re.S); d['scenes'][0]['nodes'] = [i for i in d['scenes'][0]['nodes'] if i != ix[nm]]; return k
def also(nm, code):   # more to do on every click and turn of an area that already works
    global X
    m = re.search(rf'\t\t<Component ID="[^"]+" Node="{nm}">\n.*?\n\t\t</Component>\n', X, re.S); t = m[0]
    for tag, c in code.items(): assert f'<{tag}>' in t, (nm, tag); t = t.replace(f'<{tag}>', f'<{tag}>{c}')
    X = X.replace(m[0], t)
def shift(nm, face, w): n = N[ix[nm]]; n['translation'] = [float(x) for x in A(n.get('translation', [0, 0, 0]), float) + face[1][2] * w]
BLK, FRM = (17, 18, 20), (222, 222, 216)
def keyart(a, u, v, w, h, t, size=2.2, face=BLK, ink=(236, 236, 230), frame=FRM, back=None, fw=.9):   # back = lit white key; fw = width of the frame
    a.rect(u - w / 2, v - h / 2, u + w / 2, v + h / 2, frame or face, .8, emis=back)
    if frame: a.rect(u - w / 2 + fw, v - h / 2 + fw, u + w / 2 - fw, v + h / 2 - fw, face, .5, emis=back)
    q = t.split('|')
    for i, s in enumerate(q): a.text(u, v + ((len(q) - 1) / 2 - i) * size * 1.18, s, size, ink, (0, 0, 0) if back else GLOW, fit=w - 2 * fw - .8)

# ================================================================ course heading panel of the pedestal, CHP-85D
# ================================================================ aft pedestal set out as on the real one: PRESS SYS strip and cabin gauges on the left, the narrow Collins panels in the middle, the flap quadrant on
# their right, the rudder trim wheel under the gauges and the rubber mat under STALL WARNING; the pitch trim plate goes behind them
def slide(u0, v0, u1, v1, dv, pick=lambda m, Q: True, names=r'CK_PEDESTAL|SCREEN_AUX$'):   # moves the pieces that lie inside; mm
    k = 0
    for n in N:
        if 'mesh' not in n or not re.match(names, n['name']): continue
        for p in d['meshes'][n['mesh']]['primitives']:
            t = A(n.get('translation', [0, 0, 0]), float)
            if id(p) not in cache: P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + t; I = g.acc(p['indices']).reshape(-1, 3).astype(int); cache[id(p)] = [P, I, comps(P, I)] if len(I) else None
            if not cache[id(p)]: continue
            P, I, c = cache[id(p)]; Q = (P - AFT[0]) @ AFT[1].T * 1000; ok = (Q[:, 0] > u0) & (Q[:, 0] < u1) & (Q[:, 1] > v0) & (Q[:, 1] < v1) & (Q[:, 2] > -8) & (Q[:, 2] < 60); live = np.unique(c[I[:, 0]]); go = np.intersect1d(np.setdiff1d(np.unique(c[ok]), np.unique(c[~ok])), live); go = [r for r in go if pick(mat[p['material']][7:], Q[c == r])]
            if go: P[np.isin(c, go)] += AFT[1][1] * dv / 1000; p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(P - t), 'VEC3')); k += len(go)
    return k
def shiftnode(nm, du, dv, dw=0.):   # a node of the scene and the way it moves
    n = N[ix[nm]]; t = A([du, dv, dw]) / 1000 @ AFT[1]; n['translation'] = [float(x) for x in A(n.get('translation', [0, 0, 0]), float) + t]
    for a in d['animations']:
        for c in a['channels']:
            if c['target'].get('node') == ix[nm] and c['target']['path'] == 'translation': q = a['samplers'][c['sampler']] = dict(a['samplers'][c['sampler']]); q['output'] = g.add(f32(g.acc(q['output'])[:, :3].astype(float) + t), 'VEC3', None)
def quad(nm, u, v, a, b, w):   # four corners put somewhere else; mm on the aft pedestal
    n = N[ix[nm]]; p = d['meshes'][n['mesh']]['primitives'][0]; P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); assert len(P) == 4, nm; Q = (P - AFT[0]) @ AFT[1].T; m = Q.mean(0); s_ = np.where(Q[:, :2] > m[:2], 1, -1); n.pop('translation', None)
    p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(AFT[0] + np.c_[u + s_[:, 0] * a, v + s_[:, 1] * b, np.full(4, w)] / 1000 @ AFT[1]), 'VEC3'))
def where(i, t=0):   # box of a node of the scene and all it carries
    t = t + A(N[i].get('translation', [0, 0, 0]), float); o = []
    if 'mesh' in N[i]: o += [g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + t for p in d['meshes'][N[i]['mesh']]['primitives']]
    for c in N[i].get('children', []): o += where(c, t)
    return o
print('AP and STALL old', clear(AFT, -.1765, .0285, .1145, .1655), 'CHP old', clear(AFT, -.1765, .1655, .1145, .2285))
STRIP = []
for i in d['scenes'][0]['nodes']:
    if re.match('CK_|SCREEN_', N[i]['name']): continue
    q = where(i)
    if not q: continue
    q = (np.concatenate(q) - AFT[0]) @ AFT[1].T * 1000
    if q[:, 0].min() > -216 and q[:, 0].max() < -44 and q[:, 1].min() > -138 and q[:, 1].max() < 30 and q[:, 2].min() > -30 and q[:, 2].max() < 100: STRIP.append(N[i]['name'])
print('strip', STRIP); assert {'PARK_BRAKE', 'PARK_BRAKE_HIT', 'PRESS_SYS', 'PRESS_ALT_HIT'} <= set(STRIP)
for nm in STRIP: shiftnode(nm, 0, 202)
print('strip pieces', slide(-181, -138, -44, 30, 202, lambda m, Q: not (m == 'CkPaint' and Q[:, 1].max() < -100)))
print('wheel', slide(-174, -232, -70, -128, 196, lambda m, Q: m == 'CkParts')); [shiftnode(nm, 0, 196) for nm in ('RUD_TRIM', 'RUD_TRIM_HIT')]
print('trim plate', slide(-42, -122, 178, 28, -105, lambda m, Q: m not in ('CkPaint', 'CkParts'))); print('mat', slide(-64, -231, 178, -122, 152.5, lambda m, Q: m in ('CkPaint', 'CkParts')))
def dzus(p, u, v, r=4.4, z=0.): p.fix.lathe(u, v, [(r + 1.3, p.z - .3 + z), (r + 1.3, p.z + 1.1 + z), (r + .5, p.z + 1.5 + z)], 'dark', 22); p.fix.lathe(u, v, [(r, p.z + 1.4 + z), (r, p.z + 2.6 + z), (r - .7, p.z + 3.1 + z)], 'steel', 20); p.fix.box(u - r * .78, v - .55, u + r * .78, v + .55, p.z + 3.05 + z, p.z + 3.25 + z, 'pit', b=.05)
def tri(a, u, v, r, up, col=(232, 232, 226)):
    q = [a.P(u + x * r, v + y * r) for x, y in ((-.9, -.7 * up), (.9, -.7 * up), (0, .9 * up))]; a.q['ALBD'].polygon(q, fill=col); a.q['EMIS'].polygon(q, fill=GLOW)
pb = Solid(); pb.box(-184.5, -233.8, 184.5, 233.8, 0, .15, 'base', b=.02)
for u0, v0, u1, v1 in ((-176, -77, -67, -38), (-176, -149, -44, -81), (-176, -225, -44, -153), (-40, 187, 106, 228)):
    pb.box(u0, v0, u1, v1, 0, 3, 'blank', b=.6)
    for u, v in ((u0 + 6, v0 + 6), (u1 - 6, v0 + 6), (u0 + 6, v1 - 6), (u1 - 6, v1 - 6)) if v0 < 0 else ((u0 + 8, v0 + 7), (u1 - 8, v0 + 7)):
        r = 2.4 if v0 < 0 else 4.6; pb.lathe(u, v, [(r, 2.9), (r, 3.5 if v0 < 0 else 7), (r * .8, 3.9 if v0 < 0 else 7.6)], 'steel', 18); pb.box(u - r * .75, v - .4, u + r * .75, v + .4, 3.8 if v0 < 0 else 7.5, 4.0 if v0 < 0 else 7.7, 'pit', b=.05)
node('KIT_PED', pb, AFT[0], face=(0, AFT[1])); glow('KIT_PED', '0')
a = Art(0, 2700, 101, 101, (36, 37, 39)); [a.line([(np.cos(t) * r, np.sin(t) * r) for r in (45.6, 49.4)], .7 if k % 5 else 1.1) for k, t in enumerate(np.radians(np.arange(30, 151, 12)))]; a.put()   # scale of the rudder trim wheel
q = Solid(); q.lathe(0, 0, [(50.2, .2), (50.2, 1.3)], 'soft', 60, cap=a.uv); node('KIT_RUDS', q, AFT[0] + A([-.122, .016, 0]) @ AFT[1], face=(0, AFT[1])); glow('KIT_RUDS', legend())
# the old scale was also painted over a corner of the PRESS SYS strip: that corner is made again from the one beside it
cu = lambda u, v, n: (int((6.345374e-4 * u + .605667872) * n), int((-6.347128e-4 * v + .453894887) * n))
for k in ('ALBD', 'COMP', 'EMIS'):
    im = Image.open(f'texture/EMB120_COCKPIT_{k}.PNG').convert('RGB'); n = im.size[0]; (x0, y0), (x1, y1), (xm, _) = cu(-152.5, -126.5, n), cu(-128.4, -137.5, n), cu(-152.5, 0, n); m = x1 - xm; im.paste(im.crop((xm - m, y0, xm, y1)).transpose(Image.FLIP_LEFT_RIGHT), (xm, y0)); im.save(f'texture/EMB120_COCKPIT_{k}.PNG', compress_level=3)

# course heading panel CHP-85
a = Art(0, 0, 146, 38, (52, 61, 71)); p = Panel('CHP', AFT, .033, .166, a); p.plate(146, 38, 0, 3.2)
for u, v in ((-69, -3), (69, 4)): dzus(p, u, v, 3.6)
for u, v in ((-20.5, 10.5), (20.5, 10.5), (-68, -14), (68, -14.5)): p.fix.lathe(u, v, [(2.6, 3.1), (2.6, 3.7), (2.2, 4.0)], 'slate', 16)
caps = Art(0, 1330, 66, 22, BLK); K = [('CRS1', -54, 'CRS', 'DIRECT', (236, 236, 230), -140), ('HDG', 0, 'HDG', 'SYNC', (236, 236, 230), -32), ('CRS2', 54, 'CRS', 'DIRECT', (120, 214, 120), 76)]
for i, (k, u, t, b, c, old) in enumerate(K):
    x = -22 + 22 * i; caps.text(x, 5.0, 'PUSH', 2.3, c); caps.text(x, .3, t, 3.6, c); caps.text(x, -4.5, b, 2.2, c, fit=12); q = lambda U, V, x=x: caps.uv(x + U, V)
    p.knob(f'CHP_{k}', u, 5, cap(9.8, 25, 'black', 'steel', False, base=11.2, top=q, seg=36), (0, 360), notch(f'CHP_{k}_N', 4), True, pull=(-1.6, recent(f'CHP_{k}_T') + ' 100 *'))
    also(f'DCP_KNOB_{k}', {'POSITIVE_AXIS_CODE': bump(f'CHP_{k}_N', 1), 'NEGATIVE_AXIS_CODE': bump(f'CHP_{k}_N', -1)}); also(f'DCP_HIT_{k}P', {'LEFT_SINGLE_CODE': stamp(f'CHP_{k}_T')}); [shiftnode(e, 33 + u - old, 171 - 207, 4.5) for e in (f'DCP_KNOB_{k}', f'DCP_HIT_{k}P')]
    glow(f'CHP_{k}', legend())
a.text(-34, 11, 'CRS 1', 2.9); a.text(0, -8.3, 'HDG', 3.0); a.text(34, 11, 'CRS 2', 2.9); a.text(0, -14.6, 'Collins', 2.0, (190, 192, 190), None)
for k, u, v, t, w, o in (('CTL1', -54.5, -10.5, 'CRS|CTL', 11, (-140, 180)), ('NAV1', -32, 1, 'NAV|DTA', 11, (-97, 191)), ('ET1', -20.5, -11.5, 'ET', 10.6, (-70, 178)), ('ET2', 19.5, -11.5, 'ET', 10.6, (6, 178)), ('NAV2', 31, 1, 'NAV|DTA', 11, (33, 191)), ('CTL2', 53.5, -10.5, 'CRS|CTL', 11, (76, 180))):
    h = 7 if t == 'ET' else 11; keyart(a, u, v, w, h, t, 2.5); n = p.key(f'CHP_{k}', u, v, w, h, 5.5); drop(n); also(f'DCP_HIT_{k}', {'LEFT_SINGLE_CODE': stamp(f'CHP_{k}_T')}); shiftnode(f'DCP_HIT_{k}', 33 + u - o[0], 166 + v - o[1])
a.put(); caps.put(); p.done()

# autopilot panel APP-85: strip of annunciators in a raised bar, tall keys in cream frames between ridges, large turn knob with a bright rim, ribbed trim wheel between two cheeks
a = Art(0, 2060, 146, 52, (54, 63, 73)); p = Panel('APP', AFT, .033, .120, a); p.plate(146, 52, 0, 3.2); p.fix.box(-73, 15.2, 73, 26, 3, 6, 'slate', a.uv, .6); a.rect(-65, 18.2, 65, 23.6, (7, 7, 8), .4); a.rect(-73, 14.6, 73, 15.6, (34, 40, 47))
for u, v in ((-69.5, -2), (68.5, -4)): dzus(p, u, v, 3.6)
quad('SCREEN_AUX_L15', 33, 120 + 20.9, 63, 2.1, 6.3); [drop(k) for k in ('SCREEN_AUX_L16', 'SCREEN_AUX_L17', 'SCREEN_AUX_L18', 'SCREEN_AUX_L19', 'SCREEN_AUX_L20')]
for u in (-63.2, -44, -24.4, 18.6): p.fix.box(u - .9, -15.5, u + .9, 3.5, 3, 6.4, 'slate', b=.6)
for u in (39.6, 59.8): p.fix.box(u - 1.7, -19.5, u + 1.7, 7.5, 3, 8.4, 'slate', b=1.4)
a.rect(41.2, -19, 58.2, 7, (12, 13, 14), .5); tri(a, 45.4, 4.6, 1.4, 1); a.text(51.5, 4.6, 'DN', 2.9); tri(a, 45.4, -16.6, 1.4, -1); a.text(51.5, -16.6, 'UP', 2.9); q = (np.concatenate(where(ix['PR_AP_PITCH'])) - AFT[0]) @ AFT[1].T * 1000; q = (q.min(0) + q.max(0)) / 2; shiftnode('PR_AP_PITCH', 33 + 49.7 - q[0], 120 - 6 - q[1])
n = N[ix['PR_AP_PITCH_M']]; pr = d['meshes'][n['mesh']]['primitives'][0]; P = g.acc(pr['attributes']['POSITION'])[:, :3].astype(float); m = (P.min(0) + P.max(0)) / 2; e = AFT[1][1]; pr['attributes'] = dict(pr['attributes'], POSITION=g.add(f32(P - np.outer((P - m) @ e, e) * .30), 'VEC3'))   # shorter, so that DN and UP stay in sight
quad('AP_DN_HIT', 82.7, 121, 9.5, 6.8, 18); quad('AP_UP_HIT', 82.7, 107, 9.5, 6.8, 18)
for u, s_, t in ((-18.5, -1, 'L'), (15.5, 1, 'R')): a.text(u + s_ * .2, 11.8, t, 2.6); tri(a, u + s_ * 3.2, 9.2, 1.4, 1)
for nm, k, u, v, w, h, t, size in (('AP_YAW_HIT', 'YAW', -53.5, -6, 12.6, 17.2, 'YAW|ENG', 4.0), ('AP_ENG_HIT', 'ENG', -34.2, -6, 12.6, 17.2, 'AP|ENG', 4.0), ('AP_SR_HIT', 'SR', 28.4, .8, 10.6, 10.6, 'SR', 3.8), ('AP_HB_HIT', 'HB', 28.4, -12.8, 10.6, 10.6, '1/2Ø', 3.4)):
    keyart(a, u, v, w, h, t, size, frame=(214, 210, 192), fw=1.0); drop(p.key('APP_' + k, u, v, w, h, 5.5)); quad(nm, 33 + u, 120 + v, w / 2 + .8, h / 2 + .8, 11); also(nm, {'LEFT_SINGLE_CODE': stamp(f'APP_{k}_T')}); [drop(e) for e in (f'PR_AP_{k}', f'PR_AP_{k}_EMIS', f'PR_AP_{k}_LT')]
N[ix['AP_TURN_MESH']].pop('mesh'); q = Solid(); q.lathe(0, 0, [(15.6, 0), (15.6, 12.6)], 'black', 44, .05); q.lathe(0, 0, [(15.7, 12.4), (15.7, 13.6), (14.9, 14.0)], 'light', 44); q.lathe(0, 0, [(14.9, 13.9), (14.4, 14.1)], 'black', 40); q.box(-3.1, -13.6, 3.1, 13.6, 14, 24, 'black', b=.9)
for s_ in (-1, 1): q.box(s_ * 2.35 - .28, -12.8, s_ * 2.35 + .28, 12.8, 23.6, 24.15, 'light', b=.05)
q.box(-.45, 6.5, .45, 12.4, 23.9, 24.2, 'white', b=.03); i = node('APP_TURN_KNOB', q, (0, 0, 0), root=False, face=(0, AFT[1])); N[ix['AP_TURN']]['children'].append(i); glow('APP_TURN_KNOB', '0'); o = (A(N[ix['AP_TURN']]['translation'], float) - AFT[0]) @ AFT[1].T * 1000; shiftnode('AP_TURN', 33 - 1.5 - o[0], 120 - 6 - o[1], 3.2 - o[2]); quad('AP_TURN_KNOB', 31.5, 114, 16.2, 16.2, 29)
a.put(); p.done()

# STALL WARNING: red guards over the two switches, and the TEST push buttons that are also the lights of the two systems
a = Art(1320, 2060, 146, 62, (92, 105, 114)); p = Panel('STL', AFT, .033, .062, a); p.plate(146, 62, 0, 3.2); a.text(0, 22.5, 'STALL WARNING', 4.6); a.text(-.6, -14.5, 'TEST', 2.8); a.rect(-24, -8, 23, 16.4, (10, 10, 11), .8)
for u in (-24.4, 23.4): p.fix.box(u - .8, -8.8, u + .8, 17.2, 3, 5.6, 'dark', b=.3)
for v in (-8.6, 17): p.fix.box(-25.2, v - .8, 24.2, v + .8, 3, 5.6, 'dark', b=.3)
p.fix.box(-1.6, -8, .6, 16.4, 3, 5.2, 'dark', b=.3)
for u, v in ((-60, 25.5), (60, 25.5), (-31, -25), (31, -25)): p.fix.lathe(u, v, [(2.5, 3.1), (2.5, 3.6), (2.0, 4.0)], 'steel', 16); p.fix.box(u - 1.6, v - .3, u + 1.6, v + .3, 3.95, 4.1, 'pit', b=.03); p.fix.box(u - .3, v - 1.6, u + .3, v + 1.6, 3.95, 4.1, 'pit', b=.03)
for i, u in ((1, -13), (2, 11.4)):
    for r, c, e in ((8.8, (52, 7, 11), (150, 14, 6)), (7.9, (66, 9, 14), (255, 62, 12)), (6.6, (70, 10, 15), (255, 104, 18)), (5.0, (72, 10, 15), (255, 136, 28)), (3.0, (74, 11, 16), (255, 160, 44))): a.rect(u - r, 4.2 - r, u + r, 4.2 + r, c, 1.4, emis=e, rough=150)
    [drop(f'STALL_TEST_{i}{e}') for e in ('', '_0', '_1', '_2', '_3')]; drop(f'PR_STALL_TEST_{i}')
    click(p.key(f'STL_TEST{i}', u, 4.2, 17.6, 17.6, 4.4, 'wine', travel=1.6, glw=f'{SCREEN_LT}{L(f"STALL_LT_{i}")} and if{{ 1.7 }} els{{ 0 }}'), f'STALL WARNING TEST {i}', stamp(f'STL_TEST{i}_T') + stamp(f'SW_STLT{i}_T'))
    u = -49 if i == 1 else 48; s_ = 1 if i == 2 else -1; a.text(u, -23.5, f'SYS {i}', 2.8); a.text(s_ * 68, 10.4, 'ON', 2.8); a.text(s_ * 68, 1.6, 'OFF', 2.8); dzus(p, s_ * 68, 20.5, 3.6); dzus(p, s_ * 68, -9, 3.6)
    q = Solid(); q.lathe(0, 0, [(4.6, 0), (4.6, 1.6), (3.4, 3.4)], 'steel', 6); q.lathe(0, 0, [(3.1, 3.2), (3.1, 5)], 'steel', 14); p_ = p.at(u, 5.5, p.z); node(f'STL_NUT{i}', q, p_, face=(0, p.B)); glow(f'STL_NUT{i}', '0')
    q = Solid(); q.lathe(0, 0, [(1.4, 3), (1.7, 9), (2.0, 13.5), (2.9, 15.2), (3.3, 17.2), (2.9, 19.2), (1.7, 20.6), (.4, 21)], 'steel', 16); nm = f'STL_SW{i}'; j = node(nm, q, p_, face=(0, p.B)); animate(nm, j, 'rotation', [quat(p.B[0], x) for x in np.linspace(24, -24, 9)]); move(nm, f'{L(f"SW_STLS{i}")} 100 *'); glow(nm, '0')
    q = Solid(); w = 5.9
    for a0, b0, a1, b1, z0, z1 in ((-w, 0, w, 23, 13, 15), (-w, 23, -3.7, 38, 13, 15), (3.7, 23, w, 38, 13, 15), (-w, 36, w, 39, 13, 15), (-w, 0, -w + 1.1, 38.6, 2, 14), (w - 1.1, 0, w, 38.6, 2, 14), (-w, -.6, w, .8, 0, 14.2)): q.box(a0, b0, a1, b1, z0, z1, 'red', b=.35)
    nm = f'STL_GUARD{i}'; j = node(nm, q, p.at(u, -16.5, p.z), face=(0, p.B)); animate(nm, j, 'rotation', [quat(p.B[0], x) for x in np.linspace(0, -105, 13)]); move(nm, f'{L(f"SW_STLS{i}")} 100 *', 500); glow(nm, '0')
    q = Solid(); q.box(-7, -17, 7, 23, 0, 24, 'black', b=.3); nm = f'STL_SW{i}_HIT'; node(nm, q, p.at(u, 0, p.z), m=HB, face=(0, p.B)); click(nm, f'STALL WARNING SYS {i}', f'{L(f"SW_STLS{i}")} ! {St(f"SW_STLS{i}")}', 1)
a.put(); p.done()

# flap quadrant: plate with the marks of the real one and the white block with its name on the lever
a = Art(2640, 2060, 58, 198, (76, 88, 97)); p = Panel('FLQ', AFT, .147, .129, a); p.plate(58, 198, 2.9, 3.45)
for u in (-8.75, 12.75): a.rect(u - 6.4, -66, u + 6.4, 68, (13, 14, 15), 1)
for t, v in (('0°', 62), ('15°', 20), ('25°', -20), ('45°', -62)): a.text(-22, v, t, 3.9)
for t, v in (('25°', -20), ('45°', -62)): a.text(25, v, t, 3.0)
a.text(0, -91, 'DOWN', 4.4); [a.screw(u, v, 2.4) for u in (-24, 24) for v in (-92, 92)]; a.put(); p.done()
a = Art(3170, 2060, 44, 34, (228, 228, 222), 100); a.text(0, 1, 'FLAP', 9.5, (24, 24, 26), None); a.put(); BF = A([AFT[1][0], AFT[1][2], -AFT[1][1]]); BF = A([BF[0], np.cos(.45) * BF[1] - np.sin(.45) * BF[2], np.cos(.45) * BF[2] + np.sin(.45) * BF[1]])
q = Solid(); q.box(-22, -17, 22, 17, -9, 11, 'white', a.uv, 2.6); q.box(-21, -16, 21, 16, -11, -8, 'white', b=1.5); i = node('FLAP_BLOCK', q, AFT[0] + A([149, 130, 86]) / 1000 @ AFT[1] - A(N[ix['FLAP_LEVER']]['translation'], float), root=False, face=(0, BF)); N[ix['FLAP_LEVER']]['children'].append(i); glow('FLAP_BLOCK', '0')

# ================================================================ weather radar panel WXP-85
print('WXP old', clear(PANEL, -.0705, -.0745, .0965, -.0262)); drop('SCREEN_WXP'); a = Art(0, 575, 158, 40, (44, 47, 51)); p = Panel('WXP', PANEL, .013, -.050, a); p.plate(158, 40, 0, 5.2)
for u in (-74.5, 74.5):
    for v in (-15.5, 15.5): a.screw(u, v, 1.9)
polar = lambda u, v, r, t: (u + r * np.sin(np.radians(t)), v + r * np.cos(np.radians(t))); KV = -3.5
for u, nm, tt in ((-59, 'MODE', [(-75, 'OFF'), (-45, 'STBY'), (-15, 'TEST'), (15, 'NORM'), (45, 'WX'), (75, 'MAP')]), (59, 'RANGE', [(-75, '10'), (-45, '25'), (-15, '50'), (15, '100'), (45, '200'), (75, '300')])):
    a.text(u, 17, nm, 2.9)
    for t, s in tt: a.line([polar(u, KV, 8.6, t), polar(u, KV, 10.2, t)], .4); x, y = polar(u, KV, 12.6, t); a.text(x + (np.sign(t) * (.9 if abs(t) > 20 else 1.9)), y + (.4 if abs(t) < 20 else 0), s, 1.95, anchor='rm' if t < -30 else 'lm' if t > 30 else 'mm')
a.text(-20, 17, 'GAIN', 2.9); a.text(20, 17, 'TILT', 2.9); a.text(-29, 8.6, 'MIN', 1.95, anchor='rm'); a.text(-11, 8.6, 'MAX', 1.95, anchor='lm')
for t in (-60, -30, 0, 30, 60): a.line([polar(-20, KV, 8.6, t), polar(-20, KV, 10.2, t)], .4)
for v, s in ((10, '+10'), (5, '+5'), (0, '0'), (-5, '-5'), (-10, '-10')): t = -90 + 9 * v; a.line([polar(20, KV, 8.6, t), polar(20, KV, 10.2, t)], .4); x, y = polar(20, KV, 12.4, t); a.text(x, y, s, 1.95)
kb = pointer(7.6, 13); cyc = lambda n, hi: f'{L(n)} {hi} &gt;= if{{ 0 }} els{{ {L(n)} 1 + }} {St(n)}'; step = lambda n, k, lo, hi: f'{L(n)} {k} + {lo} max {hi} min {St(n)}'
wheel(p.knob('WXP_MODE', -59, KV, kb, (-75, 75), f'{L("WXR_MODE")} 20 *', hit=(8.6, 0, 14)), 'WEATHER RADAR MODE', step('WXR_MODE', 1, 0, 5), step('WXR_MODE', -1, 0, 5), cyc('WXR_MODE', 5))
wheel(p.knob('WXP_RANGE', 59, KV, kb, (-75, 75), f'{L("WXR_RNG")} 20 *', hit=(8.6, 0, 14)), 'WEATHER RADAR RANGE', step('WXR_RNG', 1, 0, 5), step('WXR_RNG', -1, 0, 5), cyc('WXR_RNG', 5))
wheel(p.knob('WXP_GAIN', -20, KV, kb, (60, -60), f'{L("WXR_GAIN")} 25 *', hit=(8.6, 0, 14)), 'WEATHER RADAR GAIN', step('WXR_GAIN', -1, 0, 4), step('WXR_GAIN', 1, 0, 4), cyc('WXR_GAIN', 4))
wheel(p.knob('WXP_TILT', 20, KV, kb, (-225, 45), f'{L("WXR_TILT")} 15 + 30 / 100 *', hit=(8.6, 0, 14)), 'WEATHER RADAR ANTENNA TILT (CLICK = 0)', step('WXR_TILT', 1, -15, 15), step('WXR_TILT', -1, -15, 15), '0 ' + St('WXR_TILT'))
for u, k, t in ((-39.5, 'TGT', 'TARGET ALERT'), (0, 'HLD', 'HOLD'), (39.5, 'STB', 'STABILIZATION OFF')):
    keyart(a, u, -11, 10, 9.5, k, 2.7); n = p.key(f'WXP_{k}', u, -11, 10, 9.5, 5, code=f'{L("WXR_" + k)} 0 &gt; 100 *' if k == 'STB' else None, travel=2.2 if k == 'STB' else 1.5, glw=lit(f'{L("WXR_" + k)} 0 &gt;')); click(n, f'WEATHER RADAR {t}', stamp(f'WXP_{k}_T') + f'{L("WXR_" + k)} 0 == {St("WXR_" + k)}')
a.put(); p.done()

# ================================================================ display control panels DCP-85E
a = Art(2640, 0, 135, 59, (57, 61, 69)); px = lambda x, y: ((x - 240) * .268, (96 - y) * .29)
for u in (-63, 63):
    for v in (-25, 25): a.screw(u, v, 1.9)
Q = dict(dh=(82, 70), rdr=(142, 68), fmt=(232, 72), act=(314, 68), sel=(376, 70), ra=(82, 146), dim=(152, 148), xfr=(279, 152), pre=(345, 144), brg=(408, 144)); Q = {k: px(*v) for k, v in Q.items()}
a.text(Q['dh'][0], 21.3, 'DH SET', 2.3); a.text(Q['sel'][0], 21.3, 'SEL/RNG', 2.3); u, v = Q['fmt']
for t, s in ((-50, 'HSI'), (0, 'ARC'), (50, 'MAP')): a.line([polar(u, v, 7.9, t), polar(u, v, 9.6, t)], .4); x, y = polar(u, v, 11.6, t); a.text(x + np.sign(t) * 1.4, y + (.8 if not t else 0), s, 2.2)
a.text(Q['dim'][0] + 11.2, Q['dim'][1], 'DIM', 2.3); a.text(Q['xfr'][0], Q['xfr'][1] + 7, 'CRS XFR', 2.0); a.text(Q['dim'][0] + 22, -26, 'Collins', 1.9, (180, 182, 182), None)
KD = [('RDR', 'rdr', 10.5, 11, 'RDR', 'WEATHER ON THE EHSI'), ('ACT', 'act', 10.5, 12, 'CRS|ACT', 'ACTIVE COURSE SOURCE'), ('RA', 'ra', 11.5, 12, 'RA|TST', 'RADIO ALTIMETER TEST'), ('XFR', 'xfr', 11, 6.5, '', 'COURSE TRANSFER'), ('PRE', 'pre', 10.5, 12, 'CRS|PRE', 'PRESELECTED COURSE SOURCE'), ('BRG', 'brg', 11.5, 11, 'BRG', 'BEARING POINTER SOURCE')]
for _, k, w, h, t, _n in KD: keyart(a, *Q[k], w, h, t, 2.2, ink=(196, 196, 190), frame=(214, 212, 200), fw=1.7)   # tall white caps with a small black window
a.put()
for side, c in ((1, -.462), (2, .482)):
    print('DCP old', clear(PANEL, c - .0685, -.1785, c + .0685, -.1172)); drop(f'SCREEN_DCP{side}'); p = Panel(f'DCP{side}', PANEL, c, -.1475, a, side); p.plate(135, 59, 0, 5.2); D = lambda k: Hv(f'DCP_{side}{k}'); n = f'DCP{side}_'; WHO = f'{"CAPTAIN" if side == 1 else "F/O"} '
    for k, q, w, h, t, name in KD:
        o = p.key(n + k, *Q[q], w, h, 9, side='ivory', code=f'{L(f"EHSI_RDR_{side}")} 0 &gt; {recent(n + "RDR_T")} or 100 *' if k == 'RDR' else None, glw=lit(f'{L(f"EHSI_RDR_{side}")} 0 &gt;', side) if k == 'RDR' else None); click(o, WHO + name, stamp(n + k + '_T') + D(k))
    o = p.knob(n + 'DH', *Q['dh'], cap(6.4, 19, 'black', None, False, 7.4), (0, 360), f'{L(f"DH_{side}")} 5 / 100 %', True, pull=(3, f'{L(f"DHPULL_{side}")} 0 &gt; 100 *'), hit=(7.6, 0, 23)); wheel(o, WHO + 'DECISION HEIGHT (CLICK = PULL)', D('DHU'), D('DHD'), D('DHP'))
    o = p.knob(n + 'FMT', *Q['fmt'], pointer(7.0, 18), (-50, 50), f'{L(f"EHSI_FMT_{side}")} 50 *', hit=(8, 0, 19)); wheel(o, WHO + 'EHSI FORMAT', D('FMTU'), D('FMTD'), D('FMTC'))
    o = p.knob(n + 'SEL', *Q['sel'], cap(6.4, 20, 'black', None, False, 7.4), (0, 360), notch(n + 'SEL_N', 8), True, hit=(7.6, 0, 21)); wheel(o, WHO + 'SELECT / RANGE', bump(n + 'SEL_N', 1) + D('SELU'), bump(n + 'SEL_N', -1) + D('SELD'))
    o = p.knob(n + 'DIMA', *Q['dim'], cap(7.4, 9, 'black', None, False), (135, -135), f'{L(f"DIMA_{side}")} 100 *', hit=(8, 0, 9)); wheel(o, WHO + 'EADI BRIGHTNESS', D('AU'), D('AD'))
    o = p.knob(n + 'DIMH', *Q['dim'], cap(4.8, 18, 'black', None, True), (135, -135), f'{L(f"DIMH_{side}")} 100 *', hit=(4.9, 9.1, 19)); wheel(o, WHO + 'EHSI BRIGHTNESS', D('HU'), D('HD'))
    p.done()

# ================================================================ radio heads CTL-22, 32, 62, 92
RW, RH, RV = 66, 36, -.0175; GR = (54, 60, 68); arts = {}
def head(k, x, title, marks, buttons):
    a = Art(x, 975, RW, RH, GR); a.screw(-30, -14.5, 1.5); a.screw(30, -14.5, 1.5); a.text(21, 13.8, title, 4.2); u, v = -18, -1
    for t, s in marks: a.line([polar(u, v, 6.2, t), polar(u, v, 7.6, t)], .4); x_, y = polar(u, v, 9.6, t); a.text(x_ + np.sign(t) * 1.6, y + .3, s, 1.95) if '|' not in s else [a.text(x_ + np.sign(t) * 1.8, y + 1.4 - 2.3 * i, w, 1.95) for i, w in enumerate(s.split('|'))]
    for u, v, t, pos in buttons: a.disc(u, v, 2.9, (24, 25, 27)); a.text(u if pos else u - 5.4, v + pos * 4.4 - (0 if pos else .8), t, 2.0)
    a.put(); arts[k] = a
SB = {'COM': [(2.5, 3, 'STO', 1), (2.5, -9, 'TEST', 1), (11, -14, 'ACT', 0)], 'NAV': [(2.5, 3, 'STO', 1), (2.5, -9, 'TEST', 1), (11, -14, 'ACT', 0)], 'ADF': [(2.5, 3, 'STO', 1), (2.5, -9, 'TEST', 1), (11, -14, 'ACT', 0)], 'ATC': [(2.5, 3, 'IDENT', 1), (2.5, -9, 'TEST', 1), (11, -14, 'PRE', 0)]}
fixb = list
head('COM', 0, 'COM', [(-55, 'OFF'), (0, 'ON'), (55, 'SQ|OFF')], fixb(SB['COM'])); head('NAV', 600, 'NAV', [(-55, 'OFF'), (0, 'ON'), (55, 'HLD')], fixb(SB['NAV'])); head('ADF', 1200, 'ADF', [(-75, 'OFF'), (-25, 'ANT'), (25, 'ADF'), (75, 'TONE')], fixb(SB['ADF'])); head('ATC', 1800, 'ATC', [(-75, 'OFF'), (-25, 'STBY'), (25, 'ON'), (75, 'ALT')], fixb(SB['ATC']))
for i, (k, u, v) in enumerate((('COM', -.120, .060), ('COM', .147, .060), ('NAV', -.120, -.025), ('NAV', .147, -.025), ('ADF', -.050, -.110), ('ATC', .145, -.110))):
    print('radio', i, 'old', clear(PANEL, u - .0335, v - .0362, u + .0335, v + .0012, low=.0015)); a = arts[k];
    p = Panel(f'RAD{i}', PANEL, u, v + RV, a); p.plate(RW, RH, 2.8, 3.7); R = lambda e: Hv(f'RAD_{i}{e}'); n = f'RAD{i}_'; WHO = f'{k} {i % 2 + 1} ' if i < 4 else f'{k} '
    if k == 'ATC': md, m = '(A:TRANSPONDER STATE:1, number) 4 &gt;= if{ 3 } els{ (A:TRANSPONDER STATE:1, number) 2 &gt; if{ 2 } els{ (A:TRANSPONDER STATE:1, number) 1 min } }', 3
    else: m = 2 if k != 'ADF' else 3; md = f'{L(n + "MD")} {1 if k != "ADF" else 2} +'
    sp = 55 if m == 2 else 75; o = p.knob(n + 'MODE', -18, -1, cap(5, 11, 'soft', 'steel', True, 5.6), (-sp, sp), f'{md} {100 / m:.4f} *', hit=(5.6, 0, 13)); wheel(o, WHO + 'MODE', R('MU'), R('MD'), R('MC'))
    o = p.knob(n + 'BIG', 21, -2, cap(10, 7, 'soft', None, False), (0, 360), notch(n + 'BIG_N', 5), True, hit=(10.6, 0, 7)); wheel(o, WHO + ('CODE, FIRST TWO DIGITS' if k == 'ATC' else 'TUNING, LARGE STEPS'), bump(n + 'BIG_N', 1) + R('BU'), bump(n + 'BIG_N', -1) + R('BD'))
    o = p.knob(n + 'SML', 21, -2, cap(7, 17, 'soft', 'steel', False), (0, 360), notch(n + 'SML_N', 5), True, hit=(7.2, 7.1, 18)); wheel(o, WHO + ('CODE, LAST TWO DIGITS' if k == 'ATC' else 'TUNING, SMALL STEPS'), bump(n + 'SML_N', 1) + R('SU'), bump(n + 'SML_N', -1) + R('SD'))
    for (x, y, t, _), name in zip(SB[k], {'COM': ('STORE', 'TEST', 'TUNE THE ACTIVE WINDOW'), 'ATC': ('IDENT', 'TEST', 'PRESET CODE')}.get(k, ('STORE', 'TEST', 'TUNE THE ACTIVE WINDOW'))):
        q = Solid(); q.lathe(0, 0, [(2.3, -.5), (2.3, 3), (1.9, 3.6)], 'ivory', 14); o = p.at(x, y, p.z); e = {'STO': 'STO', 'TEST': 'TST', 'ACT': 'ACT', 'IDENT': 'IDT', 'PRE': 'PRE'}[t]; j = node(n + e, q, o, face=(0, p.B)); animate(n + e, j, 'translation', [o, o - p.B[2] * .0014]); move(n + e, recent(n + e + '_T') + ' 100 *'); p.hit(n + e + '_HIT', x, y, 3.3, 3.3, p.z, p.z + 4.6); click(n + e + '_HIT', WHO + name, stamp(n + e + '_T') + R(e))
    # three-position spring switch inside the window: XFR up, MEM down
    y0 = (.0165 - RV) * 1000; q = Solid(); q.stick(0, 0, 0, 9, .9, 1.5, 0, 'white'); o = p.at(24.6, y0, 4.6); fx = Solid(); p.fix.lathe(24.6, y0, [(3.0, 4.0), (3.0, 5.4), (2.3, 6.2)], 'steel', 18); j = node(n + 'XFR', q, o, face=(0, p.B)); ax = p.B[0]
    animate(n + 'XFR', j, 'rotation', [quat(ax, t) for t in (-22, 0, 22)]); move(n + 'XFR', f'50 {recent(n + "XU_T", .3)} 50 * + {recent(n + "XD_T", .3)} 50 * -')
    for e, dy, t in (('XU', 5.6, 'TRANSFER: PRESET AND ACTIVE CHANGE PLACES' if k != 'ATC' else 'TRANSPONDER 1'), ('XD', -5.6, 'MEMORY' if k != 'ATC' else 'TRANSPONDER 2')): p.hit(n + e + '_HIT', 24.6, y0 + dy, 4, 5.4, 4.4, 15); click(n + e + '_HIT', WHO + t, stamp(n + e + '_T') + R(e))
    p.done()

# ================================================================ audio panels
a = Art(2790, 575, 135, 104, (72, 77, 82)); WHT, INK = (226, 226, 219), (24, 24, 26)
for u in (-63, 63):
    for v in (-47.5, 47.5): a.screw(u, v, 2.2)
TOP = [('V1', 'VHF|1', -51), ('V2', 'VHF|2', -36), ('V3', 'VHF|3', -21), ('HF', 'HF', -6), ('CAB', 'CAB', 13), ('RMP', 'CKPT|RAMP', 28), ('PA', 'PAX|ADRS', 47)]; BOT = [('SPK', 'SPKR', -51), ('ATD', 'ATDT|CALL', -36), ('MK1', 'MKR|1', -21), ('MKH', 'MKR|HI', -4), ('MK2', 'MKR|2', 13), ('AUT', 'AUTO|SEL', 32), ('EMG', 'EMG', 48)]
for L_, v in ((TOP, 37), (BOT, -38)):
    for _, t, u in L_: keyart(a, u, v, 13, 12, t, 2.7, WHT, INK, None, (255, 226, 178))
keyart(a, 0, -17.5, 10, 9, 'FILT', 2.7, WHT, INK, None, (255, 226, 178))
def group(u0, u1, v, t): m = (u0 + u1) / 2; w = len(t) * 1.15 + 1.5; a.line([(u0, v - 1.8), (u0, v), (m - w, v)]); a.line([(m + w, v), (u1, v), (u1, v - 1.8)]); a.text(m, v, t, 2.4)
group(-57, 0, 47.4, 'TRANSMIT'); group(7, 34, 47.4, 'INTPH'); a.line([(-57, 29.4), (-57, 27.8), (-8, 27.8)]); a.line([(8, 27.8), (53, 27.8), (53, 29.4)]); a.text(0, 27.8, 'MIC', 2.4)
VOL = [('V1', -46, 15.2, 'VHF1'), ('V2', -17, 15.2, 'VHF2'), ('V3', 17, 15.2, 'VHF3'), ('HF', 46, 15.2, 'HF'), ('D1', -46, 0, 'DME1'), ('D2', 46, 0, 'DME2'), ('A1', -46, -18, 'ADF1'), ('A2', -19, -18, 'ADF2'), ('N1', 19, -18, 'NAV1'), ('N2', 46, -18, 'NAV2')]
for _, u, v, t in VOL: a.text(u, v + 7.6, t, 2.4)
a.text(-13.5, 9.5, 'BOOM', 2.1); a.text(13.5, 9.5, 'MASK', 2.1); a.text(0, -10.4, 'MAIN VOL', 2.0); a.text(0, 13.2, 'MIC SEL', 2.0)
for s, t in ((-1, 'VOL CONTROL'), (1, 'VOL PULL ON')): a.line([(s * 58, 25), (s * 61, 25), (s * 61, 16)]); a.line([(s * 61, -15), (s * 61, -26), (s * 58, -26)]); a.text(s * 61, .5, t, 2.2, turn=90 if s < 0 else -90)
a.put()
def voln(q): q.lathe(0, 0, [(4.0, 0), (4.0, 4)], 'dark', 14); q.lathe(0, 0, [(4.7, 3), (4.7, 9.5), (4.2, 10.2)], 'light', 20, .07); q.box(-.35, -.3, .35, 4.1, 10.0, 10.5, 'dark', b=.03)
for s, c in (('L', -.712), ('R', .718)):
    side = 1 if s == 'L' else 2; print('audio old', clear(PANEL, c - .0686, -.1052, c + .0686, .0008)); WHO = f'{"CAPTAIN" if s == "L" else "F/O"} AUDIO '; n = f'AUD{s}_'; p = Panel(f'AUD{s}', PANEL, c, -.052, a, side); p.plate(135, 104, 0, 3.2)
    for q in ('CAB_CALL_', 'ATD_CALL_'): drop(q + s)
    for i, (k, t, u) in enumerate(TOP):
        o = p.key(n + 'T_' + k, u, 37, 13, 12, 7, code=f'{L(n + "TX")} {i} == {L(n + "EMG")} 0 == and 60 * {recent(n + "T_" + k + "_T")} if{{ 100 max }}', glw=lit(f'{L(n + "TX")} {i} == {L(n + "EMG")} 0 == and', side)); click(o, WHO + ('TRANSMIT ' if i < 4 else 'INTERPHONE ' if i < 6 else '') + t.replace('|', ' '), stamp(n + 'T_' + k + '_T') + f'{i} {St(n + "TX")}' + (f' {TM} {St("SW_CABCALL_T")}' if k == 'CAB' else ''))
    for k, t, u in BOT:
        lat = k != 'ATD'; v = L(n + k); o = p.key(n + 'B_' + k, u, -38, 13, 12, 7, code=f'{v} 0 &gt; 60 * {recent(n + "B_" + k + "_T")} if{{ 100 max }}' if lat else None, glw=lit(f'{v} 0 &gt;' if lat else recent(n + 'B_' + k + '_T', 1), side)); click(o, WHO + {'SPK': 'SPEAKER', 'ATD': 'ATTENDANT CALL', 'MK1': 'MARKER 1', 'MK2': 'MARKER 2', 'MKH': 'MARKER SENSITIVITY HIGH', 'AUT': 'AUTOMATIC SELECTION', 'EMG': 'EMERGENCY'}[k], stamp(n + 'B_' + k + '_T') + (f'{v} 0 == {St(n + k)}' if lat else f'{TM} {St("SW_ATDCALL_T")}'))
    o = p.key(n + 'FIL', 0, -17.5, 10, 9, 6, glw=lit(f'{L(n + "FLT")} 0 &gt;', side)); click(o, WHO + 'VOICE FILTER', stamp(n + 'FIL_T') + f'{L(n + "FLT")} 0 == {St(n + "FLT")}')
    for k, u, v, t in VOL:
        base = 1 if k in ('V1', 'V2') else 0; on = f'{L(n + k + "_ON")} {base} !='; vol = f'{L(n + k + "_VD")}'   # the switch is kept as a difference from its usual state, so a fresh aircraft starts with both VHF pulled out
        o = p.knob(n + 'V_' + k, u, v, voln, (-135, 135), f'{vol} 70 +', pull=(4.5, f'{on} 100 *'), hit=(5.4, 0, 15.5)); wheel(o, WHO + f'{t} VOLUME (CLICK = PULL ON)', f'{vol} 10 + 30 min {St(n + k + "_VD")}', f'{vol} 10 - -70 max {St(n + k + "_VD")}', f'{L(n + k + "_ON")} 0 == {St(n + k + "_ON")}')
    o = p.knob(n + 'MIC', 0, 1.5, lambda q: (q.lathe(0, 0, [(9, 0), (9, 5), (8.4, 6)], 'black', 24, .05), q.box(-.5, 6, .5, 8.8, 5.6, 6.2, 'white', b=.03)), (-42, 42), f'{L(n + "MIC")} 100 *', hit=(9.4, 0, 6)); click(o, WHO + 'MICROPHONE BOOM / MASK', f'{L(n + "MIC")} 0 == {St(n + "MIC")}', 3)
    o = p.knob(n + 'VOL', 0, 1.5, cap(6.6, 17, 'black', None, True, flute=.09), (-135, 135), f'{L(n + "MV")} 70 +', hit=(6.8, 6.2, 18)); wheel(o, WHO + 'MAIN VOLUME', f'{L(n + "MV")} 10 + 30 min {St(n + "MV")}', f'{L(n + "MV")} 10 - -70 max {St(n + "MV")}')
    p.done()

# ================================================================ cockpit voice recorder
print('recorder old', clear(PED, .0025, .0840, .1505, .1290)); a = Art(1440, 575, 147, 44, (60, 69, 74)); p = Panel('CVR', PED, .0765, .1065, a); p.plate(147, 44, 0, 3.2)
for u, v in ((-69, 17), (-69, -17), (52, -17), (52, 17)): a.screw(u, v, 2.2)
a.text(-8, 17, 'COCKPIT VOICE', 2.5); a.text(-8, 13, 'RECORDER', 2.5); a.text(-34, 6.4, 'HOLD', 2.2); a.text(-34, 2.6, '5 SEC', 2.2); a.line([(-58, -6), (-58, -9), (-47, -9)]); a.line([(-33, -9), (-22, -9), (-22, -6)]); a.text(-40, -9, 'TEST', 2.9); a.text(14, -9, 'HEADSET', 2.9); a.text(40, -9, 'ERASE', 2.9)
a.disc(-22, 4.5, 4.2, (30, 32, 34)); a.disc(-22, 4.5, 2.7, (16, 74, 38), (90, 255, 140)); a.put()
PWR = '(L:EMB120_ELEC_V_6, number) 18 &gt;'
for k, u, col, r in (('TEST', -52, 'green', 4.6), ('ERASE', 40, 'red', 4.6)):
    n = f'CVR_{k}'; q = Solid(); q.lathe(0, 0, [(r, -.5), (r, 6), (r * .85, 7)], col, 20); p.fix.lathe(u, 4.5, [(r + 1.6, 3.2), (r + 1.6, 4.6), (r + .9, 5.2)], 'steel', 24); o = p.at(u, 4.5, p.z); j = node(n, q, o, face=(0, p.B)); animate(n, j, 'translation', [o, o - p.B[2] * .0025]); move(n, f'{L(n + "_DN")} 100 *', 900)
    p.hit(n + '_HIT', u, 4.5, r + 1.5, r + 1.5, p.z, p.z + 8); comp(n + '_HIT', n + '_HIT', 'ASOBO_GT_Interaction_WheelLeftDrag_Axis', tip('VOICE RECORDER TEST (HOLD 5 SECONDS)' if k == 'TEST' else 'VOICE RECORDER ERASE (HOLD 2 SECONDS, ON GROUND, PARKING BRAKE SET)') + [('AXIS', 'Y'), ('DOWN_CODE', f'2 (&gt;L:EMB120_SND_CLK, number) 1 {St(n + "_DN")} {TM} {St(n + "_T")}'), ('RELEASE_CODE', f'0 {St(n + "_DN")} 0 {St(n + "_T")}'), ('DRAG_CODE', ''), ('POSITIVE_AXIS_CODE', ''), ('NEGATIVE_AXIS_CODE', '')])
p.fix.lathe(14, 4.5, [(6, 3.2), (6, 5), (5.2, 6)], 'black', 24); p.fix.lathe(14, 4.5, [(3.2, 5.9), (3.2, 6.1)], 'pit', 16)
q = Solid(); q.lathe(0, 0, [(3.4, 0), (3.4, 5), (2.9, 5.4)], 'green', 16); q.lathe(0, 0, [(3.0, 5.2), (3.0, 6.2)], 'green', 16); 
# the lamp: its own little window over the drawn one
q = Solid(); q.lathe(0, 0, [(2.7, 0), (2.7, .8), (2.2, 1.3)], 'green', 16); 
for i in range(len(q.U)): q.U[i] = a.uv(-22, 4.5)
o = p.at(-22, 4.5, p.z); node('CVR_LAMP', q, o, face=(0, p.B)); glow('CVR_LAMP', f'{L("CVR_OK")} 0 &gt; 2.2 *')
comp('CVR_LOGIC', 'CVR_LAMP', 'ASOBO_GT_Update', [('FREQUENCY', 8), ('UPDATE_CODE', f'{PWR} {L("CVR_TEST_DN")} 0 &gt; and {TM} {L("CVR_TEST_T")} - 5 &gt;= and {PWR} {L("CVR_ERASE_DN")} 0 &gt; and {TM} {L("CVR_ERASE_T")} - 2 &gt;= and (A:SIM ON GROUND, bool) and (A:BRAKE PARKING POSITION, bool) and or {St("CVR_OK")}')])
p.done()

# ================================================================ landing gear emergency compartment: sockets below the floor, so the lid closes over them; NORM / EMERG plate with whole words
for n in N:
    if re.match(r'FF_SOCK_\w+_MESH', n['name']):
        for q in d['meshes'][n['mesh']]['primitives']: P = g.acc(q['attributes']['POSITION'])[:, :3].astype(np.float32).copy(); y = P[:, 1]; P[:, 1] = np.where(y > .022, .022 + (y - .022) * .56, y); q['attributes'] = dict(q['attributes'], POSITION=g.add(np.ascontiguousarray(P), 'VEC3')); print(n['name'], 'top', round(float(P[:, 1].max()) - .6567, 4))
FLOOR = (A([0, -.600, 5.066]), A([[-1, 0, 0], [0, 0, 1], [0, 1, 0]])); X0 = -float(N[ix['FF_LID']]['translation'][0]) + .078
print('plate old', clear(FLOOR, X0 + .050 - .016, -.040, X0 + .050 + .016, .040, low=-.003, names='CK_FFBOX'))
a = Art(700, 1330, 26, 70, (228, 226, 218)); INKD = (26, 26, 26); a.text(0, 7, 'NORM', 5.4, INKD, None); a.text(0, -7, 'EMERG', 5.4, INKD, None); a.line([(-12, 0), (12, 0)], .4, INKD, None)
for s_ in (1, -1): a.line([(0, s_ * 15), (0, s_ * 30)], 1.2, INKD, None); a.line([(-4, s_ * 25), (0, s_ * 30.5), (4, s_ * 25)], 1.2, INKD, None)
a.put(); p = Panel('NORMEMERG', FLOOR, X0 + .050, 0, a); p.fix.box(-13, -35, 13, 35, -1, 1.4, 'white', a.uv, .3); node('KIT_NORMEMERG', p.fix, p.o, face=(0, p.B))

# The compartment moved 27 cm aft with the panel in 0.8.38 and the floor did not: carpet lay across the well and an open hole was left ahead of it. Seat rail over the lid cut back.
XA, XB, ZA, ZB, ZO = -.332, -.232, 4.896, 5.256, 5.53
for q in d['meshes'][N[ix['CK_FLOOR']]['mesh']]['primitives']:
    if mat[q['material']] != 'EMB120_CkCarpet': continue
    at = q['attributes']; P = g.acc(at['POSITION'])[:, :3].astype(float); UV = g.acc(at['TEXCOORD_0']).astype(float); I = g.acc(q['indices']).reshape(-1, 3).astype(int); T = P[I]; c = T.mean(1); flat = np.abs(T[:, :, 1] + .6).max(1) < .002
    v = np.unique(I[flat & (np.abs(c[:, 0] - (XA + XB) / 2) < .4) & (c[:, 2] > 4.6)]); L3 = np.c_[P[v][:, [0, 2]], np.ones(len(v))]; M_, *_ = np.linalg.lstsq(L3, UV[v], rcond=None); err = np.abs(L3 @ M_ - UV[v]).max(); assert err < .01, err
    go = flat & (T[:, :, 0].min(1) < XB) & (T[:, :, 0].max(1) > XA) & (T[:, :, 2].min(1) < ZB) & (T[:, :, 2].max(1) > ZA)
    def cut(poly, ax, lim, sg):   # keeps the side where sg * (value - lim) <= 0
        out = []
        for p0, p1 in zip(poly, poly[1:] + poly[:1]):
            e0, e1 = sg * (p0[ax] - lim), sg * (p1[ax] - lim)
            if e0 <= 0: out.append(p0)
            if e0 * e1 < 0: w_ = e0 / (e0 - e1); out.append(tuple(p0[k] + (p1[k] - p0[k]) * w_ for k in (0, 1)))
        return out
    polys = [[(XA, ZB), (XB, ZB), (XB, ZO), (XA, ZO)]]
    for t in T[go]:
        base = [(x, z) for x, _, z in t]
        for cuts in ([(0, XA, 1)], [(0, XB, -1)], [(0, XA, -1), (0, XB, 1), (1, ZA, 1)], [(0, XA, -1), (0, XB, 1), (1, ZB, -1)]):
            w_ = base
            for c_ in cuts: w_ = cut(w_, *c_) if w_ else w_
            if len(w_) > 2: polys.append(w_)
    Q, tri = [], []
    for w_ in polys:
        w_ = w_ if sum(p0[0] * p1[1] - p1[0] * p0[1] for p0, p1 in zip(w_, w_[1:] + w_[:1])) > 0 else w_[::-1]; k = len(Q); Q += [(x, -.6, z) for x, z in w_]; tri += [(k, k + i_, k + i_ + 1) for i_ in range(1, len(w_) - 1)]
    Q, tri = A(Q), A(tri); t0 = P[I[flat][0]]; up0 = np.cross(t0[1] - t0[0], t0[2] - t0[0])[1] > 0; t1 = Q[tri[0]]; tri = tri if (np.cross(t1[1] - t1[0], t1[2] - t1[0])[1] > 0) == up0 else tri[:, ::-1]; one = v[0]; new = {}; n0 = len(P)
    for a_, i_ in at.items(): Y = g.acc(i_); y = f32(Q) if a_ == 'POSITION' else (np.c_[Q[:, [0, 2]], np.ones(len(Q))] @ M_).astype(Y.dtype) if a_ == 'TEXCOORD_0' else np.repeat(Y[one][None], len(Q), 0); new[a_] = g.add(np.ascontiguousarray(np.r_[Y, y]), d['accessors'][i_]['type'], norm=d['accessors'][i_].get('normalized', False))
    q['attributes'] = new; q['indices'] = g.add(np.r_[I[~go], tri + n0].reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963); print('carpet', int(go.sum()), 'triangles cut into', len(tri))
for q in d['meshes'][N[ix['CK_STATION_R']]['mesh']]['primitives']:
    o = A(N[ix['CK_STATION_R']].get('translation', [0, 0, 0])); P = g.acc(q['attributes']['POSITION'])[:, :3].astype(float) + o; I = g.acc(q['indices']).reshape(-1, 3).astype(int); c = comps(P, I)
    for r in np.unique(c):
        k = c == r; lo, hi = P[k].min(0), P[k].max(0)
        if hi[1] < -.55 and lo[1] > -.61 and hi[0] > XA - .01 and lo[0] < XB + .01 and hi[2] > ZA and lo[2] < ZA and np.ptp(P[k][:, 2]) > .2: print('rail', mat[q['material']], lo.round(3), hi.round(3)); P[k & (P[:, 2] > 4.878), 2] = 4.878; q['attributes'] = dict(q['attributes'], POSITION=g.add(f32(P - o), 'VEC3'))

# ================================================================ vertical speed indicators with traffic (VSI/TA) in place of the pointer ones, and the TCAS panel under NAV 1
PM = json.loads(re.search(r'=\s*(\{[\s\S]*\});', open(ROOT + '/instruments/src/units/pagemap.ts', encoding='utf-8').read())[1]); PW, PH = 2080, 2752
def octo(h, c): return [(-h + c, -h), (h - c, -h), (h, -h + c), (h, h - c), (h - c, h), (-h + c, h), (-h, h - c), (-h, -h + c)]
def ring(q, A0, z0, A1, z1, col, n=None):   # band between two octagons; n = normal of all of it, otherwise that of each side
    sd = swatch(col)
    for i in range(8):
        a0, a1, b0, b1 = (*A0[i], z0), (*A0[(i + 1) % 8], z0), (*A1[(i + 1) % 8], z1), (*A1[i], z1); e = A(a1) - a0; m = A(n, float) if n else np.cross(e, A(b1) - a0); m = m if n or z0 == z1 or m[2] >= -1e-9 else -m
        q.face([a0, a1, b0, b1], m, sd)
for side, c in ((1, -.337), (2, .607)):
    nm = f'SCREEN_VSI{side}'; print('VSI old', clear(PANEL, c - .0440, .026 - .0440, c + .0440, .026 + .0440)); p = Panel(f'VSI{side}', PANEL, c, .026, None, side); q = p.fix; O, I0, I1 = octo(42.3, 10.5), octo(34.2, 7.5), octo(32.0, 6.5)
    for i in range(8): a_, b_ = O[i], O[(i + 1) % 8]; q.face([(*a_, -5), (*b_, -5), (*b_, 5.4), (*a_, 5.4)], (b_[1] - a_[1], a_[0] - b_[0], 0), swatch('grey'))
    ring(q, O, 5.4, octo(41.5, 10.2), 6.2, 'grey', (0, 0, 1)); ring(q, octo(41.5, 10.2), 6.2, I0, 6.2, 'grey', (0, 0, 1)); s0 = swatch('soft')
    for i in range(8): a_, b_, e_, f_ = I0[i], I0[(i + 1) % 8], I1[(i + 1) % 8], I1[i]; q.face([(*a_, 6.2), (*b_, 6.2), (*e_, 1.2), (*f_, 1.2)], (a_[1] - b_[1], b_[0] - a_[0], 1.2), s0)
    for x, y in ((-37.2, 37.2), (37.2, 37.2), (-37.2, -37.2), (37.2, -37.2)): q.lathe(x * .985, y * .985, [(2.3, 0), (2.3, 5.4), (1.9, 6.0)], 'steel', 12)   # screws in the cut corners
    q.lathe(37.9, 9, [(1.5, 6.1), (1.5, 6.5), (1.1, 6.8)], 'pit', 14)   # light sensor
    n = N[ix[nm]]; pr = d['meshes'][n['mesh']]['primitives'][0]; o = A(n.get('translation', [0, 0, 0]), float); P = g.acc(pr['attributes']['POSITION'])[:, :3].astype(float) + o; UV = g.acc(pr['attributes']['TEXCOORD_0']).astype(float); assert len(P) == 4 and not n.get('rotation')
    Q = (P - p.o) @ p.B.T * 1000; r_ = Q[:, 0] > 0; t_ = Q[:, 1] > 0; assert UV[r_, 0].min() > UV[~r_, 0].max() and UV[t_, 1].max() < UV[~t_, 1].min(), 'which way up'
    x, y, w, h = PM[f'VSI{side}']; F_ = A([(0, 0), *octo(32.4, 6.6)]); T = p.o + np.c_[F_, np.full(9, 1.4)] / 1000 @ p.B - o; uv = np.c_[(x + w * (.5 + F_[:, 0] / 64.8)) / PW, (y + h * (.5 - F_[:, 1] / 64.8)) / PH]
    J = [(0, i + 1, (i + 1) % 8 + 1) for i in range(8)]; J = J if np.linalg.det(p.B) > 0 else [j[::-1] for j in J]; at = {'POSITION': g.add(f32(T), 'VEC3'), 'TEXCOORD_0': g.add(f32(uv), 'VEC2')}
    for k, v in pr['attributes'].items():
        if k not in at: V = g.acc(v); at[k] = g.add(np.ascontiguousarray(np.repeat(V[:1], 9, 0)), d['accessors'][v]['type'], norm=d['accessors'][v].get('normalized', False))
    pr['attributes'] = at; pr['indices'] = g.add(A(J, np.uint32).reshape(-1, 1), 'SCALAR', 34963); p.done()

# ================================================================ flight control panels of the glareshield: solid keys in cream frames, black strip of annunciators in a raised bar
GLARE = (A([0, .4872, 5.4179]), A([[-1, 0, 0], [0, .99027, .13917], [0, .13917, -.99027]])); FG = (74, 77, 84); a = Art(2400, 1520, 140, 53, FG)
CREAM = (206, 200, 178); KX, KY = (-34, -14.6, 4.8, 24.2, 43.6), (3.2, -13.4); FK = ('HDG', 'NAV', 'APPR', 'B/C', 'CLIMB', 'ALT', 'ALT SEL', 'VS', 'IAS', 'DSC'); FN = ('HEADING', 'NAVIGATION', 'APPROACH', 'BACK COURSE', 'CLIMB', 'ALTITUDE HOLD', 'ALTITUDE SELECT', 'VERTICAL SPEED', 'INDICATED AIRSPEED', 'DESCENT')
a.rect(-70, 10.6, 70, 11.1, (36, 38, 42)); a.text(63.5, 23.2, 'Collins', 1.9, (206, 208, 206), None); a.text(58.6, 1.6, 'TEST', 1.8)
a.disc(-63.5, 17.6, 1.9, (150, 152, 152)); a.line([(-64.8, 17.6), (-62.2, 17.6)], .4, (40, 41, 43), None)
for i, t in enumerate(FK): keyart(a, KX[i % 5], KY[i // 5], 16.6, 12.4, t, 3.4, (7, 7, 8), frame=CREAM, fw=1.0)
a.put(); n = N[ix['SCREEN_AP']]; pr = d['meshes'][n['mesh']]['primitives'][0]; o = A(n.get('translation', [0, 0, 0]), float); P = g.acc(pr['attributes']['POSITION'])[:, :3].astype(float) + o; UV = g.acc(pr['attributes']['TEXCOORD_0']).astype(float).copy(); assert len(P) == 8; x, y, w, h = PM['AP']
for side, c in ((1, -.508), (2, .508)):
    print('FCP old', clear(GLARE, c - .0755, -.031, c + .0755, .031, names='CK_GLARE')); p = Panel(f'FCP{side}', GLARE, c, 0, a, side); p.plate(140, 52.5, -4, 3); p.fix.box(-70, 10.8, 70, 26.25, 2.5, 4.6, 'grey', a.uv, .5); p.fix.box(-56.2, 11.4, 59.7, 24.0, 4.5, 4.75, 'pit', b=.1); p.z = 3
    for u in (-43.7, -24.3, -4.9, 14.5, 33.9, 53.3):
        for v in KY: p.fix.box(u - .7, v - 6.6, u + .7, v + 6.6, 2.9, 5.2, 'grey', b=.3)
    for u, v in ((-60.5, -1.5), (65.6, -3.5)):   # quarter-turn fasteners
        p.fix.lathe(u, v, [(3.6, 2.9), (3.6, 5.6), (3.1, 6.2)], 'grey', 22); p.fix.lathe(u, v, [(2.6, 6.1), (2.6, 6.35)], 'steel', 18); p.fix.box(u - 2.5, v - .4, u + 2.5, v + .4, 6.3, 6.5, 'pit', b=.05)
    m = np.flatnonzero(np.abs(-P[:, 0] - c) < .1); assert len(m) == 4; Q = (P[m] - p.o) @ p.B.T; r_, t_ = Q[:, 0] > 0, Q[:, 1] > 0; P[m] = p.o + np.c_[np.where(r_, 58.3, -54.8), np.where(t_, 23.35, 12.05), np.full(4, 4.95)] / 1000 @ p.B; UV[m] = np.c_[np.where(r_, x + 506, x + 6) / PW, np.where(t_, y + 6, y + 56) / PH]
    WHO = 'CAPTAIN' if side == 1 else 'F/O'
    for i, t in enumerate(FK): nm = f'FCP{side}_K{i}'; click(p.key(nm, KX[i % 5], KY[i // 5], 16.6, 12.4, 5.5, side='black'), f'{WHO} FCP {FN[i]}', stamp(nm + '_T') + Hv(f'AP_K{i}'))
    nm = f'FCP{side}_TST'; q = Solid(); q.lathe(0, 0, [(1.9, -.5), (1.9, 2.6), (1.5, 3.1)], 'red', 14); o_ = p.at(58.6, 6.0, p.z); j = node(nm, q, o_, face=(0, p.B)); animate(nm, j, 'translation', [o_, o_ - p.B[2] * .0012]); move(nm, recent(nm + '_T') + ' 100 *'); p.hit(nm + '_HIT', 58.6, 5.0, 3.6, 4.4, p.z, p.z + 4.4); click(nm + '_HIT', f'{WHO} FCP TEST', stamp(nm + '_T') + Hv('AP_TST')); p.done()
pr['attributes'] = dict(pr['attributes'], POSITION=g.add(f32(P - o), 'VEC3'), TEXCOORD_0=g.add(f32(UV), 'VEC2'))

# bezels of the four EFIS tubes: painted slate with a soft edge and screws, not black with a chrome rim
def paint(face, u0, v0, u1, v1, pick, nm, names='CK_MAIN'):   # pieces that lie inside, of the materials and heights wanted, go over to a node of the kit
    q = Solid(); k = 0
    for n in N:
        if 'mesh' not in n or not re.match(names, n['name']): continue
        for p in d['meshes'][n['mesh']]['primitives']:
            if id(p) not in cache: P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + n.get('translation', [0, 0, 0]); I = g.acc(p['indices']).reshape(-1, 3).astype(int); cache[id(p)] = [P, I, comps(P, I)] if len(I) else None
            if not cache[id(p)]: continue
            P, I, c = cache[id(p)]; Q = (P - face[0]) @ face[1].T; ok = (Q[:, 0] > u0) & (Q[:, 0] < u1) & (Q[:, 1] > v0) & (Q[:, 1] < v1) & (Q[:, 2] > -.007) & (Q[:, 2] < .05); go = np.setdiff1d(np.unique(c[ok]), np.unique(c[~ok])); go = [r for r in go if len(I[c[I[:, 0]] == r]) and pick(mat[p['material']], Q[c == r])]
            if not go: continue
            t = np.isin(c[I[:, 0]], go); v = np.unique(I[t]); new = np.zeros(len(P), int); new[v] = np.arange(len(v)) + len(q.P); M_ = g.acc(p['attributes']['NORMAL'])[:, :3].astype(float); M_ = M_ / np.linalg.norm(M_, axis=1, keepdims=True); o = face[0] + A([(u0 + u1) / 2, (v0 + v1) / 2, 0]) @ face[1]
            q.P += list((P[v] - o) @ face[1].T * 1000); q.N += list(M_[v] @ face[1].T); q.U += [swatch('slate')] * len(v); q.J += new[I[t]].ravel().tolist() if np.linalg.det(face[1]) > 0 else new[I[t]][:, ::-1].ravel().tolist(); k += int(t.sum()); cache[id(p)][1] = I = I[~t]; p['indices'] = g.add(I.reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963)
    assert k, nm
    return q, o, k
for nm, c, v in (('EADI1', -.462, .093), ('EHSI1', -.462, -.054), ('EADI2', .482, .093), ('EHSI2', .482, -.054)):
    q, o, k = paint(PANEL, c - .0785, v - .0635, c + .0785, v + .0635, lambda m, Q: m == 'EMB120_CkParts' or (m == 'EMB120_CkPlastic' and Q[:, 2].max() > .0105 and np.ptp(Q[:, 0]) > .14), nm); print('bezel', nm, k, 'triangles')
    for x in (-33, 33):
        for y in (-58.2, 58.2): q.lathe(x, y, [(2.4, 10.6), (2.4, 11.6), (1.9, 12.1)], 'steel', 14); q.box(x - 1.5, y - .25, x + 1.5, y + .25, 12.05, 12.2, 'pit', b=.05); q.box(x - .25, y - 1.5, x + .25, y + 1.5, 12.05, 12.2, 'pit', b=.05)
    node('KIT_BZ_' + nm, q, o, face=(0, PANEL[1])); glow('KIT_BZ_' + nm, '0')

print('TCAS place old', clear(PANEL, -.1535, -.1455, -.0865, -.0745, low=.0005)); a = Art(1000, 1340, 66, 68, (50, 54, 60)); p = Panel('TCAS', PANEL, -.120, -.1112, a); p.plate(66, 68, 0, 3.7); p.z = 3.7
a.line([(-33, 33.2), (33, 33.2)], .4, (200, 200, 196), None); a.text(-23, 30.6, 'Collins', 1.9, (196, 198, 196), None); a.rect(-33, 1.2, 33, 2.0, (18, 19, 21)); a.line([(-33, .9), (33, .9)], .35, (214, 214, 208), None); a.text(20.5, -4.6, 'TCAS', 4.8)
for u, v in ((29, 28.5), (27.5, -29), (-29.5, -28)): a.disc(u, v, 2.3, (16, 17, 18)); a.line([(u - 1.1, v + .8), (u + 1.1, v - .8)], .4, (52, 54, 57), None)
KU, KW = -16.5, -16
for t, s in ((-84, 'OFF'), (-48, 'STBY'), (-12, 'AUTO'), (24, 'TA|ONLY')):
    a.line([polar(KU, KW, 6.4, t), polar(KU, KW, 7.8, t)], .4); x, y = polar(KU, KW, 9.4, t); q = s.split('|')
    for i, w_ in enumerate(q): a.text(x - (1.2 if t == -12 else 0), y + ((len(q) - 1) - i) * 2.7, w_, 2.2, anchor='rm' if t < -40 else 'mb' if t < 0 else 'lm')
a.text(-2, -23, 'TEST', 2.4); a.disc(-2, -28, 2.9, (24, 25, 27))
for k, u, t, name, c in (('MODE', -20.5, 'MODE', 'TRAFFIC / VERTICAL SPEED DISPLAY', f'{L("TCAS_PG")} 0 == {St("TCAS_PG")}'), ('AB', -1.5, 'A/B', 'ALTITUDE BAND: NORMAL, ABOVE, BELOW', f'{L("TCAS_AB")} 1 + 3 % {St("TCAS_AB")}'), ('RNG', 17.5, 'RNG', 'RANGE', f'{L("TCAS_RNG")} 1 + 3 % {St("TCAS_RNG")}')):
    keyart(a, u, 15.5, 13, 8, t, 3.0, frame=None); click(p.key(f'TCAS_{k}', u, 15.5, 13, 8, 5), f'TCAS {name}', stamp(f'TCAS_{k}_T') + c)
MDL = L('TCAS_MD'); o = p.knob('TCAS_KNOB', KU, KW, (lambda q: (cap(5.2, 15, 'soft', 'ivory', False, 7, lambda u, v: swatch('soft'))(q), q.box(-.35, 1.2, .35, 4.2, 15.3, 15.6, 'ivory', b=.03))), (-84, 24), f'{MDL} 2 + 33.3333 *', hit=(6.2, 0, 17)); wheel(o, 'TCAS OFF / STBY / AUTO / TA ONLY', f'{MDL} 1 + 1 min {St("TCAS_MD")}', f'{MDL} 1 - -2 max {St("TCAS_MD")}', f'{MDL} 1 &gt;= if{{ -2 }} els{{ {MDL} 1 + }} {St("TCAS_MD")}')
q = Solid(); q.lathe(0, 0, [(2.3, -.5), (2.3, 3), (1.9, 3.6)], 'ivory', 14); o = p.at(-2, -28, p.z); j = node('TCAS_TST', q, o, face=(0, p.B)); animate('TCAS_TST', j, 'translation', [o, o - p.B[2] * .0014]); move('TCAS_TST', recent('TCAS_TST_T') + ' 100 *'); p.hit('TCAS_TST_HIT', -2, -28, 3.6, 3.6, p.z, p.z + 4.6); click('TCAS_TST_HIT', 'TCAS TEST', stamp('TCAS_TST_T') + stamp('TCAS_TEST_T'))
a.put(); p.done()

# ================================================================ side windows: the light blue lever that opens them, its rod and bracket, and the black grab strap on the post
NZ = lambda v: A(v, float) / np.linalg.norm(v)
def prism(q, pts, z0, z1, col, b=.8):   # convex outline pulled up, softened edge on both faces
    pts = A(pts, float); c = pts.mean(0); r = pts - c; l = np.linalg.norm(r, axis=1, keepdims=True); i = c + r * (1 - b / l); sd = swatch(col); n = len(pts); s_ = 1 if np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - pts[:, 1] * np.roll(pts[:, 0], -1)) > 0 else -1
    q.face([(*p, z1) for p in i], (0, 0, 1), sd); q.face([(*p, z0) for p in i], (0, 0, -1), sd)
    for k in range(n):
        m = (k + 1) % n; e = pts[m] - pts[k]; o = A([e[1], -e[0], 0]) * s_; o = o / np.linalg.norm(o); q.face([(*pts[k], z0 + b), (*pts[m], z0 + b), (*pts[m], z1 - b), (*pts[k], z1 - b)], o, sd)
        q.face([(*pts[k], z1 - b), (*pts[m], z1 - b), (*i[m], z1), (*i[k], z1)], o + [0, 0, 1], sd); q.face([(*pts[k], z0 + b), (*pts[m], z0 + b), (*i[m], z0), (*i[k], z0)], o - [0, 0, 1], sd)
def into(dst, q, o, B):   # solid made in a frame of its own (rows B, origin o in mm) goes into another
    k = len(dst.P); dst.P += list(A(q.P) @ B + o); dst.N += list(A(q.N) @ B); dst.U += q.U; J = A(q.J).reshape(-1, 3); J = J[:, ::-1] if np.linalg.det(B) < 0 else J; dst.J += (J + k).ravel().tolist()
def rod(dst, a, b, prof, col, seg=16): d_ = NZ(A(b) - a); x_ = NZ(np.cross((0, 1, 0), d_)); q = Solid(); q.lathe(0, 0, prof, col, seg); into(dst, q, A(a, float), A([x_, np.cross(d_, x_), d_]))
eye = lambda u, v, r, a0, a1, n=9: [(u + r * np.cos(t), v + r * np.sin(t)) for t in np.radians(np.linspace(a0, a1, n))]
PAD, PN = A([1.0593, .2805, 5.1934]), NZ([-.955, -.201, -.218]); PT = NZ([-.203, -.033, .976]); PT = NZ(PT - PN * (PT @ PN)); PU = np.cross(PT, PN); PU = PU * np.sign(PU[1])
UPL = NZ([-.09, 1, 0]); PIV = PAD + PN * .024 - PU * .011; r_ = A([.936, .243, 5.318]) - PIV; AX = NZ(r_ - UPL * (r_ @ UPL)); LEN = float(r_ @ AX) * 1000; LB = A([AX, np.cross(UPL, AX), UPL]); OPEN = 118   # frame of the lever: along the arm, outboard, up
print('window lever', PIV.round(4), 'arm', round(LEN, 1), 'mm, rise left out', round(float(r_ @ UPL) * 1000, 1))
def lever():   # pivot at 0
    q = Solid(); g_ = LEN
    for z0, z1 in ((4.4, 9.4), (-9.4, -4.4)): prism(q, eye(0, 0, 11.5, 90, 270) + [(30, -12.5), (30, 12.5)], z0, z1, 'sky')
    prism(q, [(24, -12.5), (60, -12), (g_ - 4, -9.5), (g_ - 4, 9.5), (60, 11), (24, 12.5)], -9.4, 9.4, 'sky', 1.4); q.box(58, -.8, 74, .8, 9.3, 9.5, 'pit', b=.05); q.box(68, -1.1, 74, 1.1, 9.35, 9.55, 'pit', b=.05)
    prism(q, [(72, -8), (96, -31), *eye(108, -28, 9.5, 250, 380, 6), (g_ - 8, -8)], -8.6, -1.4, 'sky')   # lug of the rod
    q.lathe(0, 0, [(6.6, 9.2), (6.6, 10.4), (5.6, 11.4)], 'steel', 18); q.lathe(0, 0, [(2.6, 11.3), (2.4, 11.8)], 'worn', 12)
    h = Solid(); h.lathe(0, 0, [(9, -23), (12.6, -21.5), (14.2, -18), (14.6, 7)], 'sky', 28); h.lathe(0, 0, [(13.9, 7), (13.9, 8)], 'frame', 28)
    h.lathe(0, 0, [(14.6, 8), (14.9, 16), (16.4, 34), (17.4, 52), (17.0, 68), (15.4, 84), (13.6, 97), (13.0, 101)], 'sky', 30); h.lathe(0, 0, [(13.7, 101), (13.9, 103), (13.9, 111), (12.6, 114.5), (9, 116)], 'sky', 28)
    h.lathe(0, 0, [(5.0, 115.5), (5.0, 124)], 'steel', 16); h.lathe(0, 0, [(6.4, 123.5), (6.4, 129), (5.4, 130.5)], 'steel', 18); t = np.radians(5); into(q, h, A([g_, 0, 0]), A([[1, 0, 0], [0, np.cos(t), np.sin(t)], [0, -np.sin(t), np.cos(t)]]))
    return q
LUG = A([108, -28, -5.])   # bolt of the rod, in the lever
END = A([1.078, .2085, 4.735])   # eye of the rod, low at the aft end of the frame: the rod runs along the sill, over its padding
def rodpose(deg):   # where the rod is with the lever turned: its bolt, and its frame (along, across, up)
    w = np.radians(deg); p = LUG @ [[np.cos(w), -np.sin(w), 0], [np.sin(w), np.cos(w), 0], [0, 0, 1]]; o = PIV + p / 1000 @ LB; x = NZ(END - o); z = NZ(UPL - x * (UPL @ x)); return o, A([x, np.cross(z, x), z])
def linkrod(L_):
    q = Solid()
    for z0, z1 in ((3.9, 7.9), (-7.9, -3.9)): prism(q, eye(0, 0, 10, 90, 270) + [(34, -7.5), (34, 7.5)], z0, z1, 'sky')
    prism(q, [(26, -8.5), (48, -7.5), (48, 7.5), (26, 8.5)], -8, 8, 'sky', 1.2); q.lathe(0, 0, [(4.8, 7.8), (4.8, 9.0), (3.8, 9.8)], 'copper', 16); q.lathe(0, 0, [(3.6, -10), (3.6, -7.8)], 'steel', 12)
    t = Solid(); t.lathe(0, 0, [(6, 46), (6, 58), (7.6, 59), (7.6, 66), (8.6, 72), (10.6, 104), (10.6, L_)], 'sky', 20); [t.lathe(0, 0, [(7.6, z), (8.5, z + .5), (8.5, z + 1.3), (7.6, z + 1.8)], 'steel', 16) for z in (52, 55, 60)]; into(q, t, np.zeros(3), A([[0, 1, 0], [0, 0, 1], [1, 0, 0]])); return q
def quatm(R):   # rows = images of the axes; glTF order
    m = R.T; w = np.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2; x = np.sqrt(max(0, 1 + m[0, 0] - m[1, 1] - m[2, 2])) / 2; y = np.sqrt(max(0, 1 - m[0, 0] + m[1, 1] - m[2, 2])) / 2; z = np.sqrt(max(0, 1 - m[0, 0] - m[1, 1] + m[2, 2])) / 2
    return A([np.copysign(x, m[2, 1] - m[1, 2]), np.copysign(y, m[0, 2] - m[2, 0]), np.copysign(z, m[1, 0] - m[0, 1]), w])
def within(nm, box, mats, sx):   # pieces of a node with their middle inside a box of the captain's side, taken out
    k = 0; n = N[ix[nm]]; lo, hi = box
    for p in d['meshes'][n['mesh']]['primitives']:
        if mat[p['material']][7:] not in mats: continue
        P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) * [sx, 1, 1]; I = g.acc(p['indices']).reshape(-1, 3).astype(int); c = comps(P, I); bad = [r for r in np.unique(c[I[:, 0]]) if (((P[c == r].min(0) + P[c == r].max(0)) / 2 > lo) & ((P[c == r].min(0) + P[c == r].max(0)) / 2 < hi)).all() and np.ptp(P[c == r], 0).max() < .30]
        if bad: I = I[~np.isin(c[I[:, 0]], bad)]; p['indices'] = g.add(I.reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963); k += len(bad); cache.pop(id(p), None)
    return k
turns = lambda f: OPEN * (lambda x: x * x * (3 - 2 * x))(np.clip(f / .24, 0, 1))
for S_, sx in (('L', 1), ('R', -1)):
    MX = np.diag([sx, 1., 1.]); win = f'SIDE_WIN_{S_}'; me = win + '_MESH'
    c = [within(me, (A([.90, .15, 5.05]), A([1.02, .36, 5.33])), ('CkParts', 'CkStud', 'CkBrass'), sx), within(me, (A([1.0, .10, 5.0]), A([1.06, .22, 5.15])), ('CkParts',), sx), within(me, (A([1.05, .27, 5.15]), A([1.07, .29, 5.22])), ('CkPlastic',), sx)] + [within(me, (A(m) - .0022, A(m) + .0022), ('CkStud',), sx) for m in ((1.0485, .278, 5.191), (1.0525, .2795, 5.2125), (1.0605, .2805, 5.1735))]
    print(win, 'old pieces', c)
    q = Solid(); into(q, lever(), np.zeros(3), LB @ MX); i = node(f'WIN_LEVER_{S_}', q, MX @ PIV, root=False, face=(0, np.eye(3))); fr = np.linspace(0, 1, 34)
    animate(f'WIN_LEVER_{S_}', i, 'rotation', [quatm(np.linalg.inv(LB @ MX) @ A([[np.cos(w), -np.sin(w), 0], [np.sin(w), np.cos(w), 0], [0, 0, 1]]) @ LB @ MX) for w in np.radians(turns(fr))])
    o0, B0 = rodpose(0); L_ = np.linalg.norm(END - o0) * 1000 + 26; q = Solid(); into(q, linkrod(L_), np.zeros(3), B0 @ MX); j = node(f'WIN_ROD_{S_}', q, MX @ o0, root=False, face=(0, np.eye(3))); po = [rodpose(w) for w in turns(fr)]
    animate(f'WIN_ROD_{S_}', j, 'rotation', [quatm(np.linalg.inv(B0 @ MX) @ b @ MX) for _, b in po]); a_ = d['animations'].pop(); animate(f'WIN_ROD_{S_}', j, 'translation', [MX @ o for o, _ in po]); b_ = d['animations'][-1]; N[j]['rotation'] = [0., 0., 0., 1.]
    b_['samplers'].append(a_['samplers'][0]); b_['channels'].append({'sampler': 1, 'target': a_['channels'][0]['target']})
    q = Solid(); FB = A([PT, PU, PN]); FB = FB if np.linalg.det(FB) > 0 else A([PT, PU, PN]); t = Solid(); t.box(-42, -12, 44, 12.5, -3, 5, 'frame', b=1.6)   # bracket on the frame: pad with ribs, lug for the arm, bumper and its rod
    for u in (-40, -17, 20, 42): t.box(u - 1.6, -12, u + 1.6, 12.5, 4, 11, 'frame', b=.9)
    for u in (-29, 31): t.lathe(u, 0, [(5.4, 4.8), (5.4, 6), (3.8, 6.2), (3.6, 10), (2.6, 11)], 'steel', 14)
    into(q, t, np.zeros(3), FB @ MX); lo = (PIV - PAD) * 1000; out = -PN @ LB.T; t = Solid(); e = np.degrees(np.arctan2(out[1], out[0])); u_ = A([np.cos(np.radians(e)), np.sin(np.radians(e))]); v_ = A([-u_[1], u_[0]])
    prism(t, eye(0, 0, 11, e + 90, e + 270) + [tuple(u_ * 26 - v_ * 17), tuple(u_ * 26 + v_ * 17)], -4, 4, 'frame'); into(q, t, MX @ lo, LB @ MX)
    bu = (PT * 36 + PN * 17); rod(q, MX @ (bu - PU * 8), MX @ (bu + PU * 24), [(8.6, 0), (9.4, 1), (9.4, 28), (8.4, 31), (6, 32)], 'bone', 20); a0 = bu - PU * 13 - PT * 4; a1 = (A([1.0945, .2235, 4.965]) - PAD) * 1000; rod(q, MX @ a0, MX @ a1, [(5.2, 0), (5.2, float(np.linalg.norm(a1 - a0)))], 'bone', 14)   # goes down into the gap behind the padding
    e_ = (END - PAD) * 1000; ax_ = NZ(END - o0); f_ = (A([1.121, .2375, 4.735]) - PAD) * 1000   # eye the rod slides in, on its foot at the frame
    rod(q, MX @ (e_ - ax_ * 9), MX @ (e_ + ax_ * 9), [(15, 0), (16, 1), (16, 17), (15, 18)], 'frame', 24); rod(q, MX @ (e_ + NZ(f_ - e_) * 8), MX @ f_, [(9, 0), (9, 60)], 'frame', 14)
    k = node(f'WIN_BRKT_{S_}', q, MX @ PAD, root=False, face=(0, np.eye(3))); N[ix[win]]['children'] += [i, j, k]; [glow(f'WIN_{e_}_{S_}', '0') for e_ in ('LEVER', 'ROD', 'BRKT')]
    for e_ in ('LEVER', 'ROD'): move(f'WIN_{e_}_{S_}', f'(L:EMB120_SIDE_WIN_{S_}, bool) 100 *', 70)
    h = ix[win + '_HIT']; N[ix[win]]['children'].remove(h); N[h]['translation'] = [float(x) for x in A(N[h].get('translation', [0, 0, 0]), float) - MX @ PIV]; N[i]['children'] = [h]   # what the mouse clicks turns with the lever
# grab strap: bent sheet with turned edges, two ears with two rivets at each end; its line is the one measured for 0.8.39
z_ = np.load('out/handle.npz')
for sx in (1, -1):
    for p in d['meshes'][N[ix['CK_POST']]['mesh']]['primitives']:
        if mat[p['material']] != 'EMB120_CkPlastic': continue
        P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) * [sx, 1, 1]; I = g.acc(p['indices']).reshape(-1, 3).astype(int); c = comps(P, I)
        for r in np.unique(c[I[:, 0]]):
            V = P[c == r]
            if len(V) == 528 and np.linalg.norm(V.mean(0) - (z_['p'] + z_['q']) / 2) < .05: break
        else: continue
        I = I[c[I[:, 0]] != r]; p['indices'] = g.add(I.reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963); cache.pop(id(p), None); break
    C_ = V[:512].reshape(8, 64, 3).mean(0); cu = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C_, axis=0), axis=1))]; C_ = np.stack([np.interp(np.linspace(0, cu[-1], 66), cu, C_[:, x]) for x in range(3)], 1); st = np.linalg.norm(np.diff(C_, axis=0), axis=1); print('strap', sx, 'line', round(float(st.sum()), 3), 'm, longest step', round(float(st.max()), 4)); assert st.max() < .02
    T_ = np.gradient(C_, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); W_ = A([NZ(z_['sd'] - t * (z_['sd'] @ t)) for t in T_]); H_ = np.cross(T_, W_); H_ *= np.sign(H_ @ z_['no'])[:, None]; o = C_[33]; MX = np.diag([sx, 1., 1.]); q = Solid()
    sec = [(-15.5, 1.5), (15.5, 1.5), (15.5, -6.5), (13.6, -6.5), (13.6, -1.2), (-13.6, -1.2), (-13.6, -6.5), (-15.5, -6.5)]
    for k in range(8):
        (a, b), (e, f) = sec[k], sec[(k + 1) % 8]; nn = A([f - b, -(e - a)]); nn = -nn / np.linalg.norm(nn); sd = swatch('worn' if k in (2, 6) else 'strap'); m0 = len(q.P)
        for i in range(66):
            for x, y in ((a, b), (e, f)): q.P.append(MX @ ((C_[i] - o) * 1000 + W_[i] * x + H_[i] * y)); q.N.append(MX @ (W_[i] * nn[0] + H_[i] * nn[1])); q.U.append(sd)
        for i in range(65):
            j = m0 + 2 * i; f_ = np.cross(A(q.P[j + 1]) - q.P[j], A(q.P[j + 2]) - q.P[j]) @ q.N[j] > 0; q.J += [j, j + 1, j + 3, j, j + 3, j + 2] if f_ else [j, j + 3, j + 1, j, j + 2, j + 3]
    for i, s_ in ((3, 1), (62, -1)):   # ears on the post
        F_ = A([W_[i], T_[i] * s_, H_[i]]); t = Solid()
        for u in (-1, 1):
            t.box(min(u * 13.5, u * 29), -15, max(u * 13.5, u * 29), 13, -7.4, -5.2, 'strap', b=.5); [t.lathe(u * 22.4, v, [(3.0, -5.4), (3.0, -4.2), (2.0, -3.2)], 'worn', 12) for v in (-8, 6.5)]
        t.box(-15.5, -15.5, 15.5, -13.5, -6.5, 1.5, 'strap', b=.4); into(q, t, MX @ ((C_[i] - o) * 1000), F_ @ MX)
    nm = 'KIT_STRAP_' + 'LR'[sx < 0]; node(nm, q, MX @ o, face=(0, np.eye(3))); glow(nm, '0')
    print('screws', [within('CK_POST', (C_[i] - .012, C_[i] + .012), ('CkStud',), sx) for i in (3, 62)])

# ================================================================ rudder pedals: open grid of two by four with a ribbed bar at the top and at the heel, hung on side arms
VIEW = A([[-1., 0, 0], [0, 1, 0], [0, 0, -1]])   # u to the pilot's right, v up, w towards the pilot
PW, PH, TILT = 65., 238., np.radians(14)
def corner(q, u, v, su, sv, w0, w1, r=7.): prism(q, [(u, v), (u + su * r, v), (u + su * r * .30, v + sv * r * .30), (u, v + sv * r)], w0, w1, 'cast', .3)
def pedal_grid():
    q = Solid(); r = 11.5; v0, v1 = 22., PH - 25.; h = (v1 - v0 - 3 * r) / 4
    q.box(-PW, 8, -PW + r, PH - 4, -5, 5, 'cast', b=1.4); q.box(PW - r, 8, PW, PH - 4, -5, 5, 'cast', b=1.4); q.box(-r / 2, 14, r / 2, PH - 14, -4.4, 4.4, 'cast', b=1.2)
    for k in (1, 2, 3): q.box(-PW + 4, v0 + k * h + (k - 1) * r, PW - 4, v0 + k * (h + r), -4.2, 4.2, 'cast', b=1.2)
    q.box(-PW, PH - 26, PW, PH, -7, 7, 'cast', b=2); [q.box(-PW + 3, PH - 22.5 + 5.6 * i, PW - 3, PH - 19.7 + 5.6 * i, 6.6, 9.2, 'cast', b=.9) for i in range(4)]
    for k in range(4):
        a, b = v0 + k * (h + r), v0 + k * (h + r) + h
        for u0, u1 in ((-PW + r, -r / 2), (r / 2, PW - r)): [corner(q, u, v, su, sv, -4, 4) for u, su in ((u0, 1), (u1, -1)) for v, sv in ((a, 1), (b, -1))]
    t = Solid(); n = 40; al = np.arange(n + 1) * 2 * np.pi / n; rr = 12.2 + 1.5 * (np.arange(n + 1) % 4 < 2) * (np.cos(al - np.radians(35)) > -.2); sd = swatch('cast'); m0 = len(t.P)   # heel bar, ribbed where the shoe rests
    for z in (-PW, PW):
        for i in range(n + 1): t.P.append((z, rr[i] * np.sin(al[i]), rr[i] * np.cos(al[i]))); t.N.append((0, np.sin(al[i]), np.cos(al[i]))); t.U.append(sd if rr[i] > 13 or np.cos(al[i] - np.radians(35)) < -.2 else swatch('castd'))
    for i in range(n): a, b = m0 + i, m0 + n + 1 + i; t.J += [a, b, a + 1, b, b + 1, a + 1] if np.cross(A(t.P[b]) - t.P[a], A(t.P[a + 1]) - t.P[a]) @ t.N[a] > 0 else [a, a + 1, b, b, a + 1, b + 1]
    into(q, t, np.zeros(3), np.eye(3)); q.box(-PW, 8, PW, 24, -4, 4, 'cast', b=1.2); return q
def pedal_arms():   # side plates with turned edges, standing on the floor
    q = Solid(); c, s_ = np.cos(TILT), np.sin(TILT); line = lambda v: (-v * s_ / c if v < 120 else -120 * s_ / c - (v - 120) * .05)
    for sd_ in (-1, 1):
        F_ = A([[0., 1, 0], [0, 0, 1], [1, 0, 0]]); t = Solid(); u0 = sd_ * (PW + 5.5); out_ = [(v, line(v) + w_(v)) for v, w_ in [(v, lambda v: 13 + 5 * np.exp(-(v / 40) ** 2)) for v in (24, 60, 120, 200, 292)]]; inn = [(v, line(v) - 13 - 5 * np.exp(-(v / 40) ** 2)) for v in (292, 200, 120, 60, 24)]
        foot = eye(0, 0, 21, 125, 235, 9)
        for (a, b), (e, f_) in zip(zip(out_, out_[1:]), zip(inn[::-1], inn[::-1][1:])): prism(t, [a, b, f_, e], u0 - 1.6, u0 + 1.6, 'cast', .3)
        prism(t, [*foot, inn[-1], out_[0]], u0 - 1.6, u0 + 1.6, 'cast', .3)
        for e_ in (out_, inn[::-1]):   # turned edges
            for a, b in zip(e_, e_[1:]): x = NZ(A(b) - a); y = A([-x[1], x[0]]) * 1.3; prism(t, [A(a) - y, A(b) - y, A(b) + y, A(a) + y], min(u0, u0 + sd_ * 9), max(u0, u0 + sd_ * 9), 'cast', .3)
        into(q, t, np.zeros(3), F_); t = Solid(); t.lathe(0, 0, [(7.5, 0), (7.5, 3), (6, 4.5)], 'steel', 6); into(q, t, A([u0 + sd_ * 1.6, 0, 0]), A([[0, 1, 0], [0, 0, 1], [1, 0, 0]]) if sd_ > 0 else A([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]))
    return q
k_ = 0
for p in d['meshes'][N[ix['CK_STATION_L']]['mesh']]['primitives'] + (d['meshes'][N[ix['CK_STATION_R']]['mesh']]['primitives'] if 'CK_STATION_R' in ix else []):   # trays on the floor that the real ones do not have
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); I = g.acc(p['indices']).reshape(-1, 3).astype(int); c = comps(P, I); bad = [r for r in np.unique(c[I[:, 0]]) if (lambda lo, hi: hi[1] < -.57 and lo[2] > 5.41 and hi[2] < 5.66 and .22 < abs(lo[0]) < .60 and np.ptp([lo[0], hi[0]]) < .11)(P[c == r].min(0), P[c == r].max(0))]
    if bad: p['indices'] = g.add(I[~np.isin(c[I[:, 0]], bad)].reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963); k_ += len(bad); cache.pop(id(p), None)
print('floor trays', k_); RT = A([[1., 0, 0], [0, np.cos(TILT), -np.sin(TILT)], [0, np.sin(TILT), np.cos(TILT)]])
for S_, sx in (('L', 1), ('R', -1)):
    for side_, x in (('L', .585 if sx > 0 else -.213), ('R', .213 if sx > 0 else -.585)):
        nm = f'PEDAL_{S_}_{side_}'; n = N[ix[nm]]; dx = x - n['translation'][0]; n['translation'][0] = x; n['translation'][1:] = [-.5755, 5.560]
        for an in d['animations']:
            if an['name'] != nm: continue
            for ch in an['channels']: v_ = g.acc(an['samplers'][ch['sampler']]['output']).astype(float); v_[:, 0] = x; v_[:, 1] = -.5755; v_[:, 2] = 5.560 + (v_[:, 2] - 5.526) * .57; an['samplers'][ch['sampler']]['output'] = g.add(f32(v_), 'VEC3', None)
        a_, b_ = ix[nm + '_ARM'], ix[nm + '_PAD']; [N[i].pop('mesh', None) for i in (a_, b_)]
        i = node(f'KIT_{nm}_ARM', pedal_arms(), (0, 0, 0), root=False, face=(0, VIEW)); n['children'] = [i if j == a_ else j for j in n['children']]
        i = node(f'KIT_{nm}_GRID', pedal_grid(), (0, 0, 0), root=False, face=(0, RT @ VIEW)); m_ = N[ix[nm + '_TOE']]; m_['children'] = [i if j == b_ else j for j in m_['children']]
        for e_ in ('ARM', 'GRID'): glow(f'KIT_{nm}_{e_}', '0')

# ================================================================ under the panel, one pair for each pilot: crank of the pedals and valve of the foot air outlet
for S_, sx, y_ in (('L', 1, 2700), ('R', -1, 3400)):
    a = Art(1000, y_, 96, 76, (86, 97, 106)); cu, vu = -28 * sx, 26 * sx; a.rect(cu - 16, 1, cu + 16, 31, (18, 19, 21), .5); [a.text(cu, 26 - 6.2 * i, t, 3.6, (206, 208, 206), None) for i, t in enumerate(('PEDAL', 'ADJUST', 'TURN', 'FWD / AFT'))]
    a.rect(-34, -38, 34, -27.4, (18, 19, 21), 0); a.text(-18, -32.7, 'FOOT', 6, (222, 222, 216), None); a.text(20, -32.7, 'AIR', 6, (222, 222, 216), None)
    p = Panel(f'UNDER_{S_}', PANEL, -.403 * sx, -.2515, a, 1 if sx > 0 else 2); p.plate(96, 54, -9, -6, 'base'); p.z = -6
    for z0, z1, w0, w1, h0 in ((-78, -9, 50, 43, 33),):   # housing: wide where it hangs from the panel, narrower at the foot, going back under the instruments
        o_ = [(-w0, 38), (w0, 38), (w0, 16), (w1, -h0), (-w1, -h0), (-w0, 16)]; sd = swatch('base'); p.fix.face([(*q_, z1) for q_ in o_], (0, 0, 1), sd)
        for a_, b_ in zip(o_, o_[1:] + o_[:1]): n_ = A([b_[1] - a_[1], a_[0] - b_[0], 0.]); n_ = n_ if n_ @ A([a_[0] + b_[0], a_[1] + b_[1], 0]) > 0 else -n_; p.fix.face([(*a_, z0), (*b_, z0), (*b_, z1), (*a_, z1)], n_, sd)
        for u in (-34, -17, 0, 17, 34): p.fix.lathe(u, 33.5, [(2.3, z1), (2.0, z1 + .9), (1.0, z1 + 1.3)], 'base', 10)
    for u, v in ((-42, 23), (42, 23), (-42, -23), (42, -23)): p.fix.lathe(u, v, [(3.2, -6), (3.2, -5), (2.2, -4.2)], 'steel', 12)
    for t_ in (45, 135, 225, 315): c_, s_ = np.cos(np.radians(t_)), np.sin(np.radians(t_)); p.fix.lathe(cu + 21.5 * c_, 3 + 21.5 * s_, [(6.5, -6), (6.5, -1), (5.8, 0)], 'base', 18); p.fix.lathe(cu + 21.5 * c_, 3 + 21.5 * s_, [(3.4, 0), (3.4, 1.4), (2.4, 2.4)], 'steel', 12)
    p.fix.lathe(cu, 3, [(21, -6), (21, 0), (20, 1)], 'base', 32); p.fix.lathe(cu, 3, [(17.5, 1), (17.5, 12.2), (16.6, 13)], 'soft', 32, cap=lambda x, y: a.uv(cu + x * .92, 16 + y * .86))
    p.fix.lathe(vu, 0, [(15, -6), (15, -3), (11, -2), (11, 6), (9.5, 7)], 'base', 28); p.fix.lathe(vu, 0, [(6.5, 7), (6.5, 24)], 'steel', 18); p.fix.lathe(vu, 0, [(9, 9), (9, 13), (8, 14)], 'castd', 18)
    def crank(q):
        q.lathe(0, 0, [(8, 13), (8, 19), (6, 21)], 'soft', 18); prism(q, eye(0, 0, 7, 180, 360, 6) + eye(0, 34, 6, 0, 180, 6), 19, 22.5, 'cast', .5)
        q.lathe(0, 34, [(6, 22), (9.6, 24.5), (11.4, 29), (11.2, 34), (8.8, 41), (7.4, 48), (7.4, 53), (8.8, 60), (11.2, 67), (11.6, 71), (10.6, 75), (8, 76.6)], 'ivory', 24); q.lathe(0, 34, [(6.2, 76.4), (6.2, 77.1)], 'cast', 18); q.box(-4.6, 33.4, 4.6, 34.6, 76.6, 77.3, 'dark', b=.05)
    def fin(q):
        q.lathe(0, 0, [(9, 22), (9, 25)], 'soft', 20); prism(q, eye(30, 0, 6.4, -90, 90) + eye(-30, 0, 6.4, 90, 270), 24, 31, 'soft', 1.2); q.box(-33, -5.2, 33, 5.2, 30.6, 31.3, 'soft', lambda u, v: a.uv(u, -32.7 + v), .3); q.lathe(0, 0, [(3, 31), (3, 32.2), (2, 32.8)], 'steel', 12)
    V = f'PED_ADJ_{S_}'; o = p.knob(f'PED_CRANK_{S_}', cu, 5, crank, (0, 360), f'{L(V)} 2.5 * {1000 + (72 if sx > 0 else 28)} + 100 %', wrap=True); q = Solid(); q.box(-13, -13, 13, 46, 18, 79, 'black', b=.3); h = node(o, q, (0, 0, 0), root=False, m=HB, face=(0, p.B)); N[ix[f'PED_CRANK_{S_}']]['children'] = [h]
    wheel(o, f'{"CAPTAIN" if sx > 0 else "F/O"} PEDAL ADJUSTMENT', f'{L(V)} 10 + 100 min {St(V)}', f'{L(V)} 10 - -100 max {St(V)}')
    FA = f'FOOT_AIR_{S_}'; o = p.knob(FA, vu, 0, fin, (0, 90 * sx), f'{L(FA)} 100 *', hit=(34, 20, 36)); click(o, f'{"CAPTAIN" if sx > 0 else "F/O"} FOOT AIR OUTLET', f'{L(FA)} 0 == {St(FA)}')
    kids = [ix[f'PEDAL_{S_}_{e}'] for e in 'LR']; sc_ = d['scenes'][0]['nodes']; assert all(j in sc_ for j in kids); [sc_.remove(j) for j in kids]; i = node(V, None, (0, 0, 0), kids); animate(V, i, 'translation', [(0, 0, -.022), (0, 0, 0), (0, 0, .022)]); move(V, f'{L(V)} 100 + 2 /', 120)
    a.put(); p.done()

# ================================================================ lid of the escape rope: as large as the real one, with the lettering inside it and the Brazilian placard
C0 = A([.572, .978, 4.547]); LA, LB_ = A([-.076, -.006, .997]), A([.915, -.399, .068]); LA = NZ(LA); LB_ = NZ(LB_ - LA * (LB_ @ LA)); LN = np.cross(LA, LB_); LN *= -np.sign(LN[1])
lp = [p for p in d['meshes'][N[ix['CK_LINING']]['mesh']]['primitives'] if mat[p['material']] == 'EMB120_CkParts']
LT = np.concatenate([g.acc(p['attributes']['POSITION'])[:, :3].astype(float)[g.acc(p['indices']).reshape(-1, 3).astype(int)] for p in lp]); LT = LT[(np.linalg.norm(LT.mean(1) - (C0 + LB_ * .12), axis=1) < .45)]
E1, E2 = LT[:, 1] - LT[:, 0], LT[:, 2] - LT[:, 0]; H1 = np.cross(np.broadcast_to(LN, E2.shape), E2); DT = (E1 * H1).sum(1); okd = abs(DT) > 1e-12
def onlid(a_, b_, up=.0009):   # place on the ceiling under a point of the lid's own plane
    o = C0 + LA * a_ + LB_ * b_; s_ = o - LT; s_ = o - LT[:, 0]; inv = np.where(okd, 1 / np.where(okd, DT, 1), 0); u = (s_ * H1).sum(1) * inv; q_ = np.cross(s_, E1); v = q_ @ LN * inv; t = (E2 * q_).sum(1) * inv; ok = okd & (u > -1e-4) & (v > -1e-4) & (u + v < 1.0002) & (abs(t) < .08); assert ok.any(), (a_, b_); tt = t[ok]; return o + LN * (tt[np.argmin(abs(tt))] + up)
print('lid old', [within('CK_POST', (C0 + LA * -.055 + LB_ * .181 - .03, C0 + LA * -.055 + LB_ * .181 + .03), ('CkParts',), sx) for sx in (1, -1)])
al_, ar_, bt_, bb_, rc = -.183, .021, -.014, .300, .030; loop = []
for ca, cb, t0 in ((ar_ - rc, bb_ - rc, 0), (al_ + rc, bb_ - rc, 90), (al_ + rc, bt_ + rc, 180), (ar_ - rc, bt_ + rc, 270)): loop += [(ca + rc * np.cos(t), cb + rc * np.sin(t)) for t in np.radians(np.linspace(t0, t0 + 90, 7))]
den = []
for p0, p1 in zip(loop, loop[1:] + loop[:1]): n_ = max(1, int(np.hypot(*(A(p1) - p0)) / .012)); den += [A(p0) + (A(p1) - p0) * i / n_ for i in range(n_)]
pl = Art(0, 3640, 100, 21, (206, 208, 206), 90); pl.rect(-49, -9.5, 49, 9.5, (228, 229, 226), .6, line=(70, 72, 74), lw=.5); pl.text(0, 0, 'CORDA DE EMERGÊNCIA', 5.6, (176, 30, 26), None, fit=90); pl.put()
for S_, sx in (('L', 1), ('R', -1)):
    MX = np.diag([sx, 1., 1.]); q = Solid(); m_ = len(den); ce = A(den).mean(0); w3 = [[onlid(*(p + (p - ce) / np.linalg.norm(p - ce) * e)) for e in (-.0014, .0014)] for p in den]
    for i in range(m_): j = (i + 1) % m_; q.face([MX @ ((x - C0) * 1000) for x in (w3[i][0], w3[i][1], w3[j][1], w3[j][0])], MX @ LN, swatch('pit'))
    G = [[onlid(-.095 + .078 * (i / 8 - .5), .104 + .0164 * (j / 2 - .5), .0011) for j in range(3)] for i in range(9)]; UVP = lambda i, j: pl.uv(100 * (i / 8 - .5) * sx, -21 * (j / 2 - .5))
    for i in range(8):
        for j in range(2): c4 = ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)); q.face([MX @ ((G[x][y] - C0) * 1000) for x, y in c4], MX @ LN, [UVP(x, y) for x, y in c4])
    node('KIT_LID_' + S_, q, MX @ C0, face=(0, np.eye(3))); glow('KIT_LID_' + S_, '0')
    for p in d['meshes'][N[ix['CK_LINING']]['mesh']]['primitives']:
        if mat[p['material']] != 'EMB120_CkStencil': continue
        P = g.acc(p['attributes']['POSITION']).astype(float)
        if P[:, 0].mean() * sx < 0: continue
        r_ = P[:, :3] * [sx, 1, 1] - C0; P[:, :3] = A([onlid(-.081 + .90 * (v @ LA), .042 + .90 * (v @ LB_)) for v in r_]) * [sx, 1, 1]; p['attributes']['POSITION'] = g.add(f32(P), d['accessors'][p['attributes']['POSITION']]['type'])
[m['pbrMetallicRoughness'].update(baseColorFactor=[.62, .55, .55, 1.]) for m in d['materials'] if m['name'] == 'EMB120_CkStencil']

# points nobody uses any more leave the file
now = 0
for n in N:
    if 'mesh' in n:
        m = d['meshes'][n['mesh']]; m['primitives'] = [p for p in m['primitives'] if d['accessors'][p['indices']]['count']]
        if not m['primitives']: n.pop('mesh')
used = sorted({n['mesh'] for n in N if 'mesh' in n}); new = {a: b for b, a in enumerate(used)}; d['meshes'] = [d['meshes'][i] for i in used]
for n in N:
    if 'mesh' in n: n['mesh'] = new[n['mesh']]
for m in d['meshes']:
    for p in m['primitives']:
        I = g.acc(p['indices']).ravel().astype(np.int64); n = d['accessors'][p['attributes']['POSITION']]['count']; v = np.unique(I); now += len(v)
        if len(v) == n: continue
        re_ = np.zeros(n, np.uint32); re_[v] = np.arange(len(v)); p['indices'] = g.add(re_[I].reshape(-1, 1), 'SCALAR', 34963); p['attributes'] = {a: g.add(np.ascontiguousarray(g.acc(i)[v]), d['accessors'][i]['type'], norm=d['accessors'][i].get('normalized', False)) for a, i in p['attributes'].items()}
print('interior', now, 'points'); assert now < 500000
for k, im in sheet.items(): im.save(f'texture/EMB120_KIT_{k}.PNG', compress_level=4)
k = '\t\t<Component ID="Dim_LT_MAP_L" Node="LT_MAP_L">'; assert X.count(k) == 1; X = X.replace(k, ''.join(xml) + k)
g.save(F); open(F + '.xml', 'w', encoding='utf-8', newline='').write(X.replace('\n', NL)); print(PTS[0], 'points,', len(xml), 'components added')
