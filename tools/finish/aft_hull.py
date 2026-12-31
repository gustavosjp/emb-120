"""Hull aft of the wing for aft52.py: one smooth surface, the old skin laid on it and everything mounted there moved along, closed where the strakes and the fin come out."""
import json, os, numpy as np
from aft_mesh import *
from aft_tail import curve, sm, lerp
_f = os.path.dirname(os.path.abspath(__file__)); _d = json.load(open(next(p for p in (_f + '/data/hull52.json', _f + '/src/hull52.json') if os.path.exists(p)), encoding='utf-8')); KN, CO = np.array(_d['knots']), np.array(_d['coef'])
ZL, ZJ = -5.45, -8.917   # the skin is made new from here to the joint of the tail cone
YC = lambda z: np.interp(z, [-8.92, -8, -7, -6, -5, -4], [.38, .30, .22, .14, .08, .05])

def spline(z):
    h = KN[1] - KN[0]; K = np.r_[KN[0] - h * np.arange(3, 0, -1), KN, KN[-1] + h * np.arange(1, 4)]; z = np.clip(z, KN[0], KN[-1] - 1e-9); B = ((z[:, None] >= K[:-1]) & (z[:, None] < K[1:])).astype(float)
    for p in range(1, 4): B = np.stack([(z - K[i]) / (K[i + p] - K[i]) * B[:, i] + (K[i + p + 1] - z) / (K[i + p + 1] - K[i + 1]) * B[:, i + 1] for i in range(B.shape[1] - 1)], 1)
    return B[:, :len(CO)]
class Hull:
    def __init__(s, cone):   # cone: points of the first ring of the tail cone, which it has to meet
        a = np.arctan2(cone[:, 0], cone[:, 1] - YC(cone[:, 2])); g = np.hypot(cone[:, 0], cone[:, 1] - YC(cone[:, 2])) - s.fit(cone[:, 2], a); o = np.argsort(a); s.a, s.g = a[o], g[o]
    def fit(s, z, a): return (spline(np.ravel(z)) @ CO * np.cos(np.abs(np.ravel(a))[:, None] * np.arange(CO.shape[1]))).sum(1)
    def R(s, z, a):
        z, a = np.broadcast_arrays(np.asarray(z, float), np.asarray(a, float)); g = np.interp(a.ravel(), s.a, s.g, period=2 * np.pi); return (s.fit(z, a) + g * (1 - sm(-8.92, -8.45, z.ravel()))).reshape(z.shape)
    def at(s, z, a, off=0): r = s.R(z, a) + off; z = np.broadcast_to(z, r.shape); return np.stack([np.sin(a) * r, YC(z) + np.cos(a) * r, z], -1)
    def polar(s, P): return np.arctan2(P[:, 0], P[:, 1] - YC(P[:, 2])), np.hypot(P[:, 0], P[:, 1] - YC(P[:, 2]))
    def normal(s, z, a): e = 1e-3; return unit(np.cross(s.at(z + e, a) - s.at(z - e, a), s.at(z, a + e) - s.at(z, a - e)))
    def side(s, y, z):   # half width at height y
        y, z = np.broadcast_arrays(np.asarray(y, float), np.asarray(z, float)); lo, hi = np.zeros(y.shape), np.full(y.shape, np.pi)
        for _ in range(40): a = (lo + hi) / 2; up = YC(z) + np.cos(a) * s.R(z, a) > y; lo, hi = np.where(up, a, lo), np.where(up, hi, a)
        return np.sin(lo) * s.R(z, lo)
    def top(s, x, z):   # height of the crown at half width x
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); lo, hi = np.zeros(x.shape), np.full(x.shape, 1.2)
        for _ in range(40): a = (lo + hi) / 2; k = np.sin(a) * s.R(z, a) < x; lo, hi = np.where(k, a, lo), np.where(k, hi, a)
        return YC(z) + np.cos(lo) * s.R(z, lo)

