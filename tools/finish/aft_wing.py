"""Outer wing aft of three quarters of its chord for aft52.py: skins, outer flap, aileron and tip on one smooth surface fitted to the sound stretches of the old one, without its melted pods."""
import numpy as np
from aft_mesh import *
from aft_tail import curve, sm, lerp, cap
from aft_hull import cut
X0, XM, XS, XN, XA = 3.725, 6.490, 6.7485, 6.760, 9.495   # inner end of the flap, outer end, the fixed strip beside it, inner end of the aileron, outer end
ZC, ZT = -.715, -.563                         # where the new skins begin, on the wing and on its tip (the lamp's glass ends there)
TE = curve([[3.7, -1.497], [4.2, -1.490], [4.6, -1.483], [5.4, -1.458], [6.0, -1.430], [6.6, -1.408], [7.2, -1.391], [8.0, -1.378], [9.0, -1.368], [9.6, -1.365], [10, -1.365]])
HL = lambda x: np.where(x < 6.6, -1.12 + .012 * (x - 1.25), -1.06 + .010 * (x - 6.62))   # hinge lines of flap and aileron
TIPX = lambda z: 9.823 + .070 * np.clip((ZT - z) / .80, 0, 1)
def terms(x, z): u, t = (x - 6.6) / 3.2, (ZC - z) / .65; return np.stack([u ** i * t ** j for i in range(6) for j in range(5) if i + j < 8], -1)
def cuts(P, I, x):   # section of a mesh at x: segments of (z, y)
    T = P[I]; d = T[:, :, 0] - x; k = (d.min(1) < 0) & (d.max(1) > 0); out = []
    for t, e in zip(T[k], d[k]):
        q = [t[a] + (t[b] - t[a]) * e[a] / (e[a] - e[b]) for a, b in ((0, 1), (1, 2), (2, 0)) if e[a] * e[b] < 0]
        if len(q) == 2: out.append([q[0][[2, 1]], q[1][[2, 1]]])
    return np.array(out).reshape(-1, 2, 2)
class Wing:
    def __init__(s, meshes):   # [(P, I)] of the skin, flap and aileron of one side, x outboard
        X = np.r_[3.85:4.65:.1, 5.35:5.75:.1, 6.95:9.48:.14, 9.62, 9.70, 9.76]; S = {1: [], -1: []}
        for x in X:
            q = np.concatenate([cuts(P, I, x) for P, I in meshes]); a, b = q[:, 0], q[:, 1]
            for z in np.r_[ZC + .15:TE(x) + .03:-.03] if x < 9.5 else np.r_[-.57:-.80:-.03]:
                k = ((a[:, 0] - z) * (b[:, 0] - z) <= 0) & (a[:, 0] != b[:, 0])
                if k.sum() < 2: continue
                y = a[k, 1] + (b[k, 1] - a[k, 1]) * (z - a[k, 0]) / (b[k, 0] - a[k, 0]); S[1].append((x, z, y.max())); S[-1].append((x, z, y.min()))
        s.C = {}; s.res = {}
        for g, L in S.items():
            x, z, y = np.array(L).T; A = terms(x, z); w = np.ones(len(y))
            for _ in range(30): c = np.linalg.solve(A.T @ (A * w[:, None]) + 1e-6 * np.eye(A.shape[1]), A.T @ (w * y)); e = y - A @ c; w = 1 / (1 + (e / .003) ** 2) ** 2
            s.C[g] = c; s.err = np.percentile(abs(e) * 1000, [50, 90]).round(1)
            # what the old skin keeps at the cut, so that the new one starts on it
            f = []
            for x0 in np.r_[3.80:9.48:.06]:
                q = np.concatenate([cuts(P, I, x0) for P, I in meshes]); a, b = q[:, 0], q[:, 1]; k = ((a[:, 0] - ZC) * (b[:, 0] - ZC) <= 0) & (a[:, 0] != b[:, 0]); y0 = a[k, 1] + (b[k, 1] - a[k, 1]) * (ZC - a[k, 0]) / (b[k, 0] - a[k, 0])
                if k.sum() > 1: f.append((x0, (y0.max() if g > 0 else y0.min()) - float(terms(np.array(x0), np.array(ZC)) @ c)))
            s.res[g] = np.array(f)
    def raw(s, g, x, z): x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); return terms(x, z) @ s.C[g] + np.where(x < 9.5, np.interp(x, *s.res[g].T), 0) * (1 - sm(0, .14, ZC - z)) * (x < 9.5)
    def y(s, g, x, z, close=True):
        a, b = s.raw(1, x, z), s.raw(-1, x, z); m, h = (a + b) / 2, np.maximum((a - b) / 2, .0012); d = np.asarray(z) - TE(x); h = np.minimum(h, .0012 + .36 * np.maximum(d, 0))
        if close: h = h * np.where(np.asarray(x) > 9.5, np.maximum(cap(TIPX(z) - x + .0006, .050), .02), 1)
        return m + g * h
    def mid(s, x, z): return (s.raw(1, x, z) + s.raw(-1, x, z)) / 2

