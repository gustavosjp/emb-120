"""Meshes for aft52.py: grids to one mesh with shared normals, the paint's charts, and their place in a glTF model."""
import numpy as np
from gl import Gltf
f32 = lambda a: np.ascontiguousarray(a, np.float32)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def tris(m, n): i, j = np.mgrid[0:m - 1, 0:n - 1]; a = (i * n + j).ravel(); return np.concatenate([np.stack([a, a + n, a + 1], 1), np.stack([a + 1, a + n, a + n + 1], 1)])
def normals(P, I, key=None):   # smooth over points at the same place (and of the same group)
    K = np.c_[P.round(5), np.zeros(len(P)) if key is None else key]; _, w = np.unique(K, axis=0, return_inverse=True); w = w.ravel(); T = P[I]; e = [unit(T[:, (k + 1) % 3] - T[:, k]) for k in range(3)]; f = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); N = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(N, w[I[:, k]], f * np.arccos(np.clip(-(e[k] * e[k - 1]).sum(1), -1, 1))[:, None])   # weighed by the angle
    return unit(N)[w]
def build(parts):
    """[(grid, chart, group, outward), ...] -> P, N, I, chart of each point"""
    P, I, C, K, o = [], [], [], [], 0
    for G, c, g, d in parts:
        m, n = G.shape[:2]; q = G.reshape(-1, 3); t = tris(m, n); T = q[t]; a = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ok = np.linalg.norm(a, axis=1) > 1e-10; t, a = t[ok], a[ok]
        if a.sum(0) @ np.array(d) < 0: t = t[:, ::-1]
        P.append(q); I.append(t + o); C += [c] * len(q); K += [g] * len(q); o += len(q)
    P, I, C, K = np.concatenate(P), np.concatenate(I), np.array(C), np.array(K, float); N = normals(P, I, K); u, J = np.unique(I, return_inverse=True); return P[u], N[u], J.reshape(-1, 3), C[u]

# ---- paint: computeChartUv of tools/apply-tripo-model.mjs
def hull_uv(P, port):
    x, y, z = P.T; cw = np.where((y > .92) & (y < 1.55), np.sin(np.pi * (y - .92) / .63) ** 2, 0); bw = np.where(y < -.65, np.minimum(1, (-.65 - y) / .45), 0); u = np.maximum(0, .75 - abs(x)); Y = y + .24 * cw * u - .26 * bw * u
    px = 80 + np.where(port, 8.65 - z, z + 11.85) / 20.5 * 3936; top = np.where(port, 36, 1216); return np.c_[np.clip(px, 24, 4072), np.clip(top + (4.32 - Y) * 192, top - 10, top + 1148)] / 4096
def flat_uv(P, up, tail): x, _, z = P.T; X = np.where(up, -x, x); return (np.c_[np.clip(3100 + (X + 3.52) / 7.04 * 940, 3104, 4036), np.where(up, 2410, 2830) + (-9.25 - z) / 2.75 * 380] if tail else np.c_[np.clip(70 + (X + 9.95) / 19.9 * 2980, 74, 3046), np.where(up, 2410, 3010) + (1.64 - z) / 3.74 * 560]) / 4096
def fin_uv(P, side):
    from aft_tail import HULL, HOLE
    y, z = P[:, 1], P[:, 2]; b = HULL(z); cw = np.where((b > .92) & (b < 1.55), np.sin(np.pi * (b - .92) / .63) ** 2, 0); f = np.clip((y - b) / 1.7, 0, 1); Q = P.copy(); Q[:, 0] = 9; Q[:, 1] = y + .24 * cw * np.maximum(0, .75 - HOLE(z) - .03) * (1 - f * f * (3 - 2 * f)); return hull_uv(Q, side)