def clip(A, I, f):
    """keep f >= 0 of a mesh; A: list of arrays by point"""
    A = [np.asarray(a, float) for a in A]; n = len(f); new, J, seen = [], [], {}
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in seen: t = f[k[0]] / (f[k[0]] - f[k[1]]); seen[k] = n + len(new); new.append((k, t))
        return seen[k]
    g = f >= 0; c = g[I].sum(1); J += I[c == 3].tolist()
    for t in I[(c == 1) | (c == 2)]:
        q = []
        for a, b in ((0, 1), (1, 2), (2, 0)):
            if g[t[a]]: q.append(t[a])
            if g[t[a]] != g[t[b]]: q.append(cut(t[a], t[b]))
        J += [[q[0], q[k], q[k + 1]] for k in range(1, len(q) - 1)]
    out = [np.concatenate([a, np.array([a[k[0]] + (a[k[1]] - a[k[0]]) * t for k, t in new]).reshape(-1, a.shape[1])]) for a in A]; u, J = np.unique(np.array(J, int).reshape(-1, 3), return_inverse=True); return [a[u] for a in out], J.reshape(-1, 3)

LUMPS = [(1.03, -.045, -6.38), (-1.03, -.05, -6.38), (-1.13, -.22, -4.30)]   # melted shapes on the skin, not on the real one
MOVED = r'SKIN_DOOR_(SEAMS|PLATES|LEVERS|RIVETS|SILL)|BAG_(DOOR|LEVER|BAY)_\w+|HULL_PRINTS|HULL_PRINT_HARDWARE|CABIN_WIN_(SEAL|REVEAL|PANE)|CABIN_GLASS|SERVICE_PANELS_\w+'
def weight(P): y, z = P[:, 1], P[:, 2]; low, high = 1 - sm(-3.55, -2.60, z), 1 - sm(-1.35, -1.02, z); return lerp(low, high, sm(-.50, -.40, y))
def smooth(m, H, n):
    """lay the skin on the surface; returns the move of anything near the skin"""
    p0 = m.prims('TRIPO_FUSELAGE'); old, by = [], []
    for name in ('TRIPO_FUSELAGE', 'BAG_DOOR_SKIN', 'TRIPO_WING_IN_L', 'TRIPO_WING_IN_R', 'TRIPO_SEAM_L', 'TRIPO_SEAM_R', 'TRIPO_BELLY'):
        if name not in m.ix or 'mesh' not in m.N[m.ix[name]]: continue
        own = name in ('TRIPO_FUSELAGE', 'BAG_DOOR_SKIN')
        for p in m.prims(name):
            P, N = m.get(p, 'POSITION'), m.get(p, 'NORMAL'); a, r = H.polar(P); z = P[:, 2]; w = weight(P); k = (w > 0) & (z > -8.93); d = np.zeros(len(P)); d[k] = r[k] - H.R(z[k], a[k]); lump = np.min([np.linalg.norm(P - c, axis=1) for c in LUMPS], axis=0) < .13
            near = k & (own | (z < -2.6)) & ((abs(d) < .012) | lump | ((z < -3.75) & (abs(d) < .03))); M = np.zeros_like(P); M[k] = H.normal(z[k], a[k]); fl = near & ((M * N).sum(1) > (.6 if own else .985)) | (near & lump); s = np.where(near, -d * w, 0); u = np.stack([np.sin(a), np.cos(a), 0 * a], 1); old.append(P[near & ~lump]); by.append(s[near & ~lump]); P = P + u * s[:, None]; Q = np.where(fl[:, None], unit(lerp(N, M, w[:, None])), N)
            if name == 'TRIPO_FUSELAGE' and (z < ZL).any():
                A = {k: m.get(p, k) for k in p['attributes']}; A['POSITION'], A['NORMAL'] = P, Q; ks = list(A); V, I = clip([A[k] for k in ks], m.tri(p), P[:, 2] - ZL); A = dict(zip(ks, V)); P, Q = A['POSITION'], unit(A['NORMAL']); p['attributes'] = {k: m.g.add(f32(v), {3: 'VEC3', 4: 'VEC4', 2: 'VEC2'}[v.shape[1]]) for k, v in A.items()}; p['indices'] = m.g.add(np.ascontiguousarray(I.reshape(-1, 1), np.uint16), 'SCALAR', 34963)
            p['attributes'] = {**p['attributes'], 'POSITION': m.g.add(f32(P), 'VEC3'), 'NORMAL': m.g.add(f32(Q), 'VEC3')}
    # the aft skin, whole: under strakes and fin too
    z = np.linspace(ZL, ZJ, n(30) + 1)[:, None]; a = np.linspace(0, np.pi, n(48) + 1)[None]; parts = [(H.at(z, s * a), 'port' if s > 0 else 'star', 0, (0, 0, 0)) for s in (1, -1)]; P, N, I, C = build([(G, c, g, (s, 0, 0)) for (G, c, g, _), s in zip(parts, (1, -1))]); al, _ = H.polar(P); al = np.where((C == 'star') & (al > 0), -al, al); N = H.normal(P[:, 2], al)
    p0.append(m.prim(m.livery, P, N, I, hull_uv(P, C == 'port'), C)); old, by = np.concatenate(old), np.concatenate(by)
    def move(P):
        out = np.zeros_like(P); k = np.nonzero((P[:, 2] < -1.0) & (P[:, 2] > -8.9))[0]
        for i in range(0, len(k), 400): j = k[i:i + 400]; D = ((P[j][:, None] - old[None]) ** 2).sum(-1); q = np.argpartition(D, 6, 1)[:, :6]; W = 1 / (np.take_along_axis(D, q, 1) + 1e-5); s = (by[q] * W).sum(1) / W.sum(1) * (np.sqrt(np.take_along_axis(D, q, 1).min(1)) < .35); a, _ = np.arctan2(P[j, 0], P[j, 1] - YC(P[j, 2])), 0; out[j] = np.stack([np.sin(a), np.cos(a), 0 * a], 1) * s[:, None]
        return out
    return move