def skins(w, n):
    """fixed skins to the hinge lines with their coves, and the tip. x outboard"""
    out = []; end = lambda x: HL(x) + .012
    for x0, x1, c in ((X0 - .03, XM + .005, 18), (XS, XA + .005, 20)):
        x = np.linspace(x0, x1, n(c) + 1)[:, None]; h = end(np.clip(x, x0 + 1e-6, x1 - 1e-6)); z = lerp(ZC, h, np.linspace(0, 1, n(5) + 1)[None])
        for g, k in ((1, 'up'), (-1, 'low')):
            G = np.stack([x + 0 * z, w.y(g, x, z), z], -1); G = np.concatenate([G[:, :1] + [0, -g * .0025, .012], G], 1); e = G[:, -1]; d = (w.raw(1, x, h) - w.raw(-1, x, h))[:, 0] / 2 + .014; v = np.stack([e, e + np.stack([0 * d, 0 * d - g * .002, d], 1)], 1); out += [(G, k, 0, (0, g, 0)), (v, k, 1, (0, -g, 0))]; a = v[:, 1]; m = np.stack([a, a * [1, 0, 1] + [0, 1, 0] * w.mid(a[:, 0], a[:, 2])[:, None]], 1); out.append((m, 'low', 2, (0, 0, -1)))
    z = ZT + (TE(9.7) - ZT) * np.linspace(0, 1, n(14) + 1)[:, None] ; u = np.sin(np.linspace(0, np.pi / 2, n(10) + 1))[None]; x = XA + .005 + (TIPX(z) - XA - .005) * u; S = [np.stack([x, w.y(g, x, z), z + 0 * x], -1) for g in (1, -1)]; S[1][:, -1] = S[0][:, -1] = (S[0][:, -1] + S[1][:, -1]) / 2
    return out + [(S[0], 'up', 3, (0, 1, 0)), (S[1], 'low', 3, (0, -1, 0)), (np.stack([S[0][:, 0], S[1][:, 0]]), 'low', 4, (-1, 0, 0)), (np.stack([S[0][-1], S[1][-1]]), 'low', 5, (0, 0, -1))]
def control(w, n, x0, x1, c):
    x = np.linspace(x0, x1, n(c) + 1)[:, None]; h = HL(x); r = (w.raw(1, x, h) - w.raw(-1, x, h)) / 2; a = np.linspace(0, np.pi / 2, n(5) + 1)[None, :-1]; k = np.linspace(0, 1, n(8) + 1)[None]; t = lerp(h, TE(x), k); out = []; m = w.mid(x, h); S = []
    for g in (1, -1): S.append(np.stack([np.hstack([x + 0 * a, x + 0 * k]), np.hstack([m + g * r * np.sin(a), w.y(g, x, t, False)]), np.hstack([h + r * np.cos(a), t])], -1))
    return [(S[0], 'up', 0, (0, 1, 0)), (S[1], 'low', 0, (0, -1, 0)), (np.stack([S[0][0], S[1][0]]), 'low', 1, (-1, 0, 0)), (np.stack([S[0][-1], S[1][-1]]), 'low', 2, (1, 0, 0)), (np.stack([S[0][:, -1], S[1][:, -1]], 1), 'low', 3, (0, 0, -1))]
