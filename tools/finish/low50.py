"""Cockpit, 0.9.9: the foot wells and the glareshield after the real ones. The control stand goes on to the front bulkhead, the wells get their walls, the sloping tunnel between the pedals, ribs, rivets, ducts and cables,
and the panel gets the strip under the instruments. The strip of the glareshield folds aft at the autopilot panels, its middle plates stand higher and proud, the coaming stands out over it with a thin edge, a long thin plate lies on the coaming on each side
and its underside slopes down to the top of the instruments, seen from the seat over the warning lights. The coaming is hard plastic. The gust lock moves a little and springs back when it cannot be set. python low50.py <in> <out> <texture folder>; the chain keeps what it starts from in src/pre50"""
import re, sys, numpy as np
from gl import Gltf
F, O, TX = sys.argv[1:4] if len(sys.argv) > 3 else ['pkg/EMB120ER_INTERIOR'] * 2 + ['texture']
g = Gltf(F); d = g.d; N = d['nodes']; ix = {n['name']: i for i, n in enumerate(N)}; MT = [m['name'] for m in d['materials']]; A = np.array; f32 = lambda a: np.ascontiguousarray(a, np.float32); assert 'CK_FOOTWELL' not in ix, 'already done'
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12); lin = lambda c: np.where(A(c) / 255 <= .04045, A(c) / 255 / 12.92, ((A(c) / 255 + .055) / 1.055) ** 2.4); st = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
FINE = {'plast': (MT.index('EMB120_CkPlasticFine'), .10), 'steel': (MT.index('EMB120_CkSteelFine'), .14), 'paint': (MT.index('EMB120_CkPaintFine'), .25), 'glare': (MT.index('EMB120_CkGlare'), .24)}
GREY, SHADE, PRIMER, BLACK = (86, 97, 106), (66, 75, 83), (44, 56, 47), (13, 13, 14)

# ================================================================ glareshield
TAN = np.tan(np.radians(9)); TAP = np.tan(np.radians(7)); XB, XE = .430, .585   # the fold, and where the ends that go down begin
def lift(x): s = np.where(x > 0, x, -x * .285 / .280); return .0025 * st(-s, -.297, -.288) + .0145 * st(-s, -.238, -.212)   # the plates in the middle are taller
def proud(x): s = np.where(x > 0, x, -x * .285 / .280); return .0010 * (s < .2925) + .0018 * (s < .2445)
RISE, HOOD = .015, .055   # the strip stands this much higher, under a thinner coaming; how far the coaming goes on aft over the strip
low_ = lambda a: np.interp(a, [.585, .70, .78, .82], [.520, .468, .435, .419]); nose_ = lambda a: np.interp(a, [.585, .70, .78, .82], [5.398, 5.362, 5.340, 5.343])   # underside and nose of the coaming
def D(P, hood=False, no=None):   # how far a point of the glareshield moves
    P = np.atleast_2d(P); a = np.abs(P[:, 0]); o = np.zeros_like(P); w = 1 - st(P[:, 2], 5.50, 5.80) if hood else 1.
    o[:, 2] -= TAN * np.clip(a - XB, 0, XE - XB) * w
    o[:, 1] += RISE * ((1 - np.clip((P[:, 1] - low_(a)) / .034, 0, 1)) * (P[:, 2] < nose_(a) + .036) if hood else 1)
    if no is not None: o[:, 1] *= 1 - st(no[:, 1], 0, .7) * st(a, .560, .590)   # the ends fall away on top: only what faces down goes up
    if hood: o[:, 1] += lift(P[:, 0]) * st(P[:, 1], .5139, .5146) * (1 - st(P[:, 2], 5.46, 5.80))
    return o


def bent(P, no, hood):   # normals of the moved surface
    a = np.abs(P[:, 0]); w = (1 - st(P[:, 2], 5.50, 5.80)) if hood else 1.; n = no.copy(); n[:, 0] += TAN * np.sign(P[:, 0]) * ((a > XB) & (a < XE)) * w * no[:, 2]
    if hood: e = 1e-4; n[:, 0] -= (lift(P[:, 0] + e) - lift(P[:, 0] - e)) / (2 * e) * st(P[:, 1], .5139, .5146) * no[:, 1]
    return unit(n)


def split(at, I, cuts, x=0):   # cuts the triangles where the strip folds or steps; at = attributes by name
    at = {k: list(v) for k, v in at.items()}; T = [tuple(t) for t in I]
    for c in cuts:
        new, memo = [], {}
        def mid(i, j):
            k = (min(i, j), max(i, j))
            if k not in memo: p, q = at['POSITION'][k[0]], at['POSITION'][k[1]]; f = (c - p[x]) / (q[x] - p[x]); [v.append(v[k[0]] + (v[k[1]] - v[k[0]]) * f) for v in at.values()]; memo[k] = len(at['POSITION']) - 1
            return memo[k]
        for t in T:
            s = [0 if abs(at['POSITION'][i][x] - c) < 1e-6 else np.sign(at['POSITION'][i][x] - c) for i in t]
            if min(s) >= 0 or max(s) <= 0: new.append(t); continue
            if 0 in s: k = s.index(0); i, a, b = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; m = mid(a, b); new += [(i, a, m), (i, m, b)]; continue
            k = next(k for k in range(3) if s[k] != s[(k + 1) % 3] and s[k] != s[(k + 2) % 3]); i, a, b = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; m, n = mid(i, a), mid(i, b); new += [(i, m, n), (m, a, b), (m, b, n)]
        T = new
    return {k: A(v) for k, v in at.items()}, A(T)


def comps(P, I):
    _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); T = w[I]; p = np.arange(w.max() + 1)
    while True:
        m = p[T].min(1); q = p.copy(); [np.minimum.at(q, T[:, k], m) for k in range(3)]; q = q[q]
        if (q == p).all(): return p[w]
        p = q