ROOT = curve([[-8.63, .012], [-8.38, -.030], [-7.5, -.212], [-6.87, -.345], [-6.62, -.420]]); TIP = curve([[-8.42, .655], [-8.09, .728], [-7.59, .808], [-7.11, .879], [-6.87, .902]]); TIPY = curve([[-8.42, -.165], [-8.09, -.253], [-7.59, -.345], [-7.11, -.440], [-6.87, -.487]])
def strake(H, n, s):
    """a flat blade out of the hull with a rounded edge, on a flange screwed to the skin. Returns livery parts and the places of the screws"""
    t = np.linspace(0, 1, n(24) + 1)[:, None]; zr, zt = lerp(-8.60, -6.64, t), lerp(-8.40, -6.88, t); a = np.concatenate([H.side(ROOT(zr), zr), ROOT(zr), zr], 1); b = np.concatenate([TIP(zt), TIPY(zt), zt], 1); al = b - a; up = unit(np.cross(al, [0, 0, 1])); up *= np.sign(up[:, 1:2]); end = np.sqrt(np.minimum(1, 14 * np.minimum(t, 1 - t)) + .02)
    S = np.array([-.10, 0, .3, .62, .9, .96, .99, 1]) if n(10) > 6 else np.array([-.1, .3, .9, 1]); h = lerp(.012, .0065, np.clip(S, 0, 1)) * np.sqrt(np.maximum(0, 1 - np.clip((S - .90) / .10, 0, 1) ** 2)); c = 'port' if s > 0 else 'star'
    G = [a[:, None] + al[:, None] * S[None, :, None] + g * up[:, None] * (h[None] * end)[..., None] for g in (1, -1)]; parts = [(G[0] * [s, 1, 1], c, 0, (0, 1, 0)), (G[1] * [s, 1, 1], c, 0, (0, -1, 0))]
    parts += [(np.stack([G[0][i], G[1][i]]) * [s, 1, 1], c, 1 + i % 2, (0, 0, 1 if i else -1)) for i in (0, -1)]
    # flange: two strips along the root, a little proud of the skin, round at both ends
    zz = lerp(-8.66, -6.58, t); y = ROOT(zz); x = H.side(y, zz); ang = np.arctan2(x, y - YC(zz)); r = H.R(zz, ang); w = .046 * np.sqrt(np.maximum(0, 1 - np.maximum(0, abs(2 * t - 1) - .96) ** 2 / .04 ** 2)) + 1e-4; q = np.array([-1.06, -1, -.5, 0, .5, 1, 1.06]); F = H.at(zz, ang + q[None] * w / r, np.array([-.001, .0022, .0022, .0022, .0022, .0022, -.001])[None]); parts.append((F * [s, 1, 1], c, 5, (s, 0, 0)))
    k = np.linspace(.03, .97, 18)[:, None]; zz = lerp(-8.66, -6.58, k); y = ROOT(zz); ang = np.arctan2(H.side(y, zz), y - YC(zz)); g = np.array([[-1, 1]]) * .034 / H.R(zz, ang); A = (ang + g).ravel(); Z = np.repeat(zz.ravel(), 2)
    return parts, (Z, A * s)

