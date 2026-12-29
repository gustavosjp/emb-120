"""Shock struts that move: the wheels, axle and chrome piston slide in the leg, the torque links fold and the brake hoses bend with them. Frame 0 = strut fully out (in the air),
100 = fully in, as CONTACT POINT COMPRESSION counts it, parked = 100 / ratio; the travel is STRUT in tools/dims.mjs. Parked, the wheels stay where they were; the main leg goes as in photos of the
real one: its collar 12.5 cm lower, with 10 cm of the piston showing at the highest weight (some 13 when lighter), and the knee of the links and hoses further forward.
Works on the finished outside models, after pack: python strut47.py <model> [<model> ...] (no extension)"""
import json, re, sys, os, numpy as np
from gl import Gltf
f32 = lambda a: np.ascontiguousarray(a, np.float32)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = next(p for p in (HERE + '/../..', HERE + '/../../..') if os.path.exists(p + '/tools/dims.mjs'))
T = re.search(r'STRUT = \{ main: ([\d.]+), nose: ([\d.]+), mainRatio: ([\d.]+), noseRatio: ([\d.]+)', open(ROOT + '/tools/dims.mjs', encoding='utf-8').read()); MAIN, NOSE, *RATIO = map(float, T.groups())   # metres from parked to fully out; whole travel over that
FR = np.arange(0, 101, 5); LOWER = .125   # metres the collar of the main leg comes down
up_by = lambda travel, ratio, f: travel * (f / 100 * ratio - 1)   # height of the wheels over the parked place


def comps(P, I):   # number of the joined piece of every point
    _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); T = w[I]; p = np.arange(w.max() + 1)
    while True:
        m = p[T].min(1); q = p.copy()
        for k in range(3): np.minimum.at(q, T[:, k], m)
        q = q[q]
        if (q == p).all(): return p[w]
        p = q


ang = lambda v: np.arctan2(v[1], v[0])   # of (y, z), positive about +x
def quat(a): return np.array([np.sin(a / 2), 0, 0, np.cos(a / 2)])


def linkage(A, B, K, travel, ratio, fwd):
    """two bars A-K and K-B, (y, z); B slides up and down. Turn of each bar at every frame"""
    A, B, K = map(np.array, (A, B, K)); la, lb = np.hypot(*(K - A)), np.hypot(*(K - B)); out = []
    for f in [*FR, 100 / ratio]:
        b = B + [up_by(travel, ratio, f), 0]; d = b - A; D = np.hypot(*d); assert abs(la - lb) + .002 < D < la + lb - .002, (f, D, la + lb)
        u = d / D; x = (la * la - lb * lb + D * D) / (2 * D); h = np.sqrt(la * la - x * x); n = np.array([-u[1], u[0]]); n *= np.sign(n[1]) * fwd
        k = A + u * x + n * h; out.append((ang(k - A) - ang(K - A), ang(k - b) - ang(K - B)))
    o = np.array(out); assert np.abs(o[-1]).max() < 1e-6; return o[:-1]


