"""The aeroplane from the wing aft, gone over against photos of the real one (31/12/2026): tail with its true outline and nothing to see through, smooth hull, clean joints and wing tips.
Works on the finished outside models, after struts: python aft52.py <model> [<model> ...] (no extension)"""
import os, re, sys, numpy as np
import aft_tail as tail, aft_hull as hull, aft_wing as wing, aft_aero as aero
from aft_mesh import *

def level(f): return next((k for k in (1, 2, 3) if f.endswith(f'_LOD{k}')), 0)
STEPS_AT = [1, .62, .42, .22]   # share of the steps of each grid kept in the models for further away
def quat(a, t): return np.r_[np.array(a) * np.sin(t / 2), np.cos(t / 2)]

def paint(m, name, parts, parent=None, at=(0, 0, 0)):   # a livery part from grids; `at`: where its node hangs
    P, N, I, C = build(parts); UV = np.where(np.isin(C, ('port', 'star'))[:, None], fin_uv(P, C == 'port'), flat_uv(P, C == 'up', True))
    m.set(name, [m.prim(m.livery, P - np.array(at), N, I, UV, C)], parent)
    return P, N, I
def patch(at, a, b, p, k=28):   # rounded plate on a skin: middle, inner ring, outer ring
    t = np.linspace(0, 2 * np.pi, k + 1); c, s = np.cos(t), np.sin(t); u, v = a * np.sign(c) * abs(c) ** p, b * np.sign(s) * abs(s) ** p; return lambda f, off: at(u * f, v * f, off)
def dark_like(m): return next(m.prims(k)[0]['material'] for k in ('FAIRING_DARK_JOINT_L', 'FAIRING_DARK_JOINT_R') if 'mesh' in m.N[m.ix[k]])
def small(m, name, parts, mat, col=(1, 1, 1), parent=None, uv=None, at=(0, 0, 0)):   # plain parts, not of the livery
    P, N, I, _ = build(parts); UV = P[:, [0, 2]] * 2.6 if uv is None else np.tile(uv, (len(P), 1)); m.set(name, [m.prim(mat, P - np.array(at), N, I, UV, None, col, 1.)], parent)

def lamps(m, lod):
    if 'mesh' in m.N[m.ix['LENS_NAV_T']]:   # white tail light: at the end of the boom, which does not turn with the rudder
        p = m.prims('LENS_NAV_T')[0]; P = m.get(p, 'POSITION'); c = (P.min(0) + P.max(0)) / 2; m.move('LENS_NAV_T', m.parent('TRIPO_FIN')); m.N[m.ix['LENS_NAV_T']]['translation'] = (np.array(TAIL_LIGHT) - c).tolist()
    for s, t in ((1, 'L'), (-1, 'R')):   # logo light: a flush window under the tailplane
        n = f'LENS_LOGO_{t}'
        if n not in m.ix or 'mesh' not in m.N[m.ix[n]]: continue
        def at(u, v, off): x, z = 1.10 + u, -10.22 + v; return np.stack([s * x + 0 * z, tail.mid(x, z) - tail.thick(x, z, tail.LE) - off, z], -1)
        r = patch(at, .050, .080, .55, 28 if lod == 0 else 12); p = m.prims(n)[0]; uv = m.get(p, 'TEXCOORD_0')[0]; down = (0, -1, 0)
        small(m, n, [(np.stack([r(1e-4, .0016), r(1, .0016)]), 'x', 0, down)], p['material'], None, uv=uv); small(m, n.replace('LENS', 'RIM'), [(np.stack([r(1, .0018), r(1.10, .0022), r(1.24, .0002)]), 'x', 0, down)], dark_like(m), parent=m.parent('TRIPO_FIN'))
TAIL_LIGHT = (0, float(tail.axis(-11.62)), -11.622)

