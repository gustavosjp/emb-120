"""Small things in the airflow for aft52.py, after the flight manual's list of what may be missing (static dischargers 21, vortex generators 26 on the wings, 14 on rudder 1, 8 on the tailplane,
8 on the fin, covers of the tab rods 2 and 2) and films of the real aeroplane: where they stand, tabs, navigation aerials. Places [EST] from pictures; numbers from the manual."""
import numpy as np
import aft_tail as tail, aft_wing as wing
from aft_mesh import *
from aft_tail import lerp, sm
def hung(m, name, on, mat, P, N, I, uv=None, col=None):
    if on not in m.ix: return
    o = m.world(m.ix[on]); m.set(name, [m.prim(mat, P - o, N, I, P[:, [0, 2]] * 2.6 if uv is None else uv, None, col, 1.)], m.ix[on])
def flat(P, I):   # corners of its own for each face
    q = P[I].reshape(-1, 3); T = P[I]; return q, np.repeat(unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])), 3, 0), np.arange(len(q)).reshape(-1, 3)
def box(C):   # C: 4 corners of one face, 4 of the other
    I = []; [I.extend([[a, b, c], [a, c, d]]) for a, b, c, d in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0))]; I = np.array(I); C = np.array(C); T = C[I]; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    if (f * (T.mean(1) - C.mean(0))).sum() < 0: I = I[:, ::-1]
    return flat(C, I)
def join(L): o = np.cumsum([0] + [len(p) for p, _, _ in L]); return np.concatenate([p for p, _, _ in L]), np.concatenate([n for _, n, _ in L]), np.concatenate([i + k for (_, _, i), k in zip(L, o)])
def vane(at, N, d, L, H, t=.0016, foot=False):   # upright plate on a skin at `at`, along d, a corner cut off in front
    N = unit(np.array(N, float)); d = unit(np.array(d, float) - N * (N @ np.array(d, float))); w = np.cross(N, d); F = np.array([at + d * L / 2 - N * .003, at - d * L / 2 - N * .003, at - d * L / 2 + N * H, at + d * L * .22 + N * H]); L_ = [box(np.vstack([F + w * t / 2, F - w * t / 2]))]
    if foot: F = np.array([at + d * L / 2, at - d * L / 2, at - d * L / 2 + w * .014, at + d * L / 2 + w * .014]) - N * .002; L_.append(box(np.vstack([F + N * .0035, F])))
    return join(L_)
def rod(p, L, r=.0024, k=3):   # discharger: a holder and the wick, straight aft
    t = np.arange(k) * 2 * np.pi / k; R = np.stack([np.cos(t), np.sin(t), 0 * t], 1); out = []
    for r0, r1, a, b in ((.0050, .0034, -.020, .030), (r, r * .6, .028, L)):
        P = np.concatenate([p + R * r0 - [0, 0, a], p + R * r1 - [0, 0, b]]); I = np.array([[i, (i + 1) % k, i + k] for i in range(k)] + [[(i + 1) % k, (i + 1) % k + k, i + k] for i in range(k)]); T = P[I]; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); c = T.mean(1) - p; c[:, 2] = 0
        I = np.where(((f * c).sum(1) < 0)[:, None], I[:, ::-1], I); out.append((P, np.concatenate([R, R]), I))
    return join(out)
def line(Q, N, w=.0055, off=.0016):   # dark joint: a ribbon along the points Q of a skin
    Q, N = np.array(Q, float), unit(np.array(N, float)); d = unit(np.gradient(Q, axis=0)); s = np.cross(N, d) * w / 2; P = np.stack([Q + N * off + s, Q + N * off - s], 1).reshape(-1, 3); I = tris(len(Q), 2); T = P[I]; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n = np.repeat(N, 2, 0)
    return P, n, np.where(((f * n[I[:, 0]]).sum(1) < 0)[:, None], I[:, ::-1], I)
def grad(f, x, z, g, e=.004): y = f(x, z); a, b = (f(x + e, z) - f(x - e, z)) / (2 * e), (f(x, z + e) - f(x, z - e)) / (2 * e); return np.stack([-a, np.ones_like(a), -b], -1) * g   # outward, not of unit length
def on(f, x, z, g): x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); return np.stack([x, f(x, z), z], -1), grad(f, x, z, g)
def pod(f, g, x, za, zb, wide, deep, n):   # cover of a tab's rod: a half drop on the skin
    u = np.linspace(0, 1, n(8) + 1)[:, None]; k = np.sin(np.pi * u ** .8) ** .6; k[[0, -1]] = 0; a = np.linspace(0, np.pi, n(6) + 1)[None]; z = lerp(za, zb, u); G = np.stack([x - wide * k * np.cos(a), f(np.float64(x) + 0 * z, z) - g * .003 + g * (deep * k + .003) * np.sin(a), z + 0 * a], -1); P, N, I, _ = build([(G, 'x', 0, (0, g, 0))]); return P, N, I