CUT = [s * x for x in (.207, .2125, .218, .2235, .229, .2345, .240, .2445, .288, .2925, .297, XB, XE) for s in (1, -1)]
for nm in ('CK_GLARESHIELD', 'CK_GLARESHIELD_EMIS'):
    for p in list(d['meshes'][N[ix[nm]]['mesh']]['primitives']):
        at = {k: g.acc(v).astype(float) for k, v in p['attributes'].items()}; I = g.acc(p['indices']).reshape(-1, 3).astype(int); m = MT[p['material']]
        if not len(I): continue
        if m == 'EMB120_CkGlare':   # the flat tray under the strip goes; a deep dark gap comes in its place
            P = at['POSITION'][:, :3]; c = comps(P, I); u = [r for r in np.unique(c[I[:, 0]]) if (lambda lo, hi: hi[2] > 5.56 and hi[1] < .447 and lo[1] < .34)(P[c == r].min(0), P[c == r].max(0))]; assert len(u) == 1, u
            Q = P[c == u[0]]; Q = Q[np.unique(Q.round(6), axis=0, return_index=True)[1]]; I = I[c[I[:, 0]] != u[0]]; bk, fr = Q[Q[:, 2] > np.interp(np.abs(Q[:, 0]), [0, .585, .80], [5.50, 5.50, 5.46])], None
            fr = Q[~(Q[:, None] == bk[None]).all(2).any(1)]; TRAY = [q[np.argsort(q[:, 0])] for q in (fr, bk)]; print('tray', [q.shape for q in TRAY], [q[0].round(3) for q in TRAY])
        at, I = split(at, I, CUT); at, I = split({k: A(v) for k, v in at.items()}, I, [.5139, .5146], 1); P = at['POSITION'][:, :3]; no = at['NORMAL'][:, :3]; hood = True; plate = P[:, 2] < 5.452
        c = P[I].mean(1); wall = (np.abs(P[I][:, :, 2] - c[:, 2:]).max(1) < 1) & (c[:, 1] < .5225) & (m != 'EMB120_CkGlare'); out = proud(c[:, 0]) * wall   # plates that stand proud: their points are their own
        at = {k: v[I].reshape(-1, v.shape[1]) for k, v in at.items()}; I = np.arange(len(I) * 3).reshape(-1, 3); P = at['POSITION'][:, :3]; no = bent(P, at['NORMAL'][:, :3], hood); P = P + D(P, hood, at['NORMAL'][:, :3] if m == 'EMB120_CkGlare' else None); P[:, 2] -= np.repeat(out, 3)
        if m == 'EMB120_CkGlare': p['material'] = FINE['plast'][0]; at['TEXCOORD_0'] = at['TEXCOORD_0'] * FINE['glare'][1] / FINE['plast'][1]; at['COLOR_0'] = np.tile(lin((27, 28, 30)), (len(P), 1))   # hard plastic, not leather
        key = np.concatenate([P, no] + [v for k, v in at.items() if k not in ('POSITION', 'NORMAL')], 1).round(6); _, i0, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); at['POSITION'], at['NORMAL'] = P, no
        p['attributes'] = {k: g.add(f32(v[i0]), {2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[v.shape[1]]) for k, v in at.items()}; p['indices'] = g.add(inv.ravel()[I].astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)
# what is mounted on it: every node goes with the place it stands on
par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
def world(i):
    t = np.zeros(3)
    while i is not None: t += A(N[i].get('translation', [0, 0, 0]), float); i = par.get(i)
    return t
def tree(i): return [i] + [k for c in N[i].get('children', []) for k in tree(c)]
MINE = r'(ALARM_CANCEL|LAMP_TEST_GLARE|MASTER_ACK_|SCREEN_AP$|SCREEN_AUX_(GSL|L0|L1|L8|L12)$|AP_XFR|CAT2_HIT|ATTMON|FIRE_HANDLE_|BAG_TEST|GPWS_TEST|GS_INH|LT_(MAP|CHART|FLOOD|PANEL)_[LR]|ALT_KNOB|PR_(ALARM_CANCEL|MASTER_ACK|ATTMON|BAG_TEST|GS_INH|GPWS_TEST|LAMP_TEST_GLARE|AP_XFR|CAT2)|FCP[12]_|KIT_FCP[12])'
clip = {}
for a in d['animations']:
    for c in a['channels']:
        if c['target']['path'] == 'translation': clip.setdefault(c['target']['node'], []).append((a, c))
roots = [i for i in d['scenes'][0]['nodes'] if re.match(MINE, N[i]['name'])]; moved = 0; todo = [k for r in roots for k in tree(r)]; W0 = {i: world(i) for i in todo}
def go(P, nm=''): e = D(P); e[:, 2] -= proud(P[:, 0]) * (P[:, 1] < .5225) + TAP * np.clip(np.abs(P[:, 0]) - .438, 0, .15) * bool(re.match('SCREEN_AP$|FCP|KIT_FCP', nm)); return e   # the autopilot panels lean aft a little more than the strip
flat = [i for i in todo if 'mesh' in N[i] and np.abs(W0[i][0]) < 1e-6 and not np.any(np.abs(N[i].get('rotation', [0, 0, 0, 1])[:3]) > 1e-6)]
for i in todo:
    o = W0[i]; far = 'mesh' in N[i] and any(np.abs(g.acc(p['attributes']['POSITION'])[:, 0] + o[0]).max() - np.abs(o[0]) > .1 for p in d['meshes'][N[i]['mesh']]['primitives']); own = np.zeros(3) if far else go(o[None], N[i]['name'])[0]; up = par.get(i)
    N[i]['_own'] = own; dt = own - (N[up]['_own'] if up in W0 else 0)
    if np.abs(dt).max() > 1e-7:
        N[i]['translation'] = [float(x) for x in A(N[i].get('translation', [0, 0, 0]), float) + dt]; moved += 1
        for a, c in clip.get(i, []): q = a['samplers'][c['sampler']] = dict(a['samplers'][c['sampler']]); q['output'] = g.add(f32(g.acc(q['output'])[:, :3].astype(float) + dt), 'VEC3', None)
    if 'mesh' in N[i] and not any(np.any(np.abs(N[k].get('rotation', [0, 0, 0, 1])[:3]) > 1e-6) for k in [i, up] if k is not None):
        for p in d['meshes'][N[i]['mesh']]['primitives']:
            P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); e = go(P + o, N[i]['name']) - own
            if np.abs(e).max() > 1e-6:
                p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(P + e), 'VEC3'))
                if 'NORMAL' in p['attributes']: p['attributes']['NORMAL'] = g.add(f32(bent(P + o, g.acc(p['attributes']['NORMAL'])[:, :3].astype(float), False)), 'VEC3')
for i in todo: N[i].pop('_own')
k_ = 0   # the altitude preselector's window is part of the sheet with the small screens
for p in d['meshes'][N[ix['SCREEN_AUX']]['mesh']]['primitives']:
    o = world(ix['SCREEN_AUX']); P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float); W = P + o; k = (W[:, 2] < 5.45) & (W[:, 1] > .45) & (W[:, 1] < .53); k_ += k.sum(); P[k] += go(W[k]) if k.any() else 0; p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(P), 'VEC3'))
assert k_ == 6, k_
print('on the glareshield', len(roots), 'nodes, moved', moved)

# ================================================================ solids
OUT = {}
def put(V, I, kind, rgb, hard=True, where='CK_FOOTWELL', ref=None):   # V points, I triangles; colour in the points
    V = A(V, float); I = A(I, int); T = V[I]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); k = np.linalg.norm(n, axis=1) > 1e-12; I, T, n = I[k], T[k], n[k]
    if ref is None and np.einsum('ij,ij->i', T[:, 0] - V.mean(0), n).sum() < 0 or ref is not None and (n @ A(ref, float)).sum() < 0: I = I[:, ::-1]; T = V[I]; n = -n
    if hard: P = T.reshape(-1, 3); no = np.repeat(unit(n), 3, 0); I = np.arange(len(P)).reshape(-1, 3)
    else:
        P = V; _, w = np.unique(P.round(6), axis=0, return_inverse=True); w = w.ravel(); s = np.zeros((w.max() + 1, 3)); [np.add.at(s, w[I[:, k]], n) for k in range(3)]; no = unit(s)[w]
    r = np.arange(len(P)); ax = np.abs(no).argmax(1); uv = np.c_[P[r, np.where(ax == 0, 2, 0)], -P[r, np.where(ax == 1, 2, 1)]] / FINE[kind][1]; OUT.setdefault((where, kind), []).append((P, no, uv, np.tile(lin(rgb), (len(P), 1)) * (1 if np.ndim(rgb) == 1 else 1), I))
def fan(n): return [(0, i, i + 1) for i in range(1, n - 1)]
def slab(poly, a0, a1, axis, kind='paint', rgb=GREY, b=0.):   # convex outline drawn along an axis; axis x: outline is (z, y); z: (x, y); y: (x, z). b = bevel of the edge at a1
    P = A(poly, float); n = len(P); c = P.mean(0); f = {'x': lambda q, a: np.c_[np.full(len(q), a), q[:, 1], q[:, 0]], 'z': lambda q, a: np.c_[q, np.full(len(q), a)], 'y': lambda q, a: np.c_[q[:, 0], np.full(len(q), a), q[:, 1]]}[axis]
    R = [f(P, a0), f(P, a1)]
    if b: s = np.sign(a1 - a0); e = P - unit(P - c) * b * 1.3; R = [f(P, a0), f(P, a1 - s * b), f(e, a1)]
    V = np.concatenate(R); m = len(R); I = [t for j in range(m - 1) for i in range(n) for k in [(i + 1) % n] for t in ((j * n + i, j * n + k, (j + 1) * n + k), (j * n + i, (j + 1) * n + k, (j + 1) * n + i))]
    I += [(i, k, l) for i, k, l in fan(n)][::-1] + [((m - 1) * n + i, (m - 1) * n + l, (m - 1) * n + k) for i, k, l in fan(n)]
    I = A(I); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); bad = np.einsum('ij,ij->i', T.mean(1) - V.mean(0), no) < 0; I[bad] = I[bad][:, ::-1]; put(V, I, kind, rgb)
