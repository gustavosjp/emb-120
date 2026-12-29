"""LOW SPEED ALARM box: the windshield post and the cable of the compass light came down through its face. It now stands on the glareshield on the pilots' side of the foot of the post,
with the whole face clear; the light, the TEST button and the area to click go with it. The cable cover lies in the channel of the post, where it goes down behind the box, and the
bar under the compass rests on the two rails of the post. Works on pkg after plate45.py, or on the model given: python lowspd46.py <in> <out> (no extension)."""
import sys, numpy as np
from gl import Gltf
A, B = sys.argv[1:3] if len(sys.argv) > 2 else ['pkg/EMB120ER_INTERIOR'] * 2
g = Gltf(A); d = g.d; N = d['nodes']; ix = {n['name']: i for i, n in enumerate(N)}; f32 = lambda a: np.ascontiguousarray(a, np.float32)
FACE = 5.785          # metres: the face (it was at 5.842); up, z forward
MOVE = np.array([0, .012, FACE - 5.842]); FLOOR = .488   # the bottom of the box, inside the padding of the glareshield (its top is at .505 here)


def comps(P, I):   # number of the joined piece of every point
    _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); T = w[I]; p = np.arange(w.max() + 1)
    while True:
        m = p[T].min(1); q = p.copy()
        for k in range(3): np.minimum.at(q, T[:, k], m)
        q = q[q]
        if (q == p).all(): return p[w]
        p = q


def post(lo, hi):   # plane of the post towards the seats, for lo < |x| < hi: point and normal (up, forward)
    P = np.concatenate([g.acc(p['attributes']['POSITION'])[:, :3][g.acc(p['indices']).reshape(-1, 3).astype(int)] for p in g.prim('CK_POST')]).astype(float); Y = np.linspace(.58, .70, 13); Z = []
    for y in Y:   # the edges of the triangles that cross this height
        z = []
        for a, b in ((0, 1), (1, 2), (2, 0)):
            u, v = P[:, a], P[:, b]; k = (u[:, 1] - y) * (v[:, 1] - y) < 0; u, v = u[k], v[k]; q = u + (v - u) * ((y - u[:, 1]) / (v[:, 1] - u[:, 1]))[:, None]; z += [r[2] for r in q if lo <= abs(r[0]) <= hi]
        Z.append(min(z))
    s, c = np.polyfit(Y, Z, 1); n = np.array([s, -1.0]); n /= np.linalg.norm(n); assert np.abs(np.polyval([s, c], Y) - Z).max() < .002, (lo, hi, Z)
    return np.array([0, c]), n   # n points at the seats


channel, rails = post(0, .030), post(.050, .070); moved = {'box': 0, 'cable': 0, 'bar': 0}
for p in g.prim('CK_WINDOWS'):
    P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float).copy(); c = comps(P, g.acc(p['indices']).reshape(-1, 3).astype(int))
    for q in np.unique(c):
        k = c == q; Q = P[k]; lo, hi = Q.min(0), Q.max(0)
        if np.abs(Q[:, 0]).max() < .107 and lo[1] > .464 and hi[1] < .556 and lo[2] > 5.832 and hi[2] < 5.884:
            foot = Q[:, 1] < .49; Q = Q + MOVE
            if hi[0] - lo[0] > .2: Q[foot, 1] += FLOOR - Q[foot, 1].min()
            moved['box'] += 1
        elif np.abs(Q[:, 0]).max() < .012 and hi[1] - lo[1] > .2 or hi[0] - lo[0] > .1 and .65 < lo[1] and hi[1] < .675:
            what, (o, n), gap = ('cable', channel, .0010) if hi[0] < .012 else ('bar', rails, .0002)
            Q = Q + np.r_[0, n * (gap - ((Q[:, 1:] - o) @ n).min())]; moved[what] += 1
        else: continue
        P[k] = Q
    p['attributes'] = dict(p['attributes'], POSITION=g.add(f32(P), 'VEC3'))
assert moved == {'box': 6, 'cable': 2, 'bar': 1}, moved
for name in ('SCREEN_AUX_L2', 'LS_TEST_HIT', 'PR_LS_TEST'): n = N[ix[name]]; n['translation'] = [float(x) for x in np.array(n.get('translation', [0, 0, 0]), float) + MOVE]
keys = [a['samplers'][c['sampler']] for a in d['animations'] for c in a['channels'] if c['target'] == {'node': ix['PR_LS_TEST'], 'path': 'translation'}]; assert len(keys) == 1
for s in keys: s['output'] = g.add(f32(g.acc(s['output']) + MOVE), 'VEC3', None)
g.save(B); print(B, moved)