def tail_parts(m, lod, H):
    q = STEPS_AT[lod]; n = lambda k: max(2, round(k * q));
    paint(m, 'TRIPO_FIN', tail.fin(n, lambda z: H.top(tail.HOLE(z) + .030, np.clip(z, -8.91, -1.0)) - .004 + np.minimum(0, z + 8.91) * .22))
    # rudder 1 and, hung on it, rudder 2, which turns 75 % further [manual: 20 and 35 deg to the right, 17 and 29.4 to the left]
    y1, y2 = 1.05, 1.05; p1 = np.array([0, y1, tail.H1(y1)]); p2 = np.array([0, y2, tail.HINGE(y2)]); m.N[m.ix['RUDDER']]['translation'] = p1.tolist(); paint(m, 'RUDDER_MESH', tail.rudder1(n), at=p1)
    m.N.append({'name': 'RUDDER_2', 'translation': (p2 - p1).tolist(), 'extensions': {'ASOBO_unique_id': {'id': 'RUDDER_2'}}}); r2 = m.ix['RUDDER_2'] = len(m.N) - 1; m.N[m.ix['RUDDER']]['children'].append(r2); paint(m, 'RUDDER_2_MESH', tail.rudder(n), parent=r2, at=p2)
    A = next(a for a in m.d['animations'] if a['name'] == 'RUDDER'); S = A['samplers'][0]; assert len(np.array(m.g.acc(S['input']))) == 5
    S['output'] = m.g.add(f32([quat(unit(np.array([0, 1, -.515])), np.radians(v)) for v in (-17, -8.5, 0, 10, 20)]), 'VEC4', None); A['samplers'].append({**S, 'output': m.g.add(f32([quat(unit(np.array([0, 1, -.495])), np.radians(v)) for v in (-12.4, -6.2, 0, 7.5, 15)]), 'VEC4', None)}); A['channels'].append({'sampler': 1, 'target': {'node': r2, 'path': 'rotation'}})
    L = tail.tailplane(n)
    for s, t in ((1, 'L'), (-1, 'R')):
        paint(m, f'TRIPO_HT_{t}', [p for p in L if p[0][..., 0].sum() * s > 0]); e = m.N[m.ix[f'ELEVATOR_{t}']]; x = .2; o = np.array([s * x, float(tail.mid(x, tail.HL(x))), tail.HL(x)]); e['translation'] = o.tolist()
        paint(m, f'ELEVATOR_{t}_MESH', tail.elevator(n, s), at=o); X = 2.985; b = np.array([s * X, float(tail.mid(X, tail.HL(X))), tail.HL(X)]); a = unit(b - o) * s
        A = next(a for a in m.d['animations'] if a['name'] == f'ELEVATOR_{t}'); S = A['samplers'][0]; k = len(np.array(m.g.acc(S['input']))); S['output'] = m.g.add(f32([quat(a, np.radians(v)) for v in np.linspace(-15, 25, k)]), 'VEC4', None)   # first frame 15 deg down, last 25 deg up

def discs(at, r, h, k=6):   # flat heads of screws: at(du, dv, off) -> one point per screw
    t = np.arange(k) * 2 * np.pi / k; R = np.stack([at(r * np.cos(v), r * np.sin(v), h) for v in t], 1); n = len(R); I = np.array([[0, i, i + 1] for i in range(1, k - 1)]); return R, I
def screws(m, name, R, N, mat, col=(1, 1, 1)):   # R [n][k][3], N [n][3]
    n, k = R.shape[:2]; I = np.concatenate([[[j * k, j * k + i, j * k + i + 1] for i in range(1, k - 1)] for j in range(n)]); P = R.reshape(-1, 3); T = P[I]; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N = np.repeat(N, k, 0); I[(f * N[I[:, 0]]).sum(1) < 0] = I[(f * N[I[:, 0]]).sum(1) < 0][:, ::-1]
    m.set(name, [m.prim(mat, P, N, I, P[:, [2, 1]] * 2.6, None, col, 1.)], m.parent('TRIPO_FIN'))

def body(m, lod):
    q = STEPS_AT[lod]; n = lambda k: max(3, round(k * q)); P = m.get(m.prims('TRIPO_FUSELAGE_CONE')[0], 'POSITION'); H = hull.Hull(P[P[:, 2] > P[:, 2].max() - .0015]); move = hull.smooth(m, H, n)
    for i, nd in enumerate(m.N):
        if 'mesh' in nd and re.fullmatch(hull.MOVED, nd['name']):
            o = m.world(i)
            for p in m.d['meshes'][nd['mesh']]['primitives']: P = m.get(p, 'POSITION'); p['attributes'] = {**p['attributes'], 'POSITION': m.g.add(f32(P + move(P + o)), 'VEC3')}
    Z, A = [], []
    for s, t in ((1, 'L'), (-1, 'R')):
        hull.fairing(m, H, n, s, t)
        parts, (z, a) = hull.strake(H, n, s); P, N, I, C = build(parts); m.set(f'TRIPO_STRAKE_{t}', [m.prim(m.livery, P, N, I, hull_uv(P, C == 'port'), C)]); Z.append(z); A.append(a)
    if lod < 2: z, a = np.concatenate(Z), np.concatenate(A); screws(m, 'STRAKE_SCREWS', discs(lambda u, v, h: H.at(z + u, a + v / H.R(z, a), h), .0055, .0030)[0], H.normal(z, a), m.prims('FAIRING_DARK_SCREWS_L')[0]['material'], (.8, .8, .8))
    return H

