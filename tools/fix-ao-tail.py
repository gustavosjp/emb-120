"""Second step of the shading bake: python tools/fix-ao-tail.py <baked.png> tools/data/livery_ao.png
Faces of the tail that lie inside another part (skirt of the fin, nose of the rudder, root of the strakes) come out black and their dark spreads over the visible paint beside them.
In the tail of both side views every such spot is filled from the shading round it."""
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]; im = Image.open(src).convert('L'); A = np.asarray(im).astype(np.float64); k = A.shape[0] / 1024
def box(M, r):   # mean over a square of side 2r + 1
    P = np.pad(M, ((r + 1, r), (r + 1, r)), 'edge').cumsum(0).cumsum(1); n = 2 * r + 1; return (P[n:, n:] - P[:-n, n:] - P[n:, :-n] + P[:-n, :-n]) / n ** 2
for x0, y0, x1, y1 in [(610, 40, 948, 252), (52, 330, 412, 545),
                       (170, 798, 262, 838), (98, 262, 120, 284), (903, 556, 927, 580), (112, 256, 160, 314), (872, 568, 906, 590),
                       (808, 534, 838, 562), (180, 241, 206, 264)]:   # fueling hatches under the right wing; marks of the gear leg on the nose doors
      # in a sheet of 1024
    s = np.s_[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]; V = A[s]; bad = box((V < (150 if y1 - y0 > 60 else 235)).astype(float), int(5 * k)) > 1e-9; g = (~bad).astype(float); F, W = np.zeros_like(V), np.zeros_like(V)
    for r in (6, 12, 24):   # nearest good shading first
        w = box(g, int(r * k)); f = box(V * g, int(r * k)); new = (W == 0) & (w > 1e-6); F[new] = f[new] / w[new]; W[new] = 1
    V = np.where(bad & (W > 0), F, V); soft = box(V, int(2 * k)); A[s] = np.where(bad, soft, V)
Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)).convert('RGB').save(out); print('wrote', out)