def tube(path, r, kind='plast', rgb=BLACK, seg=12, rib=0.):   # hose or bundle along a path (smoothed)
    q = A(path, float)
    for _ in range(3): q = np.concatenate([q[:1]] + [A([.75 * a + .25 * b, .25 * a + .75 * b]) for a, b in zip(q, q[1:])] + [q[-1:]])
    if rib: s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, s[-1], max(8, int(s[-1] / .0045))); q = np.stack([np.interp(t, s, q[:, k]) for k in range(3)], 1)
    t = unit(np.gradient(q, axis=0)); u = unit(np.cross(t, [.13, .22, .96])); v = np.cross(t, u); th = np.arange(seg) * 2 * np.pi / seg; rr = r * (1 + rib * (np.arange(len(q)) % 2)); V = (q[:, None] + rr[:, None, None] * (np.cos(th)[None, :, None] * u[:, None] + np.sin(th)[None, :, None] * v[:, None])).reshape(-1, 3)
    I = A([t_ for j in range(len(q) - 1) for i in range(seg) for k in [(i + 1) % seg] for t_ in ((j * seg + i, j * seg + k, (j + 1) * seg + k), (j * seg + i, (j + 1) * seg + k, (j + 1) * seg + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); cen = q[I[:, 0] // seg]
    if np.einsum('ij,ij->i', T[:, 0] - cen, no).sum() < 0: I = I[:, ::-1]
    OUT.setdefault(('CK_FOOTWELL', kind), []).append(smoothed(V, I, kind, rgb))
def smoothed(V, I, kind, rgb):
    T = V[I]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); s = np.zeros_like(V); [np.add.at(s, I[:, k], n) for k in range(3)]; no = unit(s); r = np.arange(len(V)); ax = np.abs(no).argmax(1); return V, no, np.c_[V[r, np.where(ax == 0, 2, 0)], -V[r, np.where(ax == 1, 2, 1)]] / FINE[kind][1], np.tile(lin(rgb), (len(V), 1)), I
def rivets(o, n, rgb=GREY, r=.0034):   # heads on a surface with normal n
    n = unit(A(n, float)); u = unit(np.cross(n, [.31, .77, .55])); v = np.cross(n, u); th = np.arange(8) * np.pi / 4
    for p in o:
        V = np.concatenate([A(p) + n * h + k * r * (np.cos(th)[:, None] * u + np.sin(th)[:, None] * v) for k, h in ((1, -.0002), (.8, .0010))] + [(A(p) + n * .0014)[None]]); I = A([t for i in range(8) for k in [(i + 1) % 8] for t in ((i, k, 8 + k), (i, 8 + k, 8 + i), (8 + i, 8 + k, 16))])
        T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = I[:, ::-1] if (no @ n).sum() < 0 else I; OUT.setdefault(('CK_FOOTWELL', 'paint'), []).append(smoothed(V, I, 'paint', rgb))
row = lambda a, b, step: [A(a) + (A(b) - A(a)) * t for t in np.linspace(0, 1, max(2, int(round(np.linalg.norm(A(b) - A(a)) / step)) + 1))]

# ================================================================ foot wells
ZB, FL = 5.678, -.600; BACK = lambda y: 5.526 + (y - .246) * .20791 / .97815   # front face of the bulkhead, floor, face of the main panel
for s in (1, -1):
    # control stand: closed behind, and its narrower body goes on to the bulkhead between the inner pedals
    slab([(5.470, FL), (5.470, .052), (5.476, .058), (5.476, FL)], s * .100, s * .1832, 'x'); slab([(5.4765, FL), (5.4765, .050), (5.690, .050), (5.690, FL)], 0, s * .121, 'x'); slab([(5.476, -.262), (5.476, -.240), (5.690, -.240), (5.690, -.262)], s * .10, s * .1232, 'x', b=.0008)
    rivets(row((s * .1232, -.251, 5.50), (s * .1232, -.251, 5.665), .030), (s, 0, 0)); rivets(row((s * .121, -.04, 5.655), (s * .121, -.585, 5.655), .045), (s, 0, 0)); rivets(row((s * .121, -.04, 5.50), (s * .121, -.585, 5.50), .045), (s, 0, 0))
    # bulkhead: painted sheet below, primer above, hat stiffeners, seam
    slab([(s * .115, FL), (s * .115, -.150), (s * .775, -.150), (s * .775, FL)], 5.690, ZB, 'z', rgb=SHADE); slab([(s * .115, -.152), (s * .115, .34), (s * .775, .34), (s * .775, -.152)], 5.690, ZB + .002, 'z', rgb=PRIMER); slab([(s * .115, -.166), (s * .115, -.138), (s * .775, -.138), (s * .775, -.166)], 5.690, ZB - .003, 'z', rgb=SHADE, b=.001)
    rivets(row((s * .14, -.152, ZB - .003), (s * .755, -.152, ZB - .003), .037), (0, 0, -1), SHADE)
    for x in (.165, .245, .545, .632, .715):
        c = SHADE; slab([(s * (x - .016), FL), (s * (x - .016), -.166), (s * (x + .016), -.166), (s * (x + .016), FL)], 5.690, ZB - .0012, 'z', rgb=c); slab([(s * (x - .008), FL), (s * (x - .008), -.166), (s * (x + .008), -.166), (s * (x + .008), FL)], 5.690, ZB - .016, 'z', rgb=c, b=.003)
        for e in (-.0122, .0122): rivets(row((s * (x + e), -.185, ZB - .0012), (s * (x + e), -.585, ZB - .0012), .050), (0, 0, -1), c, .0028)
        slab([(s * (x - .008), -.138), (s * (x - .008), .34), (s * (x + .008), .34), (s * (x + .008), -.138)], 5.690, ZB - .014, 'z', rgb=PRIMER, b=.003)
    slab([(s * .115, FL), (s * .115, FL + .022), (s * .775, FL + .022), (s * .775, FL)], 5.690, ZB - .006, 'z', rgb=SHADE, b=.002); slab([(s * .115, ZB + .01), (s * .115, ZB - .030), (s * .775, ZB - .030), (s * .775, ZB + .01)], FL - .002, FL + .0016, 'y', rgb=SHADE)
    rivets(row((s * .14, FL + .0016, ZB - .021), (s * .75, FL + .0016, ZB - .021), .045), (0, 1, 0), SHADE)
    # housing between the pedals: painted sides, over them a sheet of bare metal bent down to the floor, painted sheet from there up behind the instruments
    x0, x1 = .301, .487; th = np.radians(np.linspace(80, 0, 9)); arc = [(5.507 - .052 * np.sin(a), -.224 + .052 * np.cos(a)) for a in th[::-1]]; body = [(5.690, -.045), (5.628, -.139)] + arc + [(5.449, -.42), (5.446, FL)]
    side = [(5.690, FL)] + body[:1] + [(z + .002, y - .002) for z, y in body[1:]]   # drawn in convex parts
    for a, b in zip(body, body[1:]): slab([(a[0] + .0016, a[1] - .0016), (b[0] + .0016, b[1] - .0016 if b[1] > FL else FL), (5.690, FL)], s * x0, s * x1, 'x', rgb=SHADE)
    slab([(5.690, -.045), (5.626, -.142), (5.626, -.147), (5.690, -.050)], s * (x0 - .002), s * (x1 + .002), 'x', rgb=GREY)
    met = A([(5.640, -.1335)] + arc + [(5.449, -.42), (5.446, FL + .002)]); q = np.concatenate([A([a + (b - a) * t for t in np.linspace(0, 1, max(1, int(np.linalg.norm(b - a) / .03)), endpoint=False)]) for a, b in zip(met, met[1:])] + [met[-1:]]); t = unit(np.gradient(q, axis=0)); nn = np.c_[t[:, 1], -t[:, 0]]; nn = nn * np.where(nn @ A([-1., .6]) > 0, 1, -1)[:, None]
    lip = [(x0 - .0045, -.016), (x0 - .0045, -.004), (x0 - .0035, -.0012), (x0 - .001, 0)]; sec = lip + [(x, 0) for x in np.linspace(x0 + .01, x1 - .01, 5)] + [(x0 + x1 - x, k) for x, k in lip[::-1]]
    V = A([[s * x, y + n[1] * k, z + n[0] * k] for (z, y), n in zip(q, nn) for x, k in sec]); m = len(sec); I = A([t_ for j in range(len(q) - 1) for i in range(m - 1) for t_ in ((j * m + i, j * m + i + 1, (j + 1) * m + i + 1), (j * m + i, (j + 1) * m + i + 1, (j + 1) * m + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = I[:, ::-1] if no[:, 2].sum() > 0 else I
    e = smoothed(V, I, 'paint', (158, 153, 146)); OUT.setdefault(('CK_FOOTWELL', 'paint'), []).append(e)
    for k in (2, 7, 13, 18, 24, 29):   # screws along both edges
        if k < len(q): rivets([(s * x, q[k][1] + nn[k][1] * .0003, q[k][0] + nn[k][0] * .0003) for x in (x0 + .012, x1 - .012)], (0, nn[k][1], nn[k][0]), (120, 118, 112), .0036)
    rivets(row((s * (x0 - .0002), -.18, 5.60), (s * (x0 - .0002), -.57, 5.60), .05), (-s, 0, 0), SHADE)
    # outer wall, from the end of the console to the bulkhead
    slab([(5.485, FL), (5.485, .06), (5.545, .34), (5.690, .34), (5.690, FL)], s * .795, s * .7510, 'x', rgb=SHADE); slab([(5.480, FL), (5.480, .05), (5.506, .05), (5.506, FL)], s * .795, s * .7480, 'x', rgb=SHADE, b=.001); rivets(row((s * .7480, .03, 5.493), (s * .7480, -.585, 5.493), .045), (-s, 0, 0), SHADE)
    # behind the instruments: dark shelf, bundles of cable and the duct of the foot air
    slab([(5.500, .092), (5.500, .096), (5.690, .205), (5.690, .201)], s * .186, s * .75, 'x', 'plast', BLACK)
    tube([(s * .377, -.014, 5.52), (s * .377, .00, 5.58), (s * .372, .05, 5.64), (s * .37, .08, 5.70)], .0185, 'plast', (24, 24, 25), 14, .10)
    tube([(s * .14, .085, 5.60), (s * .32, .060, 5.60), (s * .52, .062, 5.61), (s * .66, .045, 5.61), (s * .728, -.05, 5.63), (s * .735, -.30, 5.655), (s * .735, FL, 5.655)], .0085); tube([(s * .14, .070, 5.62), (s * .36, .048, 5.62), (s * .55, .046, 5.63), (s * .69, .02, 5.63), (s * .712, -.08, 5.645), (s * .714, -.34, 5.660), (s * .714, FL, 5.660)], .0060, rgb=(150, 146, 132))
    for y in (-.12, -.27, -.42): slab([(s * .700, y - .006), (s * .700, y + .006), (s * .748, y + .006), (s * .748, y - .006)], 5.690, 5.640, 'z', 'steel', (120, 124, 128), b=.002)
    # crank of the pedals: shaft from its housing to the bulkhead
    tube([(s * .4315, -.014, 5.52), (s * .4315, -.014, 5.69)], .0075, 'steel', (150, 154, 158), 12)
# the well is deeper than it was drawn: from 5.585 on everything goes forward by DEEP, what lies between is drawn out
DEEP = .280; far_ = lambda z: z + DEEP * np.clip((z - 5.555) / .030, 0, 1)
for (w, kind), L in OUT.items():
    for i, (P, no, uv, c, I) in enumerate(L):
        P = A(P, float).copy(); P[:, 2] = far_(P[:, 2]) if np.ptp(P[:, 2]) > .012 else P[:, 2] + far_(P[:, 2].mean()) - P[:, 2].mean()   # small parts keep their shape
        r = np.arange(len(P)); ax = np.abs(no).argmax(1); L[i] = (P, no, np.c_[P[r, np.where(ax == 0, 2, 0)], -P[r, np.where(ax == 1, 2, 1)]] / FINE[kind][1], c, I)
ZB += DEEP; ZF = ZB - .013
k_ = 0
for p in d['meshes'][N[ix['CK_MAIN_PANEL']]['mesh']]['primitives']:   # the black plate that closed the well goes behind it
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float).copy(); k = P[:, 2] > 5.65; k_ += k.sum()
    if k.any(): P[k, 2] += DEEP + .005; p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(P), 'VEC3'))
print('plate behind the well', k_)
# strip under the instruments, with its edge turned back
YB, YL = .0675, .0405; zf = lambda y: BACK(y) - .0004
for a, b in ((.184, .772), (-.772, -.184)):
    e = [(zf(YB), YB), (zf(YL + .003), YL + .003), (zf(YL) + .0022, YL), (zf(YL) + .020, YL), (zf(YL) + .020, YL + .0015), (zf(YL) + .0034, YL + .0025), (zf(YB) + .0018, YB)]; n = len(e); V = A([(x, y, z) for x in (a, b) for z, y in e]); I = A([t for i in range(n - 1) for t in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = I[:, ::-1] if no[0][2] > 0 else I
    T = V[I]; no = np.repeat(unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])), 3, 0); P = T.reshape(-1, 3); r_ = np.arange(len(P)); ax = np.abs(no).argmax(1); OUT.setdefault(('CK_FOOTWELL', 'paint'), []).append((P, no, np.c_[P[r_, np.where(ax == 0, 2, 0)], -P[r_, np.where(ax == 1, 2, 1)]] / .25, np.tile(lin(GREY), (len(P), 1)), np.arange(len(P)).reshape(-1, 3)))
    rivets([(x, .054, zf(.054)) for x in np.linspace(a + .02, b - .02, 9)], (0, .208, -.978), (120, 128, 134), .0030)

# ================================================================ underside of the strip, and the plates on the coaming
f0, b0 = TRAY; n = min(len(f0), len(b0)); assert len(f0) == len(b0), (len(f0), len(b0)); f1 = f0 + D(f0, True); up = np.tile([0, 1., 0], (n, 1)); zz = 0 * f0[:, 0]
def sheet(R, rgb):
    V = np.concatenate(R); I = A([t for j in range(len(R) - 1) for i in range(n - 1) for t in ((j * n + i, j * n + i + 1, (j + 1) * n + i + 1), (j * n + i, (j + 1) * n + i + 1, (j + 1) * n + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = I[:, ::-1] if no[:, 1].sum() > 0 else I
    OUT.setdefault(('CK_FOOTWELL', 'plast'), []).append(smoothed(V, I, 'plast', rgb))
off = lambda y, z: f1 + np.c_[zz, zz + y, zz + z]
yb = np.minimum(.4085, b0[:, 1] - .002); yc = np.maximum(f1[:, 1] - .034, yb + .010); zc = f1[:, 2] + .062; sheet([off(0, 0), off(.0050, .003), off(.0050, .011)], (12, 12, 13))   # reveal behind the lip
flat_ = lambda y0, z0, y1, z1, k: [np.c_[f1[:, 0], y0 + (y1 - y0) * t, z0 + (z1 - z0) * t] for t in np.linspace(0, 1, k)]
sheet(flat_(f1[:, 1] + .001, f1[:, 2] + .011, yc, zc, 4), (38, 41, 46)); sheet(flat_(yc, zc, yb, 5.526 + (yb - .246) * .2125 + .012, 4), (32, 35, 39))   # slopes enough to be seen from the seat, over the warning lights
gp = d['meshes'][N[ix['CK_GLARESHIELD']]['mesh']]['primitives']; gp = max((p for p in gp if len(g.acc(p['indices']))), key=lambda p: g.acc(p['attributes']['POSITION'])[:, 2].max()); GP = g.acc(gp['attributes']['POSITION'])[:, :3].astype(float); GI = g.acc(gp['indices']).reshape(-1, 3).astype(int); GT = GP[GI]
def top(x, z):   # height of the coaming under a point
    p = A([x, z]); a_, b_, c_ = (GT[:, k][:, [0, 2]] for k in range(3)); v0, v1, v2 = b_ - a_, c_ - a_, p - a_; de = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]; ok = np.abs(de) > 1e-12; u = np.where(ok, (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / np.where(ok, de, 1), -1); w = np.where(ok, (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / np.where(ok, de, 1), -1); k = ok & (u > -1e-6) & (w > -1e-6) & (u + w < 1 + 1e-6); y = GT[k, 0, 1] + u[k] * (GT[k, 1, 1] - GT[k, 0, 1]) + w[k] * (GT[k, 2, 1] - GT[k, 0, 1]); return y.max() if len(y) else np.nan
# the coaming goes on aft over the strip as a plate with a thin round edge, dark underneath
X = np.linspace(-.838, .838, 337); a = np.abs(X); fold = D(np.c_[X, 0 * X + .3, 0 * X + 5.42])[:, 2]; Z0 = nose_(a) + fold; deep = .70 + .52 * st(a, .212, .238) - .22 * st(a, .32, .42); reach = HOOD * (1 - .5 * st(a, .78, .84)); blur = lambda v: np.convolve(np.pad(v, 3, 'edge'), [.05, .12, .20, .26, .20, .12, .05], 'valid')
low = low_(a) + RISE + lift(X); H0 = A([np.nanmax([top(x, z) for z in z0 + A([.012, .02, .027, .034, .04])] + [-9.]) for x, z0 in zip(X, Z0)]); H0 = blur(np.maximum(H0, low + .0009 + .0156 * deep) + .0012); low = blur(low); root = A([np.nanmax([top(x, z0 + .11), 0]) for x, z0 in zip(X, Z0)]); root = blur(np.where((root > .3) & (root < H0), root, H0 - .040)); assert (H0 > .4).all()   # past the coaming's own end it just goes down
SEC = [(.110, root - .002), (.085, root + (H0 - root) * .42), (.060, root + (H0 - root) * .84), (.040, H0), (.0, H0)] + [(-reach + .012, H0 - .0002), (-reach + .005, H0 - .0014), (-reach + .0012, H0 - .0044 * deep), (-reach, H0 - .0082 * deep), (-reach + .0012, H0 - .0118 * deep), (-reach + .005, H0 - .0146 * deep), (-reach + .012, H0 - .0156 * deep), (0 * X - .002, (H0 - .0156 * deep + low) / 2), (0 * X + .034, low + .0004)]
V = np.stack([np.c_[X, y, Z0 + z] for z, y in SEC], 1); m = len(SEC); V = V.reshape(-1, 3); I = A([t for j in range(len(X) - 1) for i in range(m - 1) for t in ((j * m + i, j * m + i + 1, (j + 1) * m + i + 1), (j * m + i, (j + 1) * m + i + 1, (j + 1) * m + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = I[:, ::-1] if no[(I < m * 200).all(1) & (I % m < 4).all(1)][:, 1].sum() < 0 else I
OUT.setdefault(('CK_FOOTWELL', 'plast'), []).append(smoothed(V, I, 'plast', (27, 28, 30))); GT = np.concatenate([GT, V[I]])
for e in (0, len(X) - 1): q = V[e * m:e * m + m]; put(np.r_[q, q.mean(0)[None]], [(i, (i + 1) % m, m) for i in range(m)], 'plast', (27, 28, 30), ref=(np.sign(X[e]), 0, 0))
for s in (1, -1):
    X = np.r_[.232, .236, .244, np.linspace(.26, .485, 12), .501, .509, .513]; rows = []
    for x in X:
        e = min(1, min(x - .232, .513 - x) / .012); e = np.sin(e * np.pi / 2) if e < 1 else 1; z0 = 5.3965 - HOOD + D(A([[s * x, .55, 5.40]]))[0, 2]; Z = z0 + A([.0105, .0080, .0070, .0085, .0130, .0220, .050, .080, .092, .097]); H = A([-.004, .0010, .0040, .0062, .0076, .0080, .0080, .0074, .0050, -.004]); base = A([top(s * x, z) for z in Z]); base = np.where(np.isnan(base), np.nanmax(base[:6]) - .003, base); base[:4] = base[4]; rows.append([(s * x, b_ + (h_ if h_ < 0 else h_ * e), z) for b_, h_, z in zip(base, H, Z)])
    V = A(rows).reshape(-1, 3); m = len(rows[0]); I = A([t for j in range(len(X) - 1) for i in range(m - 1) for t in ((j * m + i, j * m + i + 1, (j + 1) * m + i + 1), (j * m + i, (j + 1) * m + i + 1, (j + 1) * m + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = I[:, ::-1] if no[:, 1].sum() < 0 else I
    q = smoothed(V, I, 'plast', (31, 32, 35)); ends = (np.abs(V[:, 0]) < .245) | (np.abs(V[:, 0]) > .500); q[3][ends] = lin((16, 16, 17)); OUT.setdefault(('CK_FOOTWELL', 'plast'), []).append(q)

for s in (1, -1):   # body of the autopilot panel, between it and the strip
    zs = lambda x: 5.4245 - TAN * (x - XB); zp = lambda x: 5.4205 - TAN * (x - XB) - TAP * (x - .438); slab([(s * .4405, zs(.4405) + .004), (s * .4405, zp(.4405)), (s * .5760, zp(.5760)), (s * .5760, zs(.5760) + .004)], .4630 + RISE, .5125 + RISE, 'y', 'plast', (24, 25, 27))
# rubber floor with round studs, a small sheet of its own that repeats
T_ = 512; PIT = 64; yy, xx = np.mgrid[0:T_, 0:T_]; cx, cy = ((xx + PIT // 2 * ((yy // PIT) % 2)) % PIT) - PIT / 2 + .5, yy % PIT - PIT / 2 + .5; h = st(np.hypot(cx, cy), 22, 17); rng = np.random.default_rng(50); f = np.hypot(np.fft.fftfreq(T_)[:, None], np.fft.fftfreq(T_)[None]) * T_
def nz(a, b): x = np.fft.ifft2(np.fft.fft2(rng.normal(size=(T_, T_))) * np.where((f > a) & (f < b), 1 / np.maximum(f, 1), 0)).real; return x / x.std()
n1, n2 = nz(2, 12), nz(60, 250); c = np.clip(30 + 2.5 * n1 + 1.5 * n2 + 9 * h * np.clip(.6 + .4 * n1, 0, 1), 0, 255)[..., None] * A([1., .99, .97]); rg = np.clip(178 - 34 * h + 10 * n1 + 4 * n2, 90, 235); ao = np.clip(215 + 40 * h, 0, 255); H_ = 5 * h + .25 * n2; gx, gy = (np.roll(H_, -1, 1) - np.roll(H_, 1, 1)) / 2, (np.roll(H_, -1, 0) - np.roll(H_, 1, 0)) / 2; nm = unit(np.stack([-gx, -gy, np.ones_like(gx) * 1.6], -1))
from PIL import Image
for k, im in (('ALBD', c), ('COMP', np.stack([ao, rg, 0 * rg], -1)), ('NORM', nm * 127.5 + 127.5)): Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(f'{TX}/EMB120_MAT_{k}.PNG'); d['images'].append({'uri': f'../texture/EMB120_MAT_{k}.PNG'}); d['textures'].append({'sampler': 0, 'source': len(d['images']) - 1})
k = len(d['textures']) - 3; d['materials'].append({'name': 'EMB120_CkMat', 'pbrMetallicRoughness': {'baseColorTexture': {'index': k}, 'metallicRoughnessTexture': {'index': k + 1}, 'metallicFactor': 0., 'roughnessFactor': 1.}, 'normalTexture': {'index': k + 2}, 'occlusionTexture': {'index': k + 1}, 'doubleSided': True}); FINE['mat'] = (len(d['materials']) - 1, .205)
for s in (1, -1):
    for x0, x1, z0, z1 in ([(.1845, .748, 5.02, ZF)] if s > 0 else [(.1845, .748, 5.278, ZF), (.350, .748, 5.02, 5.278), (.1845, .211, 5.02, 5.278)]):   # on the right it leaves the well of the free fall levers open
        slab([(s * x0, z0), (s * x0, z1), (s * x1, z1), (s * x1, z0)], FL - .001, FL + .0032, 'y', 'mat', (255, 255, 255), b=.0008)
    slab([(s * .122, 5.47), (s * .122, ZF), (s * .186, ZF), (s * .186, 5.47)], FL - .001, FL + .0032, 'y', 'mat', (255, 255, 255))
def onto(where, org, fn, turn=np.eye(3)):   # what fn draws goes to another part, in that part's own axes
    n0 = {k: len(v) for k, v in OUT.items()}; fn()
    for (w, kind), L in list(OUT.items()):
        if w == 'CK_FOOTWELL':
            for e in L[n0.get((w, kind), 0):]: OUT.setdefault((where, kind), []).append(((e[0] - org) @ turn.T, e[1] @ turn.T, *e[2:]))
            del L[n0.get((w, kind), 0):]
    for k in [k for k, L in OUT.items() if not L]: del OUT[k]
def rounded(poly, r, k=7):   # outline with round corners, r for each
    P = A(poly, float); o = []
    for i, p in enumerate(P):
        a, b = unit(P[i - 1] - p), unit(P[(i + 1) % len(P)] - p); h = np.arccos(np.clip(a @ b, -1, 1)) / 2; ri = r[i] if np.ndim(r) else r; c = p + unit(a + b) * ri / np.sin(h); s0, s1 = p + a * ri / np.tan(h) - c, p + b * ri / np.tan(h) - c; w = np.arccos(np.clip(s0 @ s1 / ri ** 2, -1, 1)); o += [c + (np.sin((1 - t) * w) * s0 + np.sin(t * w) * s1) / np.sin(w) for t in np.linspace(0, 1, k)]
    return A(o)
def loft(L, kind, rgb, ends=(True, True)):   # closed loops of the same length, one after the other
    n = len(L[0]); V = np.concatenate(L); I = [t for j in range(len(L) - 1) for i in range(n) for k in [(i + 1) % n] for t in ((j * n + i, j * n + k, (j + 1) * n + k), (j * n + i, (j + 1) * n + k, (j + 1) * n + i))]
    for e, j in zip(ends, (0, len(L) - 1)):
        if e: V = np.r_[V, L[j].mean(0)[None]]; q = [(j * n + i, len(V) - 1, j * n + (i + 1) % n) for i in range(n)]; I += q if j == 0 else [t[::-1] for t in q]
    I = A(I); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = I[:, ::-1] if np.einsum('ij,ij->', T.mean(1) - V.mean(0), no) < 0 else I; OUT.setdefault(('CK_FOOTWELL', kind), []).append(smoothed(V, I, kind, rgb))
# control columns: straight under the hub of the wheel, a body with round corners and on it the elbow that carries the hub; leather boot at the foot
YK = (116, 124, 131)
for S_, s in (('L', 1), ('R', -1)):
    N[ix[f'YOKE_COLUMN_{S_}']]['translation'][0] += s * .035   # wheel and column on the middle of the seat
    n = N[ix[f'YOKE_COLUMN_{S_}_MESH']]; o = world(ix[f'YOKE_COLUMN_{S_}']); cx = world(ix[f'YOKE_WHEEL_{S_}'])[0]; cz = 5.332; gone = 0
    for p in d['meshes'][n['mesh']]['primitives']:   # the old round tube, its foot and its box stood 5 cm beside the hub
        if MT[p['material']] not in ('EMB120_CkParts', 'EMB120_CkSteelFine'): continue
        P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + o; I = g.acc(p['indices']).reshape(-1, 3).astype(int)
        if not len(I): continue
        c = comps(P, I); drum = [r for r in np.unique(c[I[:, 0]]) if MT[p['material']] == 'EMB120_CkParts' and abs(P[c == r][:, 0].min() + P[c == r][:, 0].max() - 2 * cx) < .004 and P[c == r][:, 1].min() > 0]; J = I[np.isin(c[I[:, 0]], drum)]; gone += len(I) - len(J); assert len(drum) == (MT[p['material']] == 'EMB120_CkParts')
        p['indices'] = g.add((J if len(J) else I[:1] * 0).astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963)
    print('column', S_, round(cx, 3), 'old triangles out', gone)
    def body():
        ring = lambda y, e: (lambda q: np.c_[cx + q[:, 0], np.full(len(q), y), cz + q[:, 1]])(rounded([(-.052 + e, -.054 + e), (.052 - e, -.054 + e), (.052 - e, .054 - e), (-.052 + e, .054 - e)], [.034, .034, .016, .016]))
        L = [(-.44, 0), (-.1620, 0), (-.1615, .0004), (-.1605, .0014), (-.1595, .0014), (-.1585, .0004), (-.1580, 0), (-.0500, 0), (-.0495, .0004), (-.0485, .0018), (-.0465, .0018), (-.030, .0018)]; loft([ring(y, e) for y, e in L], 'paint', YK, (False, True))
        prof = rounded([(5.2560, .000), (5.2800, -.0465), (5.3860, -.0465), (5.3860, .108), (5.2960, .1180)], [.018, .010, .013, .034, .016], 9); t = np.roll(prof, -1, 0) - np.roll(prof, 1, 0); no = unit(np.c_[t[:, 1], -t[:, 0]]); no = no if ((prof - prof.mean(0)) * no).sum() > 0 else -no; R, W = .012, .0545; a = np.linspace(0, np.pi / 2, 6); sec = [(-W + R - R * np.sin(q), R * (1 - np.cos(q))) for q in a[::-1]] + [(W - R + R * np.sin(q), R * (1 - np.cos(q))) for q in a]
        loft([(lambda q: np.c_[np.full(len(q), cx + x), q[:, 1], q[:, 0]])(prof - no * e) for x, e in sec], 'paint', YK)
        for y0, y1 in ((-.275, -.163), (-.157, -.051)): slab([(cx - s * .0405, y0), (cx - s * .0405, y1), (cx - s * .0397, y1), (cx - s * .0397, y0)], cz - .030, cz - .0483, 'z', 'plast', (34, 36, 38))   # joint of its cover, on the inboard side
        for x in (-1, 1): rivets([(cx + x * .0545, y, z) for y, z in ((-.030, 5.300), (-.030, 5.372), (.085, 5.366), (.100, 5.305))], (x, 0, 0), (150, 154, 156), .0036); rivets([(cx + x * .052, y, 5.352) for y in (-.075, -.135, -.185, -.255)], (x, 0, 0), (104, 111, 117), .0030)
    onto(n['name'], o, body)
    prof = [(1.72, -.080), (1.70, -.045), (1.64, .000), (1.54, .050), (1.40, .100), (1.27, .145), (1.17, .180), (1.11, .205), (1.095, .216), (1.115, .218), (1.115, .234), (1.08, .236), (1.00, .236)]; th = np.linspace(0, 2 * np.pi, 49)[:-1]; q0 = rounded([(-.052, -.054), (.052, -.054), (.052, .054), (-.052, .054)], [.034, .034, .016, .016], 13); an = np.unwrap(np.arctan2(q0[:, 1], q0[:, 0])); k = np.argsort(an % (2 * np.pi)); ra = np.interp(th, (an % (2 * np.pi))[k], np.hypot(*q0.T)[k], period=2 * np.pi); L = []
    for r_, y in prof: f_ = st(A(r_), 1.10, 1.4) * .0040; w_ = st(A(r_), 1.10, 1.5); rr = (ra * (1 - w_) + .0545 * w_) * r_ + f_ * np.sin(6 * th + 2.1 * np.sin(2 * th) + y * 22) + f_ * .5 * np.sin(11 * th - y * 40) + .0006; L.append(np.c_[cx - o[0] + rr * np.cos(th), np.full(len(th), y), cz - o[2] + rr * np.sin(th)])
    n0 = len(OUT.get(('CK_FOOTWELL', 'glare'), [])); loft(L, 'glare', (27, 24, 22), (False, False)); OUT.setdefault((n['name'], 'glare'), []).append(OUT[('CK_FOOTWELL', 'glare')].pop()); n0 or OUT.pop(('CK_FOOTWELL', 'glare'))

# rudder pedals, measured on the photographs: hung from above, their foot at the bend of the tunnel, three rows of two windows, ribbed bars at the top and the heel, leaning 24 degrees
PH, PW, LEAN, BIG, FOOT = .168, .057, np.radians(24), 1.18, (FL + .0335, 5.765); PC = (104, 111, 116); ADJ, RUD = (-.120, 0., .027), .028   # they stand on the floor, far under the instruments; the crank brings them this much to the pilot, or away; travel of the rudder
def pad():   # drawn upright: x, height, -z to the pilot
    rows = np.linspace(.020, .150, 4)
    for a, b in zip(rows, rows[1:]):
        for x0, x1 in ((-PW, 0.), (0., PW)):
            i0, i1 = x0 + (.0085 if x0 < 0 else .0045), x1 - (.0085 if x1 > 0 else .0045); hole = rounded([(i0, a + .0048), (i1, a + .0048), (i1, b - .0048), (i0, b - .0048)], .0065, 6); wide = rounded([(i0 - .0012, a + .0036), (i1 + .0012, a + .0036), (i1 + .0012, b - .0036), (i0 - .0012, b - .0036)], .0077, 6); c = A([(x0 + x1) / 2, (a + b) / 2]); q = hole - c; hw = A([(x1 - x0) / 2, (b - a) / 2]); edge = c + q / (np.abs(q) / hw).max(1)[:, None]
            for k in range(0, 24, 6): m = np.abs(edge[k:k + 6] - (c + np.sign(q[k + 2]) * hw)).sum(1).argmin(); edge[k + m] = c + np.sign(q[k + 2]) * hw
            for z, sg in ((-.0045, 1), (.0045, -1)):
                E_, W_, H_ = np.c_[edge, np.full(24, z)], np.c_[wide, np.full(24, z)], np.c_[hole, np.full(24, z + sg * .0012)]
                for u, v, ref in ((E_, W_, (0, 0, -sg)), (W_, H_, None)):
                    V = np.r_[u, v]; I = A([t for i in range(24) for k in [(i + 1) % 24] for t in ((i, k, 24 + k), (i, 24 + k, 24 + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I[no[:, 2] * -sg < 0] = I[no[:, 2] * -sg < 0][:, ::-1]; OUT.setdefault(('CK_FOOTWELL', 'paint'), []).append(smoothed(V, I, 'paint', PC))
            V = np.r_[np.c_[hole, np.full(24, -.0033)], np.c_[hole, np.full(24, .0033)]]; I = A([t for i in range(24) for k in [(i + 1) % 24] for t in ((i, k, 24 + k), (i, 24 + k, 24 + i))]); T = V[I]; no = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); bad = ((T.mean(1)[:, :2] - c) * no[:, :2]).sum(1) > 0; I[bad] = I[bad][:, ::-1]; OUT.setdefault(('CK_FOOTWELL', 'paint'), []).append(smoothed(V, I, 'paint', PC))
    for x in (-1, 1): put([(x * PW, .016, -.0045), (x * PW, .154, -.0045), (x * PW, .154, .0045), (x * PW, .016, .0045)], [(0, 1, 2), (0, 2, 3)], 'paint', PC, ref=(x, 0, 0))
    bar = lambda v0, v1, w0, w1, b=.0015: slab([(-PW, v0), (PW, v0), (PW, v1), (-PW, v1)], w0, -w1, 'z', 'paint', PC, b)
    bar(.148, PH, .006, .0065); bar(-.008, .022, .008, .0075)
    for k in range(3): bar(.1515 + .0055 * k, .1548 + .0055 * k, 0, .0088, .0009); bar(-.0045 + .0085 * k, .0005 + .0085 * k, 0, .0108, .0014)
def arms():
    for x in (-1, 1):
        X_ = sorted((x * (PW + .0022), x * (PW + .0060)), key=abs); f = lambda v: .0065 + .0105 * np.exp(-((v - .004) / .030) ** 2) + .0020 * np.sin(v * 38); V_ = np.linspace(.004, PH + .004, 15); side = lambda v: (-f(v), v)
        for a, b in zip(V_, V_[1:]): slab([side(a), side(b), (.0075, b), (.0075, a)], *(X_ if x > 0 else X_), 'x', 'paint', PC)
        foot = [(-.0045 + .0130 * np.cos(t), .004 - .0125 * np.sin(t)) for t in np.linspace(0, np.pi, 11)]; slab(foot, *X_, 'x', 'paint', PC)
        rivets([(x * (PW + .0060), -.001, -.0045)], (x, 0, 0), (150, 154, 156), .0060)
def shoes():   # what carries a pedal: a lug under each arm on a shoe that slides on the floor, and the shaft through both
    h = FOOT[0] - FL - .0032
    for x in (-1, 1):
        x0 = x * (PW + .0041) * BIG; slab([(-.016, -h + .006), (.030, -h + .006), (.012, .006), (-.006, .006)], *sorted((x0 - x * .0075, x0 - x * .0035)), 'x', 'paint', PC)
        slab([(x0 - .012, -.030), (x0 + .012, -.030), (x0 + .012, .052), (x0 - .012, .052)], -h, -h + .007, 'y', 'paint', (70, 75, 79), .0015)
    tube([(-(PW + .006) * BIG, 0, .001), (0, 0, .001), ((PW + .006) * BIG, 0, .001)], .0062, 'steel', (120, 124, 126), 14)
TURN = A([[1., 0, 0], [0, np.cos(LEAN), -np.sin(LEAN)], [0, np.sin(LEAN), np.cos(LEAN)]]) * BIG; q12 = lambda a: [float(np.sin(np.radians(a) / 2)), 0., 0., float(np.cos(np.radians(a) / 2))]
for S_, s in (('L', 1), ('R', -1)):
    for e_, x in (('L', .595 if s > 0 else -.212), ('R', .212 if s > 0 else -.595)):
        nm = f'PEDAL_{S_}_{e_}'; n = N[ix[nm]]; n['translation'] = [x, *FOOT]
        onto(f'KIT_{nm}_GRID', np.zeros(3), pad, TURN); onto(f'KIT_{nm}_ARM', np.zeros(3), arms, TURN); onto(f'KIT_{nm}_ARM', np.zeros(3), shoes)
        for k in (-1, 1): x0 = x + k * (PW + .0041) * BIG; slab([(x0 - .005, FOOT[1] + ADJ[0] - RUD - .045), (x0 + .005, FOOT[1] + ADJ[0] - RUD - .045), (x0 + .005, ZF), (x0 - .005, ZF)], FL + .002, FL + .0048, 'y', 'paint', (52, 55, 58), .001)   # its guide
        for a in d['animations']:
            for c_ in a['channels']:
                w_ = N[c_['target']['node']]['name']; q = a['samplers'][c_['sampler']]
                if w_ == nm: v = g.acc(q['output']).astype(float); v[:, 0] = x; v[:, 1] = FOOT[0]; v[:, 2] = FOOT[1] + (v[:, 2] - 5.560) * RUD / .040; q['output'] = g.add(f32(v), 'VEC3', None)
                if w_ == nm + '_TOE': t = g.acc(q['input']).ravel(); a1 = 11 / 17; v = g.acc(q['output']).astype(float); v = A([q12(np.degrees(2 * np.arcsin(r[0])) * a1) for r in v]); q['output'] = g.add(f32(v), 'VEC4', None)
    for a in d['animations']:
        for c_ in a['channels']:
            if N[c_['target']['node']]['name'] == f'PED_ADJ_{S_}' and c_['target']['path'] == 'translation': q = a['samplers'][c_['sampler']]; t = g.acc(q['input']).ravel(); q['input'] = g.add(f32([[t[0]], [(t[0] + t[-1]) / 2], [t[-1]]]), 'SCALAR', None); q['output'] = g.add(f32([[0, 0, z] for z in ADJ]), 'VEC3', None)
    N[ix[f'PED_ADJ_{S_}']]['translation'] = [0., 0., ADJ[0]]

def flush(where):
    prims = []
    for (w, kind), L in OUT.items():
        if w != where: continue
        P, no, uv, c = (np.concatenate([q[k] for q in L]) for k in range(4)); o = np.cumsum([0] + [len(q[0]) for q in L[:-1]]); I = np.concatenate([q[4] + k for q, k in zip(L, o)]); ax = np.abs(no).argmax(1); t = np.where((ax == 0)[:, None], [0., 0, 1], [1., 0, 0]); t = unit(t - no * (t * no).sum(1, keepdims=True)); b = np.where((ax == 1)[:, None], [0., 0, -1], [0., -1, 0]); sg = np.where((np.cross(no, t) * b).sum(1) < 0, -1., 1.)
        at = {'POSITION': g.add(f32(P), 'VEC3'), 'NORMAL': g.add(f32(no), 'VEC3'), 'TANGENT': g.add(f32(np.c_[t, sg]), 'VEC4'), 'TEXCOORD_0': g.add(f32(uv), 'VEC2')}
        if kind != 'mat': at['COLOR_0'] = g.add(f32(c), 'VEC3')
        prims.append({'attributes': at, 'indices': g.add(I.astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963), 'material': FINE[kind][0], 'mode': 4}); print(where, kind, len(P), 'points')
    return prims
# LOW SPEED ALARM box: 168 x 54 mm, everything on it in proportion (K), close behind the edge of the coaming, on the centre line. Black face; horn, light and the TEST button in its big light ring; grey body that goes down forward
K = 1.12; LX, LF, LW, LH = 0., 5.505, .150 * K, .048 * K; LB = max(top(LX + x, LF + z) for x in (-.07, 0, .07) for z in (0, .01)) + .004; print('alarm box: bottom', round(LB, 4))   # u: metres to the right of its middle, v: over its bottom
def lathe(u, v, prof, rgb, seg=36):   # turned part standing on the face: (radius, height over the face), from the outer foot to the middle
    u, v, prof = u * K, v * K, [(r * K, h) for r, h in prof]; th = np.arange(seg) * 2 * np.pi / seg
    for (r0, h0), (r1, h1) in zip(prof, prof[1:]):   # each band with an edge of its own
        V = np.concatenate([np.c_[LX - u - r * np.cos(th), LB + v + r * np.sin(th), np.full(seg, LF - h)] for r, h in ((r0, h0), (r1, h1))]); I = A([t for i in range(seg) for k in [(i + 1) % seg] for t in ((i, k, seg + k), (i, seg + k, seg + i))]); T = V[I]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); k = np.linalg.norm(n, axis=1) > 1e-12; I, T, n = I[k], T[k], n[k]
        c = T.mean(1) - [LX - u, LB + v, 0]; want = c[:, :2] * (h1 - h0) * 1. if h1 != h0 and r0 == r1 else None; flip = (n[:, :2] * want).sum(1) < 0 if want is not None else n[:, 2] > 0
        I[flip] = I[flip][:, ::-1]; OUT.setdefault(('CK_FOOTWELL', 'plast'), []).append(smoothed(V, I, 'plast', rgb))
def box_(u0, u1, v0, v1, h0, h1, rgb, kind='plast', b=0.): u0, u1, v0, v1 = (q * K for q in (u0, u1, v0, v1)); slab([(LX - u0, LB + v0), (LX - u1, LB + v0), (LX - u1, LB + v1), (LX - u0, LB + v1)], LF - h0, LF - h1, 'z', kind, rgb, b)
w = LW / 2 / K; box_(-w, w, 0, LH / K, -.003, 0, (17, 18, 20), b=.0006); box_(-w + .004, w - .004, -.012, .0005, -.012, -.004, (14, 14, 15))   # face; the foot, set back in the dark
slab([(LF + .003, LB), (LF + .003, LB + LH), (LF + .055, LB + LH - .001), (LF + .150, LB + LH - .019), (LF + .150, LB - .035)], LX - LW / 2, LX + LW / 2, 'x', 'paint', (104, 116, 125))
lathe(-.049, .0245, [(.0205, 0), (.0205, .0125), (.0193, .0137), (.0150, .0137), (.0134, .0120), (.0134, .0008), (0, .0008)], (40, 42, 45)); lathe(-.049, .0245, [(.0130, .0009), (.0130, .0010), (0, .0010)], (5, 5, 6))
for q in ((.0005, .0024, .0204, .0400), (.0196, .0265, .0204, .0400), (.0024, .0196, .0204, .0214), (.0024, .0196, .0386, .0400)): box_(*q, 0, .0082, (30, 31, 33))
box_(.0024, .0196, .0214, .0386, 0, .0070, (12, 12, 13)); lathe(.048, .0195, [(.0155, 0), (.0155, .0022), (.0143, .0036), (.0088, .0036), (.0078, .0026), (.0078, 0)], (196, 192, 178)); box_(.0335, .0650, .0368, .0446, 0, .0010, (150, 148, 138))
OLD = A([0, .551, 5.715]); at_ = lambda u, v, z=0.: A([LX - u * K, LB + v * K, LF + z]); shut = []
for p in d['meshes'][N[ix['CK_WINDOWS']]['mesh']]['primitives']:
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float).copy(); I = g.acc(p['indices']).reshape(-1, 3).astype(int)
    if not len(I): continue
    c = comps(P, I); ok = (np.abs(P[:, 0]) < .108) & (P[:, 1] > .495) & (P[:, 1] < .60) & (P[:, 2] > 5.69) & (P[:, 2] < 5.80); bad = np.unique(c[~ok]); k = ok & ~np.isin(c, bad)
    if not k.any(): continue
    if MT[p['material']] == 'EMB120_CkAtlas':   # the two legends go with it
        for q, u, v, sc in ((k & (P[:, 1] < .54), .003, .0046, .62), (k & (P[:, 1] > .54), .0493, .0407, .85)): assert q.sum() > 40; m_ = (P[q].min(0) + P[q].max(0)) / 2; P[q] = (P[q] - m_) * sc * K + at_(u, v, -.0003 if sc < .7 else -.0013)
        p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(P), 'VEC3')); shut.append('legends')
    else: J = I[~k[I].any(1)]; J = J if len(J) else I[:1] * 0; p['indices'] = g.add(J.astype(np.uint32).reshape(-1, 1), 'SCALAR', 34963); shut.append(int(k.sum()))
print('alarm box: old one out', shut)
for nm, c, u, v, z in (('SCREEN_AUX_L2', (-.0280, .5500, 5.7072), .0110, .0300, -.0074), ('LS_TEST_HIT', (-.0680, .5500, 5.6990), .0480, .0195, -.0160), ('PR_LS_TEST', (-.0682, .5500, 5.7150), .0480, .0195, -.0002)):
    for i in tree(ix[nm]):
        if 'mesh' not in N[i]: continue
        o = world(i); assert sum(q.get('mesh') == N[i]['mesh'] for q in N) == 1
        for p in d['meshes'][N[i]['mesh']]['primitives']: P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + o; P[:, :2] = A(c[:2]) + (P[:, :2] - c[:2]) * K; p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(P - o), 'VEC3'))
    mv = at_(u, v, z) - c; N[ix[nm]]['translation'] = [float(x) for x in A(N[ix[nm]].get('translation', [0, 0, 0]), float) + mv]
    for q in [a['samplers'][c_['sampler']] for a in d['animations'] for c_ in a['channels'] if c_['target'] == {'node': ix[nm], 'path': 'translation'}]: q['output'] = g.add(f32(g.acc(q['output']) + mv), 'VEC3', None)

for S_ in 'LR': m = d['meshes'][N[ix[f'YOKE_COLUMN_{S_}_MESH']]['mesh']]; m['primitives'] = m['primitives'] + flush(f'YOKE_COLUMN_{S_}_MESH')
for k in {w for w, _ in OUT if w.startswith('KIT_PEDAL')}: d['meshes'][N[ix[k]]['mesh']] = {'name': k, 'primitives': flush(k)}   # in place: the SDK refuses the model if meshes stay behind without a node
prims = flush('CK_FOOTWELL')
d['meshes'].append({'name': 'CK_FOOTWELL', 'primitives': prims}); N.append({'name': 'CK_FOOTWELL', 'mesh': len(d['meshes']) - 1, 'extensions': {'ASOBO_unique_id': {'id': 'CK_FOOTWELL'}}}); d['scenes'][0]['nodes'].append(len(N) - 1)

def real(p): I = g.acc(p['indices']).reshape(-1, 3); return ((I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])).any()
for m in d['meshes']: m['primitives'] = [p for p in m['primitives'] if real(p)] or m['primitives']   # parts emptied above
assert {n['mesh'] for n in N if 'mesh' in n} == set(range(len(d['meshes'])))

# ================================================================ gust lock: when it cannot be set it gives a little and goes back; idle has the margin of a real lever
X = open(F + '.xml', encoding='utf-8', newline='').read(); TM = '(E:SIMULATION TIME, second)'
def sub(a, b): global X; assert X.count(a) == 1, (X.count(a), a); X = X.replace(a, b)
sub('<ANIM_CODE>(L:EMB120_GUST_LOCK, bool) 100 *</ANIM_CODE>', f'<ANIM_CODE>(L:EMB120_GUST_LOCK, bool) if{{ 100 }} els{{ (L:EMB120_GUST_TRY, number) 0 &gt; {TM} (L:EMB120_GUST_TRY, number) - 0.3 &lt; and 14 * }}</ANIM_CODE>')
sub('(A:GENERAL ENG THROTTLE LEVER POSITION:1, percent) 1 &lt; and (A:GENERAL ENG THROTTLE LEVER POSITION:2, percent) 1 &lt; and if{ 1 (&gt;L:EMB120_GUST_LOCK, bool) 5 (&gt;L:EMB120_SND_CLK, number) }', f'(A:GENERAL ENG THROTTLE LEVER POSITION:1, percent) 4 &lt; and (A:GENERAL ENG THROTTLE LEVER POSITION:2, percent) 4 &lt; and if{{ 1 (&gt;L:EMB120_GUST_LOCK, bool) 5 (&gt;L:EMB120_SND_CLK, number) }} els{{ {TM} (&gt;L:EMB120_GUST_TRY, number) 5 (&gt;L:EMB120_SND_CLK, number) }}')
open(O + '.xml', 'w', encoding='utf-8', newline='').write(X); g.save(O)
