"""Shapes of the tail for aft52.py: fin with its curved top, fixed fairing and boom, rudder, tailplane and elevators with their horns, as on photos of the real one.
Everything is a height over a plan, in glTF metres (x left, y up, z forward). Parts are lists of (points [m][n][3], paint chart); the skins of one part share the normals where they meet."""
import numpy as np

lerp = lambda a, b, t: a + (b - a) * t
def sm(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def curve(L):   # monotone curve through (x, y), x rising; straight on beyond the ends
    X, Y = np.array(L, float).T; h = np.diff(X); d = np.diff(Y) / h; m = np.r_[d[0], [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d, d[1:])], d[-1]]
    def f(x):
        x = np.asarray(x, float); i = np.clip(np.searchsorted(X, x, 'right') - 1, 0, len(h) - 1); t = (x - X[i]) / h[i]; T = np.clip(t, 0, 1); u = 1 - T
        y = u * u * (1 + 2 * T) * Y[i] + u * u * T * h[i] * m[i] + T * T * (1 + 2 * u) * Y[i + 1] - T * T * u * h[i] * m[i + 1]; return y + np.where(t < 0, t * h[i] * d[0], 0) + np.where(t > 1, (t - 1) * h[i] * d[-1], 0)
    return f

# ---- fin. Lines as in tools/lib/fin.mjs: rudder hinge, trailing edge, leading edge without the dorsal part, front with it, crown of the hull and the paint's unrolling at the foot
HINGE = lambda y: -9.47 - (y - 1.05) * .495   # of rudder 2, the aft one
H1 = lambda y: -9.000 - (y - .92) * .515       # of rudder 1, ahead of it
AFT = lambda y: -9.985 - (y - 1.05) * .4133
LEAD = lambda y: -7.61 - (y - 2.03) * .76
FRONT = curve([[1.20, -3.77], [1.53, -5.10], [1.78, -6.15], [1.98, -6.97], [2.12, -7.42], [2.28, -7.76], [2.45, -7.93], [2.70, -8.119], [3.70, -8.879]])
HULL = curve([[-10.1, .655], [-9.6, .800], [-9.1, .900], [-8.6, .975], [-8.1, 1.045], [-7.6, 1.108], [-7.1, 1.170], [-6.6, 1.213], [-6.1, 1.252], [-5.6, 1.269], [-5.1, 1.279], [-4.1, 1.289], [-3.4, 1.292]])
HOLE = curve([[-10.1, .075], [-9.6, .105], [-9.1, .150], [-8.6, .200], [-7.6, .200], [-7.1, .165], [-6.6, .150], [-6.1, .110], [-4.6, .090], [-4.2, .030], [-3.7, .004]])
RTOP, GAP = 3.560, .014   # top of the rudder; the fixed fairing begins just above it
BEND = [(3.60, -8.803), (3.72, -8.900), (3.82, -8.997), (3.91, -9.110), (3.985, -9.240), (4.040, -9.390), (4.075, -9.570), (4.090, -9.800), (4.090, -10.20), (4.080, -10.42), (4.060, H1(4.06) + GAP)]   # the leading edge curves over the tailplane
_y = np.r_[np.linspace(1.25, 1.98, 40), np.linspace(1.98, 2.7, 60)[1:], np.linspace(2.7, 3.50, 12)[1:]]
_o = np.vstack([np.c_[_y, FRONT(_y)], BEND]); _s = np.r_[0, np.cumsum(np.hypot(*np.diff(_o, axis=0).T))]
_oy, _oz = curve(np.c_[_s, _o[:, 0]]), curve(np.c_[_s, _o[:, 1]]); _t = np.linspace(0, _s[-1], 900); EDGE = np.c_[_oy(_t), _oz(_t)]
axis = lambda z: 3.965 + (-11.0 - z) * .10; radius = curve([[-11.62, .053], [-11.3, .066], [-11.2, .070]])   # boom
TOPS = [(4.060, H1(4.06) + GAP), (4.056, -11.000), (4.054, -11.055), (4.054, -11.105), (4.055, -11.150), (4.056, -11.190), (4.057, -11.230), (axis(-11.30) + .066, -11.300)]
FEET = [(RTOP + GAP, H1(RTOP + GAP) + GAP), (RTOP + GAP, -10.700), (RTOP + GAP, -10.950), (3.592, -11.025), (3.672, -11.075), (3.780, -11.130), (3.868, -11.190), (axis(-11.30) - .066, -11.300)]
def along(L, n): L = np.array(L, float); s = np.arange(len(L)); q = np.linspace(0, len(L) - 1, n); return np.c_[curve(np.c_[s, L[:, 0]])(q), curve(np.c_[s, L[:, 1]])(q)]
_e2 = np.vstack([EDGE, along(TOPS, 60)[1:]]); _f2 = along(FEET[3:], 60)
def near(y, z, L): q = np.stack([np.ravel(y), np.ravel(z)], 1); return np.array([np.sqrt(((L - p) ** 2).sum(1).min()) for p in q]).reshape(np.shape(y))
def half(y, z):   # a 9.7 % section over fin and rudder together, the thin dorsal blade ahead of it
    zl = LEAD(y); c = zl - AFT(y); s = (zl - z) / c; q = np.clip(s, 0, 1); foil = 5 * .097 * c * (.2969 * np.sqrt(q) - .126 * q - .3516 * q ** 2 + .2843 * q ** 3 - .1015 * q ** 4)
    d = np.maximum(FRONT(y) - z, 0); blade = np.minimum(.13, .014 + .040 * d) * np.sqrt(np.minimum(1, d / .05)); k = np.where(s <= 0, 1, np.clip(1 - s / .35, 0, 1) ** 2)
    return np.maximum(.0035, foil + np.maximum(0, blade - foil) * k)