def tangent(N, C=None):   # along the sheet's u, as the paint's charts lie
    T = np.where(abs(N[:, 1:2]) < .9, np.stack([N[:, 2], 0 * N[:, 0], -N[:, 0]], 1), np.stack([0 * N[:, 0], -N[:, 2], N[:, 1]], 1))
    if C is not None: k = np.where(C == 'up', -1., np.where(C == 'low', 1., 0)); A = k[:, None] * [1., 0, 0]; T = np.where(k[:, None] != 0, A - N * (A * N).sum(1, keepdims=True) + 1e-6 * T, T)
    return unit(T)

class Model:
    def __init__(s, f): s.g = Gltf(f); s.d = s.g.d; s.N = s.d['nodes']; s.ix = {n['name']: i for i, n in enumerate(s.N)}
    def prims(s, name): return s.d['meshes'][s.N[s.ix[name]]['mesh']]['primitives']
    def get(s, p, k): return np.array(s.g.acc(p['attributes'][k])).astype(float)
    def tri(s, p): return np.array(s.g.acc(p['indices'])).reshape(-1, 3).astype(int)
    def world(s, i):   # where the frame of a node stands (none of those used here is turned at rest)
        o = np.zeros(3)
        while i is not None: r = s.N[i].get('rotation', [0, 0, 0, 1]); assert abs(abs(r[3]) - 1) < 1e-6, s.N[i]['name']; o = o + s.N[i].get('translation', [0, 0, 0]); i = next((k for k, n in enumerate(s.N) if i in n.get('children', [])), None)
        return o
    def parent(s, name): i = s.ix[name]; return next((k for k, n in enumerate(s.N) if i in n.get('children', [])), None)
    def prim(s, mat, P, N, I, UV, C=None, col=None, hand=-1.):
        a = {'POSITION': s.g.add(f32(P), 'VEC3'), 'NORMAL': s.g.add(f32(N), 'VEC3'), 'TANGENT': s.g.add(f32(np.c_[tangent(N, C), np.full(len(P), hand)]), 'VEC4'), 'TEXCOORD_0': s.g.add(f32(UV), 'VEC2')}
        if col is not None: a['COLOR_0'] = s.g.add(f32(np.tile(col, (len(P), 1))), 'VEC3')
        assert len(P) < 65536 and len(I) and np.isfinite(N).all(); return {'attributes': a, 'indices': s.g.add(np.ascontiguousarray(I.reshape(-1, 1), np.uint16), 'SCALAR', 34963), 'material': mat, 'mode': 4}
    def set(s, name, prims, parent=None, at=None):   # new node, or new mesh of an old one
        s.d['meshes'].append({'name': name, 'primitives': prims}); k = len(s.d['meshes']) - 1
        if name in s.ix: s.N[s.ix[name]]['mesh'] = k
        else:
            s.N.append({'name': name, 'mesh': k, 'translation': [float(v) for v in (at if at is not None else (0, 0, 0))], 'extensions': {'ASOBO_unique_id': {'id': name}}}); i = s.ix[name] = len(s.N) - 1
            (s.d['scenes'][0]['nodes'] if parent is None else s.N[parent].setdefault('children', [])).append(i)
        return s.ix[name]
    def move(s, name, parent):
        i = s.ix[name]
        for n in s.N:
            if i in n.get('children', []): n['children'].remove(i)
        (s.d['scenes'][0]['nodes'] if parent is None else s.N[parent].setdefault('children', [])).append(i)
    def count(s): return sum(s.d['accessors'][p['attributes']['POSITION']]['count'] for n in s.N if 'mesh' in n for p in s.d['meshes'][n['mesh']]['primitives'])
    def save(s, f):
        used = sorted({n['mesh'] for n in s.N if 'mesh' in n}); r = {k: i for i, k in enumerate(used)}; s.d['meshes'] = [s.d['meshes'][k] for k in used]
        for n in s.N:
            if 'mesh' in n: n['mesh'] = r[n['mesh']]
            if n.get('children') == []: del n['children']
        s.g.save(f)
