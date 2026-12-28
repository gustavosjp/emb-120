"""Which part of the airplane uses each point of the livery sheet: python tools/liveries/kit-parts.py <model folder>  -> build/liveries/parts.npz (4096 x 4096), used by kit-psd.py"""
import os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../finish')
from gl import Gltf
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..'); g = Gltf(sys.argv[1] + '/EMB120ER'); d = g.d; n = 4096
liv = {i for i, m in enumerate(d['materials']) if m['name'].startswith('EMB120_Livery')}; names = ['']; idm = np.zeros((n, n), np.uint8); shared = np.zeros((n, n), np.uint8)
def group(m):
    for k, v in (('RUDDER', 'rudder'), ('TRIPO_FIN', 'fin'), ('ELEVATOR', 'elevator'), ('TRIPO_HT', 'tail'), ('AILERON', 'aileron'), ('NACELLE_FLAP', 'nacelle flap'), ('FLAP', 'flap'), ('TRIPO_WING', 'wing'), ('STRAKE', 'strake'), ('GEAR_DOOR_NOSE', 'nose gear doors'), ('GEAR_DOOR', 'gear doors'), ('FWD_DOOR', 'forward door'), ('BAG_DOOR', 'baggage door'), ('COWL', 'cowl'), ('OIL', 'cowl'), ('INLET', 'nacelle'), ('NACELLE', 'nacelle')):
        if k in m: return v
    return 'wing' if 'HATCH' in m and ('FUEL' in m or 'ADAPTER' in m) else 'fuselage'
for m in sorted(d['meshes'], key=lambda m: group(m['name']) not in ('fuselage', 'wing', 'nacelle')):
    k = group(m['name'])
    if k not in names: names.append(k)
    now = np.zeros((n, n), bool)
    for p in m['primitives']:
        if p['material'] not in liv: continue
        U = g.acc(p['attributes']['TEXCOORD_0']).astype(float)[g.acc(p['indices']).reshape(-1, 3).astype(int)] * n
        if 'TAIL' in k.upper() and m['name'].startswith('TRIPO_HT'): V = g.acc(p['attributes']['POSITION'])[g.acc(p['indices']).reshape(-1, 3).astype(int)]; print(m['name'], np.corrcoef(U[..., 0].ravel(), V[..., 0].ravel())[0, 1].round(3), U[..., 0].min().round(), U[..., 0].max().round())
        lo, hi = np.floor(U.min(1)).astype(int), np.ceil(U.max(1)).astype(int); s = (hi - lo).max(1); D = (U[:, 1, 0] - U[:, 0, 0]) * (U[:, 2, 1] - U[:, 0, 1]) - (U[:, 2, 0] - U[:, 0, 0]) * (U[:, 1, 1] - U[:, 0, 1]); ok = np.abs(D) > 1e-9; a = 0
        for b in (4, 16, 64, 256, 1024, 4096):
            ids = np.where(ok & (s > a) & (s <= b))[0]; a = b; step = max(1, 4000000 // (b + 1) ** 2)
            for q in range(0, len(ids), step):
                t = ids[q:q + step]; X, Y = np.meshgrid(np.arange(b + 1), np.arange(b + 1)); x = lo[t, 0][:, None] + X.ravel(); y = lo[t, 1][:, None] + Y.ravel(); A = U[t]
                u = ((x + .5 - A[:, 0, 0][:, None]) * (A[:, 2, 1] - A[:, 0, 1])[:, None] - (A[:, 2, 0] - A[:, 0, 0])[:, None] * (y + .5 - A[:, 0, 1][:, None])) / D[t][:, None]; v = ((A[:, 1, 0] - A[:, 0, 0])[:, None] * (y + .5 - A[:, 0, 1][:, None]) - (x + .5 - A[:, 0, 0][:, None]) * (A[:, 1, 1] - A[:, 0, 1])[:, None]) / D[t][:, None]
                w = (u >= -.02) & (v >= -.02) & (u + v <= 1.02) & (x >= 0) & (y >= 0) & (x < n) & (y < n); now[y[w], x[w]] = True
    shared[now & (idm == names.index(k))] = 1; idm[now] = names.index(k)
np.savez_compressed(ROOT + '/build/liveries/parts.npz', id=idm, names=names, shared=shared); print(names, round((idm > 0).mean(), 3))