# ---- upper edge of the wing's fairing, behind the wing: the sculpted one is torn. The hull goes on under it, the fairing is cut to a clean line and closed down to the skin
EDGE = curve(np.array([[1.42, -.93], [1.34, -.80], [1.22, -.675], [1.0, -.580], [.8, -.515], [.6, -.455], [.4, -.425], [0, -.405], [-.8, -.403], [-1.6, -.403], [-2.0, -.405], [-2.4, -.412], [-2.62, -.437], [-2.85, -.500], [-3.05, -.570], [-3.2, -.630], [-3.4, -.700], [-3.58, -.775]])[::-1])   # as in tools/lib/details.mjs
FA, FF, LIP, FW, UP = -3.545, -1.02, .014, .62, .10   # aft end, end behind the wing, how far under the joint the fairing is cut, end over the wing, height of the hull's strip over the joint
def cut(m, p, where, f):
    """take the side f < 0 off the triangles that lie in the zone `where`"""
    ks = list(p['attributes']); A = {k: m.get(p, k) for k in ks}; I = m.tri(p); P = A['POSITION']; T = where(P)[I].any(1)
    if not T.any(): return
    V, J = clip([A[k] for k in ks], I[T], f(P)); u, o = np.unique(I[~T], return_inverse=True); B = {k: np.concatenate([A[k][u], v]) for k, v in zip(ks, V)}; B['NORMAL'] = unit(B['NORMAL']); J = np.concatenate([o.reshape(-1, 3), J + len(u)]); p['attributes'] = {k: m.g.add(f32(v), {3: 'VEC3', 4: 'VEC4', 2: 'VEC2'}[v.shape[1]]) for k, v in B.items()}; p['indices'] = m.g.add(np.ascontiguousarray(J.reshape(-1, 1), np.uint16), 'SCALAR', 34963)