def fit(m, lod, H, W, small, dark):
    mat = lambda k: next(i for i, x in enumerate(m.d['materials']) if x['name'] == k); white, yellow = mat('EMB120_PaintGloss_02'), mat('EMB120_PaintGloss_33'); n = lambda k: max(2, round(k * (1, .62, .42, .22)[lod])); mirror = lambda q, s: q if s > 0 else (q[0] * [-1, 1, 1], q[1] * [-1, 1, 1], q[2][:, ::-1])
    if 'VORTEX_GEN_L' in m.ix and 'mesh' not in m.N[m.ix['VORTEX_GEN_L']] or lod > 2: vg = False
    else: vg = lod < 2
    el = {g: (lambda x, z, g=g: tail.mid(x, z) + g * tail.thick(x, z)) for g in (1, -1)}
    for s, t in ((1, 'L'), (-1, 'R')):
        w = W[s]; sk = {g: (lambda x, z, g=g: w.y(g, x, z, False)) for g in (1, -1)}; raw = lambda x, z: w.raw(1, x, z)
        if vg:   # 13 on each wing, in a row from the fence outward ahead of the aileron
            L = []
            for x in 6.66 + .165 * np.arange(13): z = -.735 - .004 * (x - 6.66); L.append(vane(np.array([x, float(raw(x, z)), z]), grad(raw, np.float64(x), np.float64(z), 1), (.30, 0, 1), .046, .030, foot=lod == 0))
            P, N, I = mirror(join(L), s); m.set(f'VORTEX_GEN_{t}', [m.prim(white, P, N, I, P[:, [0, 2]] * 2.6, None, (1, 1, 1), 1.)])
            L = []   # 4 under each half of the tailplane, close behind the boot at its root
            for x in (.34, .43, .52, .61): z = float(tail.L0(x)) - .305; L.append(vane(np.array([x, float(el[-1](x, z)), z]), grad(el[-1], np.float64(x), np.float64(z), -1), (.35, 0, 1), .040, .026))
            P, N, I = mirror(join(L), s); hung(m, f'VORTEX_GEN_HT_{t}', f'TRIPO_HT_{t}', white, P, N, I)
            L = []   # 4 on each side of the fin, close behind the boot at its top
            for y in (3.24, 3.36, 3.48, 3.60): z = float(tail.FRONT(y)) - .265; X = lambda a, b: float(tail.side(a, b)); e = .01; L.append(vane(np.array([X(y, z), y, z]), (1, -(X(y + e, z) - X(y - e, z)) / (2 * e), -(X(y, z + e) - X(y, z - e)) / (2 * e)), (0, .35, 1), .040, .026))
            P, N, I = mirror(join(L), s); hung(m, f'VORTEX_GEN_FIN_{t}', 'TRIPO_FIN', white, P, N, I)
        if lod < 3:   # navigation aerial on the side of the fin
            y, z0, c0, c1, b, h = 2.63, -8.60, .30, .25, .235, .011; r = float(tail.side(y, z0 - .15)); sec = np.array([[0, 0], [.10, .5], [.55, .5], [1, .06], [.55, -.5], [.10, -.5]]); R = lambda x, c, z, k=1: np.stack([np.full(6, x), y + sec[:, 1] * h * k, z - sec[:, 0] * c], 1)
            G = np.stack([R(r - .02, c0, z0), R(r + b, c1, z0 - .045), R(r + b + .004, c1 * .97, z0 - .049, .3)]); G = np.concatenate([G, G[:, :1]], 1); q = []
            for col, idx in (('w', (1, 2, 3, 4, 5)), ('y', (5, 6, 1))): g = G[:, idx if col == 'w' else (5, 0, 1)]; T = [(g[:, i:i + 2], 'x', i, (0, 1 if (g[:, i:i + 2, 1].mean() > y) else -1, 0)) for i in range(g.shape[1] - 1)]; q.append(build(T)[:3])
            for (P, N, I), c, k in zip(q, (white, yellow), ('NAV_AERIAL', 'NAV_AERIAL_EDGE')): P, N, I = mirror((P, N, I), s); hung(m, f'{k}_{t}', 'TRIPO_FIN', c, P, N, I)
        if lod < 2:   # tabs: the joint round them on both skins, and the cover of the rod
            for part, f, hl, te, x0, x1, k, rx in ((f'ELEVATOR_{t}', el, tail.HL, tail.TE, .150, 1.260, .50, .56), (f'AILERON_{t}', sk, wing.HL, wing.TE, 6.800, 8.480, .70, 7.50)):
                L = []; zc = lambda x: lerp(hl(x), te(x), k); a = np.linspace(x0, x1, n(9) + 1)
                for g in (1, -1):
                    L.append(line(*on(f[g], a, zc(a), g)))
                    for x in (x0, x1): z = np.linspace(float(zc(x)), float(te(x)) + .004, 5); L.append(line(*on(f[g], x, z, g)))
                P, N, I = mirror(join(L), s); hung(m, f'TAB_JOINT_{t}' + part[:2], part, dark, P, N, I)
                P, N, I = mirror(pod(f[-1], -1, rx, float(hl(rx)) - .012, float(zc(rx)) - .10, .032, .036, n), s); hung(m, f'TAB_ROD_COVER_{t}' + part[:2], part, white, P, N, I)
            q = [np.array([x, float(tail.mid(x, tail.TE(x))), float(tail.TE(x))]) for x in (2.48, 2.90, 3.18, 3.42)]; hung(m, f'WICKS_ELEVATOR_{t}', f'ELEVATOR_{t}', dark, *mirror(join([rod(p, .17) for p in q]), s))
            q = [np.array([x, float(w.mid(x, wing.TE(x))), float(wing.TE(x))]) for x in (8.72, 9.03, 9.34)]; hung(m, f'WICKS_AILERON_{t}', f'AILERON_{t}', dark, *mirror(join([rod(p, .17) for p in q]), s))
            q = [np.array([x, float(w.mid(x, wing.TE(x))), float(wing.TE(x))]) for x in (9.60, 9.80)]; hung(m, f'WICKS_TIP_{t}', f'TRIPO_WING_OUT_{t}', dark, *mirror(join([rod(p, .22) for p in q]), s))
    if lod < 2:
        hung(m, 'WICKS_RUDDER', 'RUDDER_2', dark, *join([rod(np.array([0, y, float(tail.AFT(y))]), .17) for y in (2.82, 3.12)]))
        X = lambda a, b: float(tail.half(np.float64(a), np.float64(b))); L = []; e = .01   # 14 on rudder 1, on its left side only, turned to and fro
        for i, y in enumerate(np.linspace(1.30, 3.42, 14)): z = lerp(float(tail.H1(y)), float(tail.HINGE(y)), .50 + (.10 if i % 2 else -.10)); L.append(vane(np.array([X(y, z), y, z]), (1, -(X(y + e, z) - X(y - e, z)) / (2 * e), -(X(y, z + e) - X(y, z - e)) / (2 * e)), (0, .35 if i % 2 else -.35, 1), .060, .034))
        hung(m, 'VORTEX_GEN_RUDDER', 'RUDDER', white, *join(L))
        # hinge fittings, dark in the joints of both rudders and the elevators
        X = lambda a, b: float(tail.half(np.float64(a), np.float64(b)))
        def fitting(p, N, al, d, wide=.030, long=.070, up=.007): N = unit(np.array(N, float)); d = unit(np.array(d, float)); w = np.cross(N, d); F = np.array([p + d * long * .5 - w * wide / 2, p - d * long * .5 - w * wide * .32, p - d * long * .5 + w * wide * .32, p + d * long * .5 + w * wide / 2]); return box(np.vstack([F + N * up, F - N * .012]))
        for name, on_, line_, ys in (('HINGES_RUDDER', 'TRIPO_FIN', tail.H1, (1.45, 2.20, 2.85, 3.38)), ('HINGES_RUDDER_2', 'RUDDER', tail.HINGE, (1.35, 1.95, 2.50, 3.02, 3.44))):
            L = []
            for y in ys:
                z = float(line_(y)) + .012
                for s in (1, -1): L.append(fitting(np.array([s * X(y, z), y, z]), (s, 0, 0), 0, (0, -.45, 1)))
            hung(m, name, on_, dark, *join(L))
        for s, t in ((1, 'L'), (-1, 'R')):
            L = [fitting(np.array([x, float(el[-1](x, float(tail.HL(x)) + .012)), float(tail.HL(x)) + .012]), (0, -1, 0), 0, (0, 0, 1)) for x in (.42, 1.15, 2.05, 2.86)]; hung(m, f'HINGES_ELEVATOR_{t}', f'TRIPO_HT_{t}', dark, *mirror(join(L), s))
        # discharger of the nose gear: a wire that touches the ground behind the wheels
        if 'GEAR_NOSE_SLIDE' in m.ix:
            k = np.arange(4) * np.pi / 2; C = np.array([[0, -1.930, 6.205], [0, -1.985, 6.130], [0, -2.060, 6.070], [0, -2.148, 6.030]]); G = np.stack([c + .0035 * np.stack([np.cos(k), 0 * k, np.sin(k)], 1) for c in C]); G = np.concatenate([G, G[:, :1]], 1); P, N, I = [], [], []
            P = G.reshape(-1, 3); I = tris(4, 5); N = np.tile(np.stack([np.cos(np.r_[k, 0]), 0 * np.r_[k, 0], np.sin(np.r_[k, 0])], 1), (4, 1)); T = P[I]; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); I = np.where(((f * N[I[:, 0]]).sum(1) < 0)[:, None], I[:, ::-1], I); hung(m, 'WICK_NOSE_GEAR', 'GEAR_NOSE_SLIDE', dark, P, N, I)
    for t in 'LR':   # the old ones, not seen from afar
        if not vg and f'VORTEX_GEN_{t}' in m.ix: m.N[m.ix[f'VORTEX_GEN_{t}']].pop('mesh', None)
