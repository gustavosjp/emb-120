"""Pictures of the liveries without the simulator: python tools/liveries/preview.py <id ...|all>  -> build/liveries/<id>.<view>.jpg"""
import os, sys, glob, numpy as np
from PIL import Image
from compose import compose, load_base, LIN, ROOT
B = ROOT + '/build/liveries'; ids = sys.argv[1:]; ids = [os.path.basename(f)[:-4] for f in glob.glob(ROOT + '/assets/livery/paint/*.png')] if ids == ['all'] else ids
VIEWS = os.environ.get('VIEWS', 'left,right,top,ql,qr').split(','); N = 8192; Z = np.load(B + '/gbuf.npz'); G = {v: {k: Z[f'{v}_{k}'] for k in ('size', 'px', 'uv', 'n', 'liv', 'col')} for v in VIEWS}; base = load_base(N); T = {}
for v in VIEWS: q = G[v]['uv'][G[v]['liv']] % 1; T[v] = ((q[:, 1] * N).astype(int), (q[:, 0] * N).astype(int)); G[v]['b'] = base[T[v]][None]   # only the points that are seen
del base
def shade(v, g):
    n = g['n'].astype(np.float32); s = np.array({'left': [.55, .62, .30], 'right': [-.55, .62, .30], 'top': [.3, .9, .25], 'ql': [.60, .60, .52], 'qr': [-.62, .55, .55]}[v], np.float32); s /= np.linalg.norm(s)
    return (.42 + .22 * n[:, 1:2] + .72 * np.clip(n @ s, 0, 1)[:, None]) * np.float32([1.0, .99, .97])
SH = {v: shade(v, G[v]) for v in VIEWS}
for i in ids:
    t = np.asarray(Image.open(f'{ROOT}/assets/livery/paint/{i}.png').convert('RGB'))
    for v in VIEWS:
        g = G[v]; W, H = g['size']; L = g['liv']; c = g['col'].astype(np.float32).copy(); p = compose(t[T[v]][None], g['b'], False)[0]
        a = p[:, 3:4] / 255.; c[L] = LIN[p[:, :3]] * a + .012 * (1 - a); c = np.clip(c * SH[v] * 1.08, 0, 1) ** (1 / 2.2)
        y = np.linspace(0, 1, H)[:, None, None]; im = np.broadcast_to(np.float32([.62, .71, .80]) * (1 - y) + np.float32([.80, .83, .85]) * y, (H, W, 3)).copy().reshape(-1, 3); im[g['px']] = c
        Image.fromarray((im.reshape(H, W, 3) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.BOX).save(f'{B}/{i}.{v}.jpg', quality=93)
    print(i, flush=True)