class Model:
    def __init__(s, f): s.g = Gltf(f); s.d = s.g.d; s.N = s.d['nodes']; s.ix = {n['name']: i for i, n in enumerate(s.N)}; assert 'GEAR_MAIN_L_SLIDE' not in s.ix, f + ' has the moving struts already'
    def node(s, name, parent, at):
        s.N.append({'name': name, 'translation': [float(x) for x in at], 'extensions': {'ASOBO_unique_id': {'id': name}}}); s.ix[name] = len(s.N) - 1; s.N[parent].setdefault('children', []).append(s.ix[name]); return s.ix[name]
    def move(s, name, parent, at):
        i = s.ix[name]
        for n in s.N:
            if i in n.get('children', []): n['children'].remove(i)
        s.N[parent].setdefault('children', []).append(i); s.N[i]['translation'] = [float(x) for x in at]
    def anim(s, name, path, val):
        V = f32(val); a = {'name': name, 'channels': [{'sampler': 0, 'target': {'node': s.ix[name], 'path': path}}], 'samplers': [{'input': s.g.add(f32((FR / 24)[:, None]), 'SCALAR', None), 'output': s.g.add(V, f'VEC{V.shape[1]}', None), 'interpolation': 'LINEAR'}]}
        i = s.d['accessors'][a['samplers'][0]['input']]; i['min'], i['max'] = [0.0], [float(f32(FR / 24).max())]; s.d['animations'].append(a)
    def edit(s, name, fn):
        """fn(lo, hi) of a joined piece (box in the node's frame) -> None: stays, or (what it goes to, map of the points or None). Returns {goes to: primitives}"""
        n = s.N[s.ix[name]]; out = {}
        if 'mesh' not in n: return out
        keep = []
        for p in s.d['meshes'][n['mesh']]['primitives']:
            A = {k: np.array(s.g.acc(v)) for k, v in p['attributes'].items()}; ty = {k: s.d['accessors'][v] for k, v in p['attributes'].items()}
            P, I = A['POSITION'].astype(float), s.g.acc(p['indices']).reshape(-1, 3).astype(int); c = comps(P, I); to = np.full(len(P), None, object)
            for q in np.unique(c):
                k = c == q; r = fn(P[k].min(0), P[k].max(0))
                if r is None: continue
                to[k] = r[0]
                if r[1] is None: continue
                o, M, to_ = r[1]; Q = P[k].copy(); Q[:, 1:] = (Q[:, 1:] - o) @ M.T + to_; A['POSITION'][k] = Q
                for a, m in (('NORMAL', np.linalg.inv(M).T), ('TANGENT', M)):
                    if a in A: v = A[a][k].astype(float); v[:, 1:3] = v[:, 1:3] @ m.T; v[:, :3] /= np.maximum(np.linalg.norm(v[:, :3], axis=1, keepdims=True), 1e-9); A[a][k] = v
            for t in dict.fromkeys(to.tolist()):
                k = to == t; j = np.cumsum(k) - 1; J = j[I[k[I[:, 0]]]].astype(np.uint32); assert len(J)
                q = {**p, 'attributes': {a: s.g.add(np.ascontiguousarray(v[k]), ty[a]['type'], 34962, bool(ty[a].get('normalized')) and v.dtype != np.float32) for a, v in A.items()}, 'indices': s.g.add(J.reshape(-1, 1), 'SCALAR', 34963)}
                (keep if t is None else out.setdefault(t, [])).append(q)
        if keep: s.d['meshes'][n['mesh']]['primitives'] = keep
        else: n.pop('mesh')
        return out
    def mesh(s, name, parent, at, prims):
        if prims: s.d['meshes'].append({'name': name, 'primitives': prims}); i = s.node(name, parent, at); s.N[i]['mesh'] = len(s.d['meshes']) - 1
    def longer(s, name, below):   # the casting of the leg: its foot, from the last taper down, goes lower
        for p in s.g.prim(name):
            V = np.array(s.g.acc(p['attributes']['POSITION'])); c = comps(V.astype(float), s.g.acc(p['indices']).reshape(-1, 3).astype(int)); n = 0
            for q in np.unique(c):
                k = c == q
                if V[k, 1].max() > 0 and V[k, 1].min() < -.6: V[k & (V[:, 1] < below), 1] -= LOWER; n += 1
            assert n == 1; p['attributes'] = {**p['attributes'], 'POSITION': s.g.add(f32(V), 'VEC3')}
    def raise_top(s, name, up):   # the piston goes on inside the leg
        if 'mesh' not in s.N[s.ix[name]]: return
        for p in s.g.prim(name): V = np.array(s.g.acc(p['attributes']['POSITION'])); V[V[:, 1] > (V[:, 1].min() + V[:, 1].max()) / 2, 1] += up; p['attributes'] = {**p['attributes'], 'POSITION': s.g.add(f32(V), 'VEC3')}


def bar(o, k0, k1, even, to=None):   # map of a bar hinged at o (which goes to `to`) whose other end goes from k0 to k1; even: the whole bar grows, else only its length
    to = o if to is None else to; a, b = np.subtract(k0, o), np.subtract(k1, to); la, lb = np.hypot(*a), np.hypot(*b); u, v = a / la, b / lb; R = lambda w: np.array([[w[0], -w[1]], [w[1], w[0]]])
    return np.array(o), R(v) @ np.diag([lb / la, lb / la if even else 1]) @ R(u).T, np.array(to)