def strip(w, n):
    """fixed trailing edge between flap and aileron, and the rounded fairing under it"""
    x = np.array([XM + .005, XS])[:, None]; z = lerp(ZC, TE(x), np.linspace(0, 1, n(8) + 1)[None]); S = [np.stack([x + 0 * z, w.y(g, x, z, False), z], -1) for g in (1, -1)]; S = [np.concatenate([G[:, :1] + [0, -g * .0025, .012], G], 1) for G, g in zip(S, (1, -1))]
    out = [(S[0], 'up', 6, (0, 1, 0)), (S[1], 'low', 6, (0, -1, 0)), (np.stack([S[0][0], S[1][0]]), 'low', 7, (-1, 0, 0)), (np.stack([S[0][-1], S[1][-1]]), 'low', 8, (1, 0, 0)), (np.stack([S[0][:, -1], S[1][:, -1]], 1), 'low', 9, (0, 0, -1))]
    u = np.sin(np.linspace(0, np.pi / 2, n(12) + 1))[:, None]; f = np.where(u < .70, .06 + .94 * np.sin(np.pi / 2 * np.clip(u / .70, 0, 1)) ** 1.2, np.sqrt(np.maximum(0, 1 - (np.maximum(u - .70, 0) / .30) ** 2))); z = lerp(-.960, -1.500, u); a = np.linspace(0, np.pi, n(10) + 1)[None]; xc = (XM + XS) / 2 + .004
    top = w.y(-1, xc, np.maximum(z, TE(xc)), False) + .012; G = np.stack([xc - .082 * np.clip(f * 1.1, 0, 1) * np.cos(a), top - (.012 + .105 * f) * np.sin(a) ** .8, z + 0 * a], -1); return out + [(G, 'low', 10, (0, -1, 0)), (np.stack([G[:, 0], G[:, -1]], 1), 'low', 11, (0, 1, 0))]
def fence(w, n):
    """plate between flap and aileron: over the wing, past its trailing edge and down behind it, there yellow. Two lists of grids"""
    x0, x1 = XM - .002, XM + .0035; te = float(TE(XM)); ym = float(w.mid(XM, te)); yu = lambda z: w.y(1, XM, np.maximum(z, te), False); yl = lambda z: w.y(-1, XM, np.maximum(z, te), False)
    top = curve([[-1.600, ym - .020 - float(yu(te))], [-1.485, .128], [-1.450, .150], [-1.380, .153], [-1.250, .125], [-1.000, .066], [-.740, .003]]); cut = ym - .022
    z = np.r_[np.linspace(-.74, -1.25, n(6) + 1), -1.32, -1.38, -1.42, -1.45, -1.468, -1.485, -1.54, -1.598]; A = np.stack([yu(z) + top(z), np.where(z > -1.27, yl(z) + .004, cut)], 1)
    zy = np.linspace(-1.235, -1.700, n(12) + 1); front = curve([[-1.700, cut - .200], [-1.670, cut - .214], [-1.560, cut - .185], [-1.400, cut - .135], [-1.290, cut - .070], [-1.235, cut - .002]]); back = np.where(zy > -1.598, cut, lerp(cut, cut - .196, np.clip((-1.598 - zy) / .102, 0, 1))); B = np.stack([back, np.minimum(front(zy), back - .001)], 1); out = []
    for z, Y in ((z, A), (zy, B)):
        g = [np.stack([np.full(Y.shape, x), Y, np.repeat(z[:, None], 2, 1)], -1) for x in (x0, x1)]; out.append([(g[0], 'up', 0, (-1, 0, 0)), (g[1], 'up', 1, (1, 0, 0)), (np.stack([g[0][:, 0], g[1][:, 0]], 1), 'up', 2, (0, 1, 0)), (np.stack([g[0][:, 1], g[1][:, 1]], 1), 'up', 3, (0, -1, 0)), (np.stack([g[0][-1], g[1][-1]]), 'up', 4, (0, 0, -1))])
    return out
def wing(m, n, s, t, livery, small, yellow, pale):
    names = [f'TRIPO_WING_OUT_{t}', f'FLAP_{t}_OUT_MESH', f'AILERON_{t}_MESH']; geo = []
    for name in names: o = m.world(m.ix[name]); geo += [((m.get(p, 'POSITION') + o) * [s, 1, 1], m.tri(p)) for p in m.prims(name)]
    w = Wing(geo); flip = lambda L: [(G * [s, 1, 1], c, g, tuple(np.array(d) * [s, 1, 1])) for G, c, g, d in L]
    for p in m.prims(names[0]):
        cut(m, p, lambda P: P[:, 2] < ZC + .3, lambda P: np.maximum(P[:, 0] * s - XA - .005, P[:, 2] - ZC)); cut(m, p, lambda P: (P[:, 0] * s > XA - .3) & (P[:, 2] < ZT + .3), lambda P: np.maximum(XA + .005 - P[:, 0] * s, P[:, 2] - ZT))
    m.prims(names[0]).append(livery(flip(skins(w, n) + strip(w, n))))
    white, tip = fence(w, n); small(m, f'STALL_FENCE_{t}', flip(white), pale); small(m, f'STALL_FENCE_TIP_{t}', flip(tip), yellow)
    for name, L in ((names[1], control(w, n, X0, XM - .008, 18)), (names[2], control(w, n, XN, XA, 18))): o = m.world(m.ix[name]); m.d['meshes'][m.N[m.ix[name]]['mesh']]['primitives'] = [livery(flip(L), o)]
    return w