def wings(m, lod):
    q = STEPS_AT[lod]; n = lambda k: max(2, round(k * q)); mat = lambda k: next(i for i, x in enumerate(m.d['materials']) if x['name'] == k)
    def livery(parts, at=(0, 0, 0)): P, N, I, C = build(parts); return m.prim(m.livery, P - np.array(at), N, I, flat_uv(P, C == 'up', False), C)
    W = {}
    for s, t in ((1, 'L'), (-1, 'R')): w = W[s] = wing.wing(m, n, s, t, livery, small, mat('EMB120_PaintGloss_33'), mat('EMB120_PaintGloss_02')); print('  wing', t, 'fit, mm (half, nine tenths):', *w.err)
    return W

def ice(m):   # the coat on the leading edges follows the new tail; as in sdk.py
    if 'ICE_EDGES' not in m.ix or 'mesh' not in m.N[m.ix['ICE_EDGES']]: return
    p = m.prims('ICE_EDGES')[0]; A = {k: m.get(p, k) for k in p['attributes']}; I = m.tri(p); u, J = np.unique(I[A['POSITION'][I][..., 2].max(1) > -3], return_inverse=True); V, N, T, U = ([A[k][u]] for k in ('POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0')); K = [J.reshape(-1, 3)]; o = len(u)
    for name, ax in (('TRIPO_HT_L', 0), ('TRIPO_HT_R', 0), ('TRIPO_FIN', 1)):
        q = m.prims(name)[0]; P, M, I = m.get(q, 'POSITION'), m.get(q, 'NORMAL'), m.tri(q); c = P[I].mean(1); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); s = abs(P[:, ax]); b = np.round(s / .10).astype(int); front = np.array([P[b == k, 2].max() if (b == k).any() else -99 for k in range(b.max() + 1)]); front = np.interp(s, np.arange(len(front))[front > -99] * .10, front[front > -99]); d = np.maximum(front - P[:, 2], 0)
        k = (d[I].mean(1) < .15) & (unit(f)[:, 2] > -.35) & ((c[:, 1] > 1.6) if ax else True); u, J = np.unique(I[k], return_inverse=True); g = np.tanh(4 * M[u][:, 0 if ax else 1]); V.append(P[u] + M[u] * .0035); N.append(M[u]); T.append(np.tile([1., 0, 0, 1], (len(u), 1))); U.append(np.c_[P[u, ax] * 2.6, .5 + np.clip(g * (d[u] + .012), -.17, .17) / .35]); K.append(J.reshape(-1, 3) + o); o += len(u)
    V, N, T, U, K = map(np.concatenate, (V, N, T, U, K)); m.prims('ICE_EDGES')[0] = {**p, 'attributes': {'POSITION': m.g.add(f32(V), 'VEC3'), 'NORMAL': m.g.add(f32(N), 'VEC3'), 'TANGENT': m.g.add(f32(T), 'VEC4'), 'TEXCOORD_0': m.g.add(f32(U), 'VEC2')}, 'indices': m.g.add(np.ascontiguousarray(K.reshape(-1, 1), np.uint16), 'SCALAR', 34963)}

def inside(m, H):   # parts of the cabin that came out through the skin
    for i, nd in enumerate(m.N):
        if 'mesh' in nd and nd['name'].startswith('CABIN_') and 'WIN' not in nd['name'] and nd['name'] != 'CABIN_GLASS':
            o = m.world(i)
            for p in m.d['meshes'][nd['mesh']]['primitives']:
                P = m.get(p, 'POSITION') + o; k = (P[:, 2] < -1.4) & (P[:, 2] > -8.9); a, r = H.polar(P); out = np.zeros(len(P)); out[k] = r[k] - H.R(P[k, 2], a[k]) + .030; k = out > .025
                if k.any(): P[k] -= np.stack([np.sin(a), np.cos(a), 0 * a], 1)[k] * out[k][:, None]; p['attributes'] = {**p['attributes'], 'POSITION': m.g.add(f32(P - o), 'VEC3')}; print('  drawn in:', nd['name'], int(k.sum()))

for f in sys.argv[1:]:
    m = Model(f); lod = level(f); a = m.count(); m.livery = m.prims('TRIPO_FIN')[0]['material']; H = body(m, lod); tail_parts(m, lod, H); W = wings(m, lod); lamps(m, lod); ice(m); inside(m, H); aero.fit(m, lod, H, W, small, dark_like(m)); m.save(f); print(os.path.basename(f), 'vertices', a, '->', m.count())