def main(m, tag):
    G = f'GEAR_MAIN_{tag}'; leg = m.ix[G]; ax = np.array(m.N[m.ix[G + '_ROLL']]['translation'], float); y = ax[1]
    A0, B, K0, K = (y + .405, .050), (y + .012, .045), (y + .265, .175), (y + .150, .250); A = (A0[0] - LOWER, A0[1])          # torque links: collar, axle, knee before and now
    HA, HB, J0, J = (y + .380, .090), (y + .045, .090), (y + .238, .199), (y + .238, .285)        # hoses: block, brakes, joint of the black part and the sleeves
    slide = m.node(G + '_SLIDE', leg, ax); O = lambda h, base: np.array([0, h[0], h[1]]) - base; zero = np.zeros(3)
    m.move(G + '_ROLL', slide, zero)
    m.raise_top(G + '_CHROME', MAIN + .010)
    for n in ('_CHROME', '_BRAKES', '_PISTONS'): m.move(G + n, slide, -ax)
    def strut(lo, hi):
        if hi[2] > .150 and lo[1] < y - .005: return 'low', bar(B, K0, K, True)
        if hi[2] > .150 and hi[1] > y + .400: return 'up', bar(A0, K0, K, True, A)
        if hi[2] > .150 and lo[1] > y + .200: return 'up', bar(A0, K0, K, False, A)   # knee pin
        if hi[1] < y + .120: return 'slide', None
    m.longer(G + '_STRUT', y + .470); q = m.edit(G + '_STRUT', strut); up = m.node(G + '_LINK_UP', leg, O(A, zero)); low = m.node(G + '_LINK_LOW', slide, O(B, ax))
    m.mesh(G + '_AXLE', slide, -ax, q.get('slide')); m.mesh(G + '_LINK_UP_BARS', up, -O(A, zero), q.get('up')); m.mesh(G + '_LINK_LOW_BARS', low, -O(B, zero), q.get('low'))
    hu = m.node(G + '_HOSE_UP', leg, O(HA, zero)); hl = m.node(G + '_HOSE_LOW', slide, O(HB, ax))
    for n, t, h, s in (('_HOSES', 'up', hu, HA), ('_SLEEVES', 'low', hl, HB)):
        r = m.edit(G + n, lambda lo, hi: (t, bar(s, J0, J, False))).get(t)
        if r: m.d['meshes'].append({'name': G + n, 'primitives': r}); m.N[m.ix[G + n]]['mesh'] = len(m.d['meshes']) - 1
        m.move(G + n, h, -O(s, zero))
    r = m.edit(G + '_BLOCK', lambda lo, hi: ('low', bar(HB, J0, J, False)) if lo[2] > .150 else None).get('low'); m.mesh(G + '_HOSE_BANDS', hl, -O(HB, zero), r)
    m.anim(G + '_SLIDE', 'translation', [ax + [0, up_by(MAIN, RATIO[0], f), 0] for f in FR])
    for (a, b, k), (u, l) in (((A, B, K), ('_LINK_UP', '_LINK_LOW')), ((HA, HB, J), ('_HOSE_UP', '_HOSE_LOW'))):
        t = linkage(a, b, k, MAIN, RATIO[0], 1); m.anim(G + u, 'rotation', [quat(x) for x in t[:, 0]]); m.anim(G + l, 'rotation', [quat(x) for x in t[:, 1]])


def nose(m):
    G = 'GEAR_NOSE'; st = m.ix[G + '_STEER']; ax = np.array(m.N[st]['translation'], float); A, B, K = (.245, -.095), (.030, -.070), (.155, -.205); zero = np.zeros(3); O = lambda h: np.array([0, *h])
    slide = m.node(G + '_SLIDE', st, zero); m.move(G + '_ROLL', slide, zero); m.raise_top(G + '_CHROME', NOSE + .010); m.move(G + '_CHROME', slide, -ax)
    part = lambda lo, hi: None if lo[1] > .200 else ('up' if hi[1] > .250 or lo[1] > .100 else 'low' if lo[2] < -.150 else 'slide', None)
    up = m.node(G + '_LINK_UP', st, O(A)); low = m.node(G + '_LINK_LOW', slide, O(B))
    for n in ('_FORK', '_AXLE'):
        for t, r in m.edit(G + n, part).items(): m.mesh(f'{G}{n}_{t.upper()}', {'up': up, 'low': low, 'slide': slide}[t], {'up': -O(A), 'low': -O(B), 'slide': zero}[t], r)
    m.anim(G + '_SLIDE', 'translation', [[0, up_by(NOSE, RATIO[1], f), 0] for f in FR]); t = linkage(A, B, K, NOSE, RATIO[1], -1); m.anim(G + '_LINK_UP', 'rotation', [quat(x) for x in t[:, 0]]); m.anim(G + '_LINK_LOW', 'rotation', [quat(x) for x in t[:, 1]])


for f in sys.argv[1:]:
    m = Model(f); tris = lambda: sum(len(m.g.acc(p['indices'])) for n in m.N if n['name'].startswith('GEAR_') and 'mesh' in n for p in m.d['meshes'][n['mesh']]['primitives'])
    n = tris(); main(m, 'L'); main(m, 'R'); nose(m); assert tris() == n
    used = sorted({n['mesh'] for n in m.N if 'mesh' in n}); re_ = {k: i for i, k in enumerate(used)}; m.d['meshes'] = [m.d['meshes'][k] for k in used]
    for x in m.N:
        if 'mesh' in x: x['mesh'] = re_[x['mesh']]
        if x.get('children') == []: del x['children']
    m.g.save(f); print(os.path.basename(f), n // 3, 'triangles in the gear')
