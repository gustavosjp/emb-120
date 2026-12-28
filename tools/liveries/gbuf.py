"""Views of the finished airplane for the previews of the liveries, without a graphics card: for every pixel of a view, which point of which sheet is seen.
Made once from the compiled sources (gbuf.npz); each livery is then only a look-up. python tools/liveries/gbuf.py <model folder> <texture folder>"""
import os, sys, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../finish')
from gl import Gltf
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..'); M, TX = sys.argv[1:3]
g = Gltf(M + '/EMB120ER'); d = g.d; N = d['nodes']
SKIP = ('PROP_DISC', 'PROP_SLOW', 'CLICK', 'HITBOX', '_HIT', 'COLLISION', 'BLUR', 'ICE_', 'WIN_SIGN', 'BEACON_FLASH', 'BEACON_BEAM', 'BEACON_HALO', 'FUEL_STICK', 'DEFUEL_JET', 'CKPROXY', 'STICK')
SKIPM = ('Collision', 'Hitbox', 'PropDisc', 'Ice', 'Beacon', 'LampBeam', 'WinPane', 'Wshield', 'LdgCover', 'NavCover', 'Halo')
def quat(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
# the rest pose of the file, except the parts whose animation starts somewhere else (gear, blades): first frame of the preview, as the simulator parks it
POSE = {'GEAR': 1.0, 'FLAP': 0.0, 'BLADE': 0.34, 'ELEVATOR': 0.5, 'RUDDER': 0.5, 'AILERON': 0.5}
pose = {}
for a in d.get('animations', []):
    nm = a.get('name', ''); f = next((v for k, v in POSE.items() if nm.startswith(k)), None)
    if f is None: f = 0.0
    for c in a['channels']:
        s = a['samplers'][c['sampler']]; t = g.acc(s['input'])[:, 0]; v = g.acc(s['output']); T = t[0] + f * (t[-1] - t[0]); i = min(np.searchsorted(t, T), len(t) - 1)
        pose.setdefault(c['target']['node'], {})[c['target']['path']] = v[i]
tris = []; mats = []
def walk(i, R, T):
    n = N[i]; p = pose.get(i, {}); q = p.get('rotation', n.get('rotation', [0, 0, 0, 1])); t = np.array(p.get('translation', n.get('translation', [0, 0, 0])), float); s = np.array(p.get('scale', n.get('scale', [1, 1, 1])), float)
    r = quat(np.array(q, float) / np.linalg.norm(q)); T = R @ t + T; R = R @ r * s
    if any(k in n.get('name', '').upper() for k in SKIP): return
    if 'mesh' in n:
        for pr in d['meshes'][n['mesh']]['primitives']:
            mi = pr['material']; m = d['materials'][mi]
            if any(k in m['name'] for k in SKIPM) or 'indices' not in pr: continue
            V = g.acc(pr['attributes']['POSITION']).astype(np.float64) @ R.T + T; J = g.acc(pr['indices']).reshape(-1, 3).astype(int); U = g.acc(pr['attributes']['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in pr['attributes'] else np.zeros((len(V), 2))
            NN = g.acc(pr['attributes']['NORMAL']).astype(np.float64)[:, :3] @ R.T
            tris.append((V[J], U[J], NN[J])); mats.append(np.full(len(J), mi))
    for c in n.get('children', []): walk(c, R, T)
for r in d['scenes'][0]['nodes']: walk(r, np.eye(3), np.zeros(3))
P = np.concatenate([t[0] for t in tris]); U = np.concatenate([t[1] for t in tris]); NR = np.concatenate([t[2] for t in tris]); MI = np.concatenate(mats); print(len(P), 'triangles', P.min((0, 1)).round(2), P.max((0, 1)).round(2))
liv = np.array([m['name'].startswith('EMB120_Livery') for m in d['materials']])
flat = np.zeros((len(d['materials']), 3)); cache = {}
for i, m in enumerate(d['materials']):   # what is not livery gets the mean colour of its sheet; the prints get their own sheet below
    b = m.get('pbrMetallicRoughness', {}); f = np.array(b.get('baseColorFactor', [1, 1, 1, 1])[:3]); k = b.get('baseColorTexture', {}).get('index'); c = f
    if k is not None:
        u = os.path.basename(d['images'][d['textures'][k].get('source', d['textures'][k].get('extensions', {}).get('MSFT_texture_dds', {}).get('source'))]['uri'])
        if u not in cache: cache[u] = np.asarray(Image.open(TX + '/' + u).convert('RGBA').resize((1024, 1024), Image.BOX)) if u != 'EMB120_LIVERY.PNG' else np.zeros((1, 1, 4), np.uint8)
        if not liv[i]: c = (cache[u].reshape(-1, 4).mean(0)[:3] / 255) ** 2.2 * f
    flat[i] = c
texid = {}; names = [k for k in cache]
matt = np.full(len(d['materials']), -1); tint = np.array([m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3] for m in d['materials']])
for i, m in enumerate(d['materials']):
    k = m.get('pbrMetallicRoughness', {}).get('baseColorTexture', {}).get('index')
    if k is not None and not liv[i]: matt[i] = names.index(os.path.basename(d['images'][d['textures'][k].get('source', d['textures'][k].get('extensions', {}).get('MSFT_texture_dds', {}).get('source'))]['uri']))
sheets = np.stack([np.broadcast_to(cache[n], (1024, 1024, 4)) for n in names])
def view(name, W, H, eye, to, fov=None, half=None):   # fov in degrees, or half the width in metres for a view without perspective
    eye, to = np.array(eye, float), np.array(to, float); f = to - eye; f /= np.linalg.norm(f); rt = np.cross(f, [0, 1, 0]); rt /= np.linalg.norm(rt); up = np.cross(rt, f)
    Q = P - eye; x, y, z = Q @ rt, Q @ up, Q @ f
    if fov: k = W / 2 / np.tan(np.radians(fov / 2)); zc = np.maximum(z, .1); sx, sy = W / 2 + x / zc * k, H / 2 - y / zc * k
    else: k = W / 2 / half; zc = None; sx, sy = W / 2 + x * k, H / 2 - y * k
    zb = np.full(W * H, np.inf); tb = np.full(W * H, -1, np.int32); bb = np.zeros((W * H, 2), np.float32)
    x0, x1, y0, y1 = np.floor(sx.min(1)), np.ceil(sx.max(1)), np.floor(sy.min(1)), np.ceil(sy.max(1)); w, h = x1 - x0 + 1, y1 - y0 + 1
    D = (sx[:, 1] - sx[:, 0]) * (sy[:, 2] - sy[:, 0]) - (sx[:, 2] - sx[:, 0]) * (sy[:, 1] - sy[:, 0]); ok = (np.abs(D) > 1e-9) & (x1 >= 0) & (y1 >= 0) & (x0 < W) & (y0 < H) & (z.min(1) > .1)
    size = np.maximum(w, h); lo = 0
    for hi in (2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 4096):
        ids = np.where(ok & (size > lo) & (size <= hi))[0]; lo = hi
        step = max(1, int(3e6 // (hi * hi)))
        for a in range(0, len(ids), step):
            t = ids[a:a + step]; ww, hh = int(w[t].max()), int(h[t].max()); gx, gy = np.meshgrid(np.arange(ww), np.arange(hh)); X = x0[t][:, None] + gx.ravel()[None]; Y = y0[t][:, None] + gy.ravel()[None]
            u = ((X + .5 - sx[t, 0][:, None]) * (sy[t, 2] - sy[t, 0])[:, None] - (sx[t, 2] - sx[t, 0])[:, None] * (Y + .5 - sy[t, 0][:, None])) / D[t][:, None]
            v = ((sx[t, 1] - sx[t, 0])[:, None] * (Y + .5 - sy[t, 0][:, None]) - (X + .5 - sx[t, 0][:, None]) * (sy[t, 1] - sy[t, 0])[:, None]) / D[t][:, None]
            m = (u >= 0) & (v >= 0) & (u + v <= 1) & (X >= 0) & (Y >= 0) & (X < W) & (Y < H); r, c = np.where(m); u, v = u[m], v[m]; tt = t[r]; px = (Y[m] * W + X[m]).astype(np.int64)
            if not len(px): continue
            if fov: iz = (1 - u - v) / z[tt, 0] + u / z[tt, 1] + v / z[tt, 2]; zz = 1 / iz; u, v = u / z[tt, 1] * zz, v / z[tt, 2] * zz
            else: zz = (1 - u - v) * z[tt, 0] + u * z[tt, 1] + v * z[tt, 2]
            o = np.lexsort((zz, px)); px, zz, tt, u, v = px[o], zz[o], tt[o], u[o], v[o]; first = np.r_[True, px[1:] != px[:-1]]; px, zz, tt, u, v = px[first], zz[first], tt[first], u[first], v[first]
            near = zz < zb[px]; px = px[near]; zb[px] = zz[near]; tb[px] = tt[near]; bb[px] = np.stack([u[near], v[near]], 1)
    hit = np.where(tb >= 0)[0]; t = tb[hit]; b = bb[hit]; wgt = np.stack([1 - b.sum(1), b[:, 0], b[:, 1]], 1)[..., None]; uv = (U[t] * wgt).sum(1); n = (NR[t] * wgt).sum(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    p = (P[t] * wgt).sum(1); vd = eye - p if fov else np.broadcast_to(-f, p.shape); n = np.where(((n * vd).sum(1) < 0)[:, None], -n, n)
    m = MI[t]; col = np.zeros((len(t), 3), np.float32); L = liv[m]; q = ~L; ti = matt[m[q]]; iu = (uv[q] % 1 * 1023.99).astype(int); s = np.where(ti[:, None] >= 0, sheets[np.maximum(ti, 0), iu[:, 1], iu[:, 0]][:, :3] / 255., 0) ** 2.2
    col[q] = np.where(ti[:, None] >= 0, s * tint[m[q]], flat[m[q]])
    return {f'{name}_size': np.array([W, H]), f'{name}_px': hit.astype(np.int32), f'{name}_uv': uv.astype(np.float32), f'{name}_n': n.astype(np.float16), f'{name}_liv': L, f'{name}_col': col.astype(np.float16)}
out = {}
C = (0, 1.02, -1.75)
SS = 2
out |= view('left', 1500 * SS, 560 * SS, (60, 1.02, -1.75), C, half=10.6); out |= view('right', 1500 * SS, 560 * SS, (-60, 1.02, -1.75), C, half=10.6)
out |= view('top', 1100 * SS, 1100 * SS, (.01, 60, -1.75), (0, 0, -1.7501), half=10.6)
out |= view('ql', 1200 * SS, 640 * SS, (22, 9, 21), (0, .7, -1.2), fov=36); out |= view('qr', 1200 * SS, 640 * SS, (-24, 5, 17), (0, .9, -1.6), fov=36)
os.makedirs(ROOT + '/build/liveries', exist_ok=True); np.savez(ROOT + '/build/liveries/gbuf.npz', **out); 
# the small copy that the paintkit uses for its previews and thumbnails
def shade(n, s): s = np.array(s) / np.linalg.norm(s); return (.42 + .22 * n[:, 1] + .72 * np.clip(n @ s, 0, 1)) * 1.07
kit = {}
for v, t, s in (('left', 'left', (.55, .62, .30)), ('right', 'right', (-.55, .62, .30)), ('ql', 'front', (.60, .60, .52))):
    W, H = out[v + '_size']; px = out[v + '_px']; k = (px % W % 2 == 0) & (px // W % 2 == 0); L = out[v + '_liv'][k]; sh = shade(out[v + '_n'][k].astype(np.float32), s)
    kit |= {t + '_size': np.array([W // 2, H // 2]), t + '_px': (px[k] // W // 2 * (W // 2) + px[k] % W // 2).astype(np.int32), t + '_uv': np.where(L[:, None], np.round(out[v + '_uv'][k] % 1 * 65534), 65535).astype(np.uint16), t + '_shade': np.clip(sh * 127, 0, 255).astype(np.uint8),
            t + '_col': (np.clip(out[v + '_col'][k] * sh[:, None], 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)}
np.savez_compressed(ROOT + '/docs/paintkit/views.npz', **kit); print('ok')