def side(y, z, foot=None):   # half width of the fixed fin, its fairing and boom at height y, station z
    y, z = np.broadcast_arrays(np.asarray(y, float), np.asarray(z, float)); T = half(np.minimum(y, 3.70), z)
    T = lerp(T, np.interp(z, [-11.6, -11.25, -11.0, -10.7], [.054, .0705, .090, .104]), sm(3.58, 3.84, y) * sm(-9.7, -10.7, z)); d = near(y, z, _e2); d = np.where((z < -10.95) & (y < 3.95), np.minimum(d, near(y, z, _f2)), d)
    E = np.sqrt(.09 * d + (1.5 * d) ** 2) + 1e-6; w = (T ** -4. + E ** -4.) ** -.25; r = np.sqrt(np.maximum(radius(z) ** 2 - (y - axis(z)) ** 2, 0)); w = lerp(w, r, sm(-11.17, -11.29, z))
    if foot is not None: g = np.clip(1 - np.maximum(0, y - foot(z)) / .16, 0, 1) ** 2.4; w = np.maximum(w, lerp(w, HOLE(z) + .030, g) * np.minimum(1, d / .02))
    return w
def rail(L, n):   # points of the outline by station
    return along(L, n)
def fin(n, foot=HULL):
    """n(k): number of steps at this level of detail. Fixed fin with fairing and boom"""
    hb = -8.984; zb = [-3.95, -7.15, -7.55, -8.05, -8.40, -8.70, hb]; at = lambda y, z: _t[np.hypot(EDGE[:, 0] - y, EDGE[:, 1] - z).argmin()]; so = [0, at(2.12, -7.42), at(2.45, -7.93), at(3.60, -8.803), at(4.04, -9.39), at(4.09, -9.80), _s[-1]]; k = [9, 9, 9, 7, 4, 5]; t = np.concatenate([i + np.arange(n(c)) / n(c) for i, c in enumerate(k)] + [[len(k)]])
    q = np.arange(len(zb)); Z0, S1 = np.interp(t, q, zb), np.interp(t, q, so); VS = (4.06 - RTOP - GAP) / (4.06 - float(foot(hb))); V = 1 - np.array([0, .0025, .008, .018, .036, .065, .105, VS, .24, .35, .46, .58, .70, .81, .89, .94, .975, 1, 1.02])
    if n(10) < 9: V = V[[0, 1, 3, 5, 6, 7, 9, 11, 13, 15, 17, 18]]
    if n(10) < 5: V = V[[0, 1, 3, 4, 6, 9, 10]]
    y0, y1, z1 = foot(Z0), _oy(S1), _oz(S1); y0[-1] = foot(hb); y, z = y0 + (y1 - y0) * V[:, None], Z0 + (z1 - Z0) * V[:, None]; z[:, -1] = H1(y[:, -1]) + GAP; x = side(y, z, foot); x[0] = 0
    main = np.stack([x, y, z], -1); cove = np.stack([main[:, -1], main[:, -1] + [0, 0, .115], (main[:, -1] + [0, 0, .115]) * [0, 1, 1]], 1); cove = cove[(y[:, -1] < RTOP + .05)]
    A, B = along(FEET, n(14) + 1), along(TOPS, n(14) + 1); v = 1 - (1 - V[V > 1 - VS - 1e-9])[::-1] / VS; v = np.sort(np.r_[v, .10, .30, .50] if n(10) > 6 else v); Y, Z = A[:, :1] + (B - A)[:, :1] * v, A[:, 1:] + (B - A)[:, 1:] * v; Z[0] = H1(Y[0]) + GAP
    X = side(Y, Z); X[0] = side(Y[0], Z[0], foot); X[:, -1] = 0; X[4 * len(X) // 7:, 0] = 0; top = np.stack([X, Y, Z], -1); a = np.pi * v; rings = [np.stack([r * np.sin(a), axis(z) - r * np.cos(a), np.full(len(a), z)], -1) for z, r in ((-11.30, .066), (-11.45, .060), (-11.585, .054), (-11.603, .049), (-11.610, .038), (-11.612, 0))]; rings[0] = top[-1]
    under = np.stack([top[:, 0], top[:, 0] * [0, 1, 1]], 1); under = under[:4 * len(X) // 7 + 1]
    return [(g * [s, 1, 1], 'port' if s > 0 else 'star', c, d or (s, 0, 0)) for s in (1, -1) for g, c, d in ((main, 0, 0), (top, 0, 0), (np.array(rings), 0, 0), (cove, 1, (0, 0, -1)), (under, 1, (0, -1, 0)))]
def rudder1(n):   # the forward one: round nose on its hinge, open at the back round the nose of rudder 2
    out = []; m = n(11); v = np.linspace(0, 1, m + 1)[:, None]; yh, ya = lerp(.950, RTOP, v), lerp(.886, RTOP, v); zh, za = H1(yh), HINGE(ya) + GAP; h0 = half(yh, zh) - .001; a = np.linspace(0, np.pi / 2, n(6) + 1)[None]; k = np.linspace(0, 1, n(6) + 1)[None, 1:]
    y, z = lerp(yh, ya, k), lerp(zh, za, k); x = lerp(half(y, z), h0, np.maximum(0, 1 - k * 4)); G = np.stack([np.hstack([h0 * np.sin(a), x]), np.hstack([yh + 0 * a, y]), np.hstack([zh + h0 * np.cos(a), z])], -1); e = G[:, -1]; f = e + [0, 0, .085]; cove = np.stack([e, f, f * [0, 1, 1]], 1)
    for s in (1, -1):
        c = 'port' if s > 0 else 'star'; out.append((G * [s, 1, 1], c, 0, (s, 0, 0))); out.append((cove * [s, 1, 1], c, 3, (0, 0, -1))); out += [(np.stack([r, r * [0, 1, 1]]) * [s, 1, 1], c, i, (0, 2 * i - 3, 0)) for r, i in ((G[0], 1), (G[-1], 2))]
    return out
def rudder(n):
    out = []; m = n(11); v = np.linspace(0, 1, m + 1)[:, None]; yh, ya = lerp(.885, RTOP, v), lerp(.790, RTOP, v); zh, za = HINGE(yh), AFT(ya); h0 = half(yh, zh) - .001; a = np.linspace(0, np.pi / 2, n(6) + 1)[None]; k = np.linspace(0, 1, n(9) + 1)[None, 1:]
    y, z = lerp(yh, ya, k), lerp(zh, za, k); x = lerp(half(y, z), h0, np.maximum(0, 1 - k * 9 / 2)); X = np.hstack([h0 * np.sin(a), x, 0 * ya]); Y = np.hstack([yh + 0 * a, y, ya]); Z = np.hstack([zh + h0 * np.cos(a), z, za - .002]); G = np.stack([X, Y, Z], -1)
    for s in (1, -1):
        out.append((G * [s, 1, 1], 'port' if s > 0 else 'star', 0, (s, 0, 0))); out += [(np.stack([r, r * [0, 1, 1]]) * [s, 1, 1], 'port' if s > 0 else 'star', c, (0, 2 * c - 3, 0)) for r, c in ((G[0], 1), (G[-1], 2))]
    return out

# ---- tailplane and elevators
XF, XE, XT = 2.965, 2.985, 3.475   # end of the fixed part, inner edge of the horn, tip
HL = lambda x: -10.540 - .306 * x                        # elevator hinge, two thirds of the chord
TE = lambda x: -11.187 - .2075 * x
def LE(x): d = np.clip((x - 2.70) / (XF - 2.70), 0, 1); return -9.335 - .466 * x - .17 * (1 - np.sqrt(1 - .985 * d ** 2.6))   # its corner is rounded off
L0 = lambda x: -9.335 - .466 * x
SEC = curve([[0, 0], [.01, .018], [.03, .029], [.09, .043], [.16, .050], [.24, .0545], [.31, .0575], [.39, .0585], [.46, .058], [.54, .055], [.61, .051], [.69, .044], [.76, .037], [.84, .027], [.92, .015], [1, .002]])
cap = lambda d, D: np.sqrt(np.maximum(0, 1 - (1 - np.clip(d / D, 0, 1)) ** 2))
def mid(x, z): s = (L0(x) - z) / (L0(x) - TE(x)); return lerp(4.005 - .010 * x, 3.868 + .005 * x, s)
def thick(x, z, lead=L0):
    l = lead(x); c = l - TE(x); s = np.clip((l - z) / c, 0, 1); q = np.where(s < .01, .018 * np.sqrt(np.maximum(s, 0) / .01), SEC(s)); return q * (L0(x) - TE(x))
HX = -11.115   # nose of the horn at its inner edge
def HF(x): u = np.clip((x - XE) / (XT - XE), 0, 1); return HX - .05 * u - .36 * (1 - np.sqrt(1 - np.clip((u - .22) / .78, 0, 1) ** 2.2 * .985))   # front of the horn, round into the tip
def tailplane(n):
    x = np.r_[np.linspace(0, .3, n(3) + 1), np.linspace(.3, 2.70, n(9) + 1)[1:], 2.70 + (XF - 2.70) * np.sin(np.linspace(0, np.pi / 2, n(8) + 1))[1:]][:, None]; s = np.linspace(0, 1, n(18) + 1)[None] ** 1.7; zl, zh = LE(x), HL(x) + GAP; z = lerp(zl, zh, s); h = thick(x, z, LE) * cap(XF - x + .0004, .030); y = mid(x, z); out = []
    U, D = (np.stack([x + 0 * z, y + g * h, z], -1) for g in (1, -1)); U[:, 0, 1] = D[:, 0, 1] = y[:, 0]; end = np.stack([U[-1], D[-1]])
    c = [np.stack([G[:, -1], G[:, -1] + [0, 0, .11]], 1) for G in (U, D)]; wall = np.stack([c[0][:, 1], c[1][:, 1]], 1)
    for sg in (1, -1): out += [(G * [sg, 1, 1], k, q, e) for G, k, q, e in ((U, 'up', 0, (0, 1, 0)), (D, 'low', 0, (0, -1, 0)), (end, 'low', 1, (sg, 0, 0)), (c[0], 'up', 1, (0, -1, 0)), (c[1], 'low', 1, (0, 1, 0)), (wall, 'low', 2, (0, 0, -1)))]
    return out
def elevator(n, sg):
    """in the aircraft's frame; hinged on the line HL at mid height"""
    X0 = .128; x = np.linspace(X0, XE, n(11) + 1)[:, None]; r = lambda x: thick(x, HL(x)); k = np.linspace(0, 1, n(9) + 1)[None]; a = np.linspace(0, np.pi / 2, n(5) + 1)[None, :-1]; out = []; tail = lambda x: lerp(HL(x), TE(x), k)
    z = np.hstack([HL(x) + r(x) * np.cos(a), tail(x)]); h = np.hstack([r(x) * np.sin(a), thick(x, tail(x))]); y = np.hstack([mid(x, HL(x)) + 0 * a, mid(x, tail(x))]); I = [np.stack([x + 0 * z, y + g * h, z], -1) for g in (1, -1)]
    u = np.sin(np.linspace(0, np.pi / 2, n(9) + 1))[:, None]; b = np.linspace(0, 1, n(9) + 1)[None, :-1] ** 1.7; xx = XE + (XT - XE) * u; z = np.hstack([HF(xx) + (np.minimum(HL(xx), HF(xx) - .20) - HF(xx)) * b, lerp(np.minimum(HL(xx), HF(xx) - .20), TE(xx), k)]); xt = 3.475 - .145 * np.clip((z + 11.908) / .75, 0, 1); x2 = XE + (xt - XE) * u
    h = thick(x2, z) * cap(HF(xx) - z, .085) * cap((1 - u) * (XT - XE) + .0012, .055); y = mid(x2, z); h = np.maximum(h, .0008); O = [np.stack([x2, y + g * h, z], -1) for g in (1, -1)]
    f = b.shape[1]; O[0][:, 0, 1] = O[1][:, 0, 1] = y[:, 0]; step = np.stack([O[0][0], O[1][0]])[:, :f + 1]; parts = [(I[0], 'up', 0, (0, 1, 0)), (I[1], 'low', 0, (0, -1, 0)), (O[0], 'up', 0, (0, 1, 0)), (O[1], 'low', 0, (0, -1, 0)), (np.stack([I[0][0], I[1][0]]), 'low', 1, (-sg, 0, 0)), (step, 'low', 2, (-sg, 0, 0))]
    parts += [(np.stack([q[0][:, -1], q[1][:, -1]], 1), 'low', 3, (0, 0, -1)) for q in (I, O)] + [(np.stack([O[0][-1], O[1][-1]]), 'low', 4, (sg, 0, 0))]
    return [(G * [sg, 1, 1], c, q, e) for G, c, q, e in parts]