def fairing(m, H, n, s, t):
    c = 'port' if s > 0 else 'star'; z = np.linspace(FA, FF, n(60) + 1); e = EDGE(z); keep = []; rim = []
    for name in (f'TRIPO_WING_IN_{t}', f'TRIPO_SEAM_{t}'):
        for p in m.prims(name):
            ks = list(p['attributes']); A = {k: m.get(p, k) for k in ks}; I = m.tri(p); P = A['POSITION']; Z = P[:, 2]; a, r = H.polar(P); d = r - H.R(np.clip(Z, -8.9, FF), a); mine = (Z > FA - .02) & (Z < FF + .02) & (P[:, 1] > EDGE(Z) - .35) & (d < .20) & (d > -.02); T = mine[I].all(1)
            V, J = clip([A[k] for k in ks], I[T], np.where((Z > FA) & (Z < FF), EDGE(Z) - LIP - P[:, 1], np.where(P[:, 1] < EDGE(Z) - LIP, 1, -1) * .02)) if T.any() else ([np.zeros((0, A[k].shape[1])) for k in ks], np.zeros((0, 3), int)); o = I[~T]; u, o = np.unique(o, return_inverse=True); B = dict(zip(ks, [np.concatenate([A[k][u], v]) for k, v in zip(ks, V)])); J = np.concatenate([o.reshape(-1, 3), J + len(u)])
            W = B['POSITION'][len(u):]; q = abs(W[:, 1] - EDGE(W[:, 2]) + LIP) < 1e-5; a, r = H.polar(W); rim.append(np.c_[W[q, 2], (r - H.R(np.clip(W[:, 2], -8.9, FF), a))[q]]); keep.append((p, B, J, len(u), q))
    r = np.concatenate(rim); even = lambda q: np.convolve(np.pad(q, 3, 'edge'), np.ones(7) / 7, 'valid'); near = lambda L, p, k=9: even(np.array([np.percentile(L[np.argsort(abs(L[:, 0] - v))[:k], 1], p) for v in z])); med = near(r, 80); D = lambda v: np.interp(v, z, np.maximum(med, .003))   # how far it stands out along the cut, evened
    for p, B, J, k, q in keep:
        W = B['POSITION'][k:]; a, _ = H.polar(W); g = H.R(np.clip(W[:, 2], -8.9, FF), a) + D(W[:, 2]); W[q] = np.stack([np.sin(a) * g, W[:, 1] * 0 + YC(W[:, 2]) + np.cos(a) * g, W[:, 2]], 1)[q]
        if len(J): p['attributes'] = {x: m.g.add(f32(v if x != 'NORMAL' else unit(v)), {3: 'VEC3', 4: 'VEC4', 2: 'VEC2'}[v.shape[1]]) for x, v in B.items()}; p['indices'] = m.g.add(np.ascontiguousarray(J.reshape(-1, 1), np.uint16), 'SCALAR', 34963)
        else: p['indices'] = None
    for name in (f'TRIPO_WING_IN_{t}', f'TRIPO_SEAM_{t}'): x = m.d['meshes'][m.N[m.ix[name]]['mesh']]; x['primitives'] = [p for p in x['primitives'] if p['indices'] is not None]; assert x['primitives']
    ang = lambda y: np.arctan2(H.side(y, z), y - YC(z)); a0, a1, a2 = ang(e - LIP), ang(e + .001), ang(e + .003); lip = np.stack([H.at(z, a0, D(z)), H.at(z, (a0 + a1) / 2, lerp(D(z), .0045, .6)), H.at(z, a1, .0045), H.at(z, a2, .0030), H.at(z, a2, -.003)], 1) * [s, 1, 1]
    P, N, I, C = build([(lip, c, 0, (s, 0, 0))]); own = m.prims(f'TRIPO_WING_IN_{t}'); own.append(m.prim(m.livery, P, N, I, hull_uv(P, C == 'port'), C))
    # over the wing its skin only loses the teeth over the joint
    for name in (f'TRIPO_WING_IN_{t}', f'TRIPO_SEAM_{t}'):
        for p in m.prims(name): cut(m, p, lambda P: (P[:, 2] > FF - .03) & (P[:, 2] < FW) & (P[:, 1] < EDGE(P[:, 2]) + .08) & (P[:, 1] > EDGE(P[:, 2]) - .05) & (abs(P[:, 0]) < 1.30), lambda P: np.max([EDGE(P[:, 2]) + .009 - P[:, 1], P[:, 1] - EDGE(P[:, 2]) - .08, FF - .03 - P[:, 2], P[:, 2] - FW, abs(P[:, 0]) - 1.30], axis=0))
    # the hull's own skin, on the smooth surface from above the joint to under it
    zu = np.linspace(FA - .03, FW + .03, n(80) + 1); L = []
    for wide, p in ((v, p) for v in (.05, .15, .50) for p in m.prims('TRIPO_FUSELAGE')):   # few points on the farthest model
        if wide > .05 and sum(map(len, L)) > 12: break
        P = m.get(p, 'POSITION'); P = P[(P[:, 0] * s > 0) & (P[:, 2] > FA - .1) & (P[:, 2] < FW + .1)]; P = P[abs(P[:, 1] - EDGE(P[:, 2]) - UP - .02) < wide]; a, r = H.polar(P) if len(P) else (0, 0)
        if len(P): L.append(np.c_[P[:, 2], np.hypot(P[:, 0], P[:, 1] - YC(P[:, 2])) - H.R(np.minimum(P[:, 2], FF), np.arctan2(P[:, 0], P[:, 1] - YC(P[:, 2])))])
    L = np.concatenate(L); z = zu; g = np.interp(zu, zu, near(L, 50, 7)); zc = np.minimum(zu, FF); aa = lambda y: np.arctan2(H.side(y, zc), y - YC(zu)); eu = EDGE(zu); G = np.stack([np.stack([np.sin(a) * r, YC(zu) + np.cos(a) * r, zu], 1) for y in (UP + .0005, .06, .02, -.02, -.07) for a in (aa(eu + y),) for r in (H.R(zc, a) + g ,)], 1) * [s, 1, 1]
    P, N, I, C = build([(G, c, 1, (s, 0, 0))]); al, _ = H.polar(P); N = H.normal(np.minimum(P[:, 2], FF), al)
    for p in m.prims('TRIPO_FUSELAGE'): cut(m, p, lambda P: (P[:, 0] * s > .6) & (P[:, 2] > FA) & (P[:, 2] < FW) & (P[:, 1] < EDGE(P[:, 2]) + UP + .12) & (P[:, 1] > EDGE(P[:, 2]) - .02), lambda P: np.max([P[:, 1] - EDGE(P[:, 2]) - UP, EDGE(P[:, 2]) - .055 - P[:, 1], FA - P[:, 2], P[:, 2] - FW], axis=0))
    own.append(m.prim(m.livery, P, N, I, hull_uv(P, C == 'port'), C)); z = np.linspace(FA, FF, n(60) + 1)
    # the dark joint along it, laid anew behind the wing
    b = f'FAIRING_DARK_JOINT_{t}'
    if b in m.ix and 'mesh' in m.N[m.ix[b]]:
        p = m.prims(b)[0]; P, I = m.get(p, 'POSITION'), m.tri(p); T = P[I]; y, zz = T[..., 1], T[..., 2]; old = (abs(y - EDGE(zz)) < .016).all(1) & (zz < FF + .03).all(1) & (zz > -3.60).all(1) & (np.ptp(zz, axis=1) > .015); p['indices'] = m.g.add(np.ascontiguousarray(I[~old].reshape(-1, 1), np.uint16), 'SCALAR', 34963)
        q = P[np.unique(I[~old])]; q = q[(q[:, 2] > FF) & (q[:, 2] < FF + .12) & (abs(q[:, 1] - EDGE(q[:, 2])) < .06)]; dy = ((q[:, 1] - EDGE(q[:, 2])).mean() + .0018 if len(q) else 0) * sm(FF - .30, FF, z)   # meets the old one over the wing
        w = np.stack([H.at(z, ang(e + dy + y), .0058) for y in (-.0045, .0010)], 1) * [s, 1, 1]; P, N, I, _ = build([(w, 'x', 0, (s, 0, 0))]); m.prims(b).append(m.prim(p['material'], P, N, I, P[:, [2, 1]] * 2.6, None, (1, 1, 1), 1.))
        if old.all(): m.prims(b).remove(p)
