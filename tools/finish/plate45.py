"""The registration on the instrument panel becomes a small sheet of its own (EMB120_PLATE), so each livery can bring its own without repeating the sheets of the cockpit.
The sheets themselves come from tools/liveries/build.py. Works on pkg after efb44.py."""
import copy, numpy as np
from gl import Gltf
F = 'pkg/EMB120ER_INTERIOR'; g = Gltf(F); d = g.d; f32 = lambda a: np.ascontiguousarray(a, np.float32)
assert all(m['name'] != 'EMB120_CkPlate' for m in d['materials']), 'already done'
p = g.prim('CK_MAIN_PANEL_EMIS')[0]; P, N, U = (g.acc(p['attributes'][k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); J = g.acc(p['indices']).reshape(-1, 3).astype(int)
X0, Y0, X1, Y1 = 2822.6, 883.2, 2938.2, 926.2   # the plate in the sheet of the cockpit, in units of 4096
def on_panel(x, y):   # the point of the panel that shows this point of the sheet
    q = np.array([x, y]) / 4096; a, b, c = (U[J[:, k]] for k in range(3)); e, f, w = b - a, c - a, q - a; D = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]; ok = np.abs(D) > 1e-12; D = np.where(ok, D, 1)
    s, t = (w[:, 0] * f[:, 1] - w[:, 1] * f[:, 0]) / D, (e[:, 0] * w[:, 1] - e[:, 1] * w[:, 0]) / D; i = np.where(ok & (s > -1e-6) & (t > -1e-6) & (s + t < 1 + 1e-6))[0]; assert len(i), (x, y)
    i = i[0]; k = np.array([1 - s[i] - t[i], s[i], t[i]]); n = k @ N[J[i]]; n /= np.linalg.norm(n); return k @ P[J[i]] + n * .0004, n
V = [on_panel(x, y) for x, y in ((X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1))]; q, n = np.array([v[0] for v in V]), np.array([v[1] for v in V]); side = np.cross(q[1] - q[0], q[2] - q[0]) @ n[0] > 0
def image(name): d['images'].append({'uri': f'../texture/{name}.PNG'}); d['textures'].append({'sampler': 0, 'source': len(d['images']) - 1}); return {'index': len(d['textures']) - 1}
m = copy.deepcopy(d['materials'][p['material']]); m['name'] = 'EMB120_CkPlate'; m.pop('extensions', None); m.pop('normalTexture', None); m.pop('occlusionTexture', None)
m['pbrMetallicRoughness'] = {'baseColorTexture': image('EMB120_PLATE_ALBD'), 'metallicFactor': 0, 'roughnessFactor': .55}; m['emissiveTexture'] = image('EMB120_PLATE_EMIS'); d['materials'].append(m)
t = q[1] - q[0]; t /= np.linalg.norm(t)
g.prim('CK_MAIN_PANEL_EMIS').append({'attributes': {'POSITION': g.add(f32(q), 'VEC3'), 'NORMAL': g.add(f32(n), 'VEC3'), 'TANGENT': g.add(f32(np.c_[np.tile(t, (4, 1)), np.full(4, 1.)]), 'VEC4'), 'TEXCOORD_0': g.add(f32([[0, 0], [1, 0], [1, 1], [0, 1]]), 'VEC2')},
    'indices': g.add(np.array([0, 1, 2, 0, 2, 3] if side else [0, 2, 1, 0, 3, 2], np.uint16)[:, None], 'SCALAR', 34963), 'material': len(d['materials']) - 1})
g.save(F); print('plate', q.round(4).tolist(), 'side', side)
